'use strict';
/* =====================================================================
   GET CLIPS — cut one media file into several media items.
   Right-click a video/audio item in Media → "Get clips" opens it alone on the timeline in a new tab. Split it up, press Save, pick and
   name the cuts; each becomes a media item of the project that opened the tab. A cut is stored as a small record that points at the
   original file and its window (sub:{of, lo, hi}) — nothing is re-encoded.
   ===================================================================== */
const CLIP_MSG='craftcut.newClips';
function binMenu(e,s){const mn=$('#ctx');mn.innerHTML='';
  const b=h('button',{class:'ctx-i',html:icon('scissors',14)+'<span>Get clips</span>'});b.disabled=s.kind==='image';b.onclick=()=>{closeCtx();openClipTab(s.id);};
  mn.append(h('div',{class:'ctx-h'},s.name),b);
  mn.classList.add('on');const r=mn.getBoundingClientRect();mn.style.left=Math.min(e.clientX,innerWidth-r.width-8)+'px';mn.style.top=Math.min(e.clientY,innerHeight-r.height-8)+'px';}
function openClipTab(id){saveProject(true);
  const w=window.open(location.pathname+'?getclips='+encodeURIComponent(id)+'&from='+encodeURIComponent(PROJ||''),'_blank');
  if(!w)toast('Your browser blocked the new tab — allow pop-ups for this page');}

/* =====================================================================
   TRANSITION MAKER — its own tab (?maker=new or ?maker=<id>, opened from the Add transition picker). It plays the recipe on the same
   example pictures as the transition previews. Save writes it to the shared list (every project sees it), tells open tabs and closes.
   ===================================================================== */
const CTR_MSG='craftcut.customTransMsg';
function ctrSaveList(l){try{localStorage.setItem(CTR_KEY,JSON.stringify(l));return true;}catch(e){toast('Couldn’t save — browser storage is full');return false;}}
function ctrBroadcast(){const m={n:Date.now()};try{localStorage.setItem(CTR_MSG,JSON.stringify(m));}catch(e){}try{const bc=new BroadcastChannel(CTR_MSG);bc.postMessage(m);bc.close();}catch(e){}}
function ctrChanged(){loadCustomTrans();dirty=true;if(typeof renderTimelineSoon==='function')renderTimelineSoon();}
window.addEventListener('storage',e=>{if(e.key===CTR_KEY||e.key===CTR_MSG)ctrChanged();});
try{const bc=new BroadcastChannel(CTR_MSG);bc.onmessage=ctrChanged;}catch(e){}
function openMakerTab(id,from,name){if(PROJ)saveProject(true);
  const w=window.open(location.pathname+'?maker='+encodeURIComponent(id||'new')+(from?'&from='+encodeURIComponent(from)+'&name='+encodeURIComponent(name||''):''),'_blank');if(!w)toast('Your browser blocked the new tab — allow pop-ups for this page');}
function deleteCustomTrans(id,after){const l=ctrList(),r=l.find(x=>x.id===id);if(!r)return;
  if(!confirm(`Delete “${r.name}”? Clips that already use it keep playing it.`))return;
  r.deleted=true;r.updated=Date.now();if(ctrSaveList(l)){ctrBroadcast();ctrChanged();if(after)after();}}

