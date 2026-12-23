'use strict';
/* =====================================================================
   PROJECTS & GLOBAL MEDIA
   Project data (tracks, clips, settings) auto-saves to localStorage. Media files are far too big for localStorage (~5 MB),
   so the files themselves live in IndexedDB, keyed by source id; projects just list the ids they use.
   ===================================================================== */
const MDB={_p:null,
  open(){return this._p||(this._p=new Promise((res,rej)=>{const r=indexedDB.open('splice-studio',1);r.onupgradeneeded=()=>r.result.createObjectStore('media',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}));},
  tx(mode,fn){return this.open().then(db=>new Promise((res,rej)=>{const t=db.transaction('media',mode),r=fn(t.objectStore('media'));let out;if(r)r.onsuccess=()=>out=r.result;t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error);}));},
  put(rec){return this.tx('readwrite',st=>st.put(rec));},get(id){return this.tx('readonly',st=>st.get(id));},
  all(){return this.tx('readonly',st=>st.getAll());},del(id){return this.tx('readwrite',st=>st.delete(id));}};
function storeMedia(src,file,global){return MDB.put({id:src.id,name:file.name,type:file.type,blob:file,global:!!global,kind:src.kind,thumb:src.thumb||'',
  duration:isFinite(src.duration)?src.duration:null,w:src.w||0,h:src.h||0,added:Date.now()}).catch(()=>toast('Couldn’t store '+file.name+' — browser storage may be full'));}
const _loadingSrc={};
function ensureSource(id){if(SOURCES[id])return Promise.resolve(SOURCES[id]);
  return _loadingSrc[id]||(_loadingSrc[id]=MDB.get(id).then(async r=>{if(!r)return null;
    if(!r.sub)return loadSource(new File([r.blob],r.name,{type:r.type}),id);
    // a saved cut: load its file under the cut's id, then narrow it to the cut's window
    const f=await MDB.get(r.sub.of);if(!f)return null;const s=await loadSource(new File([f.blob],f.name,{type:f.type}),id);if(!s)return null;
    s.name=r.name;s.lo=r.sub.lo;s.duration=Math.min(s.duration,r.sub.hi);s.sub=r.sub;if(r.thumb)s.thumb=r.thumb;return s;})
    .catch(()=>null).finally(()=>{delete _loadingSrc[id];}));}

// storage names keep the original 'splice' prefix so projects saved before the CraftCut rename still load
const LS_INDEX='splice.projects',LS_P=id=>'splice.p.'+id;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true;}catch(e){toast('Couldn’t save — browser storage is full');return false;}};
/* inspector width: drag its inner edge (668px is the smallest); remembered in this browser; double-click the edge to go back to the smallest */
const INSP_MIN=668;let INSP_W=lsGet('craftcut.inspW',INSP_MIN);
function applyInspW(){const max=Math.max(INSP_MIN,innerWidth-304-320);// always leaves room for the library and a usable preview
  document.body.style.setProperty('--inspW',Math.round(clamp(INSP_W,INSP_MIN,max))+'px');}
window.addEventListener('resize',applyInspW);applyInspW();
{const gr=$('#inspGrip');let drag=null;
  gr.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();const r=gr.parentElement.getBoundingClientRect();drag={x0:e.clientX,w0:r.width};gr.setPointerCapture(e.pointerId);gr.classList.add('drag');document.body.style.cursor='ew-resize';});
  gr.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x0;INSP_W=drag.w0+(document.body.classList.contains('swap')?dx:-dx);applyInspW();
    INSP_W=parseFloat(getComputedStyle(document.body).getPropertyValue('--inspW'));window.dispatchEvent(new Event('resize'));});
  const end=()=>{if(!drag)return;drag=null;gr.classList.remove('drag');document.body.style.cursor='';lsSet('craftcut.inspW',INSP_W);};
  gr.addEventListener('pointerup',end);gr.addEventListener('pointercancel',end);
  gr.addEventListener('dblclick',()=>{INSP_W=INSP_MIN;applyInspW();lsSet('craftcut.inspW',INSP_W);window.dispatchEvent(new Event('resize'));});}
