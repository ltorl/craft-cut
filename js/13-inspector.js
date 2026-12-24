'use strict';
/* =====================================================================
   INSPECTOR
   ===================================================================== */
let inspSync=[];
function syncInspector(){for(const f of inspSync)f();}
/* rn: when given, the title is the selected thing's name and a click on it turns it into a box to rename it
   (Enter or clicking away keeps the new name, Esc puts the old one back; empty keeps the old one) */
let HEAD_RN=null,SH_TAB=1;
function setHead(kicker,title,col,ic,rn){$('#inspKicker').textContent=kicker;const t=$('#inspTitle');t.textContent=title;HEAD_RN=rn||null;
  t.classList.toggle('rn',!!rn);t.title=rn?'Click to rename':'';const b=$('#inspBadge');b.style.background=col;b.style.color='';b.innerHTML=icon(ic,16,2.2);}
$('#inspTitle').addEventListener('click',()=>{const t=$('#inspTitle'),rn=HEAD_RN;if(!rn||t.querySelector('input'))return;
  const old=t.textContent,inp=h('input',{class:'insp-title-in',value:old,spellcheck:'false'});t.textContent='';t.append(inp);t.classList.add('editing');inp.focus();inp.select();
  let done=false;const fin=ok=>{if(done)return;done=true;t.classList.remove('editing');const v=inp.value.trim();
    if(ok&&v&&v!==old&&HEAD_RN===rn){checkpoint();rn(v);dirty=true;renderTimeline();buildInspector();}else t.textContent=old;};
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();fin(true);}else if(e.key==='Escape'){e.preventDefault();fin(false);}});
  inp.addEventListener('blur',()=>fin(true));});
function card(title,ic,...kids){return h('section',{class:'card'},h('header',{class:'card-h',html:icon(ic,13,2.2)+`<span>${title}</span>`}),h('div',{class:'card-b'},...kids));}
function fmtNum(v,step){const d=step>=1?0:step>=.1?1:2;return (+v).toFixed(d);}
/* one track, two handles: a low and a high end (o.get → [lo, hi], o.set(lo, hi)). Dragging the track picks the nearer handle;
   dragging the label moves the whole range. With o.kf {c, props}, one ◆ keyframes both ends together. */
function rangeSlider(label,o){
  const step=o.step||1,lab=h('label',{title:'Drag to move the whole range'},label),nLo=h('input',{type:'number',step,class:'num rs-n'}),nHi=h('input',{type:'number',step,class:'num rs-n'});
  const fill=h('div',{class:'rs-fill'}),tLo=h('div',{class:'rs-th'}),tHi=h('div',{class:'rs-th'}),track=h('div',{class:'rs'},fill,tLo,tHi);
  // no ends, like the other sliders: W is the part of the scale shown; holding a handle past an end slides it
  const L=o.lim||infLim(o.min,o.max,o.unit),W={lo:o.min,hi:o.max},SP=o.max-o.min;
  const snap=v=>fixN(clamp(Math.round(v/step)*step,L[0],L[1])),pct=v=>clamp((v-W.lo)/(W.hi-W.lo),0,1)*100;
  const fitW=(a,b)=>{if(b>W.hi){W.hi=Math.ceil(b/step)*step;W.lo=Math.max(L[0],Math.min(a,W.hi-SP));}if(a<W.lo){W.lo=Math.floor(a/step)*step;W.hi=Math.min(L[1],Math.max(b,W.lo+SP));}};
  const kfg=o.kf?kfGroupMulti(o.kf.c,o.kf.props):null;
  const rb=o.def==null?null:resetBtn(o.def,()=>o.get(),([a,b])=>{checkpoint();W.lo=o.min;W.hi=o.max;o.set(a,b);dirty=true;if(o.after)o.after();upd();syncInspector();},step,o.unit||'');
  const apply=(a,b)=>{touch();a=snap(a);b=snap(b);if(a>b)[a,b]=[b,a];o.set(a,b);dirty=true;if(o.after)o.after();};
  const upd=()=>{const [a,b]=o.get();fitW(a,b);tLo.style.left=pct(a)+'%';tHi.style.left=pct(b)+'%';fill.style.left=pct(a)+'%';fill.style.width=(pct(b)-pct(a))+'%';
    if(document.activeElement!==nLo)nLo.value=fmtNum(a,step);if(document.activeElement!==nHi)nHi.value=fmtNum(b,step);if(kfg)kfg.refresh();if(rb)rb.upd();};
  track.addEventListener('pointerdown',ev=>{ev.preventDefault();const R=track.getBoundingClientRect(),val=cx=>W.lo+clamp((cx-R.left)/R.width,0,1)*(W.hi-W.lo);
    const [a,b]=o.get(),v=val(ev.clientX);let hi=Math.abs(v-b)<Math.abs(v-a)||(a===b&&v>b);// the nearer handle (both on one spot: the side it's dragged to)
    const th=hi?tHi:tLo;th.classList.add('on');let px=ev.clientX,ext=0,base=0,side=0;
    // past an end the handle follows the pointer (further out goes on, back comes back, holding still holds) and the scale
    // slides with it — never so far that the other handle drops off it
    const push=x=>{const p0=px;px=x;if(x===p0)return;const sc=SP/Math.max(20,R.width);
      if(side>=0){const d=Math.max(x,R.right)-Math.max(p0,R.right);if(d){if(!side&&d>0){side=1;base=W.hi;ext=0;}if(side===1)ext=Math.max(0,ext+d);}}
      if(side<=0){const d=Math.min(x,R.left)-Math.min(p0,R.left);if(d){if(!side&&d<0){side=-1;base=W.lo;ext=0;}if(side===-1)ext=Math.max(0,ext-d);}}
      if(!side)return;const [a2,b2]=o.get(),oth=side>0?Math.min(a2,b2):Math.max(a2,b2),m=Math.round(ext*sc/step)*step;
      if(side>0){W.hi=fixN(Math.min(L[1],base+m));W.lo=Math.max(L[0],Math.min(oth,W.hi-SP));}else{W.lo=fixN(Math.max(L[0],base-m));W.hi=Math.min(L[1],Math.max(oth,W.lo+SP));}
      if(!ext)side=0;};
    const mv=e2=>{if(e2){push(e2.clientX);}const [a2,b2]=o.get(),w=snap(val(px));if(hi){if(w<a2){hi=false;apply(w,a2);}else apply(a2,w);}else{if(w>b2){hi=true;apply(b2,w);}else apply(w,b2);}upd();};
    mv();const up=()=>{th.classList.remove('on');editOpen=false;window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);};
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});
  lab.addEventListener('pointerdown',ev=>{ev.preventDefault();const x0=ev.clientX,[a0,b0]=o.get(),span=o.max-o.min;
    const mv=e2=>{let d=(e2.clientX-x0)*span/320;d=clamp(d,L[0]-a0,L[1]-b0);apply(a0+d,b0+d);upd();};
    const up=()=>{editOpen=false;window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});
  for(const [n,isHi] of [[nLo,false],[nHi,true]]){
    n.addEventListener('input',()=>{if(n.value===''||isNaN(+n.value))return;const [a,b]=o.get(),v=+n.value;isHi?apply(a,Math.max(a,v)):apply(Math.min(v,b),b);upd();});
    n.addEventListener('change',()=>{editOpen=false;upd();});}
  inspSync.push(()=>upd());upd();
  return h('div',{class:'field'},h('div',{class:'f-top'},lab,rb&&rb.el,h('div',{class:'f-num'},nLo),h('span',{class:'rs-dash'},'–'),h('div',{class:'f-num'},nHi,o.unit?h('span',{class:'unit'},o.unit):null),kfg&&kfg.el),track);
}
/* ‹ ◆ › for several props at once (a range's two ends): the ◆ sets / removes a keyframe on all of them at the playhead */
function kfGroupMulti(c,props){const btn=h('button',{class:'kf-btn',title:'Add / remove keyframe at playhead',html:icon('diamond',11,2.4)});
  const at=(p,lt)=>c.kf[p].findIndex(k=>Math.abs(k.t-lt)<KF_EPS);
  btn.onclick=()=>{checkpoint();props.forEach(p=>kfOwn(c,p));const lt=localT(c),on=props.some(p=>at(p,lt)>=0);
    for(const p of props){const arr=c.kf[p],v=kfVal(c,p,lt),i=at(p,lt);if(on){if(i>=0){arr.splice(i,1);if(!arr.length)c.p[p]=v;}}else upsertKf(arr,lt,v);}
    dirty=true;renderTimeline();syncInspector();};
  const times=()=>[...new Set(props.flatMap(p=>c.kf[p].map(k=>k.t)))].sort((a,b)=>a-b);
  const nav=dir=>{const lt=localT(c),ts=times(),t=dir<0?[...ts].reverse().find(t=>t<lt-KF_EPS):ts.find(t=>t>lt+KF_EPS);if(t!=null){if(P.playing)pause();seek(c.start+t,true);}};
  const el=h('div',{class:'kf-grp'},h('button',{class:'kf-nav',title:'Previous keyframe',html:icon('stepBack',11,2.6),onclick:()=>nav(-1)}),btn,h('button',{class:'kf-nav',title:'Next keyframe',html:icon('stepFwd',11,2.6),onclick:()=>nav(1)}));
  const refresh=()=>{const lt=localT(c),on=props.some(p=>at(p,lt)>=0),has=props.some(p=>c.kf[p].length);btn.className='kf-btn'+(on?' on':has?' has':'');};
  return {el,refresh};}
/* ↺ next to a slider's number box: back to the default value. Dimmed while the value is already the default. */
let PDEF=null;
const propDef=prop=>{if(!PDEF)PDEF=newClip('video').p;const v=PDEF[prop];return typeof v==='number'?v:null;};// a clip property's starting value
function resetBtn(def,get,reset,step=.01,unit=''){const b=h('button',{class:'f-reset',type:'button',html:icon('reset',12,2.4)});
  const dv=()=>typeof def==='function'?def():def,same=(a,c)=>Array.isArray(c)?c.every((x,i)=>Math.abs(x-a[i])<1e-9):Math.abs(a-c)<1e-9;
  const show=v=>Array.isArray(v)?v.map(x=>fmtNum(x,step)).join('–'):fmtNum(v,step);
  b.onclick=e=>{e.stopPropagation();const d=dv();if(d==null)return;reset(Array.isArray(d)?[...d]:d);};
  const upd=()=>{const d=dv();if(d==null){b.style.visibility='hidden';return;}b.style.visibility='';const at=same(get(),d);b.disabled=at;b.title=at?'At its default':`Reset to ${show(d)}${unit}`;};
  return {el:b,upd};}
/* sliders have no end: drag the thumb past either end and the value keeps going as far as the pointer goes past it, the
   slider's range sliding along (at the slider's own scale; holding still holds the value). A setting that can't go further
   stops it (hard limits: nothing below 0 for a setting that starts at 0, nothing past 100% for an amount out of 100%, nothing
   past the top for an angle 0…359°). The range also slides to take in a value typed or keyframed outside it; the reset
   button puts the range back as well. */
function infLim(min,max,unit){return [min>=0?min:-Infinity,(unit==='%'&&min>=0&&max<=100)||(unit==='°'&&min>=0&&max<=360)?max:Infinity];}
const fixN=x=>+(+x).toFixed(6);
/* r: an <input type=range>; lim [floor, ceil] in the slider's own units. Returns {fit(v), pct(v), reset(), lim} */
function infRange(r,lim){const [floor,ceil]=lim||infLim(+r.min,+r.max,''),st=()=>+r.step||1,R0=[+r.min,+r.max];
  const win=(lo,hi)=>{r.min=fixN(lo);r.max=fixN(hi);};
  const fit=v=>{v=+v;let lo=+r.min,hi=+r.max;const sp=hi-lo,s=st();if(!(sp>0)||!isFinite(v))return;
    if(v>hi+1e-9){hi=Math.ceil(v/s-1e-9)*s;lo=Math.max(floor,hi-sp);if(hi-lo<sp)hi=lo+sp;}else if(v<lo-1e-9){lo=Math.floor(v/s+1e-9)*s;hi=Math.min(ceil,lo+sp);if(hi-lo<sp)lo=hi-sp;}else return;
    win(lo,hi);r.value=v;};
  const pct=v=>clamp((v-r.min)/(r.max-r.min)*100,0,100);
  const reset=()=>win(R0[0],R0[1]);
  /* past an end the value follows the pointer, at the slider's scale: further out goes on, back toward the slider comes back
     (to where it was when the pointer went past the end), holding still holds. ext: how far past the end the pointer is (px) */
  let px=0,ext=0,base=0,side=0,cap=Infinity,pushed=false;
  const push=x=>{const rc=r.getBoundingClientRect(),th=7,s=st(),p0=px;px=x;if(!rc.width||x===p0)return;
    const eR=rc.right-th,eL=rc.left+th,sc=(+r.max-+r.min)/Math.max(20,rc.width-2*th);
    if(side>=0){const d=Math.max(x,eR)-Math.max(p0,eR);if(d){if(!side&&d>0){side=1;base=+r.max;ext=0;cap=Infinity;}if(side===1)ext=Math.max(0,Math.min(cap,ext+d));}}
    if(side<=0){const d=Math.min(x,eL)-Math.min(p0,eL);if(d){if(!side&&d<0){side=-1;base=+r.min;ext=0;cap=Infinity;}if(side===-1)ext=Math.max(0,Math.min(cap,ext-d));}}
    if(!side)return;const sp=+r.max-+r.min,lo0=+r.min,hi0=+r.max,mv=Math.round(ext*sc/s)*s;
    const nv=fixN(side>0?clamp(base+mv,floor,ceil):clamp(base-mv,floor,ceil));
    if(side>0){const lo=Math.max(floor,nv-sp);win(lo,Math.max(nv,lo+sp));}else{const hi=Math.min(ceil,nv+sp);win(Math.min(nv,hi-sp),hi);}
    if(!ext)side=0;
    if(Math.abs(+r.value-nv)<s/2&&lo0===+r.min&&hi0===+r.max)return;
    r.value=nv;pushed=true;r.dispatchEvent(new Event('input',{bubbles:true}));
    // the setting wouldn't go there (it has its own limit): back to where it is, and the pointer can't push past that
    if(Math.abs(+r.value-nv)>s/2){const got=+r.value;win(lo0,hi0);fit(got);r.value=got;cap=Math.max(0,ext-Math.abs(nv-got)/sc);ext=cap;}};
  r.addEventListener('pointerdown',e=>{px=e.clientX;ext=0;side=0;cap=Infinity;pushed=false;
    const mv=e2=>push(e2.clientX),up=()=>{window.removeEventListener('pointermove',mv,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',up,true);
      if(pushed)r.dispatchEvent(new Event('change',{bubbles:true}));};
    window.addEventListener('pointermove',mv,true);window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);});
  // the arrow keys go past the ends too
  r.addEventListener('keydown',e=>{const s=st(),v=+r.value,up=e.key==='ArrowRight'||e.key==='ArrowUp',dn=e.key==='ArrowLeft'||e.key==='ArrowDown';
    if((up&&v>=+r.max-s/2&&v<ceil)||(dn&&v<=+r.min+s/2&&v>floor)){e.preventDefault();const nv=fixN(clamp(v+(up?s:-s),floor,ceil));fit(nv);r.value=nv;r.dispatchEvent(new Event('input',{bubbles:true}));r.dispatchEvent(new Event('change',{bubbles:true}));}});
  return {fit,pct,reset,lim:[floor,ceil]};}