const tmK=(t,v,e)=>({t,v,e});
const TM_PRESETS=[
  ['crossfade','Crossfade',{kf:{'A.op':[tmK(0,100),tmK(1,0,'smooth')]},opt:{order:'A'}}],
  ['cut','Hard cut (blank)',{kf:{'B.op':[tmK(.49,0),tmK(.5,100,'hold')]}}],
  ['push','Push left',{kf:{'A.x':[tmK(0,0),tmK(1,-100,'inOut')],'B.x':[tmK(0,100),tmK(1,0,'inOut')],'A.smear':[tmK(0,0),tmK(.5,40,'inOut'),tmK(1,0,'inOut')],'B.smear':[tmK(0,0),tmK(.5,40,'inOut'),tmK(1,0,'inOut')]},opt:{A:{edge:'none'},B:{edge:'none'}}}],
  ['zoom','Zoom punch',{kf:{'A.zoom':[tmK(0,1),tmK(.5,4,'in')],'A.streak':[tmK(0,0),tmK(.5,70,'in')],'B.zoom':[tmK(.5,.35),tmK(1,1,'out')],'B.streak':[tmK(.5,70),tmK(1,0,'out')],'B.op':[tmK(.49,0),tmK(.5,100,'hold')]}}],
  ['spin','Spin',{kf:{'A.rot':[tmK(0,0),tmK(.5,180,'in')],'A.zoom':[tmK(0,1),tmK(.5,.6,'in')],'A.smear':[tmK(0,0),tmK(.5,60,'in')],'B.rot':[tmK(.5,-180),tmK(1,0,'out')],'B.zoom':[tmK(.5,1.6),tmK(1,1,'out')],'B.smear':[tmK(.5,60),tmK(1,0,'out')],'B.op':[tmK(.49,0),tmK(.5,100,'hold')]}}],
  ['iris','Circle reveal',{kf:{reveal:[tmK(0,0),tmK(1,100,'inOut')]},opt:{mask:'circle'}}],
  ['wipe','Soft wipe',{kf:{reveal:[tmK(0,0),tmK(1,100,'inOut')],feather:[tmK(0,6)]},opt:{mask:'linear'}}],
  ['flash','Flash cut',{kf:{flash:[tmK(0,0),tmK(.5,100,'in'),tmK(1,0,'out')],'B.op':[tmK(.49,0),tmK(.5,100,'hold')]}}],
  ['glitch','Glitch cut',{kf:{glitch:[tmK(0,0),tmK(.5,14,'in'),tmK(1,0,'out')],rgb:[tmK(0,0),tmK(.5,3,'in'),tmK(1,0,'out')],shake:[tmK(0,0),tmK(.5,2,'in'),tmK(1,0,'out')],'B.op':[tmK(.49,0),tmK(.5,100,'hold')]}}],
  ['stretch','Stretch left',{kf:{'A.sx':[tmK(0,1),tmK(.46,12,'in')],'A.smear':[tmK(0,0),tmK(.46,60,'in')],'B.sx':[tmK(.46,12),tmK(.5,1.7,'out'),tmK(1,1,'out')],'B.smear':[tmK(.46,40),tmK(.7,0,'out')],'B.op':[tmK(.45,0),tmK(.46,100,'hold')]},opt:{A:{ax:1},B:{ax:0}}}]];
const TM_EASES=[['smooth','Smooth'],['linear','Linear'],['in','Ease in (speeds up)'],['out','Ease out (slows down)'],['inOut','Ease in-out'],['back','Overshoot'],['bounce','Bounce'],['hold','Hold, then jump (cut)']];
const TM_PINS=[['.5,.5','Centre'],['0,.5','Left edge'],['1,.5','Right edge'],['.5,0','Top edge'],['.5,1','Bottom edge'],['0,0','Top left'],['1,0','Top right'],['0,1','Bottom left'],['1,1','Bottom right']];
const TM_KEPS=.004,TM_PW=960,TM_PH=540;
let TM=null;
function tmPreset(id){const p=TM_PRESETS.find(x=>x[0]===id)||TM_PRESETS[0];return tmNorm(JSON.parse(JSON.stringify(p[2])));}
function bootMaker(id,from,name){document.body.classList.remove('at-home');document.body.classList.add('maker-tab');
  const rec=id&&id!=='new'?ctrList().find(r=>r.id===id&&!r.deleted):null,fromOk=!rec&&from&&TM_PRESETS.some(p=>p[0]===from);// a new one can start from a recipe (a built-in's copy)
  TM={id:rec?rec.id:null,rec,name:rec?rec.name:fromOk&&name?name.slice(0,60):'My transition',dur:rec?rec.dur||1:1,def:rec?tmNorm(JSON.parse(JSON.stringify(rec.def))):tmPreset(fromOk?from:'crossfade'),
    t:0,playing:false,clock:performance.now(),dirty:false,sync:[],sel:null,undo:[],redo:[],last:null,lastT:0};
  TM.t=clamp(.5/TM.dur,0,1);TM.last=tmState();// opens paused, 0.5 s in
  document.title=(rec?rec.name:fromOk&&name?TM.name:'New transition')+'';tmBuild();tmPlay(false);tmSync();requestAnimationFrame(tmTick);
  window.addEventListener('beforeunload',e=>{if(TM&&TM.dirty&&!TM.saved){e.preventDefault();e.returnValue='';}});
  document.addEventListener('keydown',e=>{const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
    if(mod&&(k==='z'||k==='y')&&!typingIn(e.target)){e.preventDefault();(k==='y'||e.shiftKey)?tmRedo():tmUndo();return;}
    if(e.target.closest&&e.target.closest('input,select,textarea'))return;
    if(e.code==='Space'){e.preventDefault();tmPlay(!TM.playing);}
    else if((e.key==='Delete'||e.key==='Backspace')&&TM.sel){e.preventDefault();tmDelSel();}});}
