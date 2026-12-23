'use strict';
/* =====================================================================
   VIEWER + OVERLAY
   ===================================================================== */
const view=$('#view'),ovl=$('#ovl'),cwrap=$('#cwrap'),stage=$('#stage');
// a click in the empty space around the frame deselects, like a click on an empty spot inside it (not while drawing a shape)
stage.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('#cwrap,button,input,select,textarea,.draw-hint'))return;
  if(DRAW.on||OBJ.on||OV.drag)return;if(SEL){select(null);dirty=true;}});
const RSf=()=>P.exporting?1:P.quality;
function resizeView(){
  const st=stage.getBoundingClientRect(),padd=28,aw=Math.max(50,st.width-padd*2),ah=Math.max(50,st.height-padd*2),ar=S.w/S.h;
  let w=aw,hh=aw/ar;if(hh>ah){hh=ah;w=ah*ar;}cwrap.style.width=w+'px';cwrap.style.height=hh+'px';
  const rs=RSf(),vw=Math.round(S.w*rs),vh=Math.round(S.h*rs);if(view.width!==vw||view.height!==vh){view.width=vw;view.height=vh;}
  const dpr=window.devicePixelRatio||1;ovl.width=Math.round(w*dpr);ovl.height=Math.round(hh*dpr);dirty=true;
}
new ResizeObserver(resizeView).observe(stage);
const OV={guideX:false,guideY:false,drag:null};
function ovlGeom(){const k=ovl.width/S.w,dpr=window.devicePixelRatio||1;return {k,U:dpr/k};}
function visibleNow(c){return c&&c.type!=='audio'&&shownAt(c,P.t)&&!(S.tracks.find(t=>t.id===c.track)||{}).hidden;}
/* the stretch focus line: shown on the preview while a Stretch focus slider is being moved (and a moment after), across the
   selected clip's box — upright for the width's focus, level for the height's */
let STF=null,STF_T=0;
/* where a Stretch focus drag snaps: the edges of what shows (a cropped picture's cut edges, not the whole picture's) and the
   middle between them. Focus runs −100 … 100 over the whole picture, so a crop of L (fraction) puts the left edge at −100+200L. */
function stfSnaps(c,ax){const cr=cropOf(c,localT(c));const a=cr?(ax==='x'?cr.L:cr.T):0,b=cr?(ax==='x'?cr.R:cr.B):0;
  const lo=-100+200*a,hi=100-200*b,r=v=>Math.round(v*2)/2;return [r(lo),r((lo+hi)/2),r(hi)];}
function stfShow(ax,hold){STF={ax,t:performance.now()};dirty=true;clearTimeout(STF_T);
  if(hold){const up=()=>{window.removeEventListener('pointerup',up);stfShow(ax);};window.addEventListener('pointerup',up);return;}
  STF_T=setTimeout(()=>{STF=null;dirty=true;},1200);}