function slider(label,o){
  const step=o.step||1,rng_=h('input',{type:'range',min:o.min,max:o.max,step}),inf=infRange(rng_,o.lim||infLim(o.min,o.max,o.unit)),num=h('input',{type:'number',step,class:'num'}),lab=h('label',{title:'Drag to scrub'},label);
  const apply=v=>{touch();o.set(+v);dirty=true;if(o.after)o.after();};
  const kfg=o.kf?kfGroup(o.kf.c,o.kf.prop):null;
  const def=o.def!==undefined?o.def:o.kf?propDef(o.kf.prop):null;
  const rb=def==null?null:resetBtn(def,()=>+o.get(),v=>{checkpoint();inf.reset();o.set(v);dirty=true;if(o.after)o.after();upd();syncInspector();},step,o.unit||'');
  const upd=(skipNum)=>{const v=o.get();inf.fit(v);rng_.value=v;if(!skipNum&&document.activeElement!==num)num.value=fmtNum(v,step);rng_.style.setProperty('--pct',inf.pct(v)+'%');
    if(kfg)kfg.refresh();if(rb)rb.upd();};
  // o.snap: values a drag sticks to when it comes near (within 2.5% of the slider; hold Alt to move freely). Typing is exact.
  let alt=false;const near=v=>{if(!o.snap||alt)return v;const r=(o.max-o.min)*.025;for(const p of (typeof o.snap==='function'?o.snap():o.snap))if(Math.abs(v-p)<=r)return p;return v;};
  rng_.addEventListener('pointerdown',e=>{alt=e.altKey;});rng_.addEventListener('pointermove',e=>{alt=e.altKey;});
  rng_.addEventListener('input',()=>{const v=near(+rng_.value);apply(v);upd();});
  num.addEventListener('input',()=>{if(num.value!==''&&!isNaN(+num.value)){apply(num.value);upd(true);}});
  num.addEventListener('change',()=>{editOpen=false;upd();});
  lab.addEventListener('pointerdown',ev=>{ev.preventDefault();const x0=ev.clientX,v0=+o.get(),span=o.max-o.min;
    const mv=e2=>{alt=e2.altKey;const v=clamp(v0+(e2.clientX-x0)*span/320,inf.lim[0],inf.lim[1]);apply(near(fixN(Math.round(v/step)*step)));upd();};
    const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});
  inspSync.push(()=>upd());upd();
  return h('div',{class:'field'},h('div',{class:'f-top'},lab,rb&&rb.el,h('div',{class:'f-num'},num,o.unit?h('span',{class:'unit'},o.unit):null),kfg&&kfg.el),rng_);
}
/* ‹ ◆ › controls for a keyframable property: toggle a keyframe at the playhead, jump to the previous / next one */
function kfGroup(c,prop){const btn=h('button',{class:'kf-btn',title:'Add / remove keyframe at playhead',html:icon('diamond',11,2.4)});
  btn.onclick=()=>{checkpoint();kfOwn(c,prop);const lt=localT(c),arr=c.kf[prop]||(c.kf[prop]=[]),i=arr.findIndex(k=>Math.abs(k.t-lt)<KF_EPS);
    if(i>=0){const v=kfVal(c,prop,lt);arr.splice(i,1);if(!arr.length)setBase(c,prop,v);}else upsertKf(arr,lt,kfVal(c,prop,lt));dirty=true;renderTimeline();syncInspector();};
  const nav=dir=>{const lt=localT(c),arr=c.kf[prop]||[];const k=dir<0?[...arr].reverse().find(k=>k.t<lt-KF_EPS):arr.find(k=>k.t>lt+KF_EPS);if(k){if(P.playing)pause();seek(c.start+k.t,true);}};
  const el=h('div',{class:'kf-grp'},h('button',{class:'kf-nav',title:'Previous keyframe',html:icon('stepBack',11,2.6),onclick:()=>nav(-1)}),btn,h('button',{class:'kf-nav',title:'Next keyframe',html:icon('stepFwd',11,2.6),onclick:()=>nav(1)}));
  const refresh=()=>{const arr=c.kf[prop]||[],lt=localT(c),on=arr.some(k=>Math.abs(k.t-lt)<KF_EPS);btn.className='kf-btn'+(on?' on':arr.length?' has':'');};
  return {el,refresh};}
/* ‹ ◆ › for a shape's points (next to Edit points): keyframing them makes the shape morph between keyframes. On a
   preset shape the ◆ turns it into points first */
function ptsKfGroup(c){const btn=h('button',{class:'kf-btn',title:'Add / remove a keyframe of the points at the playhead',html:icon('diamond',11,2.4)});
  btn.onclick=()=>{const lt=localT(c);if(c.shape.kind!=='custom')convertToCustom(c);else checkpoint();if(!c.kf.pts)c.kf.pts=[];
    const a=c.kf.pts,i=a.findIndex(k=>Math.abs(k.t-lt)<KF_EPS);
    if(i>=0){const v=kfVal(c,'pts',lt);a.splice(i,1);if(!a.length)c.shape.pts=clonePts(v);}else upsertKf(a,lt,clonePts(ptsAt(c,lt)));
    dirty=true;renderTimeline();buildInspector();};
  const nav=dir=>{const lt=localT(c),arr=c.kf.pts||[];const k=dir<0?[...arr].reverse().find(k=>k.t<lt-KF_EPS):arr.find(k=>k.t>lt+KF_EPS);if(k){if(P.playing)pause();seek(c.start+k.t,true);}};
  const el=h('div',{class:'kf-grp pts-kf'},h('button',{class:'kf-nav',title:'Previous keyframe',html:icon('stepBack',11,2.6),onclick:()=>nav(-1)}),btn,h('button',{class:'kf-nav',title:'Next keyframe',html:icon('stepFwd',11,2.6),onclick:()=>nav(1)}));
  const refresh=()=>{const arr=c.kf.pts||[],lt=localT(c),on=arr.some(k=>Math.abs(k.t-lt)<KF_EPS);btn.className='kf-btn'+(on?' on':arr.length?' has':'');};
  inspSync.push(refresh);refresh();return el;}
/* colour swatch; with kf={c,prop} it gets ‹ ◆ › keyframe controls and follows the playhead */
/* colour row: a swatch that opens the colour picker card (o.grad: the card also has a Gradient tab) */
function colorRow(label,get,set,kf,o={}){const sw=h('button',{class:'cswatch',title:label},h('i'));const kfg=kf?kfGroup(kf.c,kf.prop):null;
  const paint=()=>{sw.firstChild.style.background=paintBg(get());};
  sw.onclick=()=>openColorPop(sw,{get,grad:!!o.grad,set:v=>{touch();set(v);dirty=true;paint();if(kfg){kfg.refresh();renderTimelineSoon();}}});
  const upd=()=>{paint();if(kfg)kfg.refresh();};inspSync.push(upd);upd();
  return h('div',{class:'field row'},h('label',{},label),kfg?h('div',{class:'kf-color'},sw,kfg.el):sw);}
function hexToHsv(hex){const n=hexParts(hex).n,r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255,mx=Math.max(r,g,b),d=mx-Math.min(r,g,b);let hh=0;
  if(d){hh=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;hh*=60;if(hh<0)hh+=360;}return {h:hh,s:mx?d/mx:0,v:mx};}
function hsvToHex({h:hh,s,v}){const f=n=>{const k=(n+hh/60)%6;return v-v*s*Math.max(0,Math.min(k,4-k,1));};return '#'+[f(5),f(3),f(1)].map(x=>Math.round(clamp(x,0,1)*255).toString(16).padStart(2,'0')).join('');}
let CPOP=null;
function closeColorPop(){if(!CPOP)return;CPOP.el.remove();CPOP=null;editOpen=false;}
/* the colour picker card, next to its swatch. o.get() / o.set(v) read and write the paint; with o.grad there's a Gradient tab:
   two ends (pick one to edit it), a swap button and a direction dropdown */
function openColorPop(anchor,o){if(CPOP&&CPOP.anchor===anchor){closeColorPop();return;}closeColorPop();
  const P0=parsePaint(o.get());let mode=o.grad&&P0.grad?'grad':'solid',stop='a',dir=P0.dir;
  const cols={a:P0.a,b:P0.grad?P0.b:(P0.a.toLowerCase()==='#ffffff'?'#000000':'#ffffff')};let hsv=hexToHsv(cols.a);
  const ed=()=>mode==='grad'?stop:'a',val=()=>mode==='grad'?gradStr(dir,cols.a,cols.b):cols.a;
  const commit=()=>{o.set(val());ui();};
  // hex: '#rrggbb' keeps the end's opacity, '#rrggbbaa' sets it too
  const setHex=(hex,keepHsv)=>{const k=ed(),a=String(hex).length>7?alphaOf(hex):alphaOf(cols[k]);cols[k]=withA(rgbOf(hex),a);if(!keepHsv)hsv=hexToHsv(hex);commit();};
  const setAlpha=a=>{const k=ed();cols[k]=withA(rgbOf(cols[k]),a);commit();};
  const el=h('div',{class:'cpop'});
  // tabs
  let tabs=null;if(o.grad){tabs=h('div',{class:'insp-tabs'});for(const [m,l] of [['solid','Solid'],['grad','Gradient']])
    tabs.append(h('button',{'data-m':m,onclick:()=>{if(mode===m)return;mode=m;stop='a';hsv=hexToHsv(cols.a);commit();}},l));el.append(tabs);}
  // gradient: preview, the two ends, direction
  const gprev=h('div',{class:'cp-gprev'}),chip=k=>h('button',{class:'cp-stop',onclick:()=>{stop=k;hsv=hexToHsv(cols[k]);ui();}},h('i'),k==='a'?'Start':'End');
  const ca=chip('a'),cb=chip('b'),swap=h('button',{class:'cp-swap',title:'Swap the ends',html:icon('swap',14),onclick:()=>{[cols.a,cols.b]=[cols.b,cols.a];hsv=hexToHsv(cols[stop]);commit();}});
  const dsel=h('select',{class:'sel'},...GRAD_DIRS.map(([v,l])=>h('option',{value:v},l)));dsel.value=dir;dsel.onchange=()=>{dir=dsel.value;commit();};
  const gsec=h('div',{class:'cp-grad'},gprev,h('div',{class:'cp-row'},ca,swap,cb),h('label',{class:'cp-dir'},'Direction',dsel));if(o.grad)el.append(gsec);
  // saturation × brightness, hue
  const svK=h('div',{class:'cp-knob'}),sv=h('div',{class:'cp-sv'},svK),hK=h('div',{class:'cp-knob'}),hue=h('div',{class:'cp-hue'},hK);
  const drag=(node,fn)=>node.addEventListener('pointerdown',e=>{e.preventDefault();node.setPointerCapture(e.pointerId);const mv=ev=>{const r=node.getBoundingClientRect();fn(clamp((ev.clientX-r.left)/r.width,0,1),clamp((ev.clientY-r.top)/r.height,0,1));};
    mv(e);const up=()=>{node.removeEventListener('pointermove',mv);node.removeEventListener('pointerup',up);editOpen=false;};node.addEventListener('pointermove',mv);node.addEventListener('pointerup',up);});
  const aK=h('div',{class:'cp-knob'}),alp=h('div',{class:'cp-hue cp-alpha',title:'Opacity'},aK);
  drag(sv,(x,y)=>{hsv={...hsv,s:x,v:1-y};setHex(hsvToHex(hsv),true);});drag(hue,x=>{hsv={...hsv,h:x*360};setHex(hsvToHex(hsv),true);});drag(alp,x=>setAlpha(x));
  // hex and opacity %
  const now=h('div',{class:'cp-now'}),hex=h('input',{class:'cp-hex',spellcheck:'false',maxlength:'9'});
  hex.addEventListener('input',()=>{let v=hex.value.trim().replace(/^#/,'');if(/^[0-9a-f]{3,4}$/i.test(v))v=v.replace(/./g,'$&$&');if(/^([0-9a-f]{6}|[0-9a-f]{8})$/i.test(v))setHex('#'+v);});
  hex.addEventListener('change',()=>{editOpen=false;ui();});hex.addEventListener('keydown',e=>{if(e.key==='Enter')hex.blur();});
  const pct=h('input',{class:'cp-hex cp-pct',type:'number',min:'0',max:'100',step:'1',title:'Opacity'});
  pct.addEventListener('input',()=>{if(pct.value===''||isNaN(+pct.value))return;setAlpha(clamp(+pct.value,0,100)/100);});
  pct.addEventListener('change',()=>{editOpen=false;ui();});pct.addEventListener('keydown',e=>{if(e.key==='Enter')pct.blur();});
  el.append(sv,hue,alp,h('div',{class:'cp-row'},now,hex,h('label',{class:'cp-pctw'},pct,h('span',{},'%'))));
  function ui(){const cur=cols[ed()];if(tabs)for(const b of tabs.children)b.classList.toggle('on',b.dataset.m===mode);gsec.style.display=mode==='grad'?'':'none';
    gprev.style.background=paintBg(gradStr(dir,cols.a,cols.b));ca.firstChild.style.background=paintBg(cols.a);cb.firstChild.style.background=paintBg(cols.b);ca.classList.toggle('on',stop==='a');cb.classList.toggle('on',stop==='b');
    sv.style.backgroundColor=hsvToHex({h:hsv.h,s:1,v:1});svK.style.left=hsv.s*100+'%';svK.style.top=(1-hsv.v)*100+'%';svK.style.background=rgbOf(cur);
    hK.style.left=hsv.h/360*100+'%';hK.style.background=hsvToHex({h:hsv.h,s:1,v:1});now.style.background=paintBg(cur);if(document.activeElement!==hex)hex.value=rgbOf(cur).toUpperCase();
    const al=alphaOf(cur);alp.style.background=`linear-gradient(to right,${rgbOf(cur)}00,${rgbOf(cur)}),${CHK}`;aK.style.left=al*100+'%';aK.style.background=paintBg(cur);
    if(document.activeElement!==pct)pct.value=Math.round(al*100);}
  ui();document.body.append(el);CPOP={el,anchor};
  // beside the swatch on the side with room (towards the preview), centred on it, kept on screen
  const r=anchor.getBoundingClientRect(),pw=el.offsetWidth,ph=el.offsetHeight;let x=r.left-pw-12,y=r.top+r.height/2-ph/2;if(x<8)x=r.right+12;
  el.style.left=clamp(x,8,innerWidth-pw-8)+'px';el.style.top=clamp(y,8,innerHeight-ph-8)+'px';}
window.addEventListener('pointerdown',e=>{if(CPOP&&!e.target.closest('.cpop')&&!CPOP.anchor.contains(e.target))closeColorPop();},true);
/* switches flip in place, so they slide: every switch on the panel re-reads its value (one another turns off slides too), and a
   panel rebuild (later) waits until the slide has finished */
/* Enter in a one-line box of the inspector (or the transition maker) finishes the edit: the box lets go of the focus, which also
   commits it. Multi-line text (a text clip's words) keeps Enter for a new line. */
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing||e.defaultPrevented)return;const t=e.target;
  if(!t||t.tagName!=='INPUT'||!/^(text|number|search|email|url|)$/i.test(t.type||''))return;
  if(!t.closest('.inspector,#tmk'))return;e.preventDefault();t.blur();});