function tmTouch(structural){TM.dirty=true;if(structural)tmLanes();else tmKbar();tmSync();}
function tmSync(){for(const f of TM.sync)f();tmHead();}
function tmPlay(on){TM.playing=on;TM.clock=performance.now()-TM.t*TM.dur*1000-300;const b=$('#tmPlay');if(b)b.innerHTML=icon(on?'pause':'play',16);}
function tmSeek(t){if(TM.playing)tmPlay(false);TM.t=clamp(Math.round(t*200)/200,0,1);tmSync();}
/* UNDO in the maker: the transition's state (keyframes, settings, length, name) is compared each frame; a change pushes the state
   before it. Changes coming less than 0.4 s apart (dragging a slider or a keyframe) make one step. */
const tmState=()=>JSON.stringify({def:TM.def,dur:TM.dur,name:TM.name});
function tmRecord(){const cur=tmState();if(cur===TM.last)return;const now=performance.now();
  if(now-TM.lastT>400){TM.undo.push(TM.last);if(TM.undo.length>200)TM.undo.shift();TM.redo.length=0;}TM.last=cur;TM.lastT=now;}
function tmRestore(st){const o=JSON.parse(st);TM.def=o.def;TM.dur=o.dur;TM.name=o.name;TM.last=st;TM.lastT=0;TM.sel=null;TM.dirty=true;
  const pl=TM.playing;tmBuild();tmPlay(pl);tmSync();}
function tmUndo(){tmRecord();if(!TM.undo.length)return;TM.redo.push(TM.last);tmRestore(TM.undo.pop());}
function tmRedo(){tmRecord();if(!TM.redo.length)return;TM.undo.push(TM.last);tmRestore(TM.redo.pop());}
function tmTick(){if(!TM)return;tmRecord();
  if(TM.playing){// a short hold on A, the transition, a short hold on B, again
    const cyc=TM.dur*1000+600,ph=(performance.now()-TM.clock)%cyc;TM.t=clamp((ph-300)/(TM.dur*1000),0,1);tmSync();}
  const cv=$('#tmCv');if(cv){const g=cv.getContext('2d'),W=cv.width,H=cv.height;resetG(g);g.fillStyle='#000';g.fillRect(0,0,W,H);
    try{tmRender(TM.def,g,scratchScene('A',W,H),scratchScene('B',W,H),W,H,TM.t,7);}catch(err){console.error(err);}resetG(g);}
  requestAnimationFrame(tmTick);}
/* keyframe edits — every property animates from its keyframes; with none it sits at its default */
function tmArr(key){return TM.def.kf[key]||(TM.def.kf[key]=[]);}
function tmSet(key,v){if(TM.playing)tmPlay(false);const sp=TM_PROPS[key];v=clamp(v,sp.min,sp.max);const arr=tmArr(key),was=arr.length,k=arr.find(k=>Math.abs(k.t-TM.t)<TM_KEPS);
  if(k)k.v=v;else{arr.push({t:TM.t,v,e:'smooth'});arr.sort((a,b)=>a.t-b.t);}tmTouch(!was||!k);}
function tmToggleKf(key){if(TM.playing)tmPlay(false);const arr=tmArr(key),i=arr.findIndex(k=>Math.abs(k.t-TM.t)<TM_KEPS);
  if(i>=0){if(TM.sel&&TM.sel.k===arr[i])TM.sel=null;arr.splice(i,1);if(!arr.length)delete TM.def.kf[key];}
  else{arr.push({t:TM.t,v:tmVal(TM.def,key,TM.t),e:'smooth'});arr.sort((a,b)=>a.t-b.t);}tmTouch(true);}