function drawOverlay(){
  const g=ovl.getContext('2d');g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,ovl.width,ovl.height);if(P.exporting)return;
  const {k,U}=ovlGeom();g.setTransform(k,0,0,k,0,0);
  if(DRAW.on){const pts=DRAW.pts,hv=DRAW.hover,closing=hv&&nearFirst(hv),all=hv&&!closing?[...pts,hv]:pts;
    if(hv&&DRAW.lines&&!closing){g.strokeStyle='rgba(255,92,168,.8)';g.lineWidth=U;g.setLineDash([6*U,5*U]);g.beginPath();for(const x of DRAW.lines.x){g.moveTo(x,0);g.lineTo(x,S.h);}for(const y of DRAW.lines.y){g.moveTo(0,y);g.lineTo(S.w,y);}g.stroke();g.setLineDash([]);}
    if(all.length){g.beginPath();all.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));if(all.length>2){g.closePath();g.fillStyle='rgba(143,124,255,.22)';g.fill();}
      g.lineJoin='round';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=4;g.strokeStyle='#8f7cff';g.lineWidth=2*U;
      g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.stroke();
      if(hv&&pts.length){const l=pts[pts.length-1],e=closing?pts[0]:hv;g.setLineDash([6*U,5*U]);g.beginPath();g.moveTo(l.x,l.y);g.lineTo(e.x,e.y);g.stroke();g.setLineDash([]);}
      g.shadowBlur=0;pts.forEach((p,i)=>{g.beginPath();g.arc(p.x,p.y,(i===0&&closing?8:5.5)*U,0,7);g.fillStyle=i===0&&pts.length>=3?'#ff5ca8':'#fff';g.fill();g.lineWidth=2*U;g.strokeStyle='#8f7cff';g.stroke();});}
    return;}
  if(OBJ.on){drawObjOverlay(g,U);return;}
  if(OV.drag&&OV.lines){g.strokeStyle='#ff5ca8';g.lineWidth=U;g.setLineDash([6*U,5*U]);g.beginPath();for(const x of OV.lines.x){g.moveTo(x,0);g.lineTo(x,S.h);}for(const y of OV.lines.y){g.moveTo(0,y);g.lineTo(S.w,y);}g.stroke();g.setLineDash([]);}
  if(OV.drag&&(OV.guideX||OV.guideY)){g.strokeStyle='#ff5ca8';g.lineWidth=U;g.setLineDash([6*U,5*U]);g.beginPath();if(OV.guideX){g.moveTo(S.w/2,0);g.lineTo(S.w/2,S.h);}if(OV.guideY){g.moveTo(0,S.h/2);g.lineTo(S.w,S.h/2);}g.stroke();g.setLineDash([]);}
  const ids=selIds();
  if(ids.length>1){for(const id of ids){const o=clipById(id),b=boxes[id];if(!visibleNow(o)||!b)continue;const T=transformAt(o,P.t-o.start),s=T.scale/100;
      g.save();g.translate(S.w/2+T.x,S.h/2+T.y);g.rotate(T.rotation*Math.PI/180);g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=4;g.strokeStyle='#8f7cff';g.lineWidth=1.5*U;g.strokeRect(((b.ox||0)-b.w/2)*s,((b.oy||0)-b.h/2)*s,b.w*s,b.h*s);g.restore();}return;}
  const c=selClip();if(!visibleNow(c))return;const b=boxes[c.id];if(!b)return;
  const T=transformAt(c,P.t-c.start),s=T.scale/100,hw=b.w*s/2,hh=b.h*s/2;
  // separate selection: faint outlines on the words; a selected word gets the selection outline (the text's box goes dashed, no handles)
  if(sepOn(c)&&b.wq&&!isCropSel(c)){const ws=wordSel(c);g.save();g.translate(S.w/2+T.x,S.h/2+T.y);g.rotate(T.rotation*Math.PI/180);
    const quad=q=>{g.beginPath();q.forEach(([x,y],j)=>j?g.lineTo(x*s,y*s):g.moveTo(x*s,y*s));g.closePath();g.stroke();};
    g.lineWidth=U;g.setLineDash([3*U,3*U]);g.strokeStyle='rgba(255,255,255,.35)';b.wq.forEach((w,j)=>{if(w&&(!ws||j!==ws.i))quad(w.q);});g.setLineDash([]);
    if(ws&&b.wq[ws.i]){g.setLineDash([5*U,4*U]);g.strokeStyle='rgba(143,124,255,.55)';g.strokeRect((b.ox||0)*s-hw,(b.oy||0)*s-hh,hw*2,hh*2);g.setLineDash([]);
      g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=4;g.strokeStyle='#8f7cff';g.lineWidth=1.5*U;quad(b.wq[ws.i].q);g.restore();return;}
    g.restore();}
  g.translate(S.w/2+T.x,S.h/2+T.y);g.rotate(T.rotation*Math.PI/180);g.translate((b.ox||0)*s,(b.oy||0)*s);// (a cropped picture's box sits off-centre)
  g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=4;g.strokeStyle='#8f7cff';g.lineWidth=1.5*U;g.strokeRect(-hw,-hh,hw*2,hh*2);g.shadowBlur=0;
  if(STF&&(STF.ax==='rcx'||STF.ax==='rcy')){const lt=P.t-c.start,B=elemBox(c,lt);// the rotation center: a point
    if(B){const rx=+kfVal(c,'rcX',lt)||0,ry=+kfVal(c,'rcY',lt)||0,px=(B.ox+rx/100*B.w/2-(b.ox||0))*s,py=(B.oy+ry/100*B.h/2-(b.oy||0))*s;
      g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=4;g.fillStyle='#ffcc4d';g.strokeStyle='#fff';g.lineWidth=2*U;g.beginPath();g.arc(px,py,6*U,0,Math.PI*2);g.fill();g.stroke();
      g.shadowBlur=0;g.fillStyle='#1a1205';g.beginPath();g.arc(px,py,1.8*U,0,Math.PI*2);g.fill();g.restore();}}
  else if(STF&&(STF.ax==='wcx'||STF.ax==='wcy')){const lt=P.t-c.start,px=(+kfVal(c,'wcX',lt)||0)/100*hw,py=(+kfVal(c,'wcY',lt)||0)/100*hh;// the warp center: a point
    g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=4;g.fillStyle='#4fd8ff';g.strokeStyle='#fff';g.lineWidth=2*U;g.beginPath();g.arc(px,py,6*U,0,Math.PI*2);g.fill();g.stroke();
    g.shadowBlur=0;g.fillStyle='#04161c';g.beginPath();g.arc(px,py,1.8*U,0,Math.PI*2);g.fill();g.restore();}
  else if(STF&&(c.type==='text'||isPic(c))){const fx=((b.fcx||0)-(b.ox||0))*s,fy=((b.fcy||0)-(b.oy||0))*s,ex=14*U;
    g.save();g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=4;g.strokeStyle='#ffcc4d';g.lineWidth=2*U;g.setLineDash([8*U,5*U]);g.beginPath();
    if(STF.ax==='x'){g.moveTo(fx,-hh-ex);g.lineTo(fx,hh+ex);}else{g.moveTo(-hw-ex,fy);g.lineTo(hw+ex,fy);}g.stroke();g.setLineDash([]);
    g.fillStyle='#ffcc4d';g.beginPath();// small arrows: the way it stretches, away from the line
    const A=6*U;if(STF.ax==='x'){for(const d of [-1,1]){g.moveTo(fx+d*(A+3*U),-hh-ex);g.lineTo(fx+d*3*U,-hh-ex-A*.7);g.lineTo(fx+d*3*U,-hh-ex+A*.7);}}
    else{for(const d of [-1,1]){g.moveTo(-hw-ex,fy+d*(A+3*U));g.lineTo(-hw-ex-A*.7,fy+d*3*U);g.lineTo(-hw-ex+A*.7,fy+d*3*U);}}g.fill();g.restore();}
  // with perspective: the tilted outline too (dashed), over the flat box that the handles still work on
  {const pp=perspOf(c,P.t-c.start);if(pp){const q=perspQuad({w:hw*2,h:hh*2},pp);g.save();g.setLineDash([5*U,4*U]);g.lineWidth=1.5*U;g.strokeStyle='#ff5ca8';g.beginPath();q.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.stroke();g.restore();}}
  // while its points are being edited, a custom shape shows its points instead of the rotate / resize handles
  if(isCropSel(c)){const f=fullBox(b),fw=f.w*s,fh=f.h*s,fx=-(b.ox||0)*s-fw/2,fy=-(b.oy||0)*s-fh/2,el=mediaEl(c);
    // crop mode: the cut-away part of the picture shows faintly, inside a dashed outline of the whole picture
    if(el){g.save();g.shadowBlur=0;g.globalAlpha=.3;g.beginPath();g.rect(fx,fy,fw,fh);g.rect(-hw,-hh,hw*2,hh*2);g.clip('evenodd');g.drawImage(el,fx,fy,fw,fh);g.restore();}
    g.save();g.shadowBlur=0;g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=U;g.setLineDash([5*U,4*U]);g.strokeRect(fx,fy,fw,fh);g.restore();
    // …and the handles are crop brackets: an L on each corner, a bar on each side
    g.save();g.strokeStyle='#fff';g.lineWidth=4*U;g.lineCap='square';g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=4;const L=Math.min(16*U,hw,hh),E=Math.min(11*U,hw/2,hh/2);
    g.beginPath();for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){g.moveTo(x*hw,y*hh+(-y)*L);g.lineTo(x*hw,y*hh);g.lineTo(x*hw+(-x)*L,y*hh);}
    g.moveTo(-E,-hh);g.lineTo(E,-hh);g.moveTo(-E,hh);g.lineTo(E,hh);g.moveTo(-hw,-E);g.lineTo(-hw,E);g.moveTo(hw,-E);g.lineTo(hw,E);g.stroke();g.restore();}
  else if(!isCustomSel(c)){g.beginPath();g.moveTo(0,-hh);g.lineTo(0,-hh-26*U);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.arc(0,-hh-26*U,5.5*U,0,7);g.fill();g.stroke();
  const hs=8*U;for(const [x,y] of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]]){g.fillRect(x-hs/2,y-hs/2,hs,hs);g.strokeRect(x-hs/2,y-hs/2,hs,hs);}}
  g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=U;g.beginPath();g.moveTo(-6*U,0);g.lineTo(6*U,0);g.moveTo(0,-6*U);g.lineTo(0,6*U);g.stroke();
  // custom shape: a handle on every point, and a ＋ between neighbours to add one
  if(isCustomSel(c)){const G=shapePtGeom(c);g.setTransform(k,0,0,k,0,0);g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=4;
    const plus=p=>{g.beginPath();g.arc(p.x,p.y,5*U,0,7);g.fillStyle='rgba(20,22,30,.85)';g.fill();g.lineWidth=1.2*U;g.strokeStyle='#ff9ccc';g.stroke();
      g.beginPath();g.moveTo(p.x-2.6*U,p.y);g.lineTo(p.x+2.6*U,p.y);g.moveTo(p.x,p.y-2.6*U);g.lineTo(p.x,p.y+2.6*U);g.stroke();};
    for(const p of G.m)if(p)plus(p);
    // a sharp active point gets a ＋ out to the side, on a line from the point: click it to round the point
    if(G.rb){const a=G.v[G.ai];g.lineWidth=1.2*U;g.strokeStyle='#ff9ccc';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(G.rb.x,G.rb.y);g.stroke();plus(G.rb);}
    // curved points are round, sharp ones square; the active point is filled pink and shows its curve handles
    const pts=c.shape.pts;if(G.ai!=null){const a=G.v[G.ai];g.lineWidth=1.2*U;g.strokeStyle='#ff9ccc';for(const q of G.hd){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(q.x,q.y);g.stroke();}
      for(const q of G.hd){g.beginPath();g.arc(q.x,q.y,4*U,0,7);g.fillStyle='#ff5ca8';g.fill();g.lineWidth=1.5*U;g.strokeStyle='#fff';g.stroke();}}
    G.v.forEach((p,i)=>{const on=i===G.ai,cv=pts[i].hi||pts[i].ho;g.beginPath();if(cv)g.arc(p.x,p.y,5.5*U,0,7);else g.rect(p.x-5*U,p.y-5*U,10*U,10*U);
      g.fillStyle=on?'#ff5ca8':'#fff';g.fill();g.lineWidth=2*U;g.strokeStyle=on?'#fff':'#ff5ca8';g.stroke();});}
}
/* ---------- edge snapping (shapes, text, video, images): a clip's outer edges and centre snap to the frame's edges and centre lines, and to the
   edges and centres of the other clips in view (Alt while dragging turns it off) ---------- */
