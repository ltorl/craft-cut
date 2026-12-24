'use strict';
/* =====================================================================
   LIBRARY
   ===================================================================== */
function makeScene(kind,W,H){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
  if(kind==='A'){const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#081a3a');gr.addColorStop(1,'#1b7da0');g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='#eaf8ff';g.shadowColor='#bfe9ff';g.shadowBlur=H*.15;g.beginPath();g.arc(W*.72,H*.3,H*.12,0,7);g.fill();g.shadowBlur=0;
    for(let i=0;i<5;i++){g.fillStyle=`rgba(${30+i*18},${150+i*18},${200+i*8},${.35+i*.13})`;g.beginPath();const y0=H*(.52+i*.1);g.moveTo(0,H);for(let x=0;x<=W;x+=W/24)g.lineTo(x,y0+Math.sin(x/W*Math.PI*3+i)*H*.03);g.lineTo(W,H);g.fill();}}
  else{const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#5a2bd1');gr.addColorStop(.55,'#ff4f8b');gr.addColorStop(1,'#ffb24a');g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='#ffe9a8';g.shadowColor='#ffd27a';g.shadowBlur=H*.2;g.beginPath();g.arc(W*.36,H*.6,H*.2,0,7);g.fill();g.shadowBlur=0;
    const mt=(col,y,amp,ph)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=W/16)g.lineTo(x,y-Math.abs(Math.sin(x/W*Math.PI*2.2+ph))*amp);g.lineTo(W,H);g.fill();};
    mt('#7b2a74',H*.8,H*.3,.4);mt('#3d1450',H*.92,H*.28,1.6);}
  return c;}
const SA=makeScene('A',192,108),SB=makeScene('B',192,108);
function drawTransTile(cv,tr,p){const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);g.fillStyle='#000';g.fillRect(0,0,cv.width,cv.height);
  const W=cv.width,H=cv.height,a=W===192?SA:scratchScene('A',W,H),b=W===192?SB:scratchScene('B',W,H);
  const O=scratch('tileO',W,H);resetG(O.g);O.g.clearRect(0,0,W,H);tr.fn(O.g,a,b,E.inOut(p),W,H,{raw:p,seed:7,hasA:true});resetG(O.g);g.drawImage(O.cv,0,0);}
const _scn={};function scratchScene(k,W,H){const key=k+W+'x'+H;return _scn[key]||(_scn[key]=makeScene(k,W,H));}
function animTrans(cv,tr,always){const f=t=>{const ph=t%2;drawTransTile(cv,tr,clamp((ph-.35)/1.3,0,1));};if(always)anims.add({cv,t0:performance.now()/1000,fn:f});else f(.35+.5*1.3);return f;}
function drawFxPreview(cv,type,t,params,grp){const g=cv.getContext('2d'),W=cv.width,H=cv.height,d=EFFECTS[type];params=params||fxDefaults(type);resetG(g);g.clearRect(0,0,W,H);
  if(d.audio)return drawAfxPreview(cv,type,t,params);
  if(type==='jitter'){const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#1b1030');gr.addColorStop(1,'#3a1240');g.fillStyle=gr;g.fillRect(0,0,W,H);
    const fs=params.fonts,f=fs[Math.floor(t/Math.max(.03,params.interval||.1))%fs.length];g.fillStyle='#fff';g.font=`${H*.42}px "${f}"`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='#ff5ca8';g.shadowBlur=H*.1;g.fillText('JITTER',W/2,H/2);return;}
  const L=scratch('fxp',W,H);resetG(L.g);L.g.clearRect(0,0,W,H);const sc=scratchScene('B',W,H);
  if(d.filter)L.g.filter=d.filter(params,W,t);let ox=0,oy=0,rr=0;const px=grp?{t:t%.6,dur:.6,id:'preview',k:W/S.w,gi:Math.floor(t/.6),gn:99,fps:30}:{t:t%3,dur:3,id:'preview',k:W/S.w,fps:30};if(d.pre){const o=d.pre(params,W,H,rng(Math.floor(t*24)),px);ox=o.x;oy=o.y;rr=o.r;}
  L.g.translate(W/2+ox,H/2+oy);L.g.rotate(rr*Math.PI/180);L.g.scale(d.pre?1.05:1,d.pre?1.05:1);L.g.drawImage(sc,-W/2,-H/2);resetG(L.g);
  if(d.post)d.post(L.cv,L.g,W,H,params,t,rng(Math.floor(t*24)*977+3),px);resetG(L.g);g.fillStyle='#000';g.fillRect(0,0,W,H);g.drawImage(L.cv,0,0);}