function syncToggles(){document.querySelectorAll('button.toggle').forEach(b=>{if(b._get)b.classList.toggle('on',!!b._get());});}
let TG_LATER=0;
function toggleRow(label,get,set,extra,later){const b=h('button',{class:'toggle'+(get()?' on':'')});b._get=get;
  b.onclick=()=>{checkpoint();set(!get());syncToggles();dirty=true;if(extra)extra();if(later){clearTimeout(TG_LATER);TG_LATER=setTimeout(later,230);}};
  return h('div',{class:'field row'},h('label',{},label),b);}
function selectRow(label,opts,get,set){const s=h('select',{class:'sel'},...opts.map(([v,l])=>h('option',{value:v},l)));s.value=get();s.onchange=()=>{checkpoint();set(s.value);dirty=true;};return h('div',{class:'field row'},h('label',{},label),s);}
function segRow(label,opts,get,set){const seg=h('div',{class:'seg'});const draw=()=>{seg.innerHTML='';for(const [v,l] of opts)seg.append(h('button',{class:get()===v?'on':'',onclick:()=>{checkpoint();set(v);dirty=true;draw();}},l));};draw();return h('div',{class:'field row'},h('label',{},label),seg);}
function nbox(label,get,set,step=.01){const i=h('input',{type:'number',step});const u=()=>{if(document.activeElement!==i)i.value=(+get()).toFixed(2);};
  i.addEventListener('input',()=>{if(i.value===''||isNaN(+i.value))return;touch();set(+i.value);dirty=true;renderTimelineSoon();});i.addEventListener('change',()=>{editOpen=false;u();});inspSync.push(u);u();return h('label',{class:'nbox'},h('span',{},label),i);}
function mini(ic,label,fn,cls=''){return h('button',{class:'mini '+cls,onclick:fn,html:icon(ic,13)+label});}
function fontSelect(get,set,sample){const b=h('button',{class:'font-btn',title:'Choose font'});
  const draw=()=>{const f=get();b.innerHTML=`<span class="fb-s" style="font-family:'${f}'">${esc(f)}</span><span class="fb-n">${FONTS.length} fonts</span>${icon('chev',14)}`;fitFontNamesSoon();};draw();
  b.onclick=()=>pickFont(get(),f=>{checkpoint();set(f);ensureFont(f);dirty=true;draw();},sample&&sample());return b;}

/* the Clip section's parts controls: how many equal pieces (1 = whole) and which way they're cut. Applied when the slider is let go */
function partControls(c){const n0=c.parts?c.parts.n:1,lab=n=>n>1?`${n} parts`:'Whole';
  const rng=h('input',{type:'range',min:'1',max:'10',step:'1'}),out=h('span',{class:'part-n'},lab(n0)),inf=infRange(rng,[1,Infinity]);inf.fit(n0);rng.value=n0;
  const pct=()=>rng.style.setProperty('--pct',inf.pct(+rng.value)+'%');pct();
  rng.addEventListener('input',()=>{out.textContent=lab(+rng.value);pct();});
  rng.addEventListener('change',()=>{const n=+rng.value;if(n===(c.parts?c.parts.n:1))return;checkpoint();if(!splitParts(c,n,partAng(c.parts))){UNDO.pop();updUndoBtns();}dirty=true;refreshAll();});
  // the angle the pieces run along (0° side by side, 90° stacked); a split clip is cut again (its pieces start over)
  const seg=slider('Angle',{min:0,max:359,step:1,unit:'°',def:0,snap:[0,45,90,135,180,225,270,315],get:()=>partAng(c.parts),
    set:v=>{PART_ANG=v;if(c.parts){const n=c.parts.n;splitParts(c,n,v);}},after:()=>{dirty=true;renderTimelineSoon();}});
  seg.title='The way the pieces run: 0° side by side, 90° stacked, anything between cuts at a slant';
  seg.querySelector('input[type=range]').addEventListener('change',()=>{if(c.parts)refreshAll();});
  return [h('div',{class:'field'},h('div',{class:'f-top'},h('label',{},'Split into parts'),out),rng),seg,
    ...(c.parts?[]:[h('div',{class:'hint'},'Cuts the picture into equal pieces that play together, each with its own settings'+(c.type==='shape'?' and its own points.':'.'))])];}
/* ---------- the Colors tab: HSL (pick a colour range, then hue / saturation / brightness) and four colour wheels ---------- */
let HSL_SEL='r',PICK_HSL=false;
// ‹ ◆ › for several properties keyed together (a colour wheel's R, G, B and saturation)
function kfMulti(c,props){const btn=h('button',{class:'kf-btn',title:'Add / remove keyframe at playhead',html:icon('diamond',11,2.4)});
  const at=lt=>props.some(p=>c.kf[p].some(k=>Math.abs(k.t-lt)<KF_EPS)),times=()=>[...new Set(props.flatMap(p=>c.kf[p].map(k=>k.t)))].sort((a,b)=>a-b);
  btn.onclick=()=>{checkpoint();props.forEach(p=>kfOwn(c,p));const lt=localT(c),on=at(lt);
    for(const p of props){const arr=c.kf[p],v=kfVal(c,p,lt),i=arr.findIndex(k=>Math.abs(k.t-lt)<KF_EPS);if(on){if(i>=0){arr.splice(i,1);if(!arr.length)c.p[p]=v;}}else upsertKf(arr,lt,v);}
    dirty=true;renderTimeline();syncInspector();};
  const nav=dir=>{const lt=localT(c),ts=times(),t=dir<0?[...ts].reverse().find(t=>t<lt-KF_EPS):ts.find(t=>t>lt+KF_EPS);if(t!=null){if(P.playing)pause();seek(c.start+t,true);}};
  const el=h('div',{class:'kf-grp'},h('button',{class:'kf-nav',title:'Previous keyframe',html:icon('stepBack',11,2.6),onclick:()=>nav(-1)}),btn,h('button',{class:'kf-nav',title:'Next keyframe',html:icon('stepFwd',11,2.6),onclick:()=>nav(1)}));
  const refresh=()=>{btn.className='kf-btn'+(at(localT(c))?' on':props.some(p=>c.kf[p].length)?' has':'');};return {el,refresh};}
/* a colour wheel. Its R, G, B split into a brightness (their average: the left arc) and a colour push (what's left: the puck);
   the right arc is saturation. Red sits top-left, then round anticlockwise yellow, green (bottom), cyan, blue (right), magenta */
const WK=.5,WPHI=110*Math.PI/180;let WHEEL_IMG=null;
function wheelImg(){if(WHEEL_IMG)return WHEEL_IMG;const N=256,cv=document.createElement('canvas');cv.width=cv.height=N;const g=cv.getContext('2d'),id=g.createImageData(N,N),r0=N/2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=x+.5-r0,dy=r0-(y+.5),rho=Math.hypot(dx,dy)/r0;if(rho>1)continue;const hu=(((Math.atan2(dy,dx)-WPHI)*180/Math.PI)%360+360)%360;
    const n=parseInt(hsvToHex({h:hu,s:.5+.45*rho,v:.1+.78*Math.pow(rho,.85)}).slice(1),16),i=(y*N+x)*4;id.data[i]=n>>16&255;id.data[i+1]=n>>8&255;id.data[i+2]=n&255;id.data[i+3]=255*clamp((1-rho)*r0,0,1);}
  g.putImageData(id,0,0);return WHEEL_IMG=cv;}
const wDecomp=([r,g,b])=>({m:(r+g+b)/3,X:(2*r-g-b)/3,Y:(g-b)/Math.sqrt(3)}),wComp=(m,X,Y)=>[m+X,m-.5*X+Math.sqrt(3)/2*Y,m-.5*X-Math.sqrt(3)/2*Y];
function wheelUI(c,G,k,label,multi){const PR=['R','G','B','S'].map(q=>'w'+k+q),get=()=>PR.map(p=>+kfVal(c,p,localT(c))||0),r3=v=>v==null?null:Math.round(v*1000)/1000;
  const set=vals=>{touch();G.forEach(x=>PR.forEach((p,i)=>{if(vals[i]!=null)setProp(x,p,r3(vals[i]));}));dirty=true;renderTimelineSoon();upd();};
  const CW=134,CH=112,dpr=window.devicePixelRatio||1,cx=CW/2,cy=CH/2,R=39,RA=49,ARC=52*Math.PI/180,cv=h('canvas',{class:'cw-cv',width:CW*dpr,height:CH*dpr,style:`width:${CW}px;height:${CH}px`});
  cv.title='Drag the wheel to push a colour, the left arc for brightness, the right arc for saturation. Double-click one to reset it';
  const nums=['R','G','B'].map((q,i)=>{const inp=h('input',{type:'number',step:'.01',min:'-1',max:'1',class:'cw-n',title:['Red','Green','Blue'][i]});
    inp.addEventListener('input',()=>{if(inp.value===''||isNaN(+inp.value))return;const v=[null,null,null,null];v[i]=clamp(+inp.value,-1,1);set(v);});
    inp.addEventListener('change',()=>{editOpen=false;upd();});inp.addEventListener('keydown',e=>{if(e.key==='Enter')inp.blur();});
    return {inp,el:h('label',{class:'cw-c'},h('i',{style:`background:${['#ff3b3b','#2ee65a','#3b7bff'][i]}`}),inp)};});
  const kfg=multi?null:kfMulti(c,PR);
  function upd(){const v=get(),{m,X,Y}=wDecomp(v),g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,CW,CH);
    g.drawImage(wheelImg(),cx-R,cy-R,2*R,2*R);g.lineWidth=1;g.strokeStyle='rgba(255,255,255,.16)';g.beginPath();g.arc(cx,cy,R+.5,0,7);g.stroke();
    g.strokeStyle='rgba(255,255,255,.22)';g.beginPath();g.moveTo(cx-5,cy);g.lineTo(cx+5,cy);g.moveTo(cx,cy-5);g.lineTo(cx,cy+5);g.stroke();
    for(const [side,val] of [[-1,clamp(m/WK,-1,1)],[1,clamp(v[3],-1,1)]]){const base=side<0?Math.PI:0,a=side<0?Math.PI+val*ARC:-val*ARC;g.lineCap='round';
      g.lineWidth=4;g.strokeStyle='#2a2f3d';g.beginPath();g.arc(cx,cy,RA,base-ARC,base+ARC);g.stroke();
      if(Math.abs(val)>.002){g.strokeStyle=side<0?'#d8dbe6':'#8f7cff';g.beginPath();g.arc(cx,cy,RA,Math.min(base,a),Math.max(base,a));g.stroke();}
      const hx=cx+RA*Math.cos(a),hy=cy+RA*Math.sin(a);g.beginPath();g.arc(hx,hy,5,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=1.5;g.strokeStyle='rgba(0,0,0,.6)';g.stroke();}
    const rho=Math.min(1,Math.hypot(X,Y)/WK),phi=Math.atan2(Y,X)+WPHI,px=cx+R*rho*Math.cos(phi),py=cy-R*rho*Math.sin(phi);
    g.beginPath();g.arc(px,py,5.5,0,7);g.fillStyle='#fff';g.fill();g.lineWidth=2;g.strokeStyle='rgba(0,0,0,.55)';g.stroke();
    nums.forEach((n,i)=>{if(document.activeElement!==n.inp)n.inp.value=(+v[i]).toFixed(2);});if(kfg)kfg.refresh();}
  const partAt=(x,y)=>Math.hypot(x-cx,y-cy)<=R+4?'puck':x<cx?'L':'R';
  cv.addEventListener('pointerdown',e=>{if(cv.closest('.mixed'))return;e.preventDefault();cv.setPointerCapture(e.pointerId);const r0=cv.getBoundingClientRect(),pos=ev=>[ev.clientX-r0.left,ev.clientY-r0.top],part=partAt(...pos(e));
    const mv=ev=>{const [x,y]=pos(ev),{m,X,Y}=wDecomp(get());
      if(part==='puck'){let dx=(x-cx)/R,dy=(cy-y)/R,rho=Math.hypot(dx,dy);if(rho>1){dx/=rho;dy/=rho;rho=1;}const th=Math.atan2(dy,dx)-WPHI,a=rho<.04?0:rho*WK;set([...wComp(m,a*Math.cos(th),a*Math.sin(th)),null]);}
      else{const val=clamp((cy-y)/(RA*Math.sin(ARC)),-1,1);if(part==='L')set([...wComp(val*WK,X,Y),null]);else set([null,null,null,val]);}};
    mv(e);const up=()=>{cv.removeEventListener('pointermove',mv);cv.removeEventListener('pointerup',up);editOpen=false;};cv.addEventListener('pointermove',mv);cv.addEventListener('pointerup',up);});
  cv.addEventListener('dblclick',e=>{const r0=cv.getBoundingClientRect(),part=partAt(e.clientX-r0.left,e.clientY-r0.top),{m,X,Y}=wDecomp(get());editOpen=false;
    set(part==='puck'?[...wComp(m,0,0),null]:part==='L'?[...wComp(0,X,Y),null]:[null,null,null,0]);editOpen=false;});
  const rs=h('button',{class:'cw-rs',title:`Reset ${label.toLowerCase()}`,html:icon('reset',12,2.4),onclick:()=>{editOpen=false;set([0,0,0,0]);editOpen=false;}});
  inspSync.push(upd);upd();
  return h('div',{class:'cw'},h('div',{class:'cw-h'},h('span',{},label),kfg&&kfg.el,rs),cv,h('div',{class:'cw-nums'},...nums.map(n=>n.el)));}