function tmClear(key){if(TM.sel&&TM.sel.key===key)TM.sel=null;delete TM.def.kf[key];tmTouch(true);}
function tmDelSel(){const s=TM.sel;if(!s)return;const arr=tmArr(s.key),i=arr.indexOf(s.k);if(i>=0)arr.splice(i,1);if(!arr.length)delete TM.def.kf[s.key];TM.sel=null;tmTouch(true);}
const tmPropName=key=>{const sp=TM_PROPS[key];return (sp.grp==='A'?'A · ':sp.grp==='B'?'B · ':'')+sp.label;};
const tmSecs=t=>(t*TM.dur).toFixed(2)+'s';
/* one property: label (drag to scrub), value, keyframe diamond, slider. Sizes use a log slider so 0.1× … 20× is even. */
function tmRow(key){const sp=TM_PROPS[key],lg=sp.log,toS=v=>lg?Math.log(v):v,fromS=s=>lg?Math.exp(s):s;
  const rg=h('input',{type:'range',min:toS(sp.min),max:toS(sp.max),step:lg?.001:sp.step}),num=h('input',{type:'number',step:sp.step,class:'num'});
  const inf=infRange(rg,lg?[-Infinity,Infinity]:infLim(sp.min,sp.max,sp.unit));
  const kb=h('button',{class:'kf-btn',title:'Add / remove a keyframe at the playhead',html:icon('diamond',11,2.4)}),lab=h('label',{title:'Drag to scrub · double-click to reset'},sp.label);
  const set=v=>{if(lg)v=Math.round(v/sp.step)*sp.step;tmSet(key,v);};
  rg.addEventListener('input',()=>set(fromS(+rg.value)));
  num.addEventListener('input',()=>{if(num.value!==''&&!isNaN(+num.value))tmSet(key,+num.value);});num.addEventListener('change',upd);
  kb.onclick=()=>tmToggleKf(key);lab.addEventListener('dblclick',()=>tmClear(key));
  lab.addEventListener('pointerdown',ev=>{ev.preventDefault();const x0=ev.clientX,s0=toS(tmVal(TM.def,key,TM.t)),span=toS(sp.max)-toS(sp.min);
    const mv=e2=>set(fromS(clamp(s0+(e2.clientX-x0)*span/320,inf.lim[0],inf.lim[1])));
    const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});
  const rb=resetBtn(sp.d,()=>tmVal(TM.def,key,TM.t),v=>{inf.reset();tmSet(key,v);},sp.step,sp.unit||'');
  const row=h('div',{class:'field tm-row'},h('div',{class:'f-top'},lab,rb.el,h('div',{class:'f-num'},num,sp.unit?h('span',{class:'unit'},sp.unit):null),kb),rg);
  function upd(){const v=tmVal(TM.def,key,TM.t),arr=TM.def.kf[key]||[];inf.fit(toS(v));rg.value=toS(v);if(document.activeElement!==num)num.value=fmtNum(v,sp.step);
    rg.style.setProperty('--pct',inf.pct(toS(v))+'%');
    const on=arr.some(k=>Math.abs(k.t-TM.t)<TM_KEPS);kb.className='kf-btn'+(on?' on':arr.length?' has':'');row.classList.toggle('anim',arr.length>0);rb.upd();}
  TM.sync.push(upd);upd();return row;}
/* a setting that doesn't animate (pin point, edges, mask shape…) */
function tmOptSlider(label,get,set,min,max,step,unit,def){const rg=h('input',{type:'range',min,max,step}),num=h('input',{type:'number',step,class:'num'}),inf=infRange(rg,infLim(min,max,unit));
  const rb=def==null?null:resetBtn(def,get,v=>{inf.reset();set(v);TM.dirty=true;upd();},step,unit||'');
  const upd=()=>{const v=get();inf.fit(v);rg.value=v;if(document.activeElement!==num)num.value=fmtNum(v,step);rg.style.setProperty('--pct',inf.pct(v)+'%');if(rb)rb.upd();};
  rg.addEventListener('input',()=>{set(+rg.value);TM.dirty=true;upd();});num.addEventListener('input',()=>{if(num.value!==''&&!isNaN(+num.value)){set(clamp(+num.value,...inf.lim));TM.dirty=true;upd();}});
  upd();TM.sync.push(()=>{if(document.activeElement!==num&&document.activeElement!==rg)upd();});
  return h('div',{class:'field'},h('div',{class:'f-top'},h('label',{style:'cursor:default'},label),rb&&rb.el,h('div',{class:'f-num'},num,unit?h('span',{class:'unit'},unit):null)),rg);}
function tmSeg(label,opts,get,set){const seg=h('div',{class:'seg'});const draw=()=>{seg.innerHTML='';for(const [v,l] of opts)seg.append(h('button',{class:get()===v?'on':'',onclick:()=>{set(v);TM.dirty=true;draw();}},l));};
  draw();TM.sync.push(()=>{});return h('div',{class:'field'},h('div',{class:'f-top'},h('label',{style:'cursor:default'},label)),seg);}
function tmSelect(label,opts,get,set){const s=h('select',{class:'sel'},...opts.map(([v,l])=>h('option',{value:v},l)));s.value=get();
  s.addEventListener('change',()=>{set(s.value);TM.dirty=true;});return h('div',{class:'field row'},h('label',{},label),s);}
