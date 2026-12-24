'use strict';
/* =====================================================================
   WIRING
   ===================================================================== */
let toastH;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toastH);toastH=setTimeout(()=>t.classList.remove('show'),2400);}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon,el.classList.contains('empty-orb')?26:el.classList.contains('chev')?14:13,2.2));
$('#btnExport').innerHTML=icon('download',15)+'Export';
$('#btnUndo').innerHTML=icon('undo',17);$('#btnRedo').innerHTML=icon('redo',17);$('#btnSwap').innerHTML=icon('swap',17);$('#btnSettings').innerHTML=icon('settings',17);
$('#tpStart').innerHTML=icon('skipBack',15);$('#tpEnd').innerHTML=icon('skipFwd',15);$('#tpPrev').innerHTML=icon('stepBack',17);$('#tpNext').innerHTML=icon('stepFwd',17);$('#tpLoop').innerHTML=icon('loop',15);updPlayBtn();
$('#tSplit').innerHTML=icon('scissors',14)+'Split';$('#tDup').innerHTML=icon('copy',14)+'Duplicate';$('#tDel').innerHTML=icon('trash',14)+'Delete';
$('#tSnap').innerHTML=icon('magnet',14)+'Snap';
$('#tZoomOut').innerHTML=icon('zoomOut',15);$('#tZoomIn').innerHTML=icon('zoomIn',15);$('#tFit').innerHTML=icon('fit',15);$('#tCenter').innerHTML=icon('target',15);
$('#fileIn').onchange=e=>{importFiles(e.target.files);e.target.value='';};
$('#btnExport').onclick=openExport;$('#btnUndo').onclick=undo;$('#btnRedo').onclick=redo;
$('#btnSwap').onclick=()=>{document.body.classList.toggle('swap');};
$('#btnSettings').onclick=()=>toggleSettings();
window.addEventListener('pointerdown',e=>{if($('#setPop').classList.contains('on')&&!e.target.closest('#setPop')&&!e.target.closest('#btnSettings')&&!e.target.closest('.cpop'))toggleSettings(false);});
$('#tpPlay').onclick=togglePlay;$('#tpStart').onclick=()=>{seek(0);tlScroll.scrollLeft=LP-16;};$('#tpEnd').onclick=()=>seek(projectEnd());
$('#tpPrev').onclick=()=>{pause();seek(P.t-1/S.fps);};$('#tpNext').onclick=()=>{pause();seek(P.t+1/S.fps);};
$('#tpLoop').onclick=e=>{P.loop=!P.loop;e.currentTarget.classList.toggle('on',P.loop);};
$('#tSplit').onclick=doSplit;$('#tDup').onclick=doDup;$('#tDel').onclick=doDelete;
$('#tSnap').onclick=e=>{TL.snap=!TL.snap;e.currentTarget.classList.toggle('on',TL.snap);};
$('#tZoom').oninput=e=>setZoom(ZMIN*Math.pow(zmax()/ZMIN,e.target.value/100));
$('#tZoomIn').onclick=()=>setZoom(TL.pps*1.4);$('#tZoomOut').onclick=()=>setZoom(TL.pps/1.4);$('#tFit').onclick=fitZoom;$('#tCenter').onclick=()=>centerPlayhead();
const typingIn=el=>el&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&/^(text|number|search|email|url|password)$/i.test(el.type))||el.isContentEditable);
window.addEventListener('keydown',e=>{if(homeOpen())return;// Home screen: no editor shortcuts
  if((e.key===' '||e.code==='Space')&&!typingIn(e.target)&&!e.metaKey&&!e.ctrlKey){e.preventDefault();e.stopPropagation();
    if(document.activeElement&&document.activeElement!==document.body&&document.body.classList.contains('maker-tab')){document.activeElement.blur();}
    // in the transition maker tab Space plays / pauses the transition preview
    if(document.body.classList.contains('maker-tab')){if(typeof TM!=='undefined'&&TM)tmPlay(!TM.playing);return;}
    if(DRAW.on||OBJ.on||$('#picker').classList.contains('on')||document.querySelector('.modal.on'))return;
    if(document.activeElement&&document.activeElement!==document.body)document.activeElement.blur();togglePlay();return;}
},true);
window.addEventListener('keyup',e=>{if((e.key===' '||e.code==='Space')&&!typingIn(e.target))e.preventDefault();},true);
window.addEventListener('keyup',e=>{if(e.key==='Alt'&&OBJ.on&&!OBJ.paint){OBJ.paintAs=0;dirty=true;}});
/* a slider dragged or a list picked with the mouse lets go of the keyboard afterwards, so the arrow keys go back to the playhead
   (reached with Tab, they keep the arrows) */