// the HSL eyedropper: click the preview to pick the colour range under the pointer
function setHslPick(on){PICK_HSL=on;document.body.classList.toggle('hsl-picking',on);document.querySelectorAll('.hsl-pick').forEach(b=>b.classList.toggle('on',on));}
window.addEventListener('pointerdown',e=>{if(!PICK_HSL||e.target.closest('.hsl-pick'))return;setHslPick(false);if(!e.target.closest('#cwrap'))return;e.preventDefault();e.stopPropagation();
  const r=view.getBoundingClientRect(),x=clamp(Math.floor((e.clientX-r.left)/r.width*view.width),0,view.width-1),y=clamp(Math.floor((e.clientY-r.top)/r.height*view.height),0,view.height-1);
  let d;try{d=view.getContext('2d').getImageData(x,y,1,1).data;}catch(err){toast('Can’t read the colour there');return;}
  const [rr,gg,bb]=[d[0]/255,d[1]/255,d[2]/255],mx=Math.max(rr,gg,bb),mn=Math.min(rr,gg,bb),dd=mx-mn;if(dd<.06){toast('That spot is grey — pick a coloured one');return;}
  const hu=((mx===rr?((gg-bb)/dd)%6:mx===gg?(bb-rr)/dd+2:(rr-gg)/dd+4)*60+360)%360,dist=a=>{const q=Math.abs(a-hu)%360;return Math.min(q,360-q);};
  const best=HSL_COLS.reduce((a,b)=>dist(b[2])<dist(a[2])?b:a);HSL_SEL=best[0];buildInspector();toast(`${best[1]} selected`);},true);

/* the inspector's sections are tabs: one shows at a time. The open tab is remembered by name, so it stays open when the
   inspector is rebuilt or another clip with that section is selected */
let INSP_TAB=null;
function buildInspector(){closeColorPop();buildInspector0();tabify();partTabs();}
// Part 1, Part 2 … above the section tabs, for a clip in parts: each part has its own settings in every section
function partTabs(){const bar=$('#partTabs');bar.innerHTML='';const c=selClip();if(!c||!c.parts||!SEL||SEL.k!=='clip'||selItems().length>1)return;
  for(let i=0;i<c.parts.n;i++)bar.append(h('button',{class:i===c.parts.cur?'on':'',onclick:()=>{if(i===c.parts.cur)return;setPart(c,i);dirty=true;buildInspector();renderTimeline();}},`Part ${i+1}`));
  const ob=bar.querySelector('.on');if(ob)ob.scrollIntoView({block:'nearest',inline:'nearest'});}
function tabify(tab){if(tab)INSP_TAB=tab;const body=$('#inspBody'),bar=$('#inspTabs'),name=x=>x.querySelector('.card-h span').textContent;bar.innerHTML='';
  // the Clip section (name, timing, split / duplicate / delete) always comes last
  for(const x of [...body.children])if(x.classList.contains('card')&&/^(Clips?|Word)$/.test(name(x)))body.append(x);
  const cards=[...body.children].filter(x=>x.classList.contains('card'));
  body.classList.toggle('tabbed',cards.length>1);if(cards.length<2)return;
  const open=cards.find(x=>name(x)===INSP_TAB)||cards[0];
  for(const x of cards){const n=name(x),on=x===open;x.classList.toggle('on',on);
    bar.append(h('button',{class:on?'on':'',onclick:()=>{tabify(n);body.scrollTop=0;}},n));}
  const ob=bar.querySelector('.on');if(ob)ob.scrollIntoView({block:'nearest',inline:'nearest'});}
function buildInspector0(){
  const body=$('#inspBody');body.innerHTML='';inspSync=[];
  const c=selClip();if(!c){SEL=null;buildProjectInspector(body);return;}
  {const it=selItems();if(it.length>1){if(it.every(i=>i.k==='clip')){const G=[c,...it.map(i=>clipById(i.id)).filter(x=>x&&x!==c)];if(G.length>1){buildClipInspector(body,c,G);return;}}buildMultiInspector(body);return;}}
  if(SEL.k==='fx'){const host=SEL.w!=null&&sepOn(c)?wordClip(c,SEL.w,true):c,e=host.fx.find(f=>f.id===SEL.fx);if(e){buildFxInspector(body,host,e);return;}SEL={k:'clip',id:c.id};}// an effect of one word (separate selection)
  if(SEL.k==='trans'){const st=c[SEL.side==='out'?'tOut':'tIn'];if(isXf(st)&&xfPrev(c)){buildXfadeInspector(body,c);return;}if(st&&!isXf(st)){buildTransInspector(body,c,SEL.side);return;}SEL={k:'clip',id:c.id};}
  if(SEL.k==='clip'&&wordSel(c)){buildClipInspector(body,wordClip(c,WSEL.i,true));return;}// one word of a text: its own settings
  buildClipInspector(body,c);
}
const TYPE_COL={video:'#5b8cff',image:'#2dd4bf',text:'#ffb24a',audio:'#34d399',shape:'#c084fc'};
function buildProjectInspector(body){
  setHead('Inspector','Nothing selected','var(--p4)','layers');$('#inspBadge').style.color='var(--tx2)';
}
function buildSettings(pop){
  pop.innerHTML='';const fmts=[['1920x1080','1920 × 1080 · 16:9'],['1080x1920','1080 × 1920 · 9:16'],['1080x1080','1080 × 1080 · 1:1'],['1080x1350','1080 × 1350 · 4:5'],['1280x720','1280 × 720 · 720p'],['3840x2160','3840 × 2160 · 4K']];
  pop.append(card('Canvas & video','settings',
    selectRow('Format',fmts,()=>S.w+'x'+S.h,v=>{const [w,hh]=v.split('x').map(Number);askResize(w,hh);}),
    colorRow('Background',()=>S.bg,v=>S.bg=v,null,{grad:true}),
    selectRow('Frame rate',[...new Set([24,25,30,50,60,S.fps])].sort((a,b)=>a-b).map(f=>[String(f),f+' fps']),()=>String(S.fps),v=>{S.fps=+v;setZoom(TL.pps);})));
}

/* ---------- changing the canvas size: with text in the project, ask whether text scales to the new frame or keeps its pixel size (crop) ---------- */
function setCanvasSize(w,hh){S.w=w;S.h=hh;resizeView();refreshAll();if($('#setPop').classList.contains('on'))buildSettings($('#setPop'));}
// crop: the picture keeps its size relative to the frame's height — 16:9 → 9:16 cuts off the sides, 9:16 → 16:9 leaves the sides empty —
// centred, with whatever sticks out past the new edges cut off. Every clip (video & images, text, positions, outline, spacing, shadows,
// tile gaps) is scaled by that one factor K
function cropLayout(ow,oh,nw,nh){const K=nh/oh,r2=v=>Math.round(v*100)/100;
  const mul=(c,prop,f)=>{if(typeof c.p[prop]==='number')c.p[prop]=r2(c.p[prop]*f);for(const e of c.kf[prop]||[])if(typeof e.v==='number')e.v=r2(e.v*f);};
  for(const c of S.clips){if(c.type==='audio')continue;mul(c,'x',K);mul(c,'y',K);for(const p of ['shX','shY','shB','tsT','tsB','tsL','tsR'])mul(c,p,K);
    if(c.type==='text'){for(const i in c.text.wd||{}){const d=wdNorm(c.text.wd[i]);for(const k of ['x','y','shX','shY','shB','tsT','tsB','tsL','tsR','spacing','strokeW','crBl','tSize']){if(k==='tSize'){if(hasOwn(d.text,'size'))d.text.size=r2(d.text.size*K);}else if(hasOwn(d.p,k)&&typeof d.p[k]==='number')d.p[k]=r2(d.p[k]*K);if(hasOwn(d.kf,k))for(const e of d.kf[k]||[])e.v=r2(e.v*K);}}c.text.size=r2(c.text.size*K);for(const e of c.kf.tSize||[])e.v=r2(e.v*K);mul(c,'spacing',K);mul(c,'strokeW',K);
      for(const e of c.fx)if(e.type==='jitter'&&e.params.fadj)for(const a of e.params.fadj)if(a){if(a.x)a.x=r2(a.x*K);if(a.y)a.y=r2(a.y*K);}}
    else if(c.type==='shape'){for(const p of ['bw','bh','rad','strokeW','eb'])mul(c,p,K);}
    else{const s=SOURCES[c.src];if(!s||!s.w||!s.h)continue;// media re-fits the new frame by itself; zoom it so it ends up K × its old size
      const f=K*Math.min(ow/s.w,oh/s.h)/Math.min(nw/s.w,nh/s.h);if(Math.abs(f-1)>1e-6)mul(c,'scale',f);mul(c,'crBl',K/f);}}}// crop blur is in the picture's own px, which the zoom change f already grows
let RES_ASK=null;
function askResize(w,hh){UNDO.pop();updUndoBtns();// the settings row checkpointed already; each choice below makes its own
  if(w===S.w&&hh===S.h)return;
  if(!S.clips.some(c=>c.type!=='audio')){checkpoint();setCanvasSize(w,hh);return;}
  if($('#setPop').classList.contains('on'))buildSettings($('#setPop'));// show the old size until a choice is made
  const rx=w/S.w,ry=hh/S.h,k=Math.min(rx,ry),grow=k>1;RES_ASK={w,hh,rx,ry};
  $('#resTitle').textContent=`Change to ${w} × ${hh}?`;
  $('#resScaleIc').innerHTML=icon(grow?'zoomIn':'fit',18);$('#resCropIc').innerHTML=icon('scissors',18);
  $('#resModal').classList.add('on');setTimeout(()=>$('#resScale').focus(),30);}
function closeRes(){$('#resModal').classList.remove('on');RES_ASK=null;}
$('#resScale').onclick=()=>{const a=RES_ASK;if(!a)return;closeRes();checkpoint();setCanvasSize(a.w,a.hh);toast(`Canvas ${a.w} × ${a.hh}`);};
$('#resCrop').onclick=()=>{const a=RES_ASK;if(!a)return;closeRes();const ow=S.w,oh=S.h;checkpoint();cropLayout(ow,oh,a.w,a.hh);setCanvasSize(a.w,a.hh);toast(`Canvas ${a.w} × ${a.hh} — cropped`);};
$('#resCancel').onclick=closeRes;
$('#resModal').addEventListener('pointerdown',e=>{if(e.target.id==='resModal')closeRes();});
function toggleSettings(force){const pop=$('#setPop'),btn=$('#btnSettings'),on=force!=null?force:!pop.classList.contains('on');
  if(on){buildSettings(pop);const r=btn.getBoundingClientRect();pop.style.top=(r.bottom+8)+'px';pop.style.left=Math.max(8,Math.min(window.innerWidth-318,r.left+r.width/2-155))+'px';}
  pop.classList.toggle('on',on);btn.classList.toggle('on',on);}