function fmtDur(d){if(!isFinite(d))return '';const m=Math.floor(d/60),s=Math.floor(d%60);return `${m}:${pad2(s)}`;}
function renderBin(){const g=$('#mediaGrid');g.innerHTML='';
  const imp=h('button',{class:'tile import-tile',html:`<span class="it-ic">${icon('upload',15)}</span>Import media`,onclick:()=>$('#fileIn').click()});g.append(imp);
  g.append(h('button',{class:'tile import-tile gm-tile',title:'Add media from your global library',html:`<span class="it-ic">${icon('folder',15)}</span>Global media`,onclick:e=>openGlobalCard(e.currentTarget,false)}));
  for(const id of BIN){const s=SOURCES[id];if(!s)continue;
    const th=h('div',{class:'mt-thumb'+(s.kind==='audio'?' audio':''),style:s.thumb?`background-image:url('${s.thumb}')`:''});
    if(s.kind==='audio')th.innerHTML=icon('music',22);
    th.insertAdjacentHTML('beforeend',`<span class="mt-kind">${icon(TYPE_ICON[s.kind],11)}</span>${s.kind!=='image'?`<span class="mt-dur">${fmtDur(s.duration-(s.lo||0))}</span>`:''}`);
    const x=h('button',{class:'mt-x',title:'Remove from media',html:icon('x',12),onclick:e=>{e.stopPropagation();BIN.splice(BIN.indexOf(id),1);renderBin();}});
    const t=h('div',{class:'tile vis-tile media-tile',draggable:'true',title:`${s.name} — click to append to the timeline`},th,h('div',{class:'tn'},s.name),x);
    t.onclick=()=>{placeSource(id);toast(`Added “${s.name}” to the timeline`);};t.oncontextmenu=e=>{e.preventDefault();binMenu(e,s);};t.addEventListener('dragstart',e=>libDrag(e,{kind:'media',type:id}));g.append(t);}}
function buildLibrary(){
  renderBin();
}

/* hover-card pickers (blurred backdrop) */
function openPicker({title,cls,items,makeTile,onPick,extra}){
  const pk=$('#picker');pk.innerHTML='';const grid=h('div',{class:'pk-grid '+cls});const q=h('input',{class:'txt pk-search',placeholder:'Search…',spellcheck:'false'});
  const fill=()=>{grid.innerHTML='';const s=q.value.trim().toLowerCase();for(const it of items){if(s&&!it.label.toLowerCase().includes(s))continue;const t=makeTile(it);
    t.addEventListener('click',()=>{if(t.classList.contains('disabled'))return;closePicker();onPick(it);});grid.append(t);}
  if(extra)grid.append(...extra());fitFontNamesSoon();};
  q.addEventListener('input',fill);
  q.addEventListener('keydown',e=>{if(e.key==='Enter'){const f=grid.querySelector('.tile:not(.disabled)');if(f)f.click();}});
  pk.append(h('div',{class:'pk-card'},h('div',{class:'pk-head'},h('div',{class:'pk-title'},title),q,h('button',{class:'icon-btn',title:'Close (Esc)',html:icon('x',16),onclick:closePicker})),grid));
  fill();pk.classList.add('on');setTimeout(()=>q.focus(),30);
}
function closePicker(){const pk=$('#picker');pk.classList.remove('on');pk.innerHTML='';GM=null;}
$('#picker').addEventListener('pointerdown',e=>{if(e.target.id==='picker')closePicker();});
function pickFont(current,onPick,sample){sample=(sample||'').trim();if(sample.length>16)sample=sample.slice(0,15)+'…';
  openPicker({title:'Choose a font',cls:'fonts',items:FONTS.map(f=>({id:f,label:f})),
    makeTile:it=>{const own=CUSTOM_FONTS.has(it.id),t=h('button',{class:'tile pk-font'+(it.id===current?' on':'')},h('span',{class:'fs',style:`font-family:'${it.id}'`},sample||it.id),
        h('span',{class:'fc',html:esc(it.id)+(own?' · <span class="cf">Uploaded</span>':'')}));
      return t;},
    extra:()=>{const fin=h('input',{type:'file',accept:'.ttf,.otf,.woff,.woff2',multiple:true,hidden:true});
      const up=h('button',{class:'tile pk-font pk-upload',title:'Upload .ttf, .otf, .woff or .woff2 — it stays available in every project'},
        h('span',{class:'fs',html:icon('upload',22)+'Upload font'}),h('span',{class:'fc'},'TTF · OTF · WOFF · WOFF2'),fin);
      up.addEventListener('click',e=>{if(e.target!==fin)fin.click();});
      fin.onchange=async()=>{const files=[...fin.files];fin.value='';if(!files.length)return;up.classList.add('busy');
        const name=await uploadFonts(files);up.classList.remove('busy');if(!name)return;
        toast(files.length>1?`Added ${files.length} fonts`:`Added “${name}”`);closePicker();onPick(name);};
      return [up];},
    onPick:it=>onPick(it.id)});}
function pickEffect(c,G){if(!c){toast('Select a clip first');return;}const V=(G||[c]).filter(x=>x.type!=='audio'),multi=V.length>1;
  if(!V.length){toast('Effects apply to visual clips');return;}
  openPicker({title:multi?`Add effect to ${V.length} clips`:'Add effect',cls:'fx',items:FX_KEYS.map(k=>({id:k,label:EFFECTS[k].name})),
    makeTile:it=>{const d=EFFECTS[it.id],cv=h('canvas',{width:192,height:108}),dis=d.textOnly&&!V.some(x=>x.type==='text');
      const t=h('button',{class:'tile vis-tile'+(dis?' disabled':''),title:dis?'Text clips only':(d.desc||d.name),style:`--h:${d.hue}`},cv,h('div',{class:'tn'},d.name),h('span',{class:'fx-dot'}));
      const f=tt=>drawFxPreview(cv,it.id,tt,null,multi);f(.6);let a=null;t.addEventListener('mouseenter',()=>{a={cv,t0:performance.now()/1000,fn:f};anims.add(a);});t.addEventListener('mouseleave',()=>{anims.delete(a);f(.6);});return t;},
    onPick:it=>applyFx(it.id,c,multi?V:null)});}