function clipAABB(o){const b=boxes[o.id];if(!b)return null;const T=transformAt(o,P.t-o.start),s=T.scale/100,a=T.rotation*Math.PI/180,hw=b.w*s/2,hh=b.h*s/2,co=Math.cos(a),si=Math.sin(a),
  ox=(b.ox||0)*s,oy=(b.oy||0)*s,hx=Math.abs(hw*co)+Math.abs(hh*si),hy=Math.abs(hw*si)+Math.abs(hh*co),cx=S.w/2+T.x+ox*co-oy*si,cy=S.h/2+T.y+ox*si+oy*co;return {cx,cy,hx,hy};}
function snapTargets(skip){const X=[0,S.w/2,S.w],Y=[0,S.h/2,S.h];
  for(const o of S.clips){if(skip.has(o.id)||!visibleNow(o))continue;const r=clipAABB(o);if(!r)continue;X.push(r.cx-r.hx,r.cx,r.cx+r.hx);Y.push(r.cy-r.hy,r.cy,r.cy+r.hy);}return {X,Y};}
// the smallest shift (under thr) that puts one of vals on one of targets: {d, line} or null
function snap1(vals,targets,thr){let best=null;for(const v of vals)for(const t of targets){const d=t-v;if(Math.abs(d)<thr&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,line:t};}return best;}
// every target line that the (already snapped) values sit on, to draw as guides
const snapHits=(vals,targets)=>[...new Set(targets.filter(t=>vals.some(v=>Math.abs(v-t)<.5)))];
function ptProj(e){const r=ovl.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S.w,y:(e.clientY-r.top)/r.height*S.h};}
function toLocal(c,pt){const T=transformAt(c,P.t-c.start),a=-T.rotation*Math.PI/180,dx=pt.x-(S.w/2+T.x),dy=pt.y-(S.h/2+T.y);return {x:dx*Math.cos(a)-dy*Math.sin(a),y:dx*Math.sin(a)+dy*Math.cos(a),T};}
function hitClip(c,pt){const b=boxes[c.ghost?partKey(c,c.partI):c.id];if(!b)return false;const l=toLocal(c,pt),s=l.T.scale/100;return Math.abs(l.x-(b.ox||0)*s)<=b.w*s/2&&Math.abs(l.y-(b.oy||0)*s)<=b.h*s/2;}
function hitHandle(c,pt){const b=boxes[c.id];if(!b)return null;const {U}=ovlGeom(),l=toLocal(c,pt),s=l.T.scale/100,hw=b.w*s/2,hh=b.h*s/2,r=11*U;l.x-=(b.ox||0)*s;l.y-=(b.oy||0)*s;
  if(Math.hypot(l.x,l.y-(-hh-26*U))<r)return 'rotate';for(const [x,y] of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]])if(Math.hypot(l.x-x,l.y-y)<r){HIT_CORNER={sx:Math.sign(x),sy:Math.sign(y),hw,hh};return 'scale';}return null;}