/* G = every clip being edited (2+ when several clips are selected): controls show the first one's values and change all of them.
   Only the settings all of them have are shown; text content, start time, transitions and effects stay per clip. */
function mergeCtl(G){const c=G[0],mg=mergeOf(c),un=m=>mini('merge','Ungroup',()=>{checkpoint();unmerge(m);refreshAll();});
  if(G.length===1){if(!mg)return [];const cut=isCutter(c,localT(c));
    return [h('div',{class:'hint',html:`Part of a group of <b>${mg.length} clips</b>.${cut?' Its Cutout is on, so it cuts itself out of the track right below: lower its fill or opacity to see further down through it.':''} It keeps its own settings here.`}),
      h('div',{class:'btn-row'},mini('merge','Select whole group',()=>setSelIds(mg.map(o=>o.id))),un(c.merge))];}
  if(mg&&mgWholeSel(c.merge))return [h('div',{class:'hint'},'Grouped: they select and move as one. Click a part again to work on it on its own.'),h('div',{class:'btn-row'},un(c.merge))];
  const ok=mergeable(mergeSet(G)),b=mini('merge','Group',doMerge);if(!ok){b.disabled=true;b.title='Only clips that touch side by side on a track, or overlap in time on different tracks';}
  return [h('div',{class:'btn-row'},b)];}
/* the Highlight section of the Text tab (one text clip) */
/* the Text tab's last panel: the switch for separate words (turns Word appearing off; Word appearing turns it off) */
function sepToggle(c){const el=toggleRow('Separate words',()=>!!c.text.sep&&hlMode(c.text)!=='appear',v=>{c.text.sep=v;if(v&&hlMode(c.text)==='appear')c.text.hl.on=false;if(!v)WSEL=null;},renderTimeline,buildInspector);
  el.title='Click a word of the selected text to select just that word, and move, scale, turn or colour it on its own. Can’t be used with Word appearing.';
  return h('div',{class:'sub-panel'},el);}
function hlControls(c){const tx=c.text,hl=tx.hl,words=textWords(tx.content),md=hlMode(tx),
    sw=(label,m)=>toggleRow(label,()=>hlMode(tx)===m,v=>{tx.hl={...HL_DEF,...(tx.hl||{}),on:v,mode:m};if(v&&m==='appear'){tx.sep=false;WSEL=null;}},renderTimeline,buildInspector),
    out=[h('div',{class:'c-sub'},'Words'),sw('Highlight a word','hl')],tail=[sw('Word appearing','appear')];// each switch's settings sit right under it
  if(!md)return out.concat(tail);if(md==='appear'){out.push(...tail);tail.length=0;}
  const set=fn=>v=>{fn(v);dirty=true;renderTimelineSoon();};
  if(words.length){// the words (the current one lit; click to jump to it) and, on the right, back to even timing
    const chips=h('div',{class:'wchips'});
    words.forEach((w,i)=>chips.append(h('button',{class:'wchip','data-i':i,title:'Jump to this word',onclick:()=>seek(c.start+wordTimes(c,words.length)[i]+1e-3)},w)));
    const upd=()=>{const cur=hlAt(c,localT(c)).i;chips.querySelectorAll('.wchip').forEach(b=>b.classList.toggle('on',md==='appear'?+b.dataset.i<=cur:+b.dataset.i===cur));};inspSync.push(upd);upd();
    const rs=h('button',{class:'icon-btn wreset',title:hl.times?'Even timing: spread the words evenly over the clip again':'Already spread evenly',html:icon('reset',14),
      onclick:()=>{checkpoint();delete hl.times;dirty=true;renderTimeline();buildInspector();}});rs.disabled=!hl.times;
    out.push(h('div',{class:'wrow'},chips,rs));}
  else out.push(h('div',{class:'hint'},md==='appear'?'Type some text to make its words appear.':'Type some text to highlight its words.'));
  if(md==='appear'){out.push(segRow('Appear',[['cut','Instant'],['pop','Pop']],()=>hl.anim||'cut',v=>{hl.anim=v;}),
    slider('Fade in',{min:0,max:2,step:.05,unit:'s',def:0,get:()=>+hl.fade||0,set:set(v=>hl.fade=v)}));return out;}
  out.push(slider('Size',{min:50,max:400,step:1,unit:'%',def:170,get:()=>hl.size??170,set:set(v=>hl.size=v)}),
    colorRow('Color',()=>hl.color||kfVal(c,'fill',localT(c)),set(v=>hl.color=v),null,{grad:true}),
    colorRow('Outline',()=>hl.strokeC||kfVal(c,'strokeC',localT(c)),set(v=>hl.strokeC=v),null,{grad:true}),
    h('div',{class:'field row'},h('label',{},'Font'),fontSelect(()=>hl.font||tx.font,v=>{checkpoint();hl.font=v===tx.font?null:v;dirty=true;renderTimeline();buildInspector();},()=>words[hlAt(c,localT(c)).i]||'Word')),
    segRow('Change',[['cut','Instant'],['pop','Pop']],()=>hl.anim||'cut',v=>{hl.anim=v;}));
  return out.concat(tail);}