function pickAudioEffect(c,G){const T=(G||[c]).filter(Boolean).filter(hasSound);if(!T.length){toast('Audio effects go on clips with sound');return;}
  openPicker({title:T.length>1?`Add audio effect to ${T.length} clips`:'Add audio effect',cls:'fx',items:AFX_KEYS.map(k=>({id:k,label:EFFECTS[k].name})),
    makeTile:it=>{const d=EFFECTS[it.id],cv=h('canvas',{width:192,height:108});
      const t=h('button',{class:'tile vis-tile',title:d.desc||d.name,style:`--h:${d.hue}`},cv,h('div',{class:'tn'},d.name),h('span',{class:'fx-dot'}));
      const f=tt=>drawAfxPreview(cv,it.id,tt);f(.6);let a=null;t.addEventListener('mouseenter',()=>{a={cv,t0:performance.now()/1000,fn:f};anims.add(a);});t.addEventListener('mouseleave',()=>{anims.delete(a);f(.6);});return t;},
    onPick:it=>applyFx(it.id,T[0],T.length>1?T:null)});}
/* TEXT PRESETS — a text clip's look saved by name (localStorage, so every project has them): its text settings (font, size,
   weight, letter width / height, justify, word highlight / appearing; not the words or their timing) and every look setting
   as it is at the playhead (fill, outline, spacing, shadows, glow, colours, stretch, turn, perspective, shift, warp, Mirror tile),
   keyframes left behind. Where it sits, its zoom, opacity and crop are not part of it. Loading one onto text clips replaces those settings and their keyframes. */
const TP_KEY='craftcut.textPresets',TP_SKIP=new Set(['x','y','scale','opacity','crL','crR','crT','crB','crBl']);
const TP_CLIP=['glow','shN','shLayers','shStep','shMode','shx'];
const tpList=()=>{const l=lsGet(TP_KEY,[]);return Array.isArray(l)?l:[];};
const tpClone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
function tpTake(c){const lt=localT(c),tx=tpClone(txAt(c,lt)),p={};delete tx.content;if(tx.hl)delete tx.hl.times;
  for(const k in c.p)if(!TP_SKIP.has(k)){const v=tpClone(kfVal(c,k,lt));if(v!==undefined)p[k]=v;}
  const o={tile:!!c.tile};for(const k of TP_CLIP)if(c[k]!==undefined)o[k]=tpClone(c[k]);
  return {text:tx,p,clip:o,sample:(c.text.content||'').split('\n')[0].trim().slice(0,18)||'Aa'};}
function tpApply(c,pr){const keep={content:c.text.content,times:c.text.hl&&c.text.hl.times};
  c.text={...JSON.parse(JSON.stringify(pr.text)),content:keep.content};if(c.text.hl&&keep.times)c.text.hl.times=keep.times;for(const k of TXP_K)c.kf[k]=[];
  for(const k in pr.p){c.p[k]=JSON.parse(JSON.stringify(pr.p[k]));c.kf[k]=[];}
  for(const k of TP_CLIP){if(pr.clip&&pr.clip[k]!==undefined)c[k]=JSON.parse(JSON.stringify(pr.clip[k]));else delete c[k];}
  if(pr.clip&&pr.clip.tile!==undefined)c.tile=pr.clip.tile;// Mirror tile (presets saved before it was kept leave it as it is)
  ensureFont(c.text.font);if(c.text.hl&&c.text.hl.font)ensureFont(c.text.hl.font);}
// saving asks for the name in the inspector itself (no browser pop-ups: they can be blocked); a name already used is replaced
function saveTextPreset(c,name){try{const l=tpList(),pr={id:uid('tp'),name,...tpTake(c)},i=l.findIndex(x=>x.name===name);
  if(i>=0){pr.id=l[i].id;l[i]=pr;}else l.unshift(pr);
  if(lsSet(TP_KEY,l)){toast(i>=0?`Replaced preset “${name}”`:`Saved preset “${name}”`);return true;}return false;}
  catch(e){console.error(e);toast('Couldn’t save the preset: '+e.message);return false;}}
function tpRow(c,G,multi){const row=h('div',{class:'btn-row tp-row'});
  const buttons=()=>{row.innerHTML='';row.classList.remove('naming');row.append(...(multi?[]:[mini('download','Save preset',naming)]),mini('folder','Load preset',()=>loadTextPreset(G)));};
  const naming=()=>{const def=(c.text.content||'').split('\n')[0].trim().slice(0,24)||'My preset';
    const inp=h('input',{class:'txt tp-name',value:def,spellcheck:'false',placeholder:'Preset name'});
    const ok=()=>{const n=inp.value.trim()||def;if(saveTextPreset(c,n))buttons();};
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();ok();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();buttons();}});
    row.innerHTML='';row.classList.add('naming');row.append(inp,mini('check','Save',ok),mini('x','Cancel',buttons));setTimeout(()=>{inp.focus();inp.select();},0);};
  buttons();return row;}
// a preset's tile picture: its sample words drawn with it, fitted to the tile (shadows and glow included)
function drawTpPreview(cv,pr){const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.fillStyle='#0d0d12';g.fillRect(0,0,W,H);
  const c=newClip('text',{track:'',start:0,dur:1,name:'',text:{...TEXT_DEF}});c.id='tp-preview';tpApply(c,pr);c.text.content=pr.sample||'Aa';c.fx=[];
  if(c.text.hl&&c.text.hl.on)c.text.hl.times=c.text.hl.mode==='appear'?textWords(c.text.content).map(()=>0):null;
  const b=elemBox(c,0);if(!b||!b.w)return;const k=Math.min(S.w*.8/b.w,S.h*.62/b.h);c.p.scale=100*k;
  const L=scratch('TPV',S.w,S.h);renderClipLayer(c,0,L.cv,1);delete boxes[c.id];
  const ah=S.w*H/W;g.drawImage(L.cv,0,(S.h-ah)/2,S.w,ah,0,0,W,H);}