let PTR_LAST=false;
window.addEventListener('pointerdown',()=>{PTR_LAST=true;},true);
window.addEventListener('keydown',()=>{PTR_LAST=false;},true);
window.addEventListener('pointerup',()=>{const a=document.activeElement;if(a&&a.matches('input[type=range]'))setTimeout(()=>{if(document.activeElement===a)a.blur();},0);},true);
window.addEventListener('change',e=>{const t=e.target;if(PTR_LAST&&t.matches&&t.matches('select,input[type=range]'))setTimeout(()=>{if(document.activeElement===t)t.blur();},0);},true);
window.addEventListener('keydown',e=>{if(document.body.classList.contains('maker-tab')&&!CPOP)return;
  if(CPOP&&e.key==='Escape'){closeColorPop();return;}
  if($('#trModal').classList.contains('on')){if(e.key==='Escape'&&!TR)closeTranscribe();return;}
  if($('#resModal').classList.contains('on')){if(e.key==='Escape')closeRes();return;}
  if($('#mpModal').classList.contains('on')){if(e.key==='Escape')closeMp();return;}
  if(GM&&e.key==='Escape'){closeGlobalCard();return;}
  if(homeOpen()){if(e.key==='Escape')closeCtx();return;}
  if(DRAW.on&&!$('#picker').classList.contains('on')&&!e.target.matches('input,textarea,select')){const k=e.key;
    if(k==='Escape'){e.preventDefault();closeCtx();endShapeDraw(false);}else if(k==='Enter'){e.preventDefault();endShapeDraw(true);}
    else if(k==='Backspace'||k==='Delete'||((e.metaKey||e.ctrlKey)&&k.toLowerCase()==='z')){e.preventDefault();DRAW.pts.pop();drawHintUpd();dirty=true;}
    return;}
  /* object selection: Esc cancels (or stops following), Enter separates, ⌘Z undoes paint, [ ] brush size, X swaps Object / Background (⌥ while held);
     the arrow keys still step frames to pick a better one */
  if(OBJ.on&&!$('#picker').classList.contains('on')&&!e.target.matches('textarea,select,input:not([type=range])')){const k=e.key;
    if(k==='Escape'){e.preventDefault();if(OBJ.busy)OBJ.stop=true;else objEnd();return;}
    if(OBJ.busy)return;
    if(k==='Enter'){e.preventDefault();objFinish(OBJ.refine?(OBJ.c.type==='video'?'fwd':'frame'):'sep');return;}
    if((e.metaKey||e.ctrlKey)&&k.toLowerCase()==='z'){e.preventDefault();objUndo();return;}
    if(k==='['||k===']'){e.preventDefault();OBJ.size=clamp(OBJ.size*(k===']'?1.2:1/1.2),4,120);objHintUpd();dirty=true;return;}
    if(k.toLowerCase()==='x'&&!e.metaKey&&!e.ctrlKey){OBJ.brush=OBJ.brush==='bg'?'fg':'bg';objHintUpd();dirty=true;return;}
    if(k==='Alt'){OBJ.paintAs=OBJ.brush==='bg'?1:2;dirty=true;return;}
    if(!/^Arrow(Left|Right)$/.test(k))return;}
  if(e.key==='Escape'&&($('#picker').classList.contains('on')||$('#ctx').classList.contains('on'))){closePicker();closeCtx();return;}
  if($('#picker').classList.contains('on'))return;
  if(e.target.matches('input,textarea,select')){if(e.key==='Escape')e.target.blur();return;}
  if(e.key==='Escape'&&$('#setPop').classList.contains('on')){toggleSettings(false);return;}
  if(document.querySelector('.modal.on'))return;
  const mod=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
  if(mod&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return;}
  if(mod&&k==='y'){e.preventDefault();redo();return;}
  if(mod&&k==='d'){e.preventDefault();doDup();return;}
  if(mod&&k==='c'){e.preventDefault();doCopy();return;}
  if(mod&&k==='x'){e.preventDefault();doCut();return;}
  if(mod&&k==='v'){clearTimeout(PASTE_WAIT);PASTE_WAIT=setTimeout(()=>{PASTE_WAIT=null;doPaste();},150);return;}
  if(mod&&k==='b'){e.preventDefault();doSplit();return;}
  if(mod)return;
  // ← / → always move the playhead; ↑ / ↓ move what's selected. Alt + any arrow moves what's selected (sideways too), and so do
  // all four arrows while a shape's point is picked in point editing
  {const ak={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],st=e.shiftKey?5:1,c=selClip(),pt=isCustomSel(c)&&activePt(c)!=null;
    if(ak&&(ak[1]||e.altKey||pt)&&nudge(ak[0]*st,ak[1]*st,e.repeat)){e.preventDefault();return;}}
  if(e.key==='ArrowLeft'){e.preventDefault();pause();seek(P.t-(e.shiftKey?1:1/S.fps));}
  else if(e.key==='ArrowRight'){e.preventDefault();pause();seek(P.t+(e.shiftKey?1:1/S.fps));}
  else if(e.key==='Home'){seek(0);}else if(e.key==='End'){seek(projectEnd());}
  else if(k==='s'){doSplit();}else if(k==='t'){addText();}
  else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();const c=selClip(),ai=activePt(c);if(ai!=null&&isCustomSel(c))removePt(c,ai);else doDelete();}
  else if((e.key==='Escape'||e.key==='Enter')&&(OV.edit||OV.crop)){if(OV.edit)setPtEdit(null);if(OV.crop)setCropEdit(null);}
  else if(e.key==='Escape'){select(null);}
});
window.addEventListener('resize',renderTimelineSoon);