function buildClipInspector(body,c,G=[c]){const multi=G.length>1,all=fn=>G.forEach(fn),same=G.every(x=>x.type===c.type),WD=c._wi!==undefined;// WD: one word of a text (wordClip)
  const T_ALL=G.every(x=>x.type==='text'),VIS=G.every(x=>x.type!=='audio'),MED=G.every(isMedia);
  /* when the selected clips don't agree on a value: a number gets a "+/−" slider that adds the same amount to each clip's own value;
     anything else (font, colour, on/off, a choice) is shown locked */
  const differ=fn=>{const v=G.map(fn);return v.some(a=>typeof a==='number'&&typeof v[0]==='number'?Math.abs(a-v[0])>1e-6:a!==v[0]);};
  const lock=(el,what)=>{el.classList.add('mixed');el.title=`${what} differs between the selected clips, so it can’t be changed for all of them at once`;
    el.querySelectorAll('input,button,select,textarea').forEach(e=>e.disabled=true);if(el.matches('button'))el.disabled=true;return el;};
  const lockIf=(el,what,fn)=>multi&&differ(fn)?lock(el,what):el;
  const numS=(label,o,gx,sx)=>{o={...o,def:o.def!==undefined?o.def:o.kf?propDef(o.kf.prop):undefined};
    if(!multi)return slider(label,{...o,get:()=>gx(c),set:v=>sx(c,v)});
    if(!differ(gx))return slider(label,{...o,kf:null,get:()=>gx(c),set:v=>all(x=>sx(x,v))});
    const base=G.map(gx),half=(o.max-o.min)/2;let d=0;
    const el=slider(label+' +/−',{...o,kf:null,def:0,snap:null,min:-half,max:half,get:()=>d,set:v=>{d=v;G.forEach((x,i)=>sx(x,o.free?base[i]+v:clamp(base[i]+v,...(o.lim||infLim(o.min,o.max,o.unit)))));}});
    el.classList.add('rel');el.title=`${label} differs between the selected clips: this adds the same amount to each`;return el;};
  if(multi){const kinds={video:'video clips',image:'image clips',text:'text clips',audio:'audio clips',shape:'shapes'};
    setHead(`Editing ${G.length} ${same?kinds[c.type]:'clips'} together`,`${G.length} ${same?kinds[c.type]:'clips'} selected`,same?TYPE_COL[c.type]:'var(--p4)',same?TYPE_ICON[c.type]:'copy');
    body.append(card('Clips','copy',h('div',{class:'hint'},`Changes here apply to all ${G.length}.`),
      h('div',{class:'grid2'},(()=>{const setD=(x,v)=>{const d0=x.dur,k0=JSON.parse(JSON.stringify(x.kf));setClipDur(x,Math.max(.1,v));syncLink(x);scaleKfs(x,k0,d0);clampInner(x);};
        if(!differ(x=>x.dur))return nbox('Duration',()=>c.dur,v=>all(x=>setD(x,v)));
        const base=G.map(x=>x.dur);let d=0;return nbox('Duration +/−',()=>d,v=>{d=v;G.forEach((x,i)=>setD(x,base[i]+v));});})()),
      h('div',{class:'btn-row'},mini('scissors','Split',doSplit),mini('copy','Duplicate',doDup),mini('trash','Delete',doDelete,'danger')),...mergeCtl(G)));}
  else if(WD){const P0=c._wc,i=c._wi,n=textWords(P0.text.content).length;
    setHead('Word',c.name,TYPE_COL.text,TYPE_ICON.text);
    body.append(card('Word',TYPE_ICON.text,h('div',{class:'hint'},`Word ${i+1} of ${n} in “${P0.name}”. Its text settings follow the text’s until you change them; its position, zoom and turn, crop, colours, shadows, glow and effects come on top of the text’s. Drag it on the preview to move it, or click another word. Click outside the words to go back to the whole text.`),
      h('div',{class:'btn-row'},mini('type','Whole text',()=>{WSEL=null;buildInspector();dirty=true;}),
        mini('reset','Reset word',()=>{checkpoint();if(P0.text.wd)delete P0.text.wd[i];dirty=true;renderTimeline();buildInspector();}))));}
  else{
  setHead({video:'Video clip',image:'Image clip',text:'Text clip',audio:'Audio clip',shape:'Shape'}[c.type],c.name,TYPE_COL[c.type],TYPE_ICON[c.type],v=>{c.name=v;});
  const name=h('input',{class:'txt',value:c.name,spellcheck:'false'});name.addEventListener('input',()=>{touch();c.name=name.value;$('#inspTitle').textContent=c.name;renderTimelineSoon();});name.addEventListener('change',()=>editOpen=false);
  body.append(card('Clip',TYPE_ICON[c.type],h('div',{class:'field'},name),
    h('div',{class:'grid2'},nbox('Start',()=>c.start,v=>{const lp=linkOf(c),st=freeDelta(lp?[{o:c,s0:0},{o:lp,s0:0}]:[{o:c,s0:0}],Math.max(0,v),0);if(st!=null){c.start=st;if(lp)lp.start=st;}}),nbox('Duration',()=>c.dur,v=>{const d0=c.dur,k0=JSON.parse(JSON.stringify(c.kf));setClipDur(c,v);syncLink(c);scaleKfs(c,k0,d0);clampInner(c);})),
    h('div',{class:'btn-row'},mini('scissors','Split',doSplit),mini('copy','Duplicate',doDup),mini('trash','Delete',doDelete,'danger')),...mergeCtl([c]),
    ...(canPart(c)?partControls(c):[])));}
  // with several clips each one keeps its own keyframes: a change is set at each clip's own point in time
  const stfS=(label,prop,ax)=>{const el=numS(label,{min:-100,max:100,step:.5,unit:'%',def:0,snap:()=>stfSnaps(c,ax),kf:{c,prop},after:()=>{renderTimelineSoon();stfShow(ax);}},x=>kfVal(x,prop,localT(x)),(x,v)=>setProp(x,prop,v));
    el.title=(ax==='x'?'Where the width stretches from: −100% left edge, 0 centre, 100% right edge':'Where the height stretches from: −100% top edge, 0 centre, 100% bottom edge')+'. Dragging snaps to the edges and the centre, or the cropped edges and centre on a cropped picture (hold Alt to move freely).';
    el.addEventListener('pointerdown',()=>stfShow(ax,true));el.addEventListener('pointerover',()=>{if(STF&&STF.ax===ax)stfShow(ax);});return el;};
  const wcS=(label,prop,ax)=>{const el=numS(label,{min:-100,max:100,step:.5,unit:'%',def:0,snap:[-100,0,100],kf:{c,prop},after:()=>{renderTimelineSoon();stfShow(ax);}},x=>kfVal(x,prop,localT(x)),(x,v)=>setProp(x,prop,v));
    el.title=(ax==='wcx'?'Where the warp is centred, across: −100% left edge, 0 middle, 100% right edge':'Where the warp is centred, up and down: −100% top edge, 0 middle, 100% bottom edge')+'. Dragging snaps to the edges and the middle (hold Alt to move freely).';
    el.addEventListener('pointerdown',()=>stfShow(ax,true));return el;};
  const rcS=(label,prop,ax)=>{const el=numS(label,{min:-200,max:200,step:.5,unit:'%',def:0,snap:[-100,0,100],kf:{c,prop},after:()=>{renderTimelineSoon();stfShow(ax);}},x=>kfVal(x,prop,localT(x)),(x,v)=>setProp(x,prop,v));
    el.title=(ax==='rcx'?'What it turns around, across: −100% left edge, 0 middle, 100% right edge':'What it turns around, up and down: −100% top edge, 0 middle, 100% bottom edge')+'. Dragging snaps to the edges and the middle (hold Alt to move freely).';
    el.addEventListener('pointerdown',()=>stfShow(ax,true));return el;};
  // a text setting with keyframes (its value without them lives in the text)
  const txS=(label,prop,o)=>numS(label,{...o,after:renderTimelineSoon,kf:{c,prop}},x=>kfVal(x,prop,localT(x)),(x,v)=>setProp(x,prop,v));
  const kfS=(label,prop,min,max,step,unit,free,lim)=>numS(label,{min,max,step,unit,free,lim,after:renderTimelineSoon,kf:{c,prop}},x=>kfVal(x,prop,localT(x)),(x,v)=>setProp(x,prop,v));
  const kfC=(label,prop)=>lockIf(colorRow(label,()=>kfVal(c,prop,localT(c)),v=>all(x=>setProp(x,prop,v)),multi?null:{c,prop},{grad:prop==='fill'||prop==='strokeC'}),label,x=>kfVal(x,prop,localT(x)));
  if(T_ALL){const tx=c.text;
    const ta=h('textarea',{class:'ta',spellcheck:'false'});ta.value=tx.content;ta.addEventListener('input',()=>{touch();tx.content=ta.value;dirty=true;renderTimelineSoon();});ta.addEventListener('change',()=>{editOpen=false;if(tx.hl&&tx.hl.on)buildInspector();});
    // while Text Jitter is active at the playhead it decides the font, so the normal font picker is locked
    const fsel=fontSelect(()=>tx.font,v=>{all(x=>x.text.font=v);renderTimeline();},()=>tx.content.split('\n')[0]),fMixed=multi&&differ(x=>x.text.font);
    if(fMixed){lock(fsel,'The font');const fs=fsel.querySelector('.fb-s');if(fs){fs.textContent='Mixed fonts';fs.style.fontFamily='';}}
    const fsUpd=()=>{if(fMixed)return;const lt=localT(c),on=c.fx.some(e=>e.type==='jitter'&&fxOn(e,lt));fsel.disabled=on;
      fsel.title=on?'Font is set by Text Jitter while it’s active':'Choose font';const n=fsel.querySelector('.fb-n');if(n)n.textContent=on?'Set by Text Jitter':`${FONTS.length} fonts`;fitFontNamesSoon();};
    inspSync.push(fsUpd);fsUpd();
    body.append(card('Text','type',...(multi||WD?[]:[h('div',{class:'field'},ta)]),h('div',{class:'field'},fsel),
      txS('Size','tSize',{min:10,max:600,unit:'px',def:TEXT_DEF.size}),
      txS('Weight','tWt',{min:100,max:900,step:10,def:TW_DEF,snap:[100,200,300,400,500,600,700,800,900]}),
      txS('Font rounding','tRnd',{min:0,max:24,step:.5,unit:'px',def:0}),
      txS('Letter width','tLW',{min:50,max:200,step:1,unit:'%',def:100,snap:[50,75,100,125,150,200]}),
      txS('Letter height','tLH',{min:50,max:200,step:1,unit:'%',def:100,snap:[50,75,100,125,150,200]}),
      ...WD?[]:[toggleRow('Justify',()=>G.every(x=>x.text.just),v=>{for(const x of G){if(v&&!x.text.jw){const lt=localT(x),b=elemBox(x,lt),kx=Math.max(.01,kfVal(x,'stX',lt)??100)/100;
          x.text.jw=Math.round(clamp(b?b.w/kx:600,120,S.w*.7));}x.text.just=v;}},renderTimeline,buildInspector)],
      kfC('Fill','fill'),
      kfS('Letter spacing','spacing',-30,80,1,'px'),
      kfC('Outline','strokeC'),
      kfS('Outline width','strokeW',0,30,.5,'px'),
      ...WD?[]:[lockIf(toggleRow('Cutout',()=>cutOn(c),v=>all(x=>{x.text.cut=v;if(v)x.text.invert=false;}),renderTimeline,buildInspector),'Cutout',x=>cutOn(x)),
      lockIf(toggleRow('Mask',()=>!!tx.invert,v=>all(x=>{x.text.invert=v;if(v)x.text.cut=false;}),renderTimeline,buildInspector),'Mask',x=>!!x.text.invert),
      ...(multi?[]:hlControls(c)),
      tpRow(c,G,multi),...(multi||WD?[]:[sepToggle(c)])]));}
  if(G.every(x=>x.type==='shape')){const sh=c.shape,d=shapeDef(sh),one=G.every(x=>x.shape.kind===sh.kind),big=Math.max(S.w,S.h)*2;
    const parts=[kfS('Width','bw',1,big,1,'px'),kfS('Height','bh',1,big,1,'px'),kfS('Edge blur','eb',0,200,.5,'px')];
    if(one&&d.rad)parts.push(kfS('Corner radius','rad',0,Math.max(S.w,S.h)/2,1,'px'));
    if(one&&d.sides)parts.push(numS(d.sides,{min:3,max:sh.kind==='star'?40:24,step:1,after:renderTimelineSoon},x=>x.shape.n||5,(x,v)=>x.shape.n=Math.round(v)));
    if(one&&d.inner)parts.push(numS(d.inner,{min:5,max:95,step:1,unit:'%',after:renderTimelineSoon},x=>Math.round((x.shape.inner??.5)*100),(x,v)=>x.shape.inner=v/100));
    parts.push(lockIf(toggleRow('Fill',()=>!sh.noFill,v=>all(x=>x.shape.noFill=!v),renderTimeline),'Fill',x=>!x.shape.noFill),kfC('Fill color','fill'),
      kfC('Outline','strokeC'),kfS('Outline width','strokeW',0,200,.5,'px'),
      lockIf(toggleRow('Cutout',()=>cutOn(c),v=>all(x=>{x.shape.cut=v;if(v)x.shape.invert=false;}),renderTimeline,buildInspector),'Cutout',x=>cutOn(x)),
      lockIf(toggleRow('Mask',()=>!!sh.invert,v=>all(x=>{x.shape.invert=v;if(v)x.shape.cut=false;}),renderTimeline,buildInspector),'Mask',x=>!!x.shape.invert));
    if(!multi&&sh.kind==='custom')parts.push(h('div',{class:'btn-row'},OV.edit===c.id?mini('check','Done',()=>setPtEdit(null),'on'):mini('nodes','Edit points',()=>setPtEdit(c.id)),ptsKfGroup(c)));
    else if(!multi&&(d.curve||d.pts))parts.push(h('div',{class:'btn-row'},mini('nodes','Edit as points',()=>{convertToCustom(c);setPtEdit(c.id);}),ptsKfGroup(c)));
    body.append(card('Shape','shapes',...parts));}
  if(VIS){
    body.append(card('Transform','move',
      kfS('Position X','x',-S.w,S.w,1,'px',true),kfS('Position Y','y',-S.h,S.h,1,'px',true),kfS('Zoom','scale',1,500,.5,'%'),
      ...(G.every(x=>isPic(x)||x.type==='text')?[kfS('Stretch width','stX',1,500,.5,'%'),kfS('Stretch height','stY',1,500,.5,'%'),
        stfS('Stretch focus width','sfX','x'),stfS('Stretch focus height','sfY','y')]:[]),kfS('Rotation','rotation',-360,360,.5,'°'),rcS('Rotation center horizontal','rcX','rcx'),rcS('Rotation center vertical','rcY','rcy'),
      kfS('Perspective top','pT',-100,100,.5,'%',false,[-100,100]),kfS('Perspective bottom','pB',-100,100,.5,'%',false,[-100,100]),kfS('Perspective right','pR',-100,100,.5,'%',false,[-100,100]),kfS('Perspective left','pL',-100,100,.5,'%',false,[-100,100]),
      kfS('Shift horizontal','sH',-100,100,.5,'%'),kfS('Shift vertical','sV',-100,100,.5,'%'),
      kfS('Warp','warp',-100,100,.5,'%'),wcS('Warp center horizontal','wcX','wcx'),wcS('Warp center vertical','wcY','wcy'),kfS('Opacity','opacity',0,100,1,'%'),
      lockIf(toggleRow('Mirror tile ∞',()=>!!c.tile,v=>all(x=>x.tile=v),null,buildInspector),'Mirror tile',x=>!!x.tile),
      ...(G.every(x=>x.tile)?[kfS('Tiles opacity','tsO',0,100,1,'%'),kfS('+ Top','tsT',0,1000,1,'px'),kfS('+ Bottom','tsB',0,1000,1,'px'),kfS('+ Left','tsL',0,1000,1,'px'),kfS('+ Right','tsR',0,1000,1,'px')]:[]),
      lockIf(selectRow('Easing',[['smooth','Smooth'],['linear','Linear'],['ease-in','Ease in'],['ease-out','Ease out'],['overshoot','Overshoot'],['bounce','Bounce']],()=>c.ease,v=>all(x=>x.ease=v)),'Easing',x=>x.ease||'smooth'),mpRow(c,G,multi)));
    if(G.every(isPic))body.append(card('Crop','fit',
      ...(multi?[]:[h('div',{class:'btn-row'},isCropSel(c)?mini('check','Done',()=>setCropEdit(null),'on'):mini('fit','Crop on canvas',()=>{if(!visibleNow(c))seek(c.start);setCropEdit(c.id);}))]),
      kfS('Left','crL',0,99,.5,'%'),kfS('Right','crR',0,99,.5,'%'),kfS('Top','crT',0,99,.5,'%'),kfS('Bottom','crB',0,99,.5,'%'),kfS('Crop blur','crBl',0,300,1,'px'),kfS('Corner radius','rad',0,Math.max(S.w,S.h)/2,1,'px')));
    if(G.every(x=>x.type==='text'))body.append(card('Crop','fit',
      ...(multi||WD?[]:[h('div',{class:'btn-row'},isCropSel(c)?mini('check','Done',()=>setCropEdit(null),'on'):mini('fit','Crop on canvas',()=>{if(!visibleNow(c))seek(c.start);setCropEdit(c.id);}))]),
      kfS('Left','crL',0,99,.5,'%'),kfS('Right','crR',0,99,.5,'%'),kfS('Top','crT',0,99,.5,'%'),kfS('Bottom','crB',0,99,.5,'%'),kfS('Crop blur','crBl',0,300,1,'px')));
    if(!multi&&c.matte)body.append(card('Object','target',h('div',{class:'btn-row'},mini('target','Refine selection',()=>startObjSelect(c,true))),
      numS('Edge softness',{min:0,max:20,step:.5,unit:'px',def:0},x=>+x.mSoft||0,(x,v)=>x.mSoft=v),
      numS('Grow / shrink',{min:-8,max:8,step:1,def:0},x=>+x.mGrow||0,(x,v)=>x.mGrow=v)));
    if(G.every(canGrade)){const k0=HSL_SEL,hu=HSL_COLS.find(x=>x[0]===k0)[2],C=(hh,sa=95,l=55)=>`hsl(${hh} ${sa}% ${l}%)`;
      const used=k=>G.some(x=>['H','S','L'].some(q=>{const p='h'+k+q;return x.kf[p].length||Math.abs(x.p[p])>1e-4;}));
      const dots=h('div',{class:'hsl-dots'},h('button',{class:'hsl-pick'+(PICK_HSL?' on':''),title:'Pick a colour from the preview',html:icon('pipette',15),onclick:()=>setHslPick(!PICK_HSL)}),
        ...HSL_COLS.map(([k,l,hh])=>h('button',{class:'hsl-dot'+(k===k0?' on':'')+(used(k)?' used':''),style:`--c:${C(hh,90,58)}`,title:l+(used(k)?' (adjusted)':''),onclick:()=>{HSL_SEL=k;buildInspector();}})));
      const trk=(el,bg)=>{el.classList.add('hsl-f');el.querySelector('input[type=range]').style.setProperty('--trk',bg);return el;};
      const wh=h('div',{class:'cw-grid'},...WHEELS.map(([k,l])=>{const el=wheelUI(c,G,k,l,multi),PR=['R','G','B','S'].map(q=>'w'+k+q);return lockIf(el,l,x=>PR.map(p=>kfVal(x,p,localT(x))).join());}));
      body.append(card('Colors','palette',h('div',{class:'c-sub'},'HSL'),dots,
        trk(kfS('Hue','h'+k0+'H',-100,100,1,''),`linear-gradient(90deg,${C(hu-30)},${C(hu)},${C(hu+30)})`),
        trk(kfS('Saturation','h'+k0+'S',-100,100,1,''),`linear-gradient(90deg,${C(hu,0,50)},${C(hu)})`),
        trk(kfS('Brightness','h'+k0+'L',-100,100,1,''),`linear-gradient(90deg,${C(hu,90,8)},${C(hu)},${C(hu,90,92)})`),
        h('div',{class:'c-sub'},'Color wheels'),wh,
        h('div',{class:'btn-row'},mini('reset','Reset all colors',()=>{checkpoint();all(x=>{for(const p of GRADE_PROPS){x.p[p]=0;x.kf[p]=[];}});dirty=true;refreshAll();}))));}
    /* Shadow tab: Add shadow across the top; with 2+ shadows a row of tabs (Shadow 1, Shadow 2 …) picks the one shown below it.
       With several clips selected, the first clip's shadows are shown and each change goes to all of them. */
    {const nS=clamp(c.shN||1,1,SH_MAX);SH_TAB=clamp(SH_TAB,1,nS);const n=SH_TAB,K=k=>shK(k,n),O=x=>shOpt(x,n),o=O(c);
      const add=h('button',{class:'sh-add',html:icon('plus',14)+'Add shadow'});add.disabled=nS>=SH_MAX;if(nS>=SH_MAX)add.title=`Up to ${SH_MAX} shadows`;
      add.onclick=()=>{checkpoint();all(x=>{const m=clamp(x.shN||1,1,SH_MAX);if(m>=SH_MAX)return;const k=m+1,pv=kk=>kfVal(x,shK(kk,m),localT(x));
        // a new shadow starts where the last one is, pushed out as far again, fully on, so it shows straight away
        x.p[shK('shC',k)]=pv('shC');x.p[shK('shI',k)]=100;x.p[shK('shB',k)]=pv('shB');x.p[shK('shS',k)]=pv('shS')??100;x.p[shK('shX',k)]=(+pv('shX')||0)*2||16;x.p[shK('shY',k)]=(+pv('shY')||0)*2||16;
        for(const kk of SH_KEYS)x.kf[shK(kk,k)]=[];if(x.shx)delete x.shx[k];x.shN=k;});SH_TAB=clamp(c.shN||1,1,SH_MAX);dirty=true;refreshAll();};
      const parts=[add],lay=h('div',{style:G.some(x=>(O(x).shLayers||1)>1)?'':'display:none'});
      if(nS>1){const bar=h('div',{class:'sh-tabs'});for(let i=1;i<=nS;i++)bar.append(h('button',{class:i===n?'on':'',onclick:()=>{SH_TAB=i;buildInspector();}},'Shadow '+i));parts.push(bar);}
      parts.push(kfC('Color',K('shC')),
        kfS('Intensity',K('shI'),0,100,1,'%'),kfS('Size',K('shS'),10,300,1,'%'),kfS('Blur',K('shB'),0,200,1,'px'),kfS('Offset X',K('shX'),-300,300,1,'px'),kfS('Offset Y',K('shY'),-300,300,1,'px'),
        numS('Layers',{min:1,max:10,step:1,def:n===1?2:1,after:()=>{lay.style.display=G.some(x=>(O(x).shLayers||1)>1)?'':'none';}},x=>O(x).shLayers||1,(x,v)=>O(x).shLayers=Math.round(v)),lay);
      lay.append(lockIf(segRow('Color mode',[['brightness','Brightness'],['hue','Hue']],()=>o.shMode||'brightness',v=>{const m=v==='hue'?180:100;all(x=>{O(x).shMode=v;O(x).shStep=clamp(O(x).shStep||0,-m,m);});buildInspector();}),'Color mode',x=>O(x).shMode||'brightness'),
        o.shMode==='hue'?numS('Hue shift / layer',{min:-180,max:180,step:1,unit:'°',def:0},x=>O(x).shStep||0,(x,v)=>O(x).shStep=v)
                        :numS('Brightness / layer',{min:-100,max:100,step:1,unit:'%',def:n===1?-32:0},x=>O(x).shStep||0,(x,v)=>O(x).shStep=v));
      // remove this shadow: the ones after it move up a number
      if(nS>1)parts.push(h('div',{class:'btn-row'},mini('trash','Remove shadow '+n,()=>{checkpoint();all(x=>{const m=clamp(x.shN||1,1,SH_MAX);if(n>m)return;
        for(let i=n;i<m;i++){for(const kk of SH_KEYS){x.p[shK(kk,i)]=x.p[shK(kk,i+1)];x.kf[shK(kk,i)]=x.kf[shK(kk,i+1)];}const nx=shOpt(x,i+1),cur=shOpt(x,i);cur.shLayers=nx.shLayers;cur.shMode=nx.shMode;cur.shStep=nx.shStep;}
        for(const kk of SH_KEYS){x.p[shK(kk,m)]=kk==='shI'?0:x.p[kk];x.kf[shK(kk,m)]=[];}if(x.shx)delete x.shx[m];if(m===1){x.p.shI=0;}x.shN=Math.max(1,m-1);});
        SH_TAB=Math.max(1,n-1);dirty=true;refreshAll();},'danger')));
      body.append(card('Shadow','shadow',...parts));}
    if(G.every(x=>x.type==='text'))body.append(card('Glow','glow',lockIf(toggleRow('Glow',()=>!!c.glow,v=>all(x=>x.glow=v)),'Glow',x=>!!x.glow),kfC('Color','glowC'),
      kfS('Intensity','glowI',0,100,1,'%'),kfS('Size','glowB',0,300,1,'px'),
      kfS('Offset X','glowX',-300,300,1,'px'),kfS('Offset Y','glowY',-300,300,1,'px')));}
  if(MED){const on=TL.speedClip===c.id;
    const tb=mini('clock',on?'Done':'Speed up by time',()=>{TL.speedClip=on?null:c.id;renderTimeline();buildInspector();});if(on)tb.classList.add('on');
    tb.title=on?'Finish: trimming goes back to cutting the clip':'While on, dragging this clip’s edges in the timeline changes its speed instead of cutting it';
    // speed lives in the Clip tab, under its own heading
    const sp=[h('div',{class:'c-sub'},'Speed'),numS('Speed',{min:10,max:800,step:1,unit:'%',def:100,after:renderTimelineSoon},x=>Math.round((x.speed||1)*100),(x,v)=>{setSpeed(x,v/100);syncLink(x);}),
      lockIf(toggleRow('Reverse',()=>!!c.rev,v=>all(x=>{x.rev=v;syncLink(x);}),renderTimeline),'Reverse',x=>!!x.rev),...(multi?[]:[h('div',{class:'btn-row'},tb)])];
    const cc=[...body.children].find(x=>x.classList.contains('card')&&/^Clips?$/.test(x.querySelector('.card-h span').textContent));
    if(cc)cc.querySelector('.card-b').append(...sp);else body.append(card('Speed','clock',...sp.slice(1)));}
  // a video whose sound sits on its own (linked) audio clip is silent itself, so it has no Audio section — the audio clip has the volume
  if(MED&&!G.some(x=>x.type==='video'&&(x.noAud||linkOf(x))))body.append(card('Audio','vol',numS('Volume',{min:0,max:200,unit:'%',def:100},x=>x.volume,(x,v)=>x.volume=v)));
  /* the audio effects, for the Effects tab: the list (one clip) and Add audio effect (onto every selected clip with sound) */
  const afxParts=()=>{const out=[];if(!multi&&hasSound(c)){const af=c.fx.filter(isAfx);
      out.push(...(af.length?af.map(e=>{const d=EFFECTS[e.type];return h('div',{class:'list-item',onclick:()=>select({k:'fx',id:c.id,fx:e.id})},h('span',{class:'li-dot',style:`background:hsl(${d.hue} 88% 64%);box-shadow:0 0 8px hsl(${d.hue} 88% 64%)`}),h('span',{class:'li-t'},fxName(e)),h('span',{class:'li-s'},e.dur.toFixed(1)+'s'),
        h('button',{class:'li-x',title:'Remove',html:icon('x',13),onclick:ev=>{ev.stopPropagation();checkpoint();c.fx=c.fx.filter(f=>f!==e);refreshAll();}}));}):[h('div',{class:'dropzone'},'No audio effects yet')]));}
    if(G.some(hasSound))out.push(h('div',{class:'btn-row'},mini('plus','Add audio effect',()=>pickAudioEffect(c,G))));return out;};
  if(multi&&G.some(x=>x.type!=='audio')){const seen=new Set(),ids=new Set(G.map(x=>x.id)),rows=[];
    for(const x of [...G].sort((a,b)=>a.start-b.start))for(const e of x.fx){if(!e.grp||seen.has(e.grp))continue;seen.add(e.grp);
      const g=fxGrp(e),inSel=g.filter(o=>ids.has(o.c.id)).length,d=EFFECTS[e.type];if(!d)continue;
      rows.push(h('div',{class:'list-item',onclick:()=>select({k:'fx',id:x.id,fx:e.id})},h('span',{class:'li-dot',style:`background:hsl(${d.hue} 88% 64%);box-shadow:0 0 8px hsl(${d.hue} 88% 64%)`}),h('span',{class:'li-t'},fxName(e)),
        h('span',{class:'li-s'},inSel<g.length?`${inSel} of ${g.length} clips`:`${g.length} clips`),
        h('button',{class:'li-x',title:'Remove from all its clips',html:icon('x',13),onclick:ev=>{ev.stopPropagation();checkpoint();removeGrp(e);refreshAll();}})));}
    body.append(card('Effects','sparkle',...(rows.length?rows:[h('div',{class:'dropzone'},'No shared effects yet')]),
      ...(()=>{const V=G.filter(x=>x.type!=='audio').sort((a,b)=>a.start-b.start),ok=touchRun(V),b=mini('plus','Add effect to all',()=>pickEffect(c,G));
        b.disabled=!ok;if(!ok)b.title='Only for clips that touch, one right after another on the same track';
        return [h('div',{class:'hint'},ok?'An effect added here runs across all of them as one, from the start of the first to the end of the last, with one set of settings and keyframes. Sway swings on across the cuts and swipes at each one.'
          :'A multi-clip effect goes on clips that touch, one right after another on the same track. These don’t.'),h('div',{class:'btn-row'},b)];})()));}
  if(multi){body.append(card('Selected','copy',...G.map(x=>h('div',{class:'list-item',onclick:()=>select({k:'clip',id:x.id})},h('span',{class:'li-dot',style:`background:${TYPE_COL[x.type]}`}),h('div',{class:'li-t'},x.name,h('div',{class:'li-s'},fmtTC(x.start)+' · '+x.dur.toFixed(1)+'s'))))));
    // Add audio effect for every selected clip with sound: under the shared picture effects when there are some, else an Effects tab of its own
    const ap=afxParts();if(ap.length){const ex=[...body.children].find(x=>x.classList.contains('card')&&x.querySelector('.card-h span').textContent==='Effects');
      if(ex)ex.querySelector('.card-b').append(h('div',{class:'field',style:'margin-top:12px'},h('label',{},'Audio effects')),...ap);else body.append(card('Effects','sparkle',...ap));}
    return;}
  if(c.type==='audio'){
    const xrow=side=>{const b=side==='in'?(xfPrev(c)?c:null):xfNext(c),label=side==='in'?'From prev':'Into next';
      if(!b){const m=mini('plus','Add crossfade',()=>{});m.disabled=true;m.title=side==='in'?'No audio clip right before this one':'No audio clip right after this one';return h('div',{class:'slot-row'},h('span',{class:'sl-l'},label),m);}
      if(!isXf(b.tIn))return h('div',{class:'slot-row'},h('span',{class:'sl-l'},label),mini('plus','Add crossfade',()=>addXfade(c,side)));
      return h('div',{class:'slot-row'},h('span',{class:'sl-l'},label),h('div',{class:'list-item',onclick:()=>select({k:'trans',id:b.id,side:'in'})},h('span',{class:'li-dot',style:'background:var(--c-audio)'}),h('div',{class:'li-t'},'Crossfade',h('div',{class:'li-s'},xfD(b).toFixed(2)+'s · on cut')),
        h('button',{class:'li-x',title:'Remove',html:icon('x',13),onclick:ev=>{ev.stopPropagation();checkpoint();b.tIn=null;refreshAll();}})));};
    body.append(card('Crossfades','xfade',xrow('in'),xrow('out')));}
  if(c.type!=='audio'){
    const slotRow=(side)=>{const r=resolveSlot(c,side),t=r.c[r.side==='in'?'tIn':'tOut'],j=isJunction(r.c,r.side);
      const label=side==='in'?(j?'From prev':'Start'):(j?'Into next':'End');
      if(!t)return h('div',{class:'slot-row'},h('span',{class:'sl-l'},label),mini('plus',j?'Add between clips':side==='in'?'Add at start':'Add at end',()=>pickTrans(c,side)));
      const tr=TRANS_MAP[t.type],cv=h('canvas',{width:192,height:108});animTrans(cv,tr,true);
      return h('div',{class:'slot-row'},h('span',{class:'sl-l'},label),h('div',{class:'list-item',onclick:()=>select({k:'trans',id:r.c.id,side:r.side})},cv,h('div',{class:'li-t'},tr.name,h('div',{class:'li-s'},t.dur.toFixed(2)+'s')),
        h('button',{class:'li-x',title:'Remove',html:icon('x',13),onclick:ev=>{ev.stopPropagation();checkpoint();r.c[r.side==='in'?'tIn':'tOut']=null;refreshAll();}})));};
    if(!WD)body.append(card('Transitions','wand',slotRow('in'),slotRow('out')));// a word has no transitions of its own
    const vfx=c.fx.filter(e=>!isAfx(e)),list=vfx.length?vfx.map(e=>{const d=EFFECTS[e.type];return h('div',{class:'list-item',onclick:()=>select({k:'fx',id:c.id,fx:e.id,w:c._wi})},h('span',{class:'li-dot',style:`background:hsl(${d.hue} 88% 64%);box-shadow:0 0 8px hsl(${d.hue} 88% 64%)`}),h('span',{class:'li-t'},fxName(e)),h('span',{class:'li-s'},e.grp&&fxGrp(e).length>1?`${fxGrp(e).length} clips`:`${e.off.toFixed(1)}–${(e.off+e.dur).toFixed(1)}s`),
      h('button',{class:'li-x',title:isGrp(e)?'Remove (from all its clips)':'Remove',html:icon('x',13),onclick:ev=>{ev.stopPropagation();checkpoint();if(isGrp(e))removeGrp(e);else c.fx=c.fx.filter(f=>f!==e);refreshAll();}}));}):[h('div',{class:'dropzone'},'No effects yet')];
    const ap=afxParts();body.append(card('Effects','sparkle',...list,h('div',{class:'btn-row'},mini('plus','Add effect',()=>pickEffect(c))),
      ...(ap.length?[h('div',{class:'field',style:'margin-top:12px'},h('label',{},'Audio effects')),...ap]:[])));}
  else{const ap=afxParts();if(ap.length)body.append(card('Effects','sparkle',...ap));}
}
const selDesc=(c,f,t)=>[c&&`${c} clip${c>1?'s':''}`,f&&`${f} effect${f>1?'s':''}`,t&&`${t} transition${t>1?'s':''}`].filter(Boolean).join(', ');
function buildMultiInspector(body){const items=selItems(),n=k=>items.filter(i=>i.k===k).length,ord={clip:0,fx:1,trans:2};
  items.sort((a,b)=>ord[a.k]-ord[b.k]||clipById(a.id).start-clipById(b.id).start);
  const kinds=['clip','fx','trans'].filter(k=>n(k)).length;setHead('Selection',(kinds>1?`${items.length} items`:selDesc(n('clip'),n('fx'),n('trans')))+' selected','var(--p4)','copy');
  const row=i=>{const c=clipById(i.id);let dot,title,sub;
    if(i.k==='clip'){dot='var(--tx3)';title=c.name;sub=fmtTC(c.start)+' · '+c.dur.toFixed(1)+'s';}
    else if(i.k==='fx'){const e=c.fx.find(f=>f.id===i.fx),d=EFFECTS[e.type];dot=`hsl(${d.hue} 88% 64%)`;title=fxName(e);sub='Effect on '+c.name;}
    else{const t=c[i.side==='out'?'tOut':'tIn'];dot=isXf(t)?'var(--c-audio)':'var(--ac)';title=transName(t);sub=isXf(t)?'Crossfade into '+c.name:(i.side==='out'?'Transition at end of ':'Transition into ')+c.name;}
    return h('div',{class:'list-item',onclick:()=>select(i)},h('span',{class:'li-dot',style:`background:${dot}`}),h('div',{class:'li-t'},title,h('div',{class:'li-s'},sub)));};
  const btns=[mini('copy','Copy',doCopy)];if(n('clip'))btns.push(mini('copy','Duplicate',doDup));btns.push(mini('trash','Delete',doDelete,'danger'));
  body.append(card('Selected','copy',...items.map(row),h('div',{class:'btn-row'},...btns)));}