function loadTextPreset(G){const T=G.filter(x=>x.type==='text');if(!T.length)return;
  const l=tpList();if(!l.length){toast('No presets yet: use Save preset first');return;}
  openPicker({title:T.length>1?`Load a preset onto ${T.length} text clips`:'Load a text preset',cls:'fx tp',items:l.map(x=>({id:x.id,label:x.name})),
    makeTile:it=>{const pr=l.find(x=>x.id===it.id),cv=h('canvas',{width:192,height:108});
      const del=h('span',{class:'tp-del',title:'Delete this preset',html:icon('x',12)});
      del.addEventListener('click',e=>{e.stopPropagation();lsSet(TP_KEY,tpList().filter(x=>x.id!==pr.id));t.remove();toast(`Deleted “${pr.name}”`);});
      const t=h('button',{class:'tile vis-tile',title:pr.name},cv,h('div',{class:'tn'},pr.name),del);
      try{drawTpPreview(cv,pr);}catch(e){}return t;},
    onPick:it=>{const pr=tpList().find(x=>x.id===it.id);if(!pr)return;checkpoint();for(const x of T)tpApply(x,pr);dirty=true;refreshAll();toast(`Loaded “${pr.name}”`);}});}
/* MOTION PRESETS — a clip's movement saved by name (localStorage, so every project has them), from the Transform tab of a text,
   video, image or shape clip: the keyframes of position, zoom, stretch and its focus, rotation and its centre, perspective, shift,
   warp and its centre, and the easing. A setting of those without keyframes goes in as a fixed value when it isn't at its default
   (a turning centre or a lean that the movement needs), but position and zoom only with keyframes: where the clip sits and how
   big it is stay the clip's own. Loading one replaces the keyframes and values it holds and leaves the rest as they are. Onto a
   clip of another length the keyframes can be scaled to the clip's length, looped, or played once (then held, or cut off). */
const MP_KEY='craftcut.motionPresets',MP_PROPS=['x','y','scale','stX','stY','sfX','sfY','rotation','rcX','rcY','pT','pB','pR','pL','sH','sV','warp','wcX','wcY'];
const MP_KFONLY=new Set(['x','y','scale']),MP_STRETCH=new Set(['stX','stY','sfX','sfY']),MP_EPS=1e-3;
const mpList=()=>{const l=lsGet(MP_KEY,[]);return Array.isArray(l)?l:[];};
const mpStretch=c=>isPic(c)||c.type==='text';// shapes don't stretch
const mpDef=k=>k==='stX'||k==='stY'||k==='scale'?100:0;
const mpSame=(a,b)=>Math.abs(a-b)<1e-4;
const mpSec=d=>(Math.round(d*100)/100)+'s';
function mpTake(c){const kf={},p={};
  for(const k of MP_PROPS){if(MP_STRETCH.has(k)&&!mpStretch(c))continue;const a=c.kf[k];
    if(a&&a.length)kf[k]=a.map(f=>({t:f.t,v:f.v}));
    else if(!MP_KFONLY.has(k)){const v=+kfVal(c,k,0);if(isFinite(v)&&Math.abs(v-mpDef(k))>1e-6)p[k]=v;}}
  return {dur:c.dur,ease:c.ease||'smooth',kf,p};}
/* a preset's keyframes (a, made on a clip D long) fitted to a clip dur long: 'scale' stretches the times, 'loop' repeats them every
   D, 'once' keeps them as they are. Past the clip's end they're cut, with a keyframe at the end holding where the movement was */
function mpFit(a,D,dur,mode,ease){a=[...a].sort((x,y)=>x.t-y.t);
  if(mode==='scale'||mpSame(D,dur)){const r=dur/Math.max(1e-6,D);return a.map(f=>({t:f.t*r,v:f.v}));}
  let src=a;
  if(mode==='loop'&&D>.01){src=[];const one=a.filter(f=>f.t<=D+1e-9);
    if(one.length){if(one[0].t>1e-9)one.unshift({t:0,v:one[0].v});if(one[one.length-1].t<D-1e-9)one.push({t:D,v:one[one.length-1].v});}// each round holds its ends
    for(let n=0;n*D<dur-1e-9;n++)for(const f of one){let t=f.t+n*D;const l=src[src.length-1];
      if(l&&t-l.t<MP_EPS){if(l.v===f.v)continue;t=l.t+MP_EPS;}// the end of one round and the start of the next: jump back
      src.push({t,v:f.v});}}
  const out=[];
  for(const f of src){if(f.t<=dur+1e-9){out.push({t:Math.min(f.t,dur),v:f.v});continue;}
    if(out.length&&out[out.length-1].t>=dur-1e-9)break;
    out.push({t:out.length?dur:0,v:out.length?kfVal({kf:{_:src},ease,p:{}},'_',dur):f.v});break;}
  return out;}