function tmCard(title,ic,...kids){const c=card(title,ic,...kids);return c;}
function tmBuild(){let root=$('#tmk');if(root)root.remove();TM.sync=[];
  const o=TM.def.opt,name=h('input',{class:'txt tm-name',value:TM.name,maxlength:'60',spellcheck:'false',placeholder:'Name your transition'});
  name.addEventListener('input',()=>{TM.name=name.value;TM.dirty=true;});
  const dur=h('input',{type:'number',class:'num',min:'.1',max:'10',step:'.05',value:TM.dur});
  dur.addEventListener('input',()=>{const v=+dur.value;if(v>=.1&&v<=10){TM.dur=v;TM.dirty=true;tmPlay(TM.playing);tmLanes();}});
  const pre=h('select',{class:'sel',title:'Start again from a ready-made recipe'},h('option',{value:''},'Start from…'),...TM_PRESETS.map(p=>h('option',{value:p[0]},p[1])));
  pre.addEventListener('change',()=>{const v=pre.value;pre.value='';if(!v)return;if(TM.dirty&&!confirm('Replace everything with this starting point?'))return;
    TM.def=tmPreset(v);TM.sel=null;TM.dirty=true;tmBuild();});
  const save=h('button',{class:'btn primary',html:icon('check',15)+'Save'}),cancel=h('button',{class:'btn ghost'},'Cancel');
  save.onclick=tmSaveAndClose;cancel.onclick=()=>{if(TM.dirty&&!confirm('Close without saving this transition?'))return;TM.saved=true;closeClipTab();};
  const top=h('header',{class:'tm-top'},h('div',{class:'brand'},h('div',{class:'logo',html:icon('wand',15)}),h('span',{class:'tm-title'},TM.rec?'Edit transition':'Transition maker')),
    name,h('div',{class:'tm-dur'},h('span',{},'Length'),h('div',{class:'f-num'},dur,h('span',{class:'unit'},'s'))),pre,h('div',{class:'grow'}),cancel,save);
  // left: preview, transport, keyframe lanes
  const cv=h('canvas',{id:'tmCv',width:TM_PW,height:TM_PH});
  const play=h('button',{class:'icon-btn tm-play',id:'tmPlay',title:'Play / pause (Space)',onclick:()=>tmPlay(!TM.playing)});
  const axis=h('div',{class:'tm-axis',id:'tmAxis'});
  const left=h('div',{class:'tm-left'},h('div',{class:'tm-stage'},cv),
    h('div',{class:'tm-transport'},h('div',{class:'tm-lab'},play,h('span',{class:'tm-time',id:'tmTime'})),axis),
    h('div',{class:'tm-lanes',id:'tmLanes'}),h('div',{class:'tm-kbar',id:'tmKbar'}));
  axis.addEventListener('pointerdown',e=>{const r=axis.getBoundingClientRect(),mv=ev=>tmSeek((ev.clientX-r.left)/r.width);mv(e);axis.setPointerCapture(e.pointerId);
    axis.onpointermove=mv;axis.onpointerup=()=>{axis.onpointermove=null;};});
  // right: settings and every property
  const pinSel=L=>tmSelect('Pin point',TM_PINS,()=>{const f=TM_PINS.find(p=>p[0].split(',').map(Number).join()===[o[L].ax,o[L].ay].join());return f?f[0]:'.5,.5';},
    v=>{const [x,y]=v.split(',').map(Number);o[L].ax=x;o[L].ay=y;});
  const edge=L=>tmSeg('Edges (when it moves or shrinks)',[['none','Empty'],['mirror','Mirrored'],['repeat','Repeated']],()=>o[L].edge,v=>o[L].edge=v);
  const maskOpts=h('div',{class:'tm-maskopts'},
    tmOptSlider('Angle',()=>o.maskAngle,v=>o.maskAngle=v,-180,180,1,'°',tmOptDef().maskAngle),tmOptSlider('Count',()=>o.maskCount,v=>o.maskCount=v,1,40,1,'',tmOptDef().maskCount),
    tmOptSlider('Centre across',()=>o.maskX,v=>o.maskX=v,0,100,1,'%',tmOptDef().maskX),tmOptSlider('Centre down',()=>o.maskY,v=>o.maskY=v,0,100,1,'%',tmOptDef().maskY),
    tmRow('reveal'),tmRow('feather'));
  const showMask=()=>{maskOpts.hidden=o.mask==='none';};
  const maskSel=tmSelect('Shape',TM_MASKS,()=>o.mask,v=>{o.mask=v;showMask();});showMask();
  const flashC=h('input',{type:'color',class:'tm-col',value:o.flashColor,title:'Flash colour'});flashC.addEventListener('input',()=>{o.flashColor=flashC.value;TM.dirty=true;});
  const fxRows=TM_FX.map(([k])=>tmRow(k));fxRows[2].querySelector('.f-top').insertBefore(flashC,fxRows[2].querySelector('.f-num'));
  const right=h('div',{class:'tm-right'},
    tmCard('A — outgoing clip','film',pinSel('A'),edge('A'),...TM_LAYER.map(([k])=>tmRow('A.'+k))),
    tmCard('B — incoming clip','film',pinSel('B'),edge('B'),...TM_LAYER.map(([k])=>tmRow('B.'+k))),
    tmCard(o.order==='A'?'Mask (cuts A away)':'Mask (on B)','shapes',maskSel,maskOpts),
    tmCard('Effects (whole picture)','sparkle',...fxRows,tmOptSlider('RGB split angle',()=>o.rgbAngle,v=>o.rgbAngle=v,-180,180,1,'°',tmOptDef().rgbAngle)));
  root=h('div',{id:'tmk'},top,h('div',{class:'tm-body'},left,right));document.body.append(root);
  tmPlay(TM.playing);tmLanes();tmSync();}
