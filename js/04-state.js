'use strict';
/* =====================================================================
   STATE
   ===================================================================== */
const S={w:1920,h:1080,bg:'#000000',fps:30,
  tracks:[{id:'tMain',name:'Video 1',hidden:false,muted:false},{id:'tAudio',name:'Audio 1',hidden:false,muted:false}],
  clips:[]};
const S_DEFAULT=JSON.stringify(S);// a blank project
const SOURCES={},MEDIA={},boxes={},BIN=[];
const P={t:0,playing:false,loop:false,exporting:false,quality:1};
const TL={pps:80,snap:true,speedClip:null,snapAt:null,extent:0,total:30};
let SEL=null,dirty=true;
let LP=0;const ORG=()=>HEAD_W+LP;
const HEAD_W=150,CLIP_H=50,KF_EPS=1/60;
const TEXT_DEF={content:'YOUR TEXT',font:'Bebas Neue',size:180};
const PROPS=['x','y','scale','rotation','opacity','shI','shB','shX','shY','shS','spacing','strokeW','glowI','fill','glowC','shC','strokeC','tsT','tsB','tsL','tsR','bw','bh','rad','eb','crL','crR','crT','crB','crBl','stX','stY','sfX','sfY','rcX','rcY','tsO','pT','pB','pL','pR','sH','sV','glowB','glowX','glowY','pts','warp','wcX','wcY'];
/* colour grading (video, images and shapes; on a Mask shape, or a shape with no fill or a see-through one, it grades what's behind it — see maskFxLayer), all keyframable, 0 = untouched:
   HSL — per colour range: h<k>H hue shift, h<k>S saturation, h<k>L brightness (−100 … 100)
   colour wheels — w<k>R/G/B added to red/green/blue (−1 … 1) and w<k>S saturation (−100 … 100), for shadows, midtones, highlights, everything */
const HSL_COLS=[['r','Red',0],['o','Orange',30],['y','Yellow',60],['g','Green',120],['c','Cyan',180],['b','Blue',240],['p','Purple',275],['m','Magenta',310]];
const WHEELS=[['s','Shadows'],['m','Midtones'],['h','Highlights'],['o','Offset']];
const GRADE_PROPS=[...HSL_COLS.flatMap(([k])=>['h'+k+'H','h'+k+'S','h'+k+'L']),...WHEELS.flatMap(([k])=>['w'+k+'R','w'+k+'G','w'+k+'B','w'+k+'S'])];
PROPS.push(...GRADE_PROPS);
/* SHADOWS: a clip has c.shN shadows (1 by default, up to SH_MAX). Shadow 1 keeps the original keys (shI, shB, shX, shY, shC, and
   shLayers / shMode / shStep on the clip; shS is its size, % around the clip's middle); shadow n ≥ 2 has the same keys with n on the end, its layer settings in c.shx[n]. */
const SH_MAX=8,SH_KEYS=['shI','shB','shX','shY','shC','shS'],shK=(k,n)=>n===1?k:k+n,SH_PROPS=[];
for(let n=2;n<=SH_MAX;n++)for(const k of SH_KEYS)SH_PROPS.push(k+n);
PROPS.push(...SH_PROPS);
/* text settings that keyframe: their value without keyframes stays in the clip's text (size, weight, round, lw, lh), so every
   text drawn before still reads the same; with keyframes the drawing gets them at its moment (txAt) */
const TXP={tSize:'size',tWt:'weight',tRnd:'round',tLW:'lw',tLH:'lh'},TXP_K=Object.keys(TXP);PROPS.push(...TXP_K);
const txBase=(c,prop)=>{const f=TXP[prop],v=+c.text[f];return prop==='tRnd'?(v||0):prop==='tWt'?(v||TW_DEF):prop==='tSize'?(v||TEXT_DEF.size):(v||100);};
function setBase(c,prop,v){if(TXP[prop]&&c.text)c.text[TXP[prop]]=v;else c.p[prop]=v;}
function txAt(c,lt){const src=c._wi!==undefined?flatText(c.text):c.text;let o=null;for(const k of TXP_K){const a=c.kf[k];if(a&&a.length){if(!o)o={...src};o[TXP[k]]=kfVal(c,k,lt);}}return o||src;}
const flatText=t=>{const o={};for(const k in t)o[k]=t[k];return o;};// a word's text settings: its own and, under them, the text's
/* SEPARATE SELECTION (text): with c.text.sep on, clicking a word of the selected text selects just that word (WSEL), like picking
   one clip out of a group. The word then has the text's own tabs (all but Transitions), and keeps what's changed in
   c.text.wd[i] = {p, kf, text, fx, and glow, tile, shN, shx, shLayers, shMode, shStep, ease once set} (i: the word's place in the
   text, counted across lines). All keyframable, with the clip's times. Can't be on with Word appearing (each turns the other off).
   A word with settings of its own is drawn as a little text layer of its own (wordLayer), put where the word sits in the text:
   - its text settings (font, size, weight, rounding, letter width / height, fill, spacing, outline) are the text's until changed
   - its transform (position = how far it's moved from its place, in the text's own px; zoom, rotation … around the word's middle),
     crop, colours, shadows, glow and effects start untouched and come on top of the text's, which still apply to the whole text */
const W_STYLE=['fill','strokeC','strokeW','spacing',...TXP_K],W_EMPTY=Object.freeze([]);
const hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
let W_LAYER=null;// what a word's own layer settings start from: a new clip's, with no shadow
const wLayerDef=()=>{if(!W_LAYER){W_LAYER={...newClip('text').p,shI:0};for(let n=2;n<=SH_MAX;n++)W_LAYER['shI'+n]=0;}return W_LAYER;};
const W_OLD={wx:'x',wy:'y',ws:'scale',wr:'rotation',wo:'opacity'};// the first word settings (move / scale / turn / opacity) → its transform
function wdNorm(d){if(!d.text)d.text={};if(!d.fx)d.fx=[];
  for(const k in W_OLD){if(hasOwn(d.p,k)){d.p[W_OLD[k]]=d.p[k];delete d.p[k];}if(hasOwn(d.kf,k)){d.kf[W_OLD[k]]=d.kf[k];delete d.kf[k];}}return d;}