function mpApply(c,pr,mode){const ok=mpStretch(c);
  for(const k in pr.kf){if(MP_STRETCH.has(k)&&!ok)continue;c.kf[k]=mpFit(pr.kf[k],pr.dur,c.dur,mode,pr.ease);}
  for(const k in pr.p){if(MP_STRETCH.has(k)&&!ok)continue;c.p[k]=pr.p[k];c.kf[k]=[];}
  c.ease=pr.ease||'smooth';}
function saveMotionPreset(c,name){try{const m=mpTake(c);
  if(!Object.keys(m.kf).length){toast('Nothing moves yet: add keyframes on the Transform tab first');return false;}
  const l=mpList(),pr={id:uid('mp'),name,...m},i=l.findIndex(x=>x.name===name);
  if(i>=0){pr.id=l[i].id;l[i]=pr;}else l.unshift(pr);
  if(lsSet(MP_KEY,l)){toast(i>=0?`Replaced motion preset “${name}”`:`Saved motion preset “${name}”`);return true;}return false;}
  catch(e){console.error(e);toast('Couldn’t save the preset: '+e.message);return false;}}
/* the tile: a square doing the movement in a little frame (looping while the pointer is on it). Shapes don't stretch,
   so here stretch shows as the square's own width and height */
function mpPreviewClip(pr){const c=newClip('shape',{track:'',start:0,dur:pr.dur,name:'',shape:{kind:'rect',n:5,inner:.5,noFill:false,invert:false,pts:null}});
  c.id='mp-preview';const sz=S.h*.32;c.p.bw=c.p.bh=sz;c.p.rad=0;c.p.fill='#8f7cff';mpApply(c,pr,'once');
  for(const [s,b] of [['stX','bw'],['stY','bh']]){const a=pr.kf[s],v=pr.p[s];if(a)c.kf[b]=a.map(f=>({t:f.t,v:sz*f.v/100}));else if(v!=null)c.p[b]=sz*v/100;}
  return c;}
function drawMpPreview(cv,c,t){const g=cv.getContext('2d'),W=cv.width,H=cv.height;resetG(g);g.fillStyle='#0d0d12';g.fillRect(0,0,W,H);
  const L=scratch('MPV',S.w,S.h);renderClipLayer(c,clamp(t,0,c.dur),L.cv,1);delete boxes[c.id];
  const ah=S.w*H/W;g.drawImage(L.cv,0,(S.h-ah)/2,S.w,ah,0,0,W,H);
  const y0=H/2-S.h*W/S.w/2,fh=S.h*W/S.w;g.strokeStyle='rgba(255,255,255,.16)';g.lineWidth=1;g.strokeRect(.5,Math.max(.5,y0+.5),W-1,Math.min(H,fh)-1);}
function loadMotionPreset(G){const T=G.filter(x=>x.type!=='audio');if(!T.length)return;
  const l=mpList();if(!l.length){toast('No motion presets yet: use Save motion preset first');return;}
  openPicker({title:T.length>1?`Load a motion preset onto ${T.length} clips`:'Load a motion preset',cls:'fx tp mp',items:l.map(x=>({id:x.id,label:x.name})),
    makeTile:it=>{const pr=l.find(x=>x.id===it.id),cv=h('canvas',{width:192,height:108});
      const del=h('span',{class:'tp-del',title:'Delete this preset',html:icon('x',12)});
      del.addEventListener('click',e=>{e.stopPropagation();lsSet(MP_KEY,mpList().filter(x=>x.id!==pr.id));t.remove();toast(`Deleted “${pr.name}”`);});
      const t=h('button',{class:'tile vis-tile',title:`${pr.name} · ${mpSec(pr.dur)}`},cv,h('div',{class:'tn'},pr.name),del);
      try{const c=mpPreviewClip(pr),f=tt=>drawMpPreview(cv,c,tt%(pr.dur+.6));f(pr.dur/2);let a=null;
        t.addEventListener('mouseenter',()=>{a={cv,t0:performance.now()/1000,fn:f};anims.add(a);});
        t.addEventListener('mouseleave',()=>{anims.delete(a);f(pr.dur/2);});}catch(e){console.error(e);}
      return t;},
    onPick:it=>{const pr=mpList().find(x=>x.id===it.id);if(!pr)return;
      const go=mode=>{checkpoint();for(const x of T)mpApply(x,pr,mode);dirty=true;refreshAll();toast(`Loaded “${pr.name}”`);};
      if(T.every(x=>mpSame(x.dur,pr.dur)))go('scale');else askMotionFit(pr,T,go);}});}
/* the choice after picking a preset, when its length isn't the clip's */
let MP_ASK=null;
function askMotionFit(pr,T,go){const one=T.length===1,d=one?T[0].dur:null,short=T.every(x=>x.dur<pr.dur-1e-4),D=mpSec(pr.dur);
  MP_ASK=go;$('#mpTitle').textContent=`Keyframes for “${pr.name}”`;
  $('#mpSub').textContent=one?`The preset is ${D} long and this clip is ${mpSec(d)}.`:`The preset is ${D} long and the selected clips are other lengths.`;
  $('#mpScaleIc').innerHTML=icon('fit',18);$('#mpLoopIc').innerHTML=icon('loop',18);$('#mpOnceIc').innerHTML=icon('play',18);
  $('#mpScaleD').textContent=one?`Stretch or squeeze the movement to fill the clip’s ${mpSec(d)}.`:'Stretch or squeeze the movement to fill each clip.';
  $('#mpLoopD').textContent=short?`Repeat the ${D} movement until the clip ends. The clip is shorter, so it ends partway through.`:`Repeat the ${D} movement until the clip ends.`;
  $('#mpOnceD').textContent=short?`Play the ${D} movement from the start, cut off where the clip ends.`:`Play the ${D} movement once from the start, then hold the last position.`;
  $('#mpModal').classList.add('on');setTimeout(()=>$('#mpScale').focus(),30);}