let HIT_CORNER=null;
/* the resize cursor for a handle (sx, sy: -1 / 0 / 1 for its side of the box) that points the way that handle really goes on
   screen — top-left / bottom-right ↖↘, top-right / bottom-left ↗↙, sides ↔ / ↕ — turned with the clip */
function handleCursor(c,sx,sy,hw=1,hh=1){const T=transformAt(c,P.t-c.start),a=T.rotation*Math.PI/180,x=sx,y=sy;
  const X=x*Math.cos(a)-y*Math.sin(a),Y=x*Math.sin(a)+y*Math.cos(a);let d=Math.atan2(Y,X)*180/Math.PI;d=((d%180)+180)%180;
  return ['ew-resize','nwse-resize','ns-resize','nesw-resize'][Math.round(d/45)%4];}
/* crop mode: which crop handle is at pt — {sx,sy}, each -1 / 0 / 1 (corners: both set; sides: one) */
function hitCrop(c,pt){if(!isCropSel(c)||!visibleNow(c))return null;const b=boxes[c.id];if(!b)return null;const {U}=ovlGeom(),l=toLocal(c,pt),s=l.T.scale/100,hw=b.w*s/2,hh=b.h*s/2,
    x=l.x-(b.ox||0)*s,y=l.y-(b.oy||0)*s,r=12*U;let best=null;
  for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[0,1],[-1,0],[1,0]]){const dd=Math.hypot(x-sx*hw,y-sy*hh)-(sx&&sy?2*U:0);if(dd<r&&(!best||dd<best.dd))best={sx,sy,dd};}return best;}
function topHit(pt,pick){for(const tr of S.tracks){if(tr.hidden)continue;const cl=S.clips.filter(c=>c.track===tr.id&&visibleNow(c)).sort((a,b)=>b.start-a.start);
  for(const c of cl){if(hitClip(c,pt)&&(!c.matte||matteHit(c,pt)))return c;
    // a piece of a clip in parts: with pick (a click), that piece becomes the one being edited
    if(c.parts)for(const pc of [...partClips(c)].reverse())if(pc.ghost&&hitClip(pc,pt)){if(pick){setPart(c,pc.partI);dirty=true;if(SEL&&SEL.id===c.id)PART_SWITCHED=true;}return c;}}}return null;}