function backBar(c){return h('button',{class:'back',html:icon('back',14)+'Back to '+esc(c.name),onclick:()=>select({k:'clip',id:c.id,w:c._wi})});}
const JIT_OPEN=new Set();// which jitter font rows have their adjustments expanded (UI only)
function buildFxInspector(body,c,e){
  // on several clips (a group): settings are shared, so every change is copied to the rest, and they don't keyframe
  const d=EFFECTS[e.type],G=fxGrp(e),gn=G.length>1?G.length:1,sync=()=>{if(gn>1)syncGrp(e);};sync();
  setHead((d.audio?'Audio effect on ':gn>1?'':'Effect on ')+(gn>1?`Effect on ${gn} clips`:c.name),fxName(e),`hsl(${d.hue} 88% 64%)`,d.audio?'vol':'sparkle',v=>{for(const o of e.grp?fxGrp(e).map(o=>o.e):[e]){if(v===d.name)delete o.name;else o.name=v;}});
  body.append(backBar(c));
  const cv=h('canvas',{class:'big-prev',width:384,height:216});anims.add({cv,t0:performance.now()/1000,fn:t=>drawFxPreview(cv,e.type,t,fxAt(c,e,localT(c)),gn>1)});
  const parts=[cv];if(d.desc)parts.push(h('div',{class:'hint'},d.desc));
  if(gn>1)parts.push(h('div',{class:'hint',html:`One effect across <b>${gn} clips</b>, from the start of <b>${esc(G[0].c.name)}</b> to the end of <b>${esc(G[gn-1].c.name)}</b>. Keyframes are timed along the whole effect.`}),
    h('div',{class:'btn-row'},mini('copy','Select its clips',()=>setSel(G.map(o=>({k:'clip',id:o.c.id}))))));
  for(const p of d.params){
    if(p.solo&&gn>1||p.multi&&gn<2)continue;// Interval is for one clip, Times per clip for a group
    if(p.type==='select')parts.push(selectRow(p.label,p.options.map(o=>[o,o]),()=>e.params[p.k],v=>{e.params[p.k]=v;sync();}));
    else if(p.type==='fonts'){parts.push(h('div',{class:'field'},h('label',{},'Fonts')));
      // 3–6 fonts: × removes a row (not below 3), Add font appends the next library font not already used (up to 6)
      const fs=e.params.fonts,JMIN=3,JMAX=6,edit=fn=>{checkpoint();fn();sync();dirty=true;buildInspector();};
      // per-font adjustments live in params.fadj, index-aligned with fonts
      const fa=e.params.fadj||(e.params.fadj=[]);while(fa.length<fs.length)fa.push({s:100,x:0,y:0});fa.length=fs.length;
      fs.forEach((f,i)=>{const s=fontSelect(()=>fs[i],v=>{fs[i]=v;sync();}),a=fa[i],key=e.id+':'+i,open=JIT_OPEN.has(key);
        const tuned=()=>a.s!==100||a.x||a.y;
        const t=h('button',{class:'jit-t'+(open?' open':'')+(tuned()?' on':''),title:'Size & position for this font',html:icon('sliders',14),onclick:()=>{open?JIT_OPEN.delete(key):JIT_OPEN.add(key);buildInspector();}});
        const x=h('button',{class:'jit-x',title:fs.length>JMIN?'Remove font':`Text Jitter needs at least ${JMIN} fonts`,html:icon('x',13),onclick:()=>edit(()=>{fs.splice(i,1);fa.splice(i,1);})});x.disabled=fs.length<=JMIN;
        parts.push(h('div',{class:'jit-row'},h('span',{class:'jit-n'},String(i+1)),s,t,x));
        if(open){const after=()=>{t.classList.toggle('on',!!tuned());sync();};
          parts.push(h('div',{class:'jit-adj'},slider('Size',{min:20,max:300,step:1,unit:'%',def:100,get:()=>a.s,set:v=>a.s=v,after}),
            slider('Vertical',{min:-300,max:300,step:1,unit:'px',def:0,get:()=>a.y,set:v=>a.y=v,after}),
            slider('Horizontal',{min:-300,max:300,step:1,unit:'px',def:0,get:()=>a.x,set:v=>a.x=v,after})));}});
      const add=mini('plus','Add font',()=>edit(()=>{const f=FONTS.find(n=>!fs.includes(n))||FONTS[0];ensureFont(f);fs.push(f);fa.push({s:100,x:0,y:0});}));
      add.disabled=fs.length>=JMAX;add.title=fs.length>=JMAX?`Up to ${JMAX} fonts`:'Add another font to the cycle';
      parts.push(h('div',{class:'btn-row',style:'margin:8px 0 8px 20px'},add));}
    else if(p.type==='range'){const o=fxKf(c,e),[k0,k1]=p.keys;for(const k of p.keys)if(!o.kf[k])o.kf[k]=[];
      if(e.params[k0]==null){const d=e.params[p.k];e.params[k0]=d!=null?Math.round(d*.8):p.def[0];e.params[k1]=d!=null?Math.round(d*1.2):p.def[1];}// from before Distance was a range
      parts.push(rangeSlider(p.label,{min:p.min,max:p.max,step:p.step,unit:p.unit,def:p.def,get:()=>[kfVal(o,k0,localT(o)),kfVal(o,k1,localT(o))],
        set:(a,b)=>{setProp(o,k0,a);setProp(o,k1,b);},kf:{c:o,props:p.keys}}));}
    else if(p.kf||(!p.type&&p.kf!==false)){const o=fxKf(c,e);if(!o.kf[p.k])o.kf[p.k]=[];// every number setting keyframes
      parts.push(slider(p.label,{min:p.min,max:p.max,step:p.step,unit:p.unit,def:p.def,get:()=>kfVal(o,p.k,localT(o)),set:v=>setProp(o,p.k,v),kf:{c:o,prop:p.k}}));}
    else parts.push(slider(p.label,{min:p.min,max:p.max,step:p.step,unit:p.unit,def:p.def,get:()=>e.params[p.k],set:v=>{e.params[p.k]=v;sync();}}));}
  body.append(card('Settings','settings',...parts));
  if(gn>1){const sp=grpSpan(e);body.append(card('Timing','clock',h('div',{class:'hint',html:`Runs ${sp.d.toFixed(2)}s, from the start of <b>${esc(G[0].c.name)}</b> to the end of <b>${esc(G[gn-1].c.name)}</b>. Keyframe times count from its start.`}),
    h('div',{class:'btn-row'},mini('play','Preview',()=>{seek(sp.s);play();}),mini('trash','Remove',()=>{checkpoint();removeGrp(e);select({k:'clip',id:c.id});},'danger'))));return;}
  body.append(card('Timing','clock',
    slider('Starts at',{min:0,max:c.dur,step:.01,unit:'s',def:0,get:()=>e.off,set:v=>{e.off=clamp(v,0,c.dur-.1);e.dur=Math.min(e.dur,c.dur-e.off);},after:renderTimelineSoon}),
    slider('Length',{min:.1,max:c.dur,step:.01,unit:'s',def:()=>Math.max(.1,c.dur-e.off),get:()=>e.dur,set:v=>{e.dur=clamp(v,.1,c.dur-e.off);},after:renderTimelineSoon}),
    h('div',{class:'btn-row'},mini('fit','Full clip',()=>{checkpoint();e.off=0;e.dur=c.dur;refreshAll();}),mini('trash','Remove',doDelete,'danger'))));
}