const projIndex=()=>lsGet(LS_INDEX,[]);
const saveIndex=l=>lsSet(LS_INDEX,l);
function updMeta(id,patch){const l=projIndex(),m=l.find(x=>x.id===id);if(m){Object.assign(m,patch);saveIndex(l);}return m;}
let PROJ=null,lastSaved='';
const projData=()=>({v:1,S:JSON.parse(snapState()),bin:[...BIN],t:P.t,zoom:TL.pps,scroll:[+((tlScroll.scrollLeft-LP)/TL.pps).toFixed(4),tlScroll.scrollTop],fpsAuto,tlFrac:TL_FRAC});
const projKey=d=>JSON.stringify({...d,t:0,zoom:0,scroll:0});// playhead moves / zooming / scrolling alone don't count as edits
const viewKey=d=>d.t.toFixed(3)+'|'+d.zoom.toFixed(4)+'|'+d.scroll.join(',');let lastView='';
function projThumb(){try{if(!S.clips.length)return '';const w=320,cv=document.createElement('canvas');cv.width=w;cv.height=Math.round(w*S.h/S.w);renderFrame(P.t,cv,w/S.w);return cv.toDataURL('image/jpeg',.72);}catch(e){return '';}}
function saveProject(force){if(!PROJ||P.exporting)return;const d=projData(),key=projKey(d),name=($('#projName').value||'').trim()||'Untitled project';
  const meta=projIndex().find(m=>m.id===PROJ);if(!meta)return;const changed=key!==lastSaved||meta.name!==name,vk=viewKey(d);
  if(!force&&!changed){if(vk!==lastView&&!P.playing&&lsSet(LS_P(PROJ),d))lastView=vk;return;}// only the playhead / zoom moved: keep them, quietly
  if(!lsSet(LS_P(PROJ),d))return;lastSaved=key;lastView=vk;updMeta(PROJ,{name,...(changed?{updated:Date.now()}:{}),thumb:projThumb()});}
setInterval(()=>{if(PROJ&&!homeOpen())saveProject();},1500);
window.addEventListener('pagehide',()=>saveProject(true));
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveProject(true);});
$('#projName').addEventListener('change',()=>saveProject(true));

function newProject(){const id=uid('p'),now=Date.now(),l=projIndex();
  if(!lsSet(LS_P(id),{v:1,S:JSON.parse(S_DEFAULT),bin:[],t:0,fpsAuto:false}))return;
  l.unshift({id,name:'Untitled project',created:now,opened:now,updated:now,thumb:''});saveIndex(l);openProject(id);}
async function openProject(id){const meta=projIndex().find(m=>m.id===id),d=lsGet(LS_P(id),null);if(!meta||!d){toast('That project couldn’t be found');showHome();return;}
  if(P.playing)pause();closeCtx();closeGlobalCard();
  for(const k in MEDIA){const el=MEDIA[k].el;try{el.pause();el.removeAttribute('src');el.load();}catch(e){}delete MEDIA[k];}
  const st=d.S;S.w=st.w;S.h=st.h;S.bg=st.bg;S.fps=st.fps;S.tracks=st.tracks;S.clips=st.clips;S.clips.forEach(fixClip);ensureMattes();if(OBJ.on)objEnd();OV.crop=OV.edit=null;if(DRAW.on)endShapeDraw(false);
  BIN.length=0;BIN.push(...(d.bin||[]));UNDO.length=0;REDO.length=0;SEL=null;TL.speedClip=null;TL.extent=0;P.t=d.t||0;fpsAuto=d.fpsAuto??S.clips.length>0;
  TL_FRAC=d.tlFrac||TL_DEFAULT;applyTlH();
  PROJ=id;$('#projName').value=meta.name;updMeta(id,{opened:Date.now()});
  history.replaceState(null,'','#'+id);document.body.classList.remove('at-home');
  resizeView();renderBin();refreshAll();updUndoBtns();setZoom(d.zoom||80);if(d.scroll)restoreScroll(d.scroll);else centerPlayhead(false);
  {const d0=projData();lastSaved=projKey(d0);lastView=viewKey(d0);}
  const missing=[];await Promise.all(BIN.map(async sid=>{if(!await ensureSource(sid))missing.push(sid);}));
  if(PROJ!==id)return;renderBin();refreshAll();dirty=true;
  if(missing.length)toast(`${missing.length} media file${missing.length>1?'s are':' is'} missing from this browser`);}