function closeMp(){$('#mpModal').classList.remove('on');MP_ASK=null;}
for(const [id,mode] of [['mpScale','scale'],['mpLoop','loop'],['mpOnce','once']])$('#'+id).onclick=()=>{const go=MP_ASK;closeMp();if(go)go(mode);};
$('#mpCancel').onclick=closeMp;
$('#mpModal').addEventListener('pointerdown',e=>{if(e.target.id==='mpModal')closeMp();});
function mpRow(c,G,multi){const row=h('div',{class:'btn-row tp-row'});
  const buttons=()=>{row.innerHTML='';row.classList.remove('naming');row.append(...(multi?[]:[mini('download','Save motion preset',naming)]),mini('folder','Load motion preset',()=>loadMotionPreset(G)));};
  const naming=()=>{const def=((c.name||'').trim().slice(0,20)||'My')+' motion';
    const inp=h('input',{class:'txt tp-name',value:def,spellcheck:'false',placeholder:'Preset name'});
    const ok=()=>{const n=inp.value.trim()||def;if(saveMotionPreset(c,n))buttons();};
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();ok();}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();buttons();}});
    row.innerHTML='';row.classList.add('naming');row.append(inp,mini('check','Save',ok),mini('x','Cancel',buttons));setTimeout(()=>{inp.focus();inp.select();},0);};
  buttons();return row;}
/* right-click menu */
function openCtx(x,y,c){const m=$('#ctx');m.innerHTML='';const vis=c.type!=='audio';
  const item=(ic,label,fn,o={})=>{const b=h('button',{class:'ctx-i'+(o.danger?' danger':''),html:icon(ic,14)+`<span>${label}</span>`+(o.kbd?`<kbd>${o.kbd}</kbd>`:'')});b.disabled=!!o.dis;b.onclick=()=>{closeCtx();fn();};return b;};
  m.append(h('div',{class:'ctx-h'},c.name),
    ...(vis?[item('sparkle','Add effect…',()=>pickEffect(c)),
    item('wand',isJunction(c,'in')?'Transition from previous clip…':'Transition at start…',()=>pickTrans(c,'in')),
    item('wand',touching(c,neighbors(c).next)&&!ownOut(c)?'Transition into next clip…':'Transition at end…',()=>pickTrans(c,'out'))]
    :[item('xfade',xfPrev(c)&&isXf(c.tIn)?'Crossfade from previous clip':'Add crossfade from previous clip',()=>addXfade(c,'in'),{dis:!xfPrev(c)}),
      item('xfade',xfNext(c)&&isXf(xfNext(c).tIn)?'Crossfade into next clip':'Add crossfade into next clip',()=>addXfade(c,'out'),{dis:!xfNext(c)})]));
  if(!vis&&(isXf(c.tIn)||(xfNext(c)&&isXf(xfNext(c).tIn))))m.append(item('x','Remove crossfades',()=>{checkpoint();c.tIn=null;const n=xfNext(c);if(n)n.tIn=null;SEL={k:'clip',id:c.id};refreshAll();}));
  else if(vis&&(c.tIn||c.tOut))m.append(item('x','Remove transitions',()=>{checkpoint();c.tIn=null;c.tOut=null;SEL={k:'clip',id:c.id};refreshAll();}));
  if(hasSound(c))m.append(item('vol','Add audio effect…',()=>pickAudioEffect(c)));
  if(c.fx.length)m.append(item('x','Clear effects',()=>{checkpoint();c.fx=[];SEL={k:'clip',id:c.id};refreshAll();}));
  const lk=linkOf(c);if(lk)m.append(item('link','Unlink audio',()=>{checkpoint();delete c.link;delete lk.link;SEL={k:'clip',id:c.id};refreshAll();}));
  else if(c.type==='video'&&SOURCES[c.src]&&SOURCES[c.src].hasAudio)m.append(item('music','Detach audio',()=>{checkpoint();addLinkedAudio(c);SEL={k:'clip',id:c.id};refreshAll();}));
  if(canTranscribe(c))m.append(item('captions','Auto transcribe…',()=>openTranscribe(c)));
  if(isPic(c))m.append(item('target',c.matte?'Refine object…':'Separate object…',()=>startObjSelect(c,!!c.matte)));
  if(vis)m.append(item('type','Add text at playhead',()=>{addText({time:P.t});refreshAll();},{kbd:'T'}),item('shapes','Add shape at playhead…',()=>pickShape({time:P.t})));
  if(c.type==='shape')m.append(item('shapes','Change shape…',()=>pickShape({change:[c.id]})));
  {const ids=selIds(),cs=ids.length>1&&ids.includes(c.id)?ids.map(clipById).filter(Boolean):null,mg=mergeOf(c);
    if(cs&&!(mg&&mgWholeSel(c.merge)))m.append(item('merge','Group clips',doMerge,{dis:!mergeable(mergeSet(cs))}));
    if(mg)m.append(item('merge','Ungroup',()=>{checkpoint();unmerge(c.merge);refreshAll();}));}
  const it=selItems(),cnt=k=>it.filter(i=>i.k===k).length,many=it.length>1&&isSel({k:'clip',id:c.id}),lbl=many?' '+selDesc(cnt('clip'),cnt('fx'),cnt('trans')):'';
  m.append(h('div',{class:'ctx-sep'}),item('copy','Copy'+lbl,doCopy,{kbd:'⌘C'}),item('scissors','Cut'+lbl,doCut,{kbd:'⌘X'}),item('clipboard','Paste at playhead',()=>pasteAny(),{kbd:'⌘V'}),
    ...(vis?[item('image','Copy current frame',()=>copyFrame(c),{dis:!(P.t>=c.start&&P.t<c.start+c.dur)})]:[]),
    h('div',{class:'ctx-sep'}),item('scissors','Split at playhead',doSplit,{kbd:'S'}),item('copy','Duplicate'+(many?' '+selDesc(cnt('clip'),0,0):''),doDup,{kbd:'⌘D'}),
    ...(DUP_END.has(c.type)?[item('copy','Duplicate at last frame',()=>dupAtEnd(c))]:[]),
    item('trash','Delete'+lbl,()=>{if(!many)SEL={k:'clip',id:c.id};doDelete();},{kbd:'⌫',danger:true}));
  m.classList.add('on');const r=m.getBoundingClientRect();m.style.left=Math.min(x,window.innerWidth-r.width-8)+'px';m.style.top=Math.min(y,window.innerHeight-r.height-8)+'px';}