const wdUsed=d=>!!d&&(Object.keys(d.p||{}).length>0||Object.keys(d.kf||{}).some(k=>d.kf[k]&&d.kf[k].length)||Object.keys(d.text||{}).length>0||!!(d.fx&&d.fx.length)||!!d.glow||!!d.tile||(d.shN||1)>1);
const sepOn=c=>!!(c&&c.type==='text'&&c.text&&c.text.sep&&hlMode(c.text)!=='appear');
let WSEL=null,WQ=null,WDEP=0;// WQ: while a text is drawn, where each word lands (see drawTextWords); WDEP: drawing a word's own layer
function wordSel(c){if(!WSEL||!c||WSEL.id!==c.id||!sepOn(c)||selIds().length>1)return null;return WSEL.i<textWords(c.text.content).length?WSEL:null;}
/* a word's settings shaped like a text clip, for the inspector (and kfVal / setProp / keyframe buttons): the stored object itself,
   so anything set on it is kept, with what isn't set read underneath it — the text's for text settings, untouched for the rest.
   (kfOwn gives a word its own copy of a keyframe list before one is changed.) */
const ownSet=k=>function(v){Object.defineProperty(this,k,{value:v,writable:true,enumerable:true,configurable:true});};
function wordClip(c,i,make){let wd=c.text.wd;if(!wd){if(!make)return null;wd=c.text.wd={};}let d=wd[i];if(!d){if(!make)return null;d=wd[i]={p:{},kf:{},text:{},fx:[]};}wdNorm(d);
  const word=textWords(c.text.content)[i]||'',L=wLayerDef(),P={},K={},T=Object.create(c.text);
  for(const k in L)Object.defineProperty(P,k,{value:L[k],writable:true,configurable:true});
  for(const k of PROPS)Object.defineProperty(K,k,{value:W_EMPTY,writable:true,configurable:true});
  for(const k of W_STYLE){if(!TXP[k])Object.defineProperty(P,k,{get:()=>c.p[k],set:ownSet(k),configurable:true});Object.defineProperty(K,k,{get:()=>c.kf[k]||W_EMPTY,set:ownSet(k),configurable:true});}
  Object.assign(T,{content:word,sep:false,wd:null,hl:null,just:false,cut:false,invert:false});
  Object.setPrototypeOf(d.p,P);Object.setPrototypeOf(d.kf,K);Object.setPrototypeOf(d.text,T);
  const B={type:'text',_wi:i,_wc:c,name:`“${word}”`,ease:c.ease,glow:false,tile:false,tIn:null,tOut:null,fadeIn:null,fadeOut:null,parts:null};
  for(const k of ['id','track','start','dur'])Object.defineProperty(B,k,{get:()=>c[k],configurable:true});
  Object.setPrototypeOf(d,B);return d;}
function kfOwn(c,prop){if(!c||c._wi===undefined)return;const a=c.kf[prop];if(hasOwn(c.kf,prop)&&!Object.isFrozen(a))return;c.kf[prop]=a&&a.length?JSON.parse(JSON.stringify(a)):[];}
/* word i of text c as a text clip of its own, for drawing (null when it has no settings of its own). fam: the font the text is drawn
   with right now (Text Jitter changes it) */
function wordLayer(c,i,word,fam){const d=c.text.wd&&c.text.wd[i];if(!wdUsed(d))return null;wdNorm(d);
  const p={...wLayerDef()},kf={};for(const k of PROPS)kf[k]=W_EMPTY;
  for(const k of W_STYLE){if(!TXP[k])p[k]=c.p[k];if(c.kf[k])kf[k]=c.kf[k];}
  Object.assign(p,d.p);for(const k of Object.keys(d.kf))kf[k]=d.kf[k];
  return {...d,id:c.id+'~w'+i,type:'text',name:word,track:c.track,start:c.start,dur:c.dur,ease:hasOwn(d,'ease')?d.ease:c.ease,fx:d.fx,p,kf,
    text:{...c.text,font:fam||c.text.font,...d.text,content:word,sep:false,wd:null,hl:null,just:false,cut:false,invert:false},
    tIn:null,tOut:null,fadeIn:null,fadeOut:null,parts:null,merge:null,link:null,matte:null,ghost:false,seedKey:(c.seedKey||c.id)+'w'+i};}
const inQuad=(q,x,y)=>{let sg=0;for(let j=0;j<4;j++){const [ax,ay]=q[j],[bx,by]=q[(j+1)%4],cr=(bx-ax)*(y-ay)-(by-ay)*(x-ax);if(cr){if(!sg)sg=Math.sign(cr);else if(Math.sign(cr)!==sg)return false;}}return true;};
// which word of text c is at pt (project px): its index, or -1. Word outlines come from the last time the text was drawn.
function hitWord(c,pt){const b=boxes[c.id];if(!b||!b.wq)return -1;const l=toLocal(c,pt),s=Math.max(.01,l.T.scale/100),x=l.x/s,y=l.y/s;
  for(let j=b.wq.length-1;j>=0;j--){const w=b.wq[j];if(w&&inQuad(w.q,x,y))return j;}return -1;}
function wordDrag(d,pt){const a=-d.T0.rotation*Math.PI/180,s=Math.max(.01,d.T0.scale/100),dx=pt.x-d.pt0.x,dy=pt.y-d.pt0.y;
  const lx=(dx*Math.cos(a)-dy*Math.sin(a))/s,ly=(dx*Math.sin(a)+dy*Math.cos(a))/s,[A,B,C,D]=d.lin,det=A*D-B*C||1;
  setProp(d.W,'x',Math.round((d.x0+(D*lx-C*ly)/det)*10)/10);setProp(d.W,'y',Math.round((d.y0+(-B*lx+A*ly)/det)*10)/10);dirty=true;syncInspector();}