/* the keyframe lanes: one per animated property, keyframes as diamonds — drag to retime, click to pick (ease / value / delete) */
function tmLanes(){const box=$('#tmLanes');if(!box)return;box.innerHTML='';const keys=TM_ORDER.filter(k=>(TM.def.kf[k]||[]).length);
  for(const key of keys){const arr=TM.def.kf[key],trk=h('div',{class:'tm-trk'});
    trk.addEventListener('pointerdown',e=>{if(e.target===trk){const r=trk.getBoundingClientRect();tmSeek((e.clientX-r.left)/r.width);}});
    for(const k of arr){const d=h('div',{class:'tm-kf'+(TM.sel&&TM.sel.k===k?' on':'')+(k.e==='hold'?' hold':''),title:`${tmSecs(k.t)} · ${fmtNum(k.v,TM_PROPS[key].step)}${TM_PROPS[key].unit}`});d.style.left=(k.t*100)+'%';
      d.addEventListener('pointerdown',e=>{e.stopPropagation();e.preventDefault();TM.sel={key,k};const r=trk.getBoundingClientRect();let moved=false;d.setPointerCapture(e.pointerId);
        box.querySelectorAll('.tm-kf.on').forEach(x=>x.classList.remove('on'));d.classList.add('on');tmKbar();
        d.onpointermove=ev=>{const t=clamp(Math.round((ev.clientX-r.left)/r.width*200)/200,0,1);if(t===k.t)return;moved=true;k.t=t;d.style.left=(t*100)+'%';arr.sort((a,b)=>a.t-b.t);TM.dirty=true;tmSync();tmKbar();};
        d.onpointerup=()=>{d.onpointermove=null;if(!moved)tmSeek(k.t);else tmLanes();};});
      trk.append(d);}
    box.append(h('div',{class:'tm-lane'},h('div',{class:'tm-lab'},h('span',{},tmPropName(key)),h('button',{class:'tm-x',title:'Remove all its keyframes',html:icon('x',11),onclick:()=>tmClear(key)})),trk));}
  box.append(h('div',{class:'tm-ph',id:'tmPh'}));tmKbar();tmHead();}
function tmKbar(){const bar=$('#tmKbar');if(!bar)return;bar.innerHTML='';const s=TM.sel;
  if(!s||!(TM.def.kf[s.key]||[]).includes(s.k)){TM.sel=null;return;}
  const sp=TM_PROPS[s.key],first=TM.def.kf[s.key][0]===s.k,ease=h('select',{class:'sel',disabled:first},...TM_EASES.map(([v,l])=>h('option',{value:v},l)));ease.value=s.k.e||'smooth';
  ease.addEventListener('change',()=>{s.k.e=ease.value;tmTouch(true);});
  const val=h('input',{type:'number',class:'num',step:sp.step,value:fmtNum(s.k.v,sp.step)});val.addEventListener('change',()=>{if(!isNaN(+val.value)){s.k.v=clamp(+val.value,sp.min,sp.max);tmTouch(false);}});
  bar.append(h('b',{},tmPropName(s.key)),h('span',{class:'tm-dim'},'at '+tmSecs(s.k.t)),h('div',{class:'f-num'},val,h('span',{class:'unit'},sp.unit)),
    h('span',{class:'tm-dim'},first?'first keyframe':'getting here:'),ease,h('button',{class:'mini danger tm-del',onclick:tmDelSel,html:icon('trash',13)+'Delete'}));}