const homeOpen=()=>document.body.classList.contains('at-home');
function showHome(){if(DRAW.on)endShapeDraw(false);if(PROJ)saveProject(true);if(P.playing)pause();PROJ=null;closeCtx();closeGlobalCard();
  document.body.classList.add('at-home');history.replaceState(null,'',location.pathname+location.search);renderHome();}
function fmtOpened(ts){if(!ts)return '';const d=new Date(ts),n=new Date();
  return d.toDateString()===n.toDateString()?d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});}
function renderHome(){const q=$('#homeSearch').value.trim().toLowerCase(),all=projIndex(),list=all.filter(m=>!q||m.name.toLowerCase().includes(q)).sort((a,b)=>(b.opened||0)-(a.opened||0));
  const g=$('#projGrid');g.innerHTML='';const em=$('#homeEmpty');em.hidden=!!list.length;
  em.textContent=all.length?`No projects match “${q}”.`:'No projects yet';
  for(const m of list){const more=h('button',{class:'pc-more',title:'More',html:icon('dots',16)});
    const card=h('div',{class:'pcard',tabindex:'0',title:m.name},
      h('div',{class:'pc-thumb'},m.thumb?h('img',{src:m.thumb,alt:''}):h('span',{class:'pc-ph'},m.name)),
      h('div',{class:'pc-meta'},h('div',{class:'pc-name'},m.name),h('div',{class:'pc-row'},h('span',{class:'pc-ic',html:icon('film',14)}),h('span',{class:'pc-date'},'Opened '+fmtOpened(m.opened)),more)));
    card.onclick=()=>openProject(m.id);card.onkeydown=e=>{if(e.key==='Enter'&&e.target===card)openProject(m.id);};
    more.onclick=e=>{e.stopPropagation();projMenu(e,m,card);};card.oncontextmenu=e=>{e.preventDefault();projMenu(e,m,card);};g.append(card);}}
function projMenu(e,m,card){const mn=$('#ctx');mn.innerHTML='';
  const it=(ic,l,fn,danger)=>{const b=h('button',{class:'ctx-i'+(danger?' danger':''),html:icon(ic,14)+`<span>${l}</span>`});b.onclick=()=>{closeCtx();fn();};return b;};
  mn.append(h('div',{class:'ctx-h'},m.name),it('film','Open',()=>openProject(m.id)),it('type','Rename',()=>renameProject(m,card)),it('copy','Make a copy',()=>copyProject(m)),
    h('div',{class:'ctx-sep'}),it('trash','Delete',()=>deleteProject(m),true));
  mn.classList.add('on');const r=mn.getBoundingClientRect();mn.style.left=Math.min(e.clientX,innerWidth-r.width-8)+'px';mn.style.top=Math.min(e.clientY,innerHeight-r.height-8)+'px';}