let PART_SWITCHED=false;
ovl.addEventListener('pointerleave',()=>{if(OBJ.on){OBJ.hover=null;dirty=true;}});
ovl.addEventListener('pointermove',e=>{if(OBJ.on){objMove(e);return;}if(DRAW.on){DRAW.hover=drawSnap(ptProj(e),e.shiftKey,e.altKey);ovl.style.cursor=nearFirst(DRAW.hover)?'pointer':'crosshair';dirty=true;return;}
  if(OV.drag)return;const c=selClip();const pt=ptProj(e);let cur='default';
  {const hp=hitShapePt(c,pt);if(hp){ovl.style.cursor=hp.round!=null?'pointer':hp.ins!=null?'copy':'move';return;}}
  if(selIds().length>1){if(selIds().map(clipById).some(o=>visibleNow(o)&&hitClip(o,pt)))cur='move';}
  else if(visibleNow(c)){if(sepOn(c)&&!isCropSel(c)){const wi=hitWord(c,pt);if(wi>=0){const ws=wordSel(c);ovl.style.cursor=ws&&ws.i===wi?'move':'pointer';return;}}
    const hc=hitCrop(c,pt);if(hc){const b=boxes[c.id];ovl.style.cursor=handleCursor(c,hc.sx,hc.sy,b?b.w:1,b?b.h:1);return;}
    const hd=isCustomSel(c)||isCropSel(c)?null:hitHandle(c,pt);if(hd==='rotate')cur='grab';else if(hd==='scale'&&HIT_CORNER)cur=handleCursor(c,HIT_CORNER.sx,HIT_CORNER.sy,HIT_CORNER.hw,HIT_CORNER.hh);else if(hitClip(c,pt))cur='move';}if(cur==='default'&&topHit(pt))cur='pointer';ovl.style.cursor=cur;});