function drawXfCurves(cv,d){const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.clearRect(0,0,W,H);g.fillStyle='#0b0d12';g.fillRect(0,0,W,H);
  const x0=W*.18,x1=W*.82,top=H*.18,bot=H*.84;g.strokeStyle='rgba(255,255,255,.18)';g.setLineDash([4,4]);g.beginPath();g.moveTo(W/2,8);g.lineTo(W/2,H-8);g.stroke();g.setLineDash([]);
  const curve=(col,f)=>{g.strokeStyle=col;g.lineWidth=3;g.beginPath();for(let i=0;i<=60;i++){const p=i/60,x=x0+(x1-x0)*p,y=bot-(bot-top)*f(p);i?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();};
  g.lineWidth=3;g.strokeStyle='#34d399';g.beginPath();g.moveTo(10,top);g.lineTo(x0,top);g.stroke();g.strokeStyle='#5b8cff';g.beginPath();g.moveTo(x1,top);g.lineTo(W-10,top);g.stroke();
  curve('#34d399',p=>Math.cos(p*Math.PI/2));curve('#5b8cff',p=>Math.sin(p*Math.PI/2));
  g.fillStyle='rgba(255,255,255,.6)';g.font='600 12px Inter,system-ui,sans-serif';g.textAlign='center';g.fillText('cut',W/2,H-6);g.fillText(d.toFixed(2)+'s',W/2,16);}
function buildXfadeInspector(body,c){const a=xfPrev(c),t=c.tIn,mx=xfMax(c);
  setHead(`${a.name} → ${c.name}`,'Crossfade','linear-gradient(135deg,#34d399,#5b8cff)','xfade');
  body.append(backBar(c));
  const cv=h('canvas',{class:'big-prev',width:384,height:216});const redraw=()=>drawXfCurves(cv,xfD(c));redraw();inspSync.push(redraw);
  body.append(card('Crossfade','xfade',cv,
    h('div',{class:'field row'},h('label',{},'Position'),h('span',{style:'font-size:11.5px;font-weight:600;color:var(--tx2)'},'On cut')),
    slider('Duration',{min:.1,max:Math.max(.2,mx),step:.05,unit:'s',def:()=>Math.min(XF_DEF,Math.max(.1,mx)),get:()=>t.dur,set:v=>t.dur=clamp(v,.1,Math.max(.1,mx)),after:renderTimelineSoon}),
    h('div',{class:'hint',html:`Fades <b>${esc(a.name)}</b> out while <b>${esc(c.name)}</b> fades in, centred on the cut. Each clip plays on past the cut for half the crossfade where its file has more sound.`}),
    h('div',{class:'btn-row'},mini('play','Preview',()=>{seek(Math.max(0,c.start-xfD(c)/2-1));play();}),mini('trash','Remove',doDelete,'danger'))));}
function buildTransInspector(body,c,side){
  const key=side==='in'?'tIn':'tOut',t=c[key],tr=TRANS_MAP[t.type],{prev,next}=neighbors(c),j=isJunction(c,side);
  setHead(j?`${prev.name} → ${c.name}`:side==='in'?`Start of ${c.name}`:`End of ${c.name}`,tr.name,'linear-gradient(135deg,#ff5ca8,#8f7cff)','wand');
  body.append(backBar(c));
  const cv=h('canvas',{class:'big-prev tr-prev',width:384,height:216});animTrans(cv,tr,true);
  const mx=transMax(c,side),lay=()=>transLayout(c.track).find(i=>i.owner===c&&i.side===side);
  const opts=j?[['outside','Before cut'],['center','On cut'],['inside','After cut']]:side==='in'?[['center','On edge'],['inside','In clip']]:[['inside','In clip'],['center','On edge']];
  const fitNote=h('div',{class:'hint'});const updNote=()=>{const z=lay();fitNote.innerHTML=z&&z.f<.999?`<b>Shortened to ${z.d.toFixed(2)}s</b> to fit next to its neighbours.`:'';};inspSync.push(updNote);updNote();
  const rule=j?`Blends <b>${esc(prev.name)}</b> into <b>${esc(c.name)}</b>. Where it runs past a clip's edge, that clip's first/last frame is held.`
    :side==='in'?`Fades in from black (or the tracks below).${prev?` It can't start before <b>${esc(prev.name)}</b> ends or overlap that clip's end transition.`:''}`
    :`Fades out to black (or the tracks below).${next?` It can't run into <b>${esc(next.name)}</b> or overlap that clip's start transition.`:''}`;
  body.append(card('Transition','wand',cv,
    h('div',{class:'btn-row'},mini('wand','Change style…',()=>pickTrans(c,side)),tr.custom?mini('pen','Edit in maker',()=>openMakerTab(tr.id)):null),
    segRow('Position',opts,()=>alignOf(t,j),v=>{t.align=v;const m=transMax(c,side);if(t.dur>m)t.dur=Math.max(.1,Math.floor(m*100)/100);refreshAll();}),
    slider('Duration',{min:.1,max:Math.max(.2,mx),step:.05,unit:'s',def:()=>Math.min(TR_DUR[t.type]||.8,Math.max(.1,mx)),get:()=>t.dur,set:v=>t.dur=clamp(v,.1,Math.max(.1,mx)),after:renderTimelineSoon}),
    fitNote,h('div',{class:'hint',html:rule}),
    h('div',{class:'btn-row'},mini('play','Preview',()=>{const z=lay();seek(Math.max(0,(z?z.s:c.start)-.5));play();}),mini('trash','Remove',doDelete,'danger'))));
}