function tmHead(){const p=TM.t,ph=$('#tmPh'),ax=$('#tmAxis'),tt=$('#tmTime');
  if(ax){ax.style.setProperty('--p',p);if(!ax.childElementCount)for(let i=0;i<=4;i++)ax.append(h('span',{class:'tm-tick',style:`left:${i*25}%`}));
    [...ax.children].forEach((s,i)=>s.textContent=(+(i/4*TM.dur).toFixed(2))+'s');}
  if(ph)ph.style.setProperty('--p',p);if(tt)tt.textContent=tmSecs(TM.t);}
function tmSaveAndClose(){const name=(TM.name||'').trim()||'My transition',l=ctrList(),now=Date.now();
  const kf={};for(const [k,a] of Object.entries(TM.def.kf))if(a&&a.length)kf[k]=a.map(x=>({t:+x.t.toFixed(4),v:+(+x.v).toFixed(4),e:x.e||'smooth'}));
  const rec={id:TM.id||uid('cx'),name,dur:TM.dur,def:{kf,opt:TM.def.opt},updated:now};const i=l.findIndex(r=>r.id===rec.id);
  if(i>=0)l[i]={...l[i],...rec,deleted:false};else l.push({...rec,created:now});
  if(!ctrSaveList(l))return;ctrBroadcast();TM.saved=true;TM.dirty=false;toast(`Saved “${name}” to your transitions`);setTimeout(closeClipTab,350);}

/* ---------- the Get clips tab ---------- */
let CT=null;
async function bootClipTab(id,from){CT={id,from};document.body.classList.remove('at-home');document.body.classList.add('clip-tab');
  $('#ctSave').innerHTML=icon('check',15)+'Save';$('#ctCancel').onclick=cancelClipTab;$('#ctSave').onclick=openCutDialog;
  $('#ctTitle').innerHTML=icon('scissors',15)+'<span>Get clips</span>';
  const s=await ensureSource(id);
  if(!s||s.kind==='image'){$('#ctTitle').innerHTML=icon('scissors',15)+'<span>That media couldn’t be loaded</span>';$('#ctSave').disabled=true;return;}
  $('#ctTitle').append(' · ',h('b',{},s.name));document.title=s.name+' — Get clips';
  const st=JSON.parse(S_DEFAULT);S.bg=st.bg;S.fps=st.fps;S.tracks=st.tracks;S.clips=[];
  if(s.w&&s.h){S.w=s.w;S.h=s.h;}else{S.w=st.w;S.h=st.h;}
  const lo=s.lo||0,c=newClip(s.kind,{track:defaultTrack(s.kind),start:0,dur:s.duration-lo,in:lo,src:id,name:s.name});S.clips.push(c);
  UNDO.length=0;REDO.length=0;SEL={k:'clip',id:c.id};P.t=0;
  resizeView();renderBin();refreshAll();updUndoBtns();requestAnimationFrame(()=>{fitZoom();refreshAll();});
  if(s.kind==='video')detectFps(s.url).then(f=>{if(!f)return;const n=clamp(snapFps(f),1,120);if(n!==S.fps){S.fps=n;setZoom(TL.pps);}});}
const clipTabCuts=()=>CT?S.clips.filter(c=>c.src===CT.id).sort((a,b)=>a.start-b.start||a.track.localeCompare(b.track)):[];
function cancelClipTab(){if(clipTabCuts().length>1&&!confirm('Close without saving these clips?'))return;closeClipTab();}
function closeClipTab(){window.close();
  // window.close only works for tabs a script opened; otherwise say it's done
  setTimeout(()=>{if(!window.closed)toast('Done — you can close this tab');},250);}

/* still frames for the dialog / the media tiles, one seek at a time */
async function cutThumbs(s,times){const out=times.map(()=>s.thumb||'');if(s.kind!=='video')return out;
  const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=s.url;if(!await once(v,'loadedmetadata'))return out;
  for(let i=0;i<times.length;i++){v.currentTime=Math.min(times[i]+SEEK_PAD,(v.duration||Infinity)-SEEK_PAD);if(await once(v,'seeked',4000))try{out[i]=makeThumb(v,s.w,s.h);}catch(e){}}
  v.removeAttribute('src');v.load();return out;}
const fmtCutT=t=>{const m=Math.floor(t/60),r=t-m*60;return `${m}:${r<10?'0':''}${r.toFixed(2)}`;};