function openLaneCtx(x,y,trackId,time){const m=$('#ctx');m.innerHTML='';const tr=S.tracks.find(t=>t.id===trackId);
  const b=h('button',{class:'ctx-i',html:icon('type',14)+'<span>Add text here</span><kbd>T</kbd>'});b.onclick=()=>{closeCtx();addText({track:trackId,time});refreshAll();};
  const pb=h('button',{class:'ctx-i',html:icon('clipboard',14)+'<span>Paste here</span><kbd>⌘V</kbd>'});pb.onclick=()=>{closeCtx();pasteAny(time,trackId);};
  const sb=h('button',{class:'ctx-i',html:icon('shapes',14)+'<span>Add shape here…</span>'});sb.onclick=()=>{closeCtx();pickShape({track:trackId,time});};
  m.append(h('div',{class:'ctx-h'},tr?tr.name:'Track'));if(tr&&trackKind(tr)==='video')m.append(b,sb);m.append(pb);if(tr)m.append(h('div',{class:'ctx-sep'}),delTrackItem(tr));
  m.classList.add('on');const r=m.getBoundingClientRect();m.style.left=Math.min(x,window.innerWidth-r.width-8)+'px';m.style.top=Math.min(y,window.innerHeight-r.height-8)+'px';}
function closeCtx(){$('#ctx').classList.remove('on');}
window.addEventListener('pointerdown',e=>{if(!e.target.closest('#ctx'))closeCtx();},true);
function tlCtx(e){const ce=e.target.closest('.clip');
  if(!ce){const ln=e.target.closest('.lane');const tr=ln&&S.tracks.find(t=>t.id===ln.dataset.track);if(tr){e.preventDefault();openLaneCtx(e.clientX,e.clientY,tr.id,timeAtClientX(e.clientX));}else if(ln)e.preventDefault();return;}e.preventDefault();const c=clipById(ce.dataset.clip);if(!c)return;
  if(!selIds().includes(c.id))select({k:'clip',id:c.id});openCtx(e.clientX,e.clientY,c);}
// right-drag pans the timeline; a right-click without movement still opens the menu (deferred until release)
const RD={on:false,moved:false,justPanned:false,pending:null};
tlScroll.addEventListener('pointerdown',e=>{if(e.button!==2||e.target.closest('.track-head'))return;
  Object.assign(RD,{on:true,moved:false,pending:null,x0:e.clientX,y0:e.clientY,sl:tlScroll.scrollLeft,st:tlScroll.scrollTop});
  const mv=ev=>{const dx=ev.clientX-RD.x0,dy=ev.clientY-RD.y0;if(!RD.moved&&Math.hypot(dx,dy)>4){RD.moved=true;closeCtx();tlScroll.classList.add('panning');}
    if(RD.moved){tlScroll.scrollLeft=RD.sl-dx;tlScroll.scrollTop=RD.st-dy;}};
  const up=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);RD.on=false;tlScroll.classList.remove('panning');
    if(RD.moved){RD.justPanned=true;setTimeout(()=>RD.justPanned=false,300);}else if(RD.pending)RD.pending();RD.pending=null;};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});
/* right-click a track name: move the track up / down past its neighbour of the same kind (video stays above audio) */
function trackMoveTarget(tr,dir){const i=S.tracks.indexOf(tr),o=S.tracks[i+dir];return o&&trackKind(o)===trackKind(tr)?i+dir:-1;}
function moveTrack(tr,dir){const j=trackMoveTarget(tr,dir);if(j<0)return;checkpoint();const i=S.tracks.indexOf(tr);S.tracks.splice(i,1);S.tracks.splice(j,0,tr);dirty=true;refreshAll();}
/* Delete track (right-click a track): the track goes, with whatever is on it (linked audio elsewhere stays, unlinked); undoable */
function deleteTrack(tr){if(!tr||!S.tracks.includes(tr))return;if(S.tracks.filter(t=>trackKind(t)===trackKind(tr)).length<=1){toast(`Keep at least one ${trackKind(tr)} track`);return;}checkpoint();const on=S.clips.filter(c=>c.track===tr.id);
  deleteItems(on.map(c=>({k:'clip',id:c.id})),false);S.tracks=S.tracks.filter(t=>t!==tr);
  if(SEL&&!clipById(SEL.id))SEL=null;refreshAll();toast(`Deleted “${tr.name}”`+(on.length?` and ${on.length} clip${on.length>1?'s':''} on it`:''));}