function renameProject(m,card){const box=card.querySelector('.pc-name'),i=h('input',{value:m.name,spellcheck:'false'});box.innerHTML='';box.append(i);i.focus();i.select();
  i.onclick=e=>e.stopPropagation();let done=false;const fin=ok=>{if(done)return;done=true;const v=i.value.trim();if(ok&&v)updMeta(m.id,{name:v});renderHome();};
  i.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')fin(true);else if(e.key==='Escape')fin(false);};i.onblur=()=>fin(true);}
function copyProject(m){const d=lsGet(LS_P(m.id),null);if(!d)return;const id=uid('p'),now=Date.now();if(!lsSet(LS_P(id),d))return;
  const l=projIndex();l.unshift({...m,id,name:'Copy of '+m.name,created:now,opened:now,updated:now});saveIndex(l);renderHome();toast('Copied “'+m.name+'”');}
function deleteProject(m){if(!confirm(`Delete “${m.name}”? This can’t be undone.`))return;try{localStorage.removeItem(LS_P(m.id));}catch(e){}
  saveIndex(projIndex().filter(x=>x.id!==m.id));renderHome();gcMedia();toast('Deleted “'+m.name+'”');}
/* drop stored files that no project uses any more and that aren't in global media */
async function gcMedia(){const used=new Set();for(const m of projIndex()){const d=lsGet(LS_P(m.id),null);if(!d)continue;(d.bin||[]).forEach(id=>used.add(id));((d.S&&d.S.clips)||[]).forEach(c=>c.src&&used.add(c.src));}
  if(PROJ){BIN.forEach(id=>used.add(id));S.clips.forEach(c=>c.src&&used.add(c.src));}
  try{const all=await MDB.all();for(const r of all)if(r.sub&&used.has(r.id))used.add(r.sub.of);// a cut in use keeps its file
    for(const r of all)if(!r.font&&!r.global&&!used.has(r.id))await MDB.del(r.id);}catch(e){}}

/* ---------- Global media: a big card over a blurred backdrop (same overlay as the font picker).
   On Home it manages the library (upload / remove); in the editor, clicking a file adds it to this project. ---------- */
let GM=null;
function closeGlobalCard(){if(GM)closePicker();}
async function openGlobalCard(anchor,manage){closeGlobalCard();const pk=$('#picker');pk.innerHTML='';
  const grid=h('div',{class:'pk-grid gm'}),q=h('input',{class:'txt pk-search',placeholder:'Search…',spellcheck:'false'});
  const fin=h('input',{type:'file',multiple:true,accept:'video/*,image/*,audio/*',hidden:true});
  const up=manage?mini('upload','Upload',()=>fin.click()):null;if(up)up.classList.add('gm-up');
  const card=h('div',{class:'pk-card gm-card'+(manage?'':' pick'),role:'dialog','aria-label':'Global media'},
    h('div',{class:'pk-head'},h('span',{class:'gm-ic',html:icon('folder',18)}),h('div',{class:'pk-title'},'Global media'),
      q,up,h('button',{class:'icon-btn',title:'Close (Esc)',html:icon('x',16),onclick:closePicker})),grid,fin);
  pk.append(card);pk.classList.add('on');GM={card};setTimeout(()=>q.focus(),30);
  let recs=[];
  const fill=()=>{if(!GM||GM.card!==card)return;grid.innerHTML='';const f=q.value.trim().toLowerCase(),list=recs.filter(r=>!f||r.name.toLowerCase().includes(f));
    if(!list.length)grid.append(h('div',{class:'gm-empty'},recs.length?`No files match “${q.value.trim()}”.`:manage?'No global media yet. Upload files here to use them in any project.':'No global media yet. Add files from the Home screen to use them in any project.'));
    for(const r of list){const inP=!manage&&BIN.includes(r.id);
      const th=h('div',{class:'gm-th',style:r.thumb?`background-image:url('${r.thumb}')`:''});if(!r.thumb)th.innerHTML=icon(TYPE_ICON[r.kind]||'film',26);
      if(inP)th.append(h('span',{class:'gm-in',html:icon('check',10,3)+'Added'}));
      const it=h('div',{class:'gm-item',title:manage?r.name:inP?'Already in this project':'Add “'+r.name+'” to this project'},th,h('div',{class:'gm-n'},r.name.replace(/\.[^.]+$/,'')),
        h('div',{class:'gm-d'},(r.kind||'')+(r.duration?' · '+fmtDur(r.duration):'')));
      if(manage)it.append(h('button',{class:'gm-x',title:'Remove from global media',html:icon('x',12),onclick:async ev=>{ev.stopPropagation();
        if(!confirm(`Remove “${r.name}” from global media? Projects already using it keep it.`))return;await MDB.put({...r,global:false});await gcMedia();await load();}}));
      else it.onclick=async()=>{if(BIN.includes(r.id)){toast('Already in this project’s media');return;}const src=await ensureSource(r.id);if(!src){toast('Couldn’t load '+r.name);return;}
        BIN.push(r.id);renderBin();fill();toast(`Added “${src.name}” to this project`);};
      grid.append(it);}};
  const load=async()=>{try{recs=(await MDB.all()).filter(r=>r.global).sort((a,b)=>b.added-a.added);}catch(e){recs=[];}fill();};
  q.addEventListener('input',fill);
  fin.onchange=async()=>{const files=[...fin.files].filter(f=>/^(video|image|audio)\//.test(f.type));fin.value='';if(!files.length)return;toast(`Uploading ${files.length} file${files.length>1?'s':''}…`);
    for(const f of files){const src=await loadSource(f);if(!src){toast('Could not read '+f.name);continue;}await storeMedia(src,f,true);await load();}toast('Added to global media');};
  await load();}

function bootHome(){const gq=new URLSearchParams(location.search);if(gq.get('getclips')){bootClipTab(gq.get('getclips'),gq.get('from'));return;}
  if(gq.get('maker')){bootMaker(gq.get('maker'),gq.get('from'),gq.get('name'));return;}
  $('#homeSearchIc').innerHTML=icon('search',18);$('#homeGlobalIc').innerHTML=icon('folder',24);
  $('#homeNew').onclick=newProject;$('#homeGlobal').onclick=e=>openGlobalCard(e.currentTarget,true);$('#homeSearch').oninput=renderHome;$('#toHome').onclick=showHome;
  const id=location.hash.slice(1);if(id&&projIndex().some(m=>m.id===id))openProject(id);else showHome();}

/* ---------- Custom fonts: uploaded once, kept in IndexedDB (same store as media, flagged font:true, never garbage-collected)
   and registered with document.fonts on every load, so they're available in every project. ---------- */
const CUSTOM_FONTS=new Map();// family name → FontFace
function fontNameFrom(file){return file.name.replace(/\.(ttf|otf|woff2?)$/i,'').replace(/[_-]+/g,' ').replace(/['"\\<>`;{}]/g,'').replace(/\s+/g,' ').trim().slice(0,60)||'Custom font';}
async function addFontFace(name,blob){const ff=new FontFace(name,await blob.arrayBuffer());await ff.load();
  const old=CUSTOM_FONTS.get(name);if(old)document.fonts.delete(old);document.fonts.add(ff);CUSTOM_FONTS.set(name,ff);
  if(!FONTS.includes(name))FONTS.push(name);FONT_OK.add(name);dirty=true;}
async function loadCustomFonts(){let recs=[];try{recs=(await MDB.all()).filter(r=>r.font).sort((a,b)=>a.added-b.added);}catch(e){}
  for(const r of recs){try{await addFontFace(r.name,r.blob);}catch(e){}}
  if(recs.length){dirty=true;if(PROJ)buildInspector();}}
async function uploadFonts(files){let first=null;
  for(const f of files){if(!/\.(ttf|otf|woff2?)$/i.test(f.name)){toast(`“${f.name}” isn’t a font file`);continue;}
    let name=fontNameFrom(f);if(FONTS.includes(name)&&!CUSTOM_FONTS.has(name))name+=' Custom';// never shadow a built-in font
    try{await addFontFace(name,f);await MDB.put({id:'font:'+name,font:true,name,type:f.type||'font/'+f.name.split('.').pop().toLowerCase(),blob:f,added:Date.now()});first=first||name;}
    catch(e){toast(`Couldn’t read “${f.name}” as a font`);}}
  return first;}