async function openCutDialog(){if(P.playing)pause();const s=SOURCES[CT.id],cuts=clipTabCuts();if(!s)return;
  if(!cuts.length){toast('There are no clips left on the timeline');return;}
  const rows=cuts.map((c,i)=>{const lo=c.in,hi=Math.min(s.duration,c.in+c.dur*(c.speed||1));return {lo,hi,on:true,name:cuts.length>1?`${s.name} ${i+1}`:s.name,thumb:''};});
  const list=$('#cutList');list.innerHTML='';
  const count=()=>{const n=rows.filter(r=>r.on).length;$('#cutGo').textContent=n?`Save ${n} clip${n>1?'s':''}`:'Save';$('#cutGo').disabled=!n;
    $('#cutAll').textContent=n===rows.length?'Select none':'Select all';};
  rows.forEach(r=>{const th=h('div',{class:'cut-th',html:s.kind==='audio'?icon('music',20):''}),ck=h('button',{class:'cut-ck',title:'Save this clip',html:icon('check',14)});
    const nm=h('input',{class:'cut-name',value:r.name,spellcheck:'false',maxlength:'80'});nm.addEventListener('input',()=>{r.name=nm.value;});
    nm.addEventListener('keydown',e=>{if(e.key==='Enter')$('#cutGo').click();if(e.key==='Escape')closeCutDialog();});
    const row=h('div',{class:'cut-row'},ck,th,h('div',{class:'cut-mid'},nm,h('div',{class:'cut-rng'},`${fmtCutT(r.lo)} – ${fmtCutT(r.hi)} · ${(r.hi-r.lo).toFixed(2)}s`)));
    ck.onclick=()=>{r.on=!r.on;row.classList.toggle('off',!r.on);count();};r.row=row;r.th=th;list.append(row);});
  $('#cutAll').onclick=()=>{const all=rows.every(r=>r.on);rows.forEach(r=>{r.on=!all;r.row.classList.toggle('off',all);});count();};
  $('#cutBack').onclick=closeCutDialog;$('#cutGo').onclick=()=>saveCuts(s,rows.filter(r=>r.on));
  count();$('#cutModal').classList.add('on');setTimeout(()=>{const f=list.querySelector('.cut-name');if(f){f.focus();f.select();}},30);
  const th=await cutThumbs(s,rows.map(r=>r.lo+Math.min(.5,(r.hi-r.lo)*.25)));
  rows.forEach((r,i)=>{r.thumb=th[i];if(th[i])r.th.style.backgroundImage=`url('${th[i]}')`;});}
function closeCutDialog(){$('#cutModal').classList.remove('on');}
$('#cutModal').addEventListener('pointerdown',e=>{if(e.target.id==='cutModal')closeCutDialog();});

async function saveCuts(s,rows){if(!rows.length)return;const go=$('#cutGo');go.disabled=true;go.textContent='Saving…';
  const of=s.sub?s.sub.of:s.id,ids=[];
  try{for(const r of rows){const id=uid('s'),name=(r.name||'').trim()||s.name;
      await MDB.put({id,name,kind:s.kind,sub:{of,lo:r.lo,hi:r.hi},thumb:r.thumb||s.thumb||'',duration:r.hi-r.lo,w:s.w||0,h:s.h||0,global:false,added:Date.now()});ids.push(id);}}
  catch(e){toast('Couldn’t save the clips — browser storage may be full');go.disabled=false;go.textContent='Save';return;}
  // add them to the project's media: straight into its saved data (in case it isn't open) and tell any tab that has it open
  if(CT.from){const d=lsGet(LS_P(CT.from),null);if(d){d.bin=[...(d.bin||[]),...ids.filter(i=>!(d.bin||[]).includes(i))];lsSet(LS_P(CT.from),d);}}
  const msg={from:CT.from,ids,n:Date.now()};try{localStorage.setItem(CLIP_MSG,JSON.stringify(msg));}catch(e){}
  try{const bc=new BroadcastChannel(CLIP_MSG);bc.postMessage(msg);bc.close();}catch(e){}
  closeCutDialog();S.clips=[];CT.saved=true;refreshAll();closeClipTab();}

/* ---------- the project tab picks up cuts saved in a Get clips tab ---------- */
function takeNewClips(m){if(!m||!PROJ||m.from!==PROJ||CT)return;const add=(m.ids||[]).filter(i=>!BIN.includes(i));if(!add.length)return;
  BIN.push(...add);renderBin();Promise.all(add.map(ensureSource)).then(()=>{renderBin();saveProject(true);});
  toast(`Added ${add.length} clip${add.length>1?'s':''} to Media`);}
window.addEventListener('storage',e=>{if(e.key===CLIP_MSG&&e.newValue)try{takeNewClips(JSON.parse(e.newValue));}catch(err){}});
try{const bc=new BroadcastChannel(CLIP_MSG);bc.onmessage=e=>takeNewClips(e.data);}catch(e){}