ovl.addEventListener('pointerdown',e=>{if(OBJ.on){objDown(e);return;}
  if(e.button!==0)return;const pt=ptProj(e);let c=selClip(),mode=null,group=null;const ids=selIds();
  if(DRAW.on){const q=drawSnap(pt,e.shiftKey,e.altKey);if(nearFirst(q)){endShapeDraw(true);return;}DRAW.pts.push({x:Math.round(q.x),y:Math.round(q.y)});DRAW.hover=null;drawHintUpd();dirty=true;return;}
  {const hp=hitShapePt(c,pt);if(hp){const pts=c.shape.pts;let i=hp.i,moved=false;
    if(hp.round!=null){checkpoint();const {w,h:hh}=shapeSize(c,localT(c));toggleCurve(c,hp.round,w,hh);normalizeCustom(c);dirty=true;renderTimeline();return;}
    if(hp.h){OV.drag={mode:'hd',c,i,h:hp.h,pt0:pt,moved:false};ovl.setPointerCapture(e.pointerId);dirty=true;return;}
    if(hp.ins!=null){checkpoint();moved=true;if(ptsKeyed(c))for(const k of c.kf.pts)if(k.v.length===pts.length){k.v=clonePts(k.v);insertPt(k.v,hp.ins);}i=insertPt(pts,hp.ins);}
    else if(e.altKey){removePt(c,i);return;}
    OV.pt={id:c.id,i};OV.drag={mode:'pt',c,i,pt0:pt,moved};ovl.setPointerCapture(e.pointerId);dirty=true;return;}}
  if(e.shiftKey||e.metaKey||e.ctrlKey){const hit=topHit(pt);if(hit)toggleSel({k:'clip',id:hit.id});return;}
  if(ids.length>1){const hit=ids.map(clipById).find(o=>visibleNow(o)&&hitClip(o,pt));
    if(hit){c=hit;mode='move';group=ids.map(clipById).filter(o=>o!==hit&&visibleNow(o)).map(o=>({o,T0:transformAt(o,P.t-o.start)}));}}
  else if(visibleNow(c)){
    // separate selection: a click on a word of the selected text picks that word (and drags it); off the words, back to the whole text
    if(sepOn(c)&&!isCropSel(c)){const wi=hitWord(c,pt);
      if(wi>=0){if(P.playing)pause();if(!WSEL||WSEL.id!==c.id||WSEL.i!==wi){WSEL={id:c.id,i:wi};buildInspector();}
        const W=wordClip(c,wi,true),lt=localT(c),T=transformAt(c,P.t-c.start);
        OV.drag={mode:'word',c,W,i:wi,pt0:pt,T0:T,lin:boxes[c.id].wq[wi].lin,x0:+kfVal(W,'x',lt)||0,y0:+kfVal(W,'y',lt)||0,moved:false};ovl.setPointerCapture(e.pointerId);dirty=true;return;}
      if(WSEL){WSEL=null;buildInspector();dirty=true;}}
    const hc=hitCrop(c,pt);if(hc){if(P.playing)pause();OV.drag={mode:'crop',c,hc,pt0:pt,moved:false};ovl.setPointerCapture(e.pointerId);return;}
    mode=isCustomSel(c)||isCropSel(c)?null:hitHandle(c,pt);if(!mode&&hitClip(c,pt))mode='move';}
  if(!mode){PART_SWITCHED=false;const hit=topHit(pt,true);if(hit){c=hit;mode='move';if(!SEL||SEL.id!==hit.id||SEL.ids)select({k:'clip',id:hit.id});else if(PART_SWITCHED){buildInspector();renderTimeline();}}else{select(null);return;}}
  if(P.playing)pause();
  const T=transformAt(c,P.t-c.start),cx=S.w/2+T.x,cy=S.h/2+T.y;
  const d={mode,c,group,pt0:pt,T0:T,d0:Math.hypot(pt.x-cx,pt.y-cy)||1,a0:Math.atan2(pt.y-cy,pt.x-cx),moved:false};
  // a shape's corners resize it freely (width and height on their own), with the opposite corner staying put
  if(mode==='scale'&&c.type==='shape'&&boxes[c.id]){const l=toLocal(c,pt),lt=P.t-c.start,{w,h:hh}=shapeSize(c,lt),fb=shapeBounds(c.shape,w,hh),b=boxes[c.id];
    d.rs={sx:l.x<0?-1:1,sy:l.y<0?-1:1,s:Math.max(.01,T.scale/100),bw:w,bh:hh,fx:fb.w/w,fy:fb.h/hh,padW:b.w-fb.w,padH:b.h-fb.h,bxw:b.w,bxh:b.h,ox:0,oy:0};}
  // justified text: its corners set the box's width (the words re-flow), the opposite side staying put
  if(mode==='scale'&&c.type==='text'&&c.text&&c.text.just&&boxes[c.id]){const b=boxes[c.id],l=toLocal(c,pt);
    d.rs={just:true,sx:l.x<0?-1:1,s:Math.max(.01,T.scale/100),bxw:b.w,ox:b.ox||0,oy:b.oy||0,kx:Math.max(.01,kfVal(c,'stX',P.t-c.start)??100)/100};}
  // a video / image clip's corners stretch it (width and height on their own), the opposite corner staying put
  if(mode==='scale'&&isPic(c)&&boxes[c.id]){const b=boxes[c.id],lt=P.t-c.start,sc=Math.max(.01,T.scale/100),l=toLocal(c,pt),f=fullBox(b),
      cr=cropOf(c,lt)||{L:0,R:0,T:0,B:0},stX=Math.max(.01,kfVal(c,'stX',lt)??100),stY=Math.max(.01,kfVal(c,'stY',lt)??100);
    d.rs={media:true,sx:l.x-(b.ox||0)*sc<0?-1:1,sy:l.y-(b.oy||0)*sc<0?-1:1,s:sc,bxw:b.w,bxh:b.h,ox:b.ox||0,oy:b.oy||0,cr,fw0:f.w*100/stX,fh0:f.h*100/stY,minW:4,minH:4};}
  OV.drag=d;ovl.setPointerCapture(e.pointerId);
});
ovl.addEventListener('pointermove',e=>{const d=OV.drag;if(!d)return;const pt=ptProj(e),c=d.c;
  if(!d.moved){if(Math.hypot(pt.x-d.pt0.x,pt.y-d.pt0.y)<2)return;checkpoint();d.moved=true;if(d.mode==='move'&&!d.group)autoKeyPos(c);}
  const {U}=ovlGeom(),thr=8*U;
  if(d.mode==='word'){wordDrag(d,pt);return;}
  if(d.mode==='move'){let nx=d.T0.x+pt.x-d.pt0.x,ny=d.T0.y+pt.y-d.pt0.y;OV.guideX=OV.guideY=false;
    OV.lines=null;const A=!d.group&&!e.altKey?clipAABB(c):null;
    if(A){const T=d.snapT||(d.snapT=snapTargets(new Set([c.id]))),ex=x=>[x-A.hx,x,x+A.hx],cx=S.w/2+Math.round(nx),cy=S.h/2+Math.round(ny),sx=snap1(ex(cx),T.X,thr),sy=snap1([cy-A.hy,cy,cy+A.hy],T.Y,thr);
      const fx=cx+(sx?sx.d:0),fy=cy+(sy?sy.d:0);OV.lines={x:sx?snapHits(ex(fx),T.X):[],y:sy?snapHits([fy-A.hy,fy,fy+A.hy],T.Y):[]};
      setProp(c,'x',Math.round((fx-S.w/2-d.T0.sx)*100)/100);setProp(c,'y',Math.round((fy-S.h/2-d.T0.sy)*100)/100);}
    else{if(!e.altKey){if(Math.abs(nx)<thr){nx=0;OV.guideX=true;}if(Math.abs(ny)<thr){ny=0;OV.guideY=true;}}setProp(c,'x',Math.round(nx-d.T0.sx));setProp(c,'y',Math.round(ny-d.T0.sy));}
    if(d.group)for(const g of d.group){setProp(g.o,'x',Math.round(g.T0.x-g.T0.sx+nx-d.T0.x));setProp(g.o,'y',Math.round(g.T0.y-g.T0.sy+ny-d.T0.y));}}
  else if(d.mode==='scale'&&d.rs&&d.rs.just){const r=d.rs,a=d.T0.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a),s=r.s,
      cx0=S.w/2+d.T0.x+(r.ox*co-r.oy*si)*s,cy0=S.h/2+d.T0.y+(r.ox*si+r.oy*co)*s,ctr=e.altKey,
      Ax=ctr?cx0:cx0-r.sx*r.bxw*s/2*co,Ay=ctr?cy0:cy0-r.sx*r.bxw*s/2*si,minW=20*s*r.kx;// Alt: around the middle
    let W=Math.max(minW,r.sx*((pt.x-Ax)*co+(pt.y-Ay)*si)*(ctr?2:1));
    OV.lines=null;if(Math.abs(si)<1e-3){const T=d.snapT||(d.snapT=snapTargets(new Set([c.id]))),f=ctr?.5:1,k=co>0?1:-1,a1=snap1([Ax+r.sx*k*W*f],T.X,thr);
      if(a1)W=Math.max(minW,W+a1.d*r.sx*k/f);OV.lines={x:a1?[a1.line]:[],y:[]};}
    c.text.jw=Math.round(W/(s*r.kx));
    if(!ctr){const h2=r.sx*W/2;posSet(c,Ax+h2*co-S.w/2-r.ox*s,Ay+h2*si-S.h/2-r.oy*s,10);}
    dirty=true;renderTimelineSoon();}
  else if(d.mode==='scale'&&d.rs){const r=d.rs,a=d.T0.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a),s=r.s,
      cx0=S.w/2+d.T0.x+(r.ox*co-r.oy*si)*s,cy0=S.h/2+d.T0.y+(r.ox*si+r.oy*co)*s;// the box's centre (a cropped picture's box can sit off the clip's position)
    // Alt resizes around the centre; otherwise the opposite corner is the anchor
    const ctr=e.altKey,ax=ctr?0:-r.sx*r.bxw*s/2,ay=ctr?0:-r.sy*r.bxh*s/2,Ax=cx0+ax*co-ay*si,Ay=cy0+ax*si+ay*co;
    const dx=pt.x-Ax,dy=pt.y-Ay,lx=dx*co+dy*si,ly=-dx*si+dy*co,minW=r.media?r.minW:(r.padW+r.fx)*s,minH=r.media?r.minH:(r.padH+r.fy)*s;
    let W=Math.max(minW,r.sx*lx*(ctr?2:1)),H=Math.max(minH,r.sy*ly*(ctr?2:1));
    if(e.shiftKey){const k=Math.max(W/(r.bxw*s),H/(r.bxh*s));W=Math.max(minW,r.bxw*s*k);H=Math.max(minH,r.bxh*s*k);}// Shift keeps the proportions
    // the dragged edges snap (when the shape isn't turned at an angle and the proportions aren't locked)
    OV.lines=null;if(!e.shiftKey&&Math.abs(si)<1e-3){const T=d.snapT||(d.snapT=snapTargets(new Set([c.id]))),f=ctr?.5:1,k=co>0?1:-1,
      ex=(ctr?cx0:Ax)+r.sx*k*W*f,ey=(ctr?cy0:Ay)+r.sy*k*H*f,a1=snap1([ex],T.X,thr),a2=snap1([ey],T.Y,thr);
      if(a1)W=Math.max(minW,W+a1.d*r.sx*k/f);if(a2)H=Math.max(minH,H+a2.d*r.sy*k/f);OV.lines={x:a1?[a1.line]:[],y:a2?[a2.line]:[]};}
    const ox=ctr?0:r.sx*W/2,oy=ctr?0:r.sy*H/2,nx=(ctr?cx0:Ax+ox*co-oy*si)-S.w/2,ny=(ctr?cy0:Ay+ox*si+oy*co)-S.h/2;
    if(r.media){const {L,R,T:Tc,B}=r.cr,kx=Math.max(.01,1-L-R),ky=Math.max(.01,1-Tc-B),fx=W*(L-R)/(2*kx),fy=H*(Tc-B)/(2*ky);// where the box sits off the position, at the new size
      setProp(c,'stX',Math.round(W/(s*r.fw0*kx)*10000)/100);setProp(c,'stY',Math.round(H/(s*r.fh0*ky)*10000)/100);
      if(ctr&&!fx&&!fy)posSet(c,d.T0.x,d.T0.y,1e6);
      else posSet(c,nx-(fx*co-fy*si),ny-(fx*si+fy*co));}
    else{const bw=Math.max(1,(W/s-r.padW)/r.fx),bh=Math.max(1,(H/s-r.padH)/r.fy);
    setProp(c,'bw',Math.round(bw*10)/10);setProp(c,'bh',Math.round(bh*10)/10);// with Alt the shape goes back to the centre it had when the drag started (Alt pressed mid-drag included)
    posSet(c,ctr?d.T0.x:nx,ctr?d.T0.y:ny,ctr?1e6:10);}}
  else if(d.mode==='crop'){const q={...pt},hc=d.hc,lt=localT(c),T=transformAt(c,lt),a=T.rotation*Math.PI/180;OV.lines=null;
    // the dragged crop edges snap like a move (when the clip isn't turned at an angle); Alt turns it off
    if(!e.altKey&&Math.abs(Math.sin(a))<1e-3){const ST=d.snapT||(d.snapT=snapTargets(new Set([c.id]))),a1=hc.sx?snap1([q.x],ST.X,thr):null,a2=hc.sy?snap1([q.y],ST.Y,thr):null;
      if(a1)q.x+=a1.d;if(a2)q.y+=a2.d;OV.lines={x:a1?[a1.line]:[],y:a2?[a2.line]:[]};}
    const b=boxes[c.id];if(b){const s=Math.max(.01,T.scale/100),f=fullBox(b),l=toLocal(c,q),u=(l.x/s+f.w/2)/f.w,v=(l.y/s+f.h/2)/f.h,cv=k=>Math.max(0,kfVal(c,k,lt)||0)/100,
        put=(k,x,other)=>setProp(c,k,Math.round(clamp(x,0,.99-other)*10000)/100);
      if(hc.sx<0)put('crL',u,cv('crR'));if(hc.sx>0)put('crR',1-u,cv('crL'));if(hc.sy<0)put('crT',v,cv('crB'));if(hc.sy>0)put('crB',1-v,cv('crT'));}}
  else if(d.mode==='scale'){const cx=S.w/2+d.T0.x,cy=S.h/2+d.T0.y,dd=Math.hypot(pt.x-cx,pt.y-cy);let sc=Math.round(clamp(d.T0.scale*dd/d.d0,1,2000)*10)/10;OV.lines=null;
    // zooming from a corner: the clip's outer edges snap like a move does — the zoom is set so the nearest edge lands on the line
    // (zoom grows the clip around its position; at zoom k an edge sits at position + k × q, q = that edge's offset at 100%)
    const b=boxes[c.id];if(!e.altKey&&b){const a=d.T0.rotation*Math.PI/180,k=sc/100,co=Math.cos(a),si=Math.sin(a),ac=Math.abs(co),as=Math.abs(si),hx=(b.w*ac+b.h*as)/2,hy=(b.w*as+b.h*ac)/2,
        ox=(b.ox||0)*co-(b.oy||0)*si,oy=(b.ox||0)*si+(b.oy||0)*co,T=d.snapT||(d.snapT=snapTargets(new Set([c.id])));let best=null;
      for(const [q,c0,arr,ax] of [[ox-hx,cx,T.X,'x'],[ox+hx,cx,T.X,'x'],[oy-hy,cy,T.Y,'y'],[oy+hy,cy,T.Y,'y']]){if(Math.abs(q)<1e-6)continue;const e1=c0+k*q;
        for(const t of arr){const dd=t-e1,nk=(t-c0)/q;if(Math.abs(dd)<thr&&nk>0&&(!best||Math.abs(dd)<Math.abs(best.dd)))best={dd,t,nk,ax};}}
      if(best){sc=clamp(best.nk*100,1,2000);OV.lines={x:best.ax==='x'?[best.t]:[],y:best.ax==='y'?[best.t]:[]};}}
    setProp(c,'scale',OV.lines?Math.round(sc*1000)/1000:sc);}
  else if(d.mode==='pt'){const q={...pt};OV.lines=null;
    if(!e.altKey){const T=d.snapT||(d.snapT=snapTargets(new Set([c.id]))),a1=snap1([q.x],T.X,thr),a2=snap1([q.y],T.Y,thr);if(a1)q.x+=a1.d;if(a2)q.y+=a2.d;OV.lines={x:a1?[a1.line]:[],y:a2?[a2.line]:[]};}
    const l=toLocal(c,q),G=shapePtGeom(c),p=c.shape.pts[d.i];p.x=l.x/G.s/G.w;p.y=l.y/G.s/G.h;ptsCommit(c);}
  else if(d.mode==='hd'){const l=toLocal(c,pt),G=shapePtGeom(c),p=c.shape.pts[d.i],v={x:l.x/G.s/G.w-p.x,y:l.y/G.s/G.h-p.y};p[d.h]=v;ptsCommit(c);}// only the handle being dragged moves; the point's other handle stays where it is
  else if(d.mode==='rotate'){const cx=S.w/2+d.T0.x,cy=S.h/2+d.T0.y;let r=d.T0.rotation+(Math.atan2(pt.y-cy,pt.x-cx)-d.a0)*180/Math.PI;if(e.shiftKey)r=Math.round(r/15)*15;setProp(c,'rotation',Math.round(r*10)/10);}
  dirty=true;syncInspector();});