const shOpt=(c,n)=>n===1?c:((c.shx||(c.shx={}))[n]||(c.shx[n]={shLayers:1,shMode:'brightness',shStep:0}));
/* colour of shadow layer i (0 = first): shifts lightness (%) or hue (°) by step per layer */
/* colours are '#rrggbb' or, below full opacity, '#rrggbbaa' */
const hexParts=hex=>{const t=String(hex||'').replace(/^#/,'');return {n:parseInt(t.slice(0,6),16)||0,a:t.length>=8?(parseInt(t.slice(6,8),16)||0)/255:1};};
const rgbOf=c=>'#'+String(c||'').replace(/^#/,'').slice(0,6).toLowerCase(),alphaOf=c=>hexParts(c).a;
const withA=(rgb,a)=>a>=.998?rgb:rgb+Math.round(clamp(a,0,1)*255).toString(16).padStart(2,'0');
function shadowLayerColor(hex,a,mode,step,i){const hp=hexParts(hex),n=hp.n;a*=hp.a;let r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0,l=(mx+mn)/2,s=d?d/(1-Math.abs(2*l-1)):0;
  if(d)h=mx===r?((g-b)/d+6)%6:mx===g?(b-r)/d+2:(r-g)/d+4;h*=60;
  if(mode==='hue')h=((h+step*i)%360+360)%360;else l=clamp(l+step*i/100,0,1);
  return `hsla(${h.toFixed(1)},${(s*100).toFixed(1)}%,${(l*100).toFixed(1)}%,${a})`;}
const hexA=(hex,a)=>{const {n,a:k}=hexParts(hex);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a*k})`;};

function newClip(type,o){const c=newClip0(type,o);for(const k of GRADE_PROPS){if(c.p[k]==null)c.p[k]=0;if(!c.kf[k])c.kf[k]=[];}for(const k of TXP_K)if(!c.kf[k])c.kf[k]=[];
  for(let n=2;n<=SH_MAX;n++)for(const k of SH_KEYS){const kk=k+n;if(c.p[kk]==null)c.p[kk]=k==='shI'?0:c.p[k];if(!c.kf[kk])c.kf[kk]=[];}return c;}
function newClip0(type,o){return Object.assign({id:uid('c'),type,track:'tMain',start:0,dur:3,in:0,src:null,name:type,
  p:{x:0,y:0,scale:100,rotation:0,opacity:100,shI:0,shB:0,shX:-8,shY:8,shS:100,spacing:0,strokeW:0,glowI:50,fill:'#ffffff',glowC:'#ff5ca8',shC:'#d74747',strokeC:'#000000',tsT:0,tsB:0,tsL:0,tsR:0,bw:400,bh:400,rad:0,eb:0,crL:0,crR:0,crT:0,crB:0,crBl:0,stX:100,stY:100,sfX:0,sfY:0,rcX:0,rcY:0,warp:0,wcX:0,wcY:0,tsO:100,pT:0,pB:0,pL:0,pR:0,sH:0,sV:0,glowB:30,glowX:0,glowY:0},kf:{x:[],y:[],scale:[],rotation:[],opacity:[],shI:[],shB:[],shX:[],shY:[],shS:[],spacing:[],strokeW:[],glowI:[],fill:[],glowC:[],shC:[],strokeC:[],tsT:[],tsB:[],tsL:[],tsR:[],bw:[],bh:[],rad:[],eb:[],crL:[],crR:[],crT:[],crB:[],crBl:[],stX:[],stY:[],sfX:[],sfY:[],rcX:[],rcY:[],warp:[],wcX:[],wcY:[],tsO:[],pT:[],pB:[],pL:[],pR:[],sH:[],sV:[],glowB:[],glowX:[],glowY:[],pts:[]},shLayers:2,shStep:-32,shMode:'brightness',tile:false,ease:'smooth',volume:100,speed:1,rev:false,text:null,shape:null,tIn:null,tOut:null,fx:[]},o);}
const clipById=id=>S.clips.find(c=>c.id===id);
const selClip=()=>SEL?clipById(SEL.id):null;
const projectEnd=()=>{let m=S.clips.reduce((m,c)=>Math.max(m,c.start+c.dur),0);for(const tr of S.tracks)for(const z of transLayout(tr.id))if(z.d>.04)m=Math.max(m,z.e);return m;};
const trackEnd=id=>S.clips.filter(c=>c.track===id).reduce((m,c)=>Math.max(m,c.start+c.dur),0);
const isMedia=c=>c.type==='video'||c.type==='audio';
/* a media item can be a saved cut of a longer file: it covers source time lo … duration (lo is 0 for whole files) */
const srcLo=c=>(SOURCES[c.src]&&SOURCES[c.src].lo)||0;
function maxDur(c){if(isMedia(c)){const s=SOURCES[c.src];return s?Math.max(.1,(s.duration-c.in)/(c.speed||1)):3600;}return 3600;}
/* ---------- speed & reverse (video / audio clips) ----------
   A clip shows the source window [in, in + dur×speed]; reversed, it plays that window end → start. */

/* ---------- fades (audio, video & text clips): fadeIn / fadeOut = {dur, k}. k bends the curve: 0 straight, >0 rises fast, <0 rises slow.
   Video fades the picture (to the tracks below / the background) and its own sound; audio fades its volume. ---------- */
const hasFades=c=>c&&(c.type==='audio'||c.type==='video'||c.type==='image'||c.type==='text'||c.type==='shape');
const fadeF=(p,k)=>Math.pow(clamp(p,0,1),Math.pow(2,-2*(k||0)));
function fadeDurs(c){const D=c.dur,di=c.fadeIn?clamp(c.fadeIn.dur,0,D):0,dO=c.fadeOut?clamp(c.fadeOut.dur,0,Math.max(0,D-di)):0;return [di,dO];}
function fadeMul(c,lt){if(!hasFades(c)||!(c.fadeIn||c.fadeOut))return 1;const [di,dO]=fadeDurs(c);let m=1;
  if(di>0&&lt<di)m*=fadeF(lt/di,c.fadeIn.k);if(dO>0&&lt>c.dur-dO)m*=fadeF((c.dur-lt)/dO,c.fadeOut.k);return m;}
const kFromMid=v=>clamp(-Math.log2(Math.log(clamp(v,.004,.996))/Math.log(.5))/2,-1.5,1.5);// the k whose curve passes through v halfway
function srcTime(c,lt){const sp=c.speed||1;lt=clamp(lt,0,c.dur);const s=SOURCES[c.src],v=c.rev?c.in+(c.dur-lt)*sp:c.in+lt*sp;return s&&s.duration?Math.min(v,s.duration-.001):v;}
const nextStartAfter=c=>Math.min(Infinity,...S.clips.filter(o=>o!==c&&o.track===c.track&&o.start>c.start+1e-3).map(o=>o.start));
/* ---------- linked audio ----------
   Placing a video that has sound also puts the sound on an audio track as its own clip, linked to the video by a shared c.link id.
   The video clip itself is then silent (noAud). Linked clips move, trim, split, change speed and are deleted / duplicated / copied
   together; "Unlink audio" (right-click) separates them. */
const linkOf=c=>c&&c.link?S.clips.find(o=>o!==c&&o.link===c.link)||null:null;
const withLinked=ids=>{const out=new Set(ids);for(const id of ids){const p=linkOf(clipById(id));if(p)out.add(p.id);}return [...out];};
const nextStartAfterL=c=>{const p=linkOf(c);return Math.min(nextStartAfter(c),p?nextStartAfter(p):Infinity);};
function addLinkedAudio(c){const s=SOURCES[c.src];if(!c||c.type!=='video'||!s||!s.hasAudio||linkOf(c))return null;
  const a=newClip('audio',{track:defaultTrack('audio'),start:c.start,dur:c.dur,in:c.in,speed:c.speed||1,rev:!!c.rev,src:c.src,name:c.name});
  ensureFree(a);c.link=a.link=uid('L');c.noAud=true;S.clips.push(a);return a;}
/* copy c's timing onto its linked clip (it may have to hop to a free track of its kind) */
function syncLink(c){const p=linkOf(c);if(!p)return;p.start=c.start;p.dur=c.dur;p.in=c.in;p.speed=c.speed||1;p.rev=!!c.rev;if(clashes(p,p.start,p.dur,S.clips))ensureFree(p);}
/* fresh link ids for copies, so a copied pair is linked to each other and not to the originals */
function relink(cs){const m={};for(const c of cs)if(c&&c.link)c.link=m[c.link]||(m[c.link]=uid('L'));}
/* new speed keeps the same content (so the clip gets shorter / longer); if slowing down would run into the next clip, the content is cut there */
function setSpeed(c,sp){sp=clamp(sp,.1,8);const old=c.speed||1,span=c.dur*old,d0=c.dur,k0=JSON.parse(JSON.stringify(c.kf));
  let dur=Math.max(1/S.fps,fq(span/sp));dur=Math.min(dur,nextStartAfterL(c)-c.start);
  if(c.rev)c.in=Math.max(srcLo(c),c.in+span-dur*sp);// reversed: the timeline end is the source start, so that's the side that gets cut
  c.speed=sp;c.dur=dur;scaleKfs(c,k0,d0);clampInner(c);}
/* typed Duration: like dragging the right edge (reversed clips reveal earlier source there) */
function setClipDur(c,v){const lim=nextStartAfterL(c)-c.start;if(!isMedia(c)){c.dur=clamp(Math.min(v,lim),.1,3600);return;}
  const sp=c.speed||1,sd=SOURCES[c.src]?SOURCES[c.src].duration:Infinity,max=c.rev?c.dur+(c.in-srcLo(c))/sp:(sd-c.in)/sp,nd=clamp(Math.min(v,lim),.1,Math.max(.1,max));
  if(c.rev)c.in=Math.max(srcLo(c),c.in-(nd-c.dur)*sp);c.dur=nd;}
function trackKind(tr){if(/audio|music|sound/i.test(tr.name))return 'audio';return 'video';}
function ensureTrack(kind){const t=S.tracks.find(x=>trackKind(x)===kind);if(t)return t.id;
  const n={id:uid('t'),name:kind==='text'?'Text 1':kind==='audio'?'Audio 1':'Video 1',hidden:false,muted:false};if(kind==='audio')S.tracks.push(n);else S.tracks.unshift(n);return n.id;}
function defaultTrack(kind){if(kind==='audio')return ensureTrack('audio');const v=[...S.tracks].reverse().find(t=>trackKind(t)==='video');return v?v.id:ensureTrack('video');}

/* keyframes */
function kfVal(c,prop,lt){const k=c.kf[prop];if(!k||!k.length)return TXP[prop]&&c.text?txBase(c,prop):c.p[prop]===undefined&&c._dflt?c._dflt(prop):c.p[prop];if(lt<=k[0].t)return k[0].v;const last=k[k.length-1];if(lt>=last.t)return last.v;
  for(let i=0;i<k.length-1;i++){if(lt<k[i+1].t){const a=k[i],b=k[i+1],u=(KF_EASE[c.ease]||E.smooth)((lt-a.t)/(b.t-a.t||1));return typeof a.v==='string'?mixPaint(a.v,b.v,u):Array.isArray(a.v)?mixPts(a.v,b.v,u):a.v+(b.v-a.v)*u;}}return last.v;}
/* an effect's keyframable params, shaped like a clip for kfVal / setProp / kfGroup (e.kf[k] = [{t,v}], t = clip-local time) */
/* Multi-clip effects: one effect over a run of clips that touch, one after another on one track. It's one bar on the
   timeline, from the start of the first clip to the end of the last, with one set of settings and keyframes timed from
   that start. Each clip still holds an entry (same grp id, always covering the whole clip); their params and kf are the
   same objects (re-linked whenever the effect is opened), so editing one edits the effect. The group runs in timeline order. */
function fxGrp(e){const a=[];if(!e||!e.grp)return a;for(const c of S.clips)for(const f of c.fx)if(f.grp===e.grp)a.push({c,e:f});
  return a.sort((p,q)=>p.c.start-q.c.start);}
/* the group's span: s = start of its first clip, d = to the end of its last; null when it isn't a group (any more) */
function grpSpan(e){const g=fxGrp(e);if(g.length<2)return null;const s=g[0].c.start,end=Math.max(...g.map(o=>o.c.start+o.c.dur));return {s,d:end-s,n:g.length,g};}
function syncGrp(e){if(!e.grp)return;if(!e.kf)e.kf={};for(const o of fxGrp(e))if(o.e!==e){o.e.params=e.params;o.e.kf=e.kf;}}
const isGrp=e=>!!(e&&e.grp&&fxGrp(e).length>1);
const fxOn=(e,lt)=>isGrp(e)||(lt>=e.off-1e-6&&lt<=e.off+e.dur+1e-6);
/* clips (visual, sorted) that a multi-clip effect can go on: each starting where the one before ends, on the same track */
const touchRun=V=>V.length>1&&V.every((x,i)=>!i||(x.track===V[0].track&&Math.abs(x.start-(V[i-1].start+V[i-1].dur))<.02));
function removeGrp(e){const g=fxGrp(e);if(!g.length){for(const c of S.clips)c.fx=c.fx.filter(f=>f!==e);return;}for(const o of g)o.c.fx=o.c.fx.filter(f=>f!==o.e);}
/* a group left with one clip (the others deleted) becomes that clip's own effect again */
function normGroups(){const by={};for(const c of S.clips)for(const e of c.fx)if(e.grp)(by[e.grp]||(by[e.grp]=[])).push({c,e});
  for(const k in by){const a=by[k];if(a.length>1)continue;const {c,e}=a[0];delete e.grp;e.params=JSON.parse(JSON.stringify(e.params));if(e.kf)e.kf=JSON.parse(JSON.stringify(e.kf));e.off=0;e.dur=c.dur;}}
/* what an effect's pre / post get: time and length within the effect (within the clip, for a group), and where its clip
   sits in its group (gi of gn) */
function fxCtx(c,e,lt){const x={t:lt-e.off,dur:e.dur,id:e.id,k:1,gi:0,gn:1};
  if(e.grp){const g=fxGrp(e);if(g.length>1){x.gn=g.length;x.gi=Math.max(0,g.findIndex(o=>o.e.id===e.id));x.t=lt;x.dur=c.dur;}}return x;}
function fxKf(c,e){if(!e.kf)e.kf={};const sp=e.grp?grpSpan(e):null;
  if(sp)return {kf:e.kf,p:e.params,get ease(){return c.ease;},start:sp.s,dur:sp.d,grp:true};
  return {kf:e.kf,p:e.params,get ease(){return c.ease;},get start(){return c.start;},get dur(){return c.dur;}};}
/* an effect's settings at clip-local time lt: keyframed ones take their value there (e.params itself when none are keyframed);
   a setting marked kf:false never keyframes */
function fxAt(c,e,lt){if(!e.kf)return e.params;let o=null,q=null;
  const D=EFFECTS[e.type];for(const k in e.kf){const a=e.kf[k];if(!a||!a.length||(D&&D.params.some(q=>q.k===k&&q.kf===false)))continue;if(!o){o={...e.params};q=fxKf(c,e);}o[k]=kfVal(q,k,q.grp?c.start+lt-q.start:lt);}return o||e.params;}
/* how many font swaps Text Jitter has made by clip-time lt. With a keyframed interval this is ∫ dt / interval(t),
   so changing the interval changes the swap *rate* instead of making the font jump around. Tabulated once per edit. */
const _jitCache=new WeakMap();
function jitterPhase(c,e,lt){{const sp=e.grp&&e.kf&&e.kf.interval&&e.kf.interval.length?grpSpan(e):null;if(sp)return jitterPhase({ease:c.ease,start:sp.s,dur:sp.d},{...e,grp:null,off:0,dur:sp.d,_k:e},c.start+lt-sp.s);}
  const el=Math.max(0,lt-e.off),k=e.kf&&e.kf.interval;
  if(!k||!k.length)return el/Math.max(.02,e.params.interval||.1);
  const sig=JSON.stringify(k)+'|'+c.ease+'|'+e.off+'|'+e.dur,ck=e._k||e;let T=_jitCache.get(ck);
  if(!T||T.sig!==sig){const h=1/240,n=Math.ceil(e.dur/h)+1,cum=new Float64Array(n+1),o=fxKf(c,e);
    for(let i=0;i<n;i++)cum[i+1]=cum[i]+h/Math.max(.02,kfVal(o,'interval',e.off+(i+.5)*h));T={sig,h,cum};_jitCache.set(ck,T);}
  const x=el/T.h,i=Math.min(Math.floor(x),T.cum.length-2);return T.cum[i]+(T.cum[i+1]-T.cum[i])*(x-i);}
/* ---------- paints: a colour '#rrggbb', or a gradient 'grad:<direction>:#start:#end' (fills, outlines and the background) ---------- */
const GRAD_DIRS=[['r','Left → right'],['l','Right → left'],['d','Top → bottom'],['u','Bottom → top'],['dr','Top-left → bottom-right'],['ul','Bottom-right → top-left'],
  ['dl','Top-right → bottom-left'],['ur','Bottom-left → top-right'],['radial','Radial (centre out)']];
function parsePaint(v){v=String(v||'#000000');if(v.startsWith('grad:')){const [,dir,a,b]=v.split(':');return {grad:true,dir:dir||'r',a:a||'#000000',b:b||'#ffffff'};}return {grad:false,dir:'r',a:v,b:v};}
const gradStr=(dir,a,b)=>`grad:${dir}:${a}:${b}`;
const paintSolid=v=>parsePaint(v).a;// where only a plain colour works (glow, shadow): a gradient's start colour
// keyframes between paints: colours mix; with a gradient on either side both become gradients (a colour = both ends that colour)
function mixPaint(a,b,u){const ga=String(a).startsWith('grad:'),gb=String(b).startsWith('grad:');if(!ga&&!gb)return mixHex(a,b,u);
  const A=parsePaint(a),B=parsePaint(b),dir=ga&&gb?(u<.5?A.dir:B.dir):ga?A.dir:B.dir;return gradStr(dir,mixHex(A.a,B.a,u),mixHex(A.b,B.b,u));}
const CSS_DIR={r:'to right',l:'to left',d:'to bottom',u:'to top',dr:'to bottom right',ul:'to top left',dl:'to bottom left',ur:'to top right'};
const CHK='repeating-conic-gradient(#8a8a8a 0 25%,#c8c8c8 0 50%) 0 0/8px 8px';
const paintBg=v=>{const p=parsePaint(v);return (p.grad?paintCSS(v):`linear-gradient(${p.a},${p.a})`)+','+CHK;};
function paintCSS(v){const p=parsePaint(v);if(!p.grad)return p.a;return p.dir==='radial'?`radial-gradient(circle,${p.a},${p.b})`:`linear-gradient(${CSS_DIR[p.dir]||'to right'},${p.a},${p.b})`;}
// a fill / stroke style for drawing: the gradient spans the box x, y, w, h (in the drawing's own units)
function paintStyle(g,v,x,y,w,h){const p=parsePaint(v);if(!p.grad)return p.a;const cx=x+w/2,cy=y+h/2;let gr;
  if(p.dir==='radial')gr=g.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,Math.hypot(w,h)/2));
  else gr=g.createLinearGradient(...({r:[x,cy,x+w,cy],l:[x+w,cy,x,cy],d:[cx,y,cx,y+h],u:[cx,y+h,cx,y],dr:[x,y,x+w,y+h],ul:[x+w,y+h,x,y],dl:[x+w,y,x,y+h],ur:[x,y+h,x+w,y]}[p.dir]||[x,cy,x+w,cy]));
  gr.addColorStop(0,p.a);gr.addColorStop(1,p.b);return gr;}
function mixHex(a,b,u){const A=hexParts(a),B=hexParts(b),x=A.n,y=B.n;let o='#';
  for(const sh of [16,8,0]){const p=x>>sh&255,q=y>>sh&255;o+=clamp(Math.round(p+(q-p)*u),0,255).toString(16).padStart(2,'0');}return withA(o,A.a+(B.a-A.a)*u);}
/* ROTATION CENTER (rcX / rcY, % of the element's box from its centre: −100 = left / top edge, 100 = right / bottom edge). The
   element turns around that point. Everything that places the element uses transformAt, so the turn is folded into its x / y
   there: x / y stay where the element sits when it isn't turned, and sx / sy is how far the turn around the point moves it.
   Code that writes x / y back from a dragged spot takes sx / sy off again (posSet). */
const transformAt=(c,lt)=>{const T={x:kfVal(c,'x',lt),y:kfVal(c,'y',lt),scale:kfVal(c,'scale',lt),rotation:kfVal(c,'rotation',lt),opacity:kfVal(c,'opacity',lt),sx:0,sy:0};
  const sh=pivotShift(c,lt,T);if(sh){T.sx=sh.x;T.sy=sh.y;T.x+=sh.x;T.y+=sh.y;}return T;};
// the element's box at clip time lt, unscaled and unturned: its size and how far it sits off the position (stretch focus, crop)
function elemBox(c,lt){
  if(c.type==='shape'){const {w,h}=shapeSize(c,lt);return {w,h,ox:0,oy:0};}
  if(isPic(c)){const sc=SOURCES[c.src],m=c.type==='video'?getMedia(c):null,iw=(m&&m.el.videoWidth)||(sc&&sc.w),ih=(m&&m.el.videoHeight)||(sc&&sc.h);if(!iw||!ih)return null;
    const b=cropBox(stretchBox(c,lt,fitBox(iw,ih)),cropOf(c,lt));return {w:b.w,h:b.h,ox:b.ox||0,oy:b.oy||0};}
  if(c.type==='text'&&c.text){const kx=Math.max(.01,kfVal(c,'stX',lt)??100)/100,ky=Math.max(.01,kfVal(c,'stY',lt)??100)/100,hlS=hlAt(c,lt),m=scratch('tMeas',1,1);resetG(m.g);
    const b0=drawText(m.g,txAt(c,lt),c.text.font,1,{hlIdx:hlS.i,pop:hlS.pop,wA:hlS.al,spacing:kfVal(c,'spacing',lt),strokeW:kfVal(c,'strokeW',lt),glowI:0,fill:'#000',glowC:'#000',strokeC:'#000'});resetG(m.g);
    const F=stretchFocus(c,lt,b0.w,b0.h),b=cropBox({w:b0.w*kx,h:b0.h*ky,ox:F.ox,oy:F.oy},cropOf(c,lt));return {w:b.w,h:b.h,ox:b.ox||0,oy:b.oy||0};}
  return null;}
// the rotation center in the element's own (unscaled, unturned) space, from its position; null when it's the middle
function pivotLocal(c,lt){if(c.type==='audio')return null;const rx=+kfVal(c,'rcX',lt)||0,ry=+kfVal(c,'rcY',lt)||0;if(!rx&&!ry)return null;
  const B=elemBox(c,lt);if(!B)return null;return {x:B.ox+rx/100*B.w/2,y:B.oy+ry/100*B.h/2};}
function pivotShift(c,lt,T){if(!T.rotation)return null;const p=pivotLocal(c,lt);if(!p)return null;const s=T.scale/100,px=p.x*s,py=p.y*s,a=T.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a);
  return {x:px-(px*co-py*si),y:py-(px*si+py*co)};}
// set where the element sits (gx / gy: where it shows, turned around its rotation center) — x / y without the turn's shift
function posSet(c,gx,gy,r=10){const T=transformAt(c,localT(c));setProp(c,'x',Math.round((gx-T.sx)*r)/r);setProp(c,'y',Math.round((gy-T.sy)*r)/r);}
/* shape points keyframes (kf.pts, v = a custom shape's point list) morph point by point — handles too (a missing handle counts
   as one sitting on its point). Lists that don't match point for point (count or outline) hold the earlier one until the next keyframe */
function mixPts(a,b,u){if(!a||!b||a.length!==b.length||a.some((p,i)=>(p.c||0)!==(b[i].c||0)))return u<1?a:b;
  const L=(x,y)=>x+(y-x)*u,Z={x:0,y:0},H=(p,q,k)=>p[k]||q[k]?{x:L((p[k]||Z).x,(q[k]||Z).x),y:L((p[k]||Z).y,(q[k]||Z).y)}:null;
  return a.map((p,i)=>{const q=b[i],o={x:L(p.x,q.x),y:L(p.y,q.y)},hi=H(p,q,'hi'),ho=H(p,q,'ho');if(hi)o.hi=hi;if(ho)o.ho=ho;if(p.c)o.c=p.c;if(p.sm&&q.sm)o.sm=true;return o;});}
const ptsKeyed=c=>!!(c&&c.kf.pts&&c.kf.pts.length);
// a custom shape's points at clip time lt (keyframed or not)
const ptsAt=(c,lt)=>ptsKeyed(c)?kfVal(c,'pts',lt):c.shape.pts;
/* with keyframed points, c.shape.pts is the working copy being edited: it's refreshed from the keyframes at the playhead
   (not mid-drag), and every edit is written back as the keyframe at the playhead (adding one there if there's none) */
/* moving a shape while editing its keyframed points: its position gets keyframes too (when it has none yet, one at each points
   keyframe holding the position it had there, so the other keyframes stay put — then the move sets the one at the playhead) */
function autoKeyPos(c){if(!isCustomSel(c)||!ptsKeyed(c))return;for(const k of ['x','y'])if(!c.kf[k].length)for(const f of c.kf.pts)upsertKf(c.kf[k],f.t,c.p[k]);}
function ptsSync(c){if(ptsKeyed(c)&&!OV.drag)c.shape.pts=clonePts(kfVal(c,'pts',localT(c)));}
function ptsCommit(c){if(ptsKeyed(c))upsertKf(c.kf.pts,localT(c),clonePts(c.shape.pts));}
function upsertKf(arr,t,v){const i=arr.findIndex(k=>Math.abs(k.t-t)<KF_EPS);if(i>=0)arr[i].v=v;else{arr.push({t,v});arr.sort((a,b)=>a.t-b.t);}}
const localT=c=>clamp(P.t-c.start,0,c.dur);
function setProp(c,prop,v){kfOwn(c,prop);const a=c.kf[prop]||(c.kf[prop]=[]);if(a.length)upsertKf(a,localT(c),v);else setBase(c,prop,v);}
/* re-lengthening a clip stretches its keyframes to match (kf0 = keyframes before the change, dur0 = old length) */
function scaleKfs(c,kf0,dur0){const r=c.dur/Math.max(1e-6,dur0);for(const k of PROPS)if(kf0[k])c.kf[k]=kf0[k].map(f=>({t:f.t*r,v:f.v}));
  // the clip's other parts (and its whole-clip copy) get the same retiming, from their keyframes as they were when kf0 was taken
  if(c.parts){const sts=[...c.parts.list,c.parts.base];let snap=PART_KF0.get(kf0);if(!snap){snap=sts.map(st=>st&&JSON.parse(JSON.stringify(st.kf)));PART_KF0.set(kf0,snap);}
    sts.forEach((st,i)=>{if(st)for(const k of PROPS)if(snap[i][k])st.kf[k]=snap[i][k].map(f=>({t:f.t*r,v:f.v}));});}
  // a text's words (separate selection) keep their own keyframes: retimed the same way, from how they were when kf0 was taken
  const wd=c.text&&c.text.wd;if(wd){let snap=WORD_KF0.get(kf0);if(!snap){snap={};for(const i in wd){const o={};for(const k of Object.keys(wd[i].kf||{}))if(Array.isArray(wd[i].kf[k]))o[k]=JSON.parse(JSON.stringify(wd[i].kf[k]));snap[i]=o;}WORD_KF0.set(kf0,snap);}
    for(const i in snap){const d=wd[i];if(!d)continue;for(const k in snap[i])d.kf[k]=snap[i][k].map(f=>({t:f.t*r,v:f.v}));}}}
const PART_KF0=new WeakMap(),WORD_KF0=new WeakMap();
/* ---------- parts: a video, image or shape cut into 2–10 equal pieces that all play at once, each with its own look ----------
   c.parts = {n, dir:'cols'|'rows', cur, list, base}. The piece being edited (cur) lives in the clip itself, so the inspector, the
   canvas handles, point editing and keyframes work on it as on any clip; the others wait in list (list[cur] is null). base is the
   whole clip as it was before the split, for splitting again */
const PART_KEYS=['p','kf','fx','shape','slice','shLayers','shStep','shMode','shN','shx','tile','ease'];
const canPart=c=>c.type==='video'||c.type==='image'||c.type==='shape';
let PART_ANG=0;// the angle the pieces run along: 0 = side by side (left to right), 90 = stacked (top to bottom)
const partAng=pa=>pa?(pa.ang??(pa.dir==='rows'?90:0)):PART_ANG;// (parts from before the angle: 'cols' / 'rows')
/* a polygon cut to the strip lo ≤ p·d ≤ hi, d = the direction at angle a (degrees, y down) */
function slabAt(poly,a,lo,hi){const r=a*Math.PI/180,co=Math.cos(r),si=Math.sin(r);
  const rot=poly.map(p=>({x:p.x*co+p.y*si,y:-p.x*si+p.y*co})),cut=clipSlab(rot,'x',lo,hi);return cut.map(p=>({x:p.x*co-p.y*si,y:p.x*si+p.y*co}));}
const projRange=(pts,a)=>{const r=a*Math.PI/180,co=Math.cos(r),si=Math.sin(r),v=pts.map(p=>p.x*co+p.y*si);return [Math.min(...v),Math.max(...v)];};
function takeLook(c){const o={};for(const k of PART_KEYS)o[k]=c[k];return o;}
const partKey=(c,i)=>c.id+'~'+i;
function setPart(c,k){const pa=c.parts;if(!pa||k===pa.cur||k<0||k>=pa.n)return;const old=pa.cur;pa.list[old]=takeLook(c);fixLook(pa.list[k]);Object.assign(c,pa.list[k]);pa.list[k]=null;pa.cur=k;
  const a=boxes[c.id],b=boxes[partKey(c,k)];boxes[partKey(c,old)]=a;boxes[c.id]=b;}
// every piece as a clip of its own, for drawing and hit testing: they share the clip's id (and so its video element); ghost = not the one being edited
function partClips(c){if(!c.parts)return [c];return c.parts.list.map((st,i)=>Object.assign({},c,st||{},{parts:null,partI:i,ghost:i!==c.parts.cur}));}
function eachPart(c,fn){if(!c.parts)return fn(c);const k0=c.parts.cur;for(let i=0;i<c.parts.n;i++){setPart(c,i);fn(c);}setPart(c,k0);}
/* cut c into n equal pieces side by side (dir 'cols') or stacked ('rows'); n = 1 puts the whole clip back. Splitting again always
   starts from the whole clip. Video and images: each piece is the clip cropped to its slice. Shapes: each piece becomes a custom
   shape of its own (its own points and box), cut from the outline */
function splitParts(c,n,ang){n=clamp(Math.round(n),1,10);ang=((Math.round(ang??PART_ANG)%360)+360)%360;
  if(c.parts){setPart(c,0);Object.assign(c,JSON.parse(JSON.stringify(c.parts.base)));c.parts=null;c.slice=null;}
  if(n<2)return true;
  const lt=localT(c),base=JSON.parse(JSON.stringify(takeLook(c)));base.slice=null;let list;
  if(c.type==='shape'){list=shapePieces(c,n,ang,base);if(!list)return false;}
  else{/* a picture: each piece is the picture cut to its strip. The strip is worked out in the picture's own pixels (so the angle
       looks right whatever its shape); the piece is cropped to the strip's bounding box, and when the strip isn't a plain
       rectangle its outline (slice: points as fractions of the whole picture) masks the rest */
    const sc=SOURCES[c.src]||{},W=sc.w||16,H=sc.h||9,v=k=>Math.max(0,kfVal(c,k,lt)||0)/100,L0=v('crL'),R0=v('crR'),T0=v('crT'),B0=v('crB');
    const rect=[{x:L0*W,y:T0*H},{x:(1-R0)*W,y:T0*H},{x:(1-R0)*W,y:(1-B0)*H},{x:L0*W,y:(1-B0)*H}],[lo,hi]=projRange(rect,ang);
    list=[];for(let i=0;i<n;i++){const pg=slabAt(rect,ang,lo+(hi-lo)*i/n,lo+(hi-lo)*(i+1)/n);if(pg.length<3)continue;
      const fx=pg.map(p=>p.x/W),fy=pg.map(p=>p.y/H),x0=Math.min(...fx),x1=Math.max(...fx),y0=Math.min(...fy),y1=Math.max(...fy);
      const L=JSON.parse(JSON.stringify(base));L.p.crL=x0*100;L.p.crR=(1-x1)*100;L.p.crT=y0*100;L.p.crB=(1-y1)*100;for(const k of ['crL','crR','crT','crB'])L.kf[k]=[];
      const plain=pg.every(p=>(Math.abs(p.x/W-x0)<1e-6||Math.abs(p.x/W-x1)<1e-6)&&(Math.abs(p.y/H-y0)<1e-6||Math.abs(p.y/H-y1)<1e-6));
      L.slice=plain?null:pg.map(p=>({x:p.x/W,y:p.y/H}));list.push(L);}
    if(list.length<2){toast('This picture can’t be split that way');return false;}}
  c.parts={n:list.length,ang,cur:0,list,base};Object.assign(c,list[0]);list[0]=null;return true;}
// a closed polygon cut to lo ≤ p[ax] ≤ hi (Sutherland–Hodgman)
function clipSlab(poly,ax,lo,hi){const cut=(a,b,v)=>{const t=(v-a[ax])/((b[ax]-a[ax])||1e-12);return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};};
  const pass=(P0,inside,at)=>{const o=[];for(let i=0;i<P0.length;i++){const a=P0[i],b=P0[(i+1)%P0.length],ia=inside(a),ib=inside(b);if(ia)o.push(a);if(ia!==ib)o.push(cut(a,b,at));}return o;};
  let o=pass(poly,p=>p[ax]>=lo,lo);if(o.length<3)return [];o=pass(o,p=>p[ax]<=hi,hi);return o.length>=3?o:[];}
// fewer points on a closed outline: drop the ones within eps of the line through their neighbours (Ramer–Douglas–Peucker)
function simplifyLoop(pts,eps){const q=[];for(const p of pts){const l=q[q.length-1];if(!l||Math.hypot(p.x-l.x,p.y-l.y)>eps*.25)q.push(p);}
  while(q.length>3&&Math.hypot(q[0].x-q[q.length-1].x,q[0].y-q[q.length-1].y)<=eps*.25)q.pop();if(q.length<4)return q;
  const a=[...q,q[0]],keep=new Uint8Array(a.length);keep[0]=keep[a.length-1]=1;const st=[[0,a.length-1]];
  while(st.length){const [i0,i1]=st.pop(),A=a[i0],B=a[i1],dx=B.x-A.x,dy=B.y-A.y,L=Math.hypot(dx,dy);let md=-1,mi=-1;
    for(let i=i0+1;i<i1;i++){const d=L>1e-9?Math.abs((a[i].x-A.x)*dy-(a[i].y-A.y)*dx)/L:Math.hypot(a[i].x-A.x,a[i].y-A.y);if(d>md){md=d;mi=i;}}
    if(mi>=0&&md>eps){keep[mi]=1;st.push([i0,mi],[mi,i1]);}}
  return a.slice(0,-1).filter((_,i)=>keep[i]);}
function shapePieces(c,n,ang,base){const lt=localT(c),{w,h:hh}=shapeSize(c,lt),s=c.shape;
  const src=s.kind==='custom'?ptsAt(c,lt):shapeCurvePts(s,w,hh,Math.max(0,kfVal(c,'rad',lt)));if(!src||src.length<3){toast('This shape can’t be split');return null;}
  // the outline in px around the shape's centre, one loop per contour
  const loops=[...new Set(src.map(ctr))].map(k=>outlinePts(ctrPts(src,k)).map(p=>({x:p.x*w,y:p.y*hh}))).filter(l=>l.length>=3);
  const all=loops.flat(),[lo,hi]=projRange(all,ang),eps=Math.max(w,hh)*.0015;
  const T=transformAt(c,lt),a=T.rotation*Math.PI/180,k=T.scale/100,out=[];
  for(let i=0;i<n;i++){const l0=lo+(hi-lo)*i/n,l1=lo+(hi-lo)*(i+1)/n,pc=loops.map(L=>simplifyLoop(slabAt(L,ang,l0,l1),eps)).filter(L=>L.length>=3);if(!pc.length)continue;
    const fl=pc.flat(),X0=Math.min(...fl.map(p=>p.x)),X1=Math.max(...fl.map(p=>p.x)),Y0=Math.min(...fl.map(p=>p.y)),Y1=Math.max(...fl.map(p=>p.y));
    const pw=Math.max(1,X1-X0),ph=Math.max(1,Y1-Y0),cx=(X0+X1)/2,cy=(Y0+Y1)/2,ox=(cx*Math.cos(a)-cy*Math.sin(a))*k,oy=(cx*Math.sin(a)+cy*Math.cos(a))*k;
    const L=JSON.parse(JSON.stringify(base));L.slice=null;L.shape={...L.shape,kind:'custom',pts:pc.flatMap((lp,j)=>lp.map(p=>j?{x:(p.x-cx)/pw,y:(p.y-cy)/ph,c:j}:{x:(p.x-cx)/pw,y:(p.y-cy)/ph}))};
    L.p.bw=pw;L.p.bh=ph;L.kf.bw=L.kf.bw.map(f=>({t:f.t,v:f.v*pw/w}));L.kf.bh=L.kf.bh.map(f=>({t:f.t,v:f.v*ph/hh}));L.kf.pts=[];L.kf.rad=[];
    L.p.x+=ox;L.p.y+=oy;L.kf.x=L.kf.x.map(f=>({t:f.t,v:f.v+ox}));L.kf.y=L.kf.y.map(f=>({t:f.t,v:f.v+oy}));out.push(L);}
  if(out.length<2){toast('This shape can’t be split that way');return null;}return out;}
function kfTimes(c){const s=new Set();for(const p of PROPS)for(const k of c.kf[p]||[])s.add(+k.t.toFixed(3));return [...s].sort((a,b)=>a-b);}

/* =====================================================================
   UNDO
   ===================================================================== */
const UNDO=[],REDO=[];let editOpen=false;
const snapState=()=>JSON.stringify({w:S.w,h:S.h,bg:S.bg,fps:S.fps,tracks:S.tracks,clips:S.clips});
function checkpoint(){UNDO.push(snapState());if(UNDO.length>200)UNDO.shift();REDO.length=0;updUndoBtns();}
function touch(){if(!editOpen){checkpoint();editOpen=true;}}
window.addEventListener('pointerup',()=>setTimeout(()=>editOpen=false,0));
function restoreState(str){const o=JSON.parse(str);Object.assign(S,o);if(SEL&&!clipById(SEL.id))SEL=null;refreshAll();}
function undo(){if(!UNDO.length)return;REDO.push(snapState());restoreState(UNDO.pop());updUndoBtns();}
function redo(){if(!REDO.length)return;UNDO.push(snapState());restoreState(REDO.pop());updUndoBtns();}
function updUndoBtns(){$('#btnUndo').disabled=!UNDO.length;$('#btnRedo').disabled=!REDO.length;}