function delTrackItem(tr){const n=S.clips.filter(c=>c.track===tr.id).length,b=h('button',{class:'ctx-i danger',html:icon('trash',14)+`<span>Delete track${n?` (${n} clip${n>1?'s':''})`:''}</span>`});
  b.disabled=S.tracks.filter(t=>trackKind(t)===trackKind(tr)).length<=1;b.onclick=()=>{closeCtx();deleteTrack(tr);};return b;}
function trackCtx(e,tr){const mn=$('#ctx');mn.innerHTML='';
  const it=(ic,l,dir)=>{const b=h('button',{class:'ctx-i',html:icon(ic,14)+`<span>${l}</span>`});b.disabled=trackMoveTarget(tr,dir)<0;b.onclick=()=>{closeCtx();moveTrack(tr,dir);};return b;};
  mn.append(h('div',{class:'ctx-h'},tr.name),it('arrUp','Move up',-1),it('arrDown','Move down',1));mn.append(h('div',{class:'ctx-sep'}),delTrackItem(tr));
  mn.classList.add('on');const r=mn.getBoundingClientRect();mn.style.left=Math.min(e.clientX,innerWidth-r.width-8)+'px';mn.style.top=Math.min(e.clientY,innerHeight-r.height-8)+'px';}
tlContent.addEventListener('contextmenu',e=>{const th=e.target.closest('.track-head');if(th){e.preventDefault();const tr=S.tracks.find(x=>x.id===th.dataset.track);if(tr)trackCtx(e,tr);return;}e.preventDefault();
  if(RD.on){const x={clientX:e.clientX,clientY:e.clientY,target:e.target,preventDefault(){}};RD.pending=()=>tlCtx(x);return;}
  if(RD.justPanned)return;tlCtx(e);});
ovl.addEventListener('contextmenu',e=>{e.preventDefault();if(DRAW.on||OBJ.on)return;const c=topHit(ptProj(e));if(!c)return;if(!selIds().includes(c.id))select({k:'clip',id:c.id});openCtx(e.clientX,e.clientY,c);});

/* drag & drop */
let DRAG_KIND=null;window.addEventListener('dragend',()=>{DRAG_KIND=null;});
function libDrag(e,d){DRAG_KIND=d.kind;e.dataTransfer.setData('text/x-craftcut',JSON.stringify(d));e.dataTransfer.effectAllowed='copy';}
const hasType=(e,t)=>e.dataTransfer&&[...e.dataTransfer.types].includes(t);
let dropHi=null;
window.addEventListener('dragover',e=>{const files=hasType(e,'Files'),lib=hasType(e,'text/x-craftcut');if(!files&&!lib)return;e.preventDefault();e.dataTransfer.dropEffect='copy';
  if(files)$('#dropVeil').classList.add('on');const ce=e.target.closest&&e.target.closest('.clip');if(ce!==dropHi){if(dropHi)dropHi.classList.remove('drop-on','drop-in','drop-out');dropHi=ce;if(ce&&DRAG_KIND!=='trans')ce.classList.add('drop-on');}
  if(ce&&DRAG_KIND==='trans'){const r=ce.getBoundingClientRect(),l=e.clientX<r.left+r.width/2;ce.classList.toggle('drop-in',l);ce.classList.toggle('drop-out',!l);}});
window.addEventListener('dragleave',e=>{if(!e.relatedTarget){$('#dropVeil').classList.remove('on');if(dropHi)dropHi.classList.remove('drop-on','drop-in','drop-out');dropHi=null;}});
window.addEventListener('drop',e=>{e.preventDefault();$('#dropVeil').classList.remove('on');if(dropHi)dropHi.classList.remove('drop-on','drop-in','drop-out');dropHi=null;
  const lane=e.target.closest&&e.target.closest('.lane'),clipEl=e.target.closest&&e.target.closest('.clip'),onStage=e.target.closest&&e.target.closest('.stage');
  if(e.dataTransfer.files&&e.dataTransfer.files.length){importFiles(e.dataTransfer.files,lane?lane.dataset.track:null,lane?timeAtClientX(e.clientX):null);return;}
  let d;try{d=JSON.parse(e.dataTransfer.getData('text/x-craftcut'));}catch(err){return;}if(!d)return;
  const clip=clipEl?clipById(clipEl.dataset.clip):null;
  if(d.kind==='media'){if(lane)placeSource(d.type,lane.dataset.track,timeAtClientX(e.clientX));else placeSource(d.type);}
  else{let target=clip;if(!target&&onStage){const c=selClip();target=visibleNow(c)?c:topHit(ptProj(e))||c;}if(!target&&!clip&&lane){toast('Drop it onto a clip');return;}
    if(d.kind==='trans'){let side=target&&target.tIn?'out':'in';if(clipEl&&clip){const r=clipEl.getBoundingClientRect();side=e.clientX<r.left+r.width/2?'in':'out';}applyTrans(d.type,target,side);}else{const it=selItems(),G=it.length>1&&it.every(i=>i.k==='clip')&&it.some(i=>i.id===(target&&target.id))?it.map(i=>clipById(i.id)):null;applyFx(d.type,target,G);}}
});