ovl.addEventListener('pointerup',()=>{if(OBJ.on){objUp();return;}if(OV.drag&&(OV.drag.mode==='pt'||OV.drag.mode==='hd')&&OV.drag.moved){normalizeCustom(OV.drag.c);buildInspector();}if(OV.drag&&OV.drag.moved)renderTimeline();else if(OV.drag&&OV.drag.group)select({k:'clip',id:OV.drag.c.id});OV.drag=null;OV.guideX=OV.guideY=false;OV.lines=null;dirty=true;});
ovl.addEventListener('dblclick',e=>{const c=selClip();if(c&&c.type==='text'){if(WSEL){WSEL=null;buildInspector();dirty=true;}tabify('Text');const ta=$('#inspBody textarea');if(ta){ta.focus();ta.select();}return;}
  // double-click a video / image clip: crop mode on (or off again)
  if(isPic(c)&&visibleNow(c)&&selIds().length<=1){if(isCropSel(c)){setCropEdit(null);return;}if(hitClip(c,ptProj(e))){setCropEdit(c.id);return;}}
  if(c&&c.type==='shape'&&c.shape.kind==='custom'&&OV.edit!==c.id&&visibleNow(c)&&hitClip(c,ptProj(e))){setPtEdit(c.id);return;}
  // double-click a custom shape's point: sharp ↔ curved
  const hp=hitShapePt(c,ptProj(e));if(hp&&hp.i!=null&&!hp.h){checkpoint();const {w,h:hh}=shapeSize(c,localT(c));toggleCurve(c,hp.i,w,hh);OV.pt={id:c.id,i:hp.i};normalizeCustom(c);dirty=true;renderTimeline();}});
