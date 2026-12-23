'use strict';
/* =====================================================================
   ACTIONS
   ===================================================================== */
function select(s){WSEL=s&&s.w!=null?{id:s.id,i:s.w}:null;if(s&&s.k==='clip'&&s.w!=null)s={k:'clip',id:s.id};if(OV.edit&&(!s||s.id!==OV.edit||s.ids||s.k!=='clip'))OV.edit=null;if(OV.crop&&(!s||s.id!==OV.crop||s.ids||s.k!=='clip'))OV.crop=null;SEL=s;renderTimeline();buildInspector();dirty=true;}
/* multi-selection: SEL={k:'clip',id:<primary>,ids:[...]} when more than one clip is selected */
/* A selection item is {k:'clip',id} | {k:'fx',id:<clip>,fx} | {k:'trans',id:<owner clip>,side}. A multi-selection keeps them all in
   SEL.items (SEL itself mirrors the first item; SEL.ids lists the selected clips). */
const itemKey=i=>i.k==='clip'?'c:'+i.id:i.k==='fx'?'f:'+i.fx:'t:'+i.id+':'+i.side;
function itemExists(i){const c=clipById(i.id);if(!c)return false;if(i.k==='fx')return c.fx.some(f=>f.id===i.fx);if(i.k==='trans')return !!c[i.side==='out'?'tOut':'tIn'];return true;}
function selItems(){if(!SEL)return [];return (SEL.items||[{k:SEL.k,id:SEL.id,fx:SEL.fx,side:SEL.side}]).filter(itemExists);}
const isSel=i=>{if(!SEL)return false;const k=itemKey(i);return SEL.items?SEL.items.some(x=>itemKey(x)===k):itemKey(SEL)===k;};
const selIds=()=>selItems().filter(i=>i.k==='clip').map(i=>i.id);
function setSel(items){const seen=new Set(),a=[];
  for(const i of items){const n={k:i.k,id:i.id};if(i.k==='fx')n.fx=i.fx;if(i.k==='trans')n.side=i.side;const key=itemKey(n);if(seen.has(key)||!itemExists(n))continue;seen.add(key);a.push(n);}
  if(!a.length)return select(null);if(a.length===1)return select(a[0]);const ids=a.filter(i=>i.k==='clip').map(i=>i.id);select({...a[0],items:a,ids:ids.length?ids:undefined});}
const setSelIds=ids=>setSel(ids.map(id=>({k:'clip',id})));
function toggleSel(it){const a=selItems(),j=a.findIndex(x=>itemKey(x)===itemKey(it));if(j>=0)a.splice(j,1);else a.push(it);setSel(a);}
/* text goes on the topmost video track that's free at that time; if none is free, a new video track is added on top */
function freeVideoTrack(start,dur){for(const t of S.tracks){if(trackKind(t)!=='video')continue;if(!S.clips.some(c=>c.track===t.id&&c.start<start+dur-1e-3&&c.start+c.dur>start+1e-3))return t.id;}
  const n={id:uid('t'),name:'Video '+(S.tracks.filter(t=>trackKind(t)==='video').length+1),hidden:false,muted:false};S.tracks.unshift(n);return n.id;}
/* where a new text / shape clip goes: on the given track at the given time if there's room, else the topmost free video track */
function overlaySlot(o){const t0=o.time!=null?o.time:P.t;let tr=o.track,dur=3;
  if(tr){const nx=S.clips.filter(c=>c.track===tr&&c.start>t0-1e-3).reduce((m,c)=>Math.min(m,c.start),Infinity);dur=Math.min(3,nx-t0);
    if(dur<.3||S.clips.some(c=>c.track===tr&&c.start<t0+1e-3&&c.start+c.dur>t0+1e-3)){tr=null;dur=3;}}
  if(!tr)tr=freeVideoTrack(t0,3);return {tr,t0,dur};}
function addText(o={}){checkpoint();const {tr,t0,dur}=overlaySlot(o);
  const c=newClip('text',{track:tr,start:t0,dur,name:'Text',text:Object.assign({},TEXT_DEF,o.font?{font:o.font}:{})});
  ensureFont(c.text.font);S.clips.push(c);select({k:'clip',id:c.id});if(!o.quiet)toast(`Text added on “${S.tracks.find(t=>t.id===tr).name}”`);}
/* ---------- shapes ---------- */
/* projects saved before a property existed get its default (and an empty keyframe list) */
function fixLook(o,d=newClip('x').p){if(!o)return;if(!o.kf)o.kf={};if(!o.p)o.p={};for(const k of PROPS){if(!o.kf[k])o.kf[k]=[];if(o.p[k]==null&&!TXP[k])o.p[k]=d[k];}}
function fixClip(c){const d=newClip('x').p;if(!c.kf)c.kf={};if(!c.p)c.p={};const oldGlow=c.text&&'glow' in c.text&&c.glow==null;
  fixLook(c,d);
  // a clip in parts keeps the other parts' settings (and the whole clip's) aside: they need the newer properties too
  if(c.parts){for(const st of c.parts.list||[])fixLook(st,d);fixLook(c.parts.base,d);}
  // glow used to be a text-only setting, its blur set by the text size and the intensity: keep it looking the same
  if(oldGlow){c.glow=!!c.text.glow;delete c.text.glow;if(c.glow)c.p.glowB=Math.round((c.text.size||180)*.35*(.5+Math.max(0,c.p.glowI??50)/100));}
  // Sped Up first kept its setting as Speed (rate): it's Amount now
  for(const e of c.fx||[])if(e.type==='spedup'&&e.params&&e.params.amount==null){e.params.amount=+e.params.rate||125;delete e.params.rate;if(e.kf&&e.kf.rate){e.kf.amount=e.kf.rate;delete e.kf.rate;}}}
function addShape(pre,o={}){checkpoint();const {tr,t0,dur}=overlaySlot(o);
  const c=newClip('shape',{track:tr,start:t0,dur,name:pre.name,shape:{kind:pre.kind,n:pre.n||5,inner:pre.inner??.5,noFill:false,invert:false,pts:pre.pts||null}});
  c.p.bw=pre.w;c.p.bh=pre.h;c.p.rad=pre.rad||0;if(o.x!=null){c.p.x=o.x;c.p.y=o.y;}
  S.clips.push(c);select({k:'clip',id:c.id});refreshAll();if(!o.quiet)toast(`${pre.name} added on “${S.tracks.find(t=>t.id===tr).name}”`);return c;}
/* change the shape of existing clips (keeps their size, colours and keyframes) */
function setShapeKind(ids,pre){checkpoint();const names=new Set([...SHAPE_PRESETS.map(p=>p.name),'Custom shape']);
  for(const id of ids){const x=clipById(id);if(!x||x.type!=='shape')continue;
    Object.assign(x.shape,{kind:pre.kind,n:pre.n||x.shape.n||5,inner:pre.inner??x.shape.inner??.5});if(pre.rad!=null&&!x.kf.rad.length)x.p.rad=pre.rad;
    if(names.has(x.name))x.name=pre.name;}
  refreshAll();}
/* the shape picker: presets in a grid, "Custom shape" (place your own points) along the bottom.
   o = {track, time} to add a new shape, or {change:[clip ids]} to change existing ones */
function pickShape(o={}){const ch=o.change&&o.change.map(clipById).filter(Boolean),cur=ch&&ch[0].shape;
  openPicker({title:ch?'Change shape':'Add shape',cls:'shapes',items:SHAPE_PRESETS.map(p=>({id:p.id,label:p.name,p})),
    makeTile:it=>{const cv=h('canvas',{width:192,height:108}),on=cur&&cur.kind===it.p.kind&&(!it.p.n||it.p.n===cur.n);drawShapeTile(cv,it.p);
      return h('button',{class:'tile vis-tile pk-shape'+(on?' on':'')},cv,h('div',{class:'tn'},it.p.name));},
    // Custom shape: a tile like the others, right after the presets — it starts placing points on the canvas
    extra:()=>{if(ch)return [];const cv=h('canvas',{width:192,height:108});
      drawShapeTile(cv,{kind:'custom',w:440,h:380,pts:[{x:-.5,y:.5},{x:-.28,y:-.5},{x:.02,y:.1},{x:.34,y:-.38},{x:.5,y:.42}]});
      const t=h('button',{class:'tile vis-tile pk-shape'},cv,h('div',{class:'tn'},'Custom shape'));
      t.onclick=()=>{closePicker();startShapeDraw(o);};return [t];},
    onPick:it=>ch?setShapeKind(ch.map(x=>x.id),it.p):addShape(it.p,o)});}
/* a preset turned into editable points — rounded corners and curves become curved points (the ring can't be) */
function convertToCustom(c){if(c.shape.kind==='custom')return;const lt=localT(c),{w,h:hh}=shapeSize(c,lt),pts=shapeCurvePts(c.shape,w,hh,Math.max(0,kfVal(c,'rad',lt)));if(!pts)return;
  checkpoint();const d=shapeDef(c.shape);c.shape.pts=pts;c.shape.kind='custom';OV.pt=null;if(c.name===d.name||SHAPE_PRESETS.some(p=>p.name===c.name))c.name='Custom shape';refreshAll();}
/* after editing points: recentre the box on them (only when position and size aren't keyframed — then the box just grows to cover them) */
function normalizeCustom(c){if(ptsKeyed(c)){ptsCommit(c);return;}const s=c.shape,pts=s.pts;if(!pts||pts.length<2||['x','y','bw','bh'].some(k=>c.kf[k].length))return;
  let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;for(const p of outlinePts(pts)){L=Math.min(L,p.x);R=Math.max(R,p.x);T=Math.min(T,p.y);B=Math.max(B,p.y);}
  const w=c.p.bw,hh=c.p.bh,sx=R-L,sy=B-T,mx=(L+R)/2*w,my=(T+B)/2*hh,Tr=transformAt(c,localT(c)),a=Tr.rotation*Math.PI/180,k=Tr.scale/100;
  c.p.x+=(mx*Math.cos(a)-my*Math.sin(a))*k;c.p.y+=(mx*Math.sin(a)+my*Math.cos(a))*k;
  for(const p of pts){p.x=sx>1e-6?(p.x-(L+R)/2)/sx:0;p.y=sy>1e-6?(p.y-(T+B)/2)/sy:0;for(const k of ['hi','ho'])if(p[k]){if(sx>1e-6)p[k].x/=sx;if(sy>1e-6)p[k].y/=sy;}}if(sx>1e-6)c.p.bw=sx*w;if(sy>1e-6)c.p.bh=sy*hh;}
/* custom-shape drawing: click points on the canvas; click the first point (or Enter) to close the shape */
const DRAW={on:false,pts:[],o:null,hover:null};
/* point editing: split the segment after point j in half (a curve stays exactly the same shape) */
function insertPt(pts,j){const p=pts[j],q=pts[nxt(pts,j)],C=segCtl(pts,j),m=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),d=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
  if(!isCurved(pts,j)){const n={x:(p.x+q.x)/2,y:(p.y+q.y)/2};if(p.c)n.c=p.c;pts.splice(j+1,0,n);return j+1;}
  const p01=m(C[0],C[1]),p12=m(C[1],C[2]),p23=m(C[2],C[3]),p012=m(p01,p12),p123=m(p12,p23),M=m(p012,p123);
  if(p.ho)p.ho=d(p01,p);if(q.hi)q.hi=d(p23,q);pts.splice(j+1,0,{x:M.x,y:M.y,hi:d(p012,M),ho:d(p123,M),sm:true,...(p.c?{c:p.c}:{})});return j+1;}
/* sharp ↔ curved: a curved point gets handles along the line between its neighbours, a third of the way to each */
function toggleCurve(c,i,w,h){const pts=c.shape.pts,p=pts[i];if(p.hi||p.ho){delete p.hi;delete p.ho;delete p.sm;return;}
  const a=pts[prv(pts,i)],b=pts[nxt(pts,i)],dx=(b.x-a.x)*w,dy=(b.y-a.y)*h,L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L;
  const la=Math.hypot((p.x-a.x)*w,(p.y-a.y)*h)/3,lb=Math.hypot((b.x-p.x)*w,(b.y-p.y)*h)/3;p.hi={x:-ux*la/w,y:-uy*la/h};p.ho={x:ux*lb/w,y:uy*lb/h};p.sm=true;}
function removePt(c,i){const pts=c.shape.pts;if(ctrPts(pts,ctr(pts[i])).length<=3){toast('A shape needs at least 3 points');return;}checkpoint();if(ptsKeyed(c))for(const k of c.kf.pts)if(k.v.length===pts.length){k.v=clonePts(k.v);k.v.splice(i,1);}pts.splice(i,1);OV.pt=null;normalizeCustom(c);dirty=true;renderTimeline();}
function startShapeDraw(o={}){if(P.playing)pause();closeCtx();if(o.time!=null&&Math.abs(o.time-P.t)>1e-3)seek(o.time);
  Object.assign(DRAW,{on:true,pts:[],o,hover:null});ovl.style.cursor='crosshair';drawHintUpd();dirty=true;}
function drawHintUpd(){const el=$('#drawHint');el.classList.toggle('on',DRAW.on);if(!DRAW.on){el.innerHTML='';return;}const n=DRAW.pts.length;
  const fin=mini('check','Finish',()=>endShapeDraw(true));fin.disabled=n<3;
  el.innerHTML=`${icon('nodes',15)}<span>${n<3?`Click the canvas to place points (${n}/3)`:'Click the first point or <kbd>Enter</kbd> to finish'}</span><span class="dh-k">⇧ straight lines · <kbd>⌫</kbd> undo</span>`;
  el.append(fin,mini('x','Cancel',()=>endShapeDraw(false)));}
function drawSnap(pt,shift,alt){const last=DRAW.pts[DRAW.pts.length-1];DRAW.lines=null;
  if(shift&&last){const dx=pt.x-last.x,dy=pt.y-last.y,a=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4),d=Math.hypot(dx,dy);return {x:last.x+Math.cos(a)*d,y:last.y+Math.sin(a)*d};}
  if(alt)return pt;const T=snapTargets(new Set()),thr=8*ovlGeom().U,q={...pt};
  // the points already placed are targets as well, so edges line up with each other
  for(const p of DRAW.pts){T.X.push(p.x);T.Y.push(p.y);}
  const a1=snap1([q.x],T.X,thr),a2=snap1([q.y],T.Y,thr);if(a1)q.x+=a1.d;if(a2)q.y+=a2.d;DRAW.lines={x:a1?[a1.line]:[],y:a2?[a2.line]:[]};return q;}
const nearFirst=pt=>DRAW.pts.length>=3&&Math.hypot(pt.x-DRAW.pts[0].x,pt.y-DRAW.pts[0].y)<11*ovlGeom().U;
function endShapeDraw(commit){const pts=DRAW.pts,o=DRAW.o||{};Object.assign(DRAW,{on:false,pts:[],o:null,hover:null});drawHintUpd();ovl.style.cursor='default';dirty=true;
  if(!commit)return;if(pts.length<3){toast('A custom shape needs at least 3 points');return;}
  let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;for(const p of pts){L=Math.min(L,p.x);R=Math.max(R,p.x);T=Math.min(T,p.y);B=Math.max(B,p.y);}
  const w=Math.max(1,R-L),hh=Math.max(1,B-T),mx=(L+R)/2,my=(T+B)/2,np=pts.map(p=>({x:(p.x-mx)/w,y:(p.y-my)/hh})),nx=mx-S.w/2,ny=my-S.h/2;
  addShape({name:'Custom shape',kind:'custom',w,h:hh,pts:np},{...o,x:nx,y:ny});}
/* point handles of the selected custom shape, in project pixels: v = the points, m = the ＋ halfway along each segment,
   hd = the curve handles of the active point (OV.pt, the point last clicked) */
const isCustomSel=c=>!!(c&&OV.edit===c.id&&c.type==='shape'&&c.shape&&c.shape.kind==='custom'&&selIds().length<=1&&visibleNow(c)&&!P.playing&&!DRAW.on);
function shapePtGeom(c){ptsSync(c);const lt=P.t-c.start,T=transformAt(c,lt),s=T.scale/100,{w,h:hh}=shapeSize(c,lt),a=T.rotation*Math.PI/180,co=Math.cos(a),si=Math.sin(a),cx=S.w/2+T.x,cy=S.h/2+T.y;
  const at=(x,y)=>{const lx=x*w*s,ly=y*hh*s;return {x:cx+lx*co-ly*si,y:cy+lx*si+ly*co};},pts=c.shape.pts||[],ai=activePt(c),hd=[];
  if(ai!=null){const p=pts[ai];for(const k of ['hi','ho'])if(p[k])hd.push({k,i:ai,...at(p.x+p[k].x,p.y+p[k].y)});}
  const v=pts.map(p=>at(p.x,p.y)),U=ovlGeom().U;
  // a ＋ halfway along each segment — left off segments too short on screen to fit one between their points
  const m=pts.map((p,i)=>{const a=v[i],b=v[nxt(pts,i)];if(Math.hypot(a.x-b.x,a.y-b.y)<30*U)return null;const q=bez(segCtl(pts,i),.5);return at(q.x,q.y);});
  // the round-this-point ＋ for a sharp active point: off to the side, pointing away from the shape (out of the corner's angle,
  // or straight out from the edge when the point sits on a straight line)
  let rb=null;if(ai!=null&&!pts[ai].hi&&!pts[ai].ho&&ctrPts(pts,ctr(pts[ai])).length>=3){const p=v[ai],a=v[prv(pts,ai)],b=v[nxt(pts,ai)],cn=ctr(pts[ai]);
    // this outline's winding; a hole (inside an odd number of other outlines) has the shape on its outside, so "away" is inwards
    const poly=k=>v.filter((_,i)=>ctr(pts[i])===k),me=poly(cn);let A=0;for(let i=0;i<me.length;i++){const q=me[i],r=me[(i+1)%me.length];A+=q.x*r.y-r.x*q.y;}
    const inside=(P_,ps)=>{let o=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const a_=ps[i],b_=ps[j];if((a_.y>P_.y)!==(b_.y>P_.y)&&P_.x<(b_.x-a_.x)*(P_.y-a_.y)/(b_.y-a_.y)+a_.x)o=!o;}return o;};
    let holes=0;for(const k of new Set(pts.map(ctr)))if(k!==cn&&inside(p,poly(k)))holes++;
    const sg=(A>=0?1:-1)*(holes%2?-1:1);
    const ua={x:a.x-p.x,y:a.y-p.y},ub={x:b.x-p.x,y:b.y-p.y},la=Math.hypot(ua.x,ua.y)||1,lb=Math.hypot(ub.x,ub.y)||1;
    let ox=-(ua.x/la+ub.x/lb),oy=-(ua.y/la+ub.y/lb),lo=Math.hypot(ox,oy);
    if(lo<1e-3){const dx=b.x-a.x,dy=b.y-a.y;ox=sg*dy;oy=-sg*dx;lo=Math.hypot(ox,oy)||1;}
    else{const cr=(p.x-a.x)*(b.y-p.y)-(p.y-a.y)*(b.x-p.x);if(Math.sign(cr)!==sg){ox=-ox;oy=-oy;}}// a dent in the shape: its outside is the other way
    rb={x:p.x+ox/lo*34*U,y:p.y+oy/lo*34*U,i:ai};}
  return {v,m,hd,ai,rb,w,h:hh,s};}
/* arrow keys: move the selected clips on the canvas 1 px (Shift: 5 px) — or, while editing a shape's points, the active point.
   Only clips showing at the playhead move; with none, the arrows step through time as before. A held key is one undo step. */
function nudge(dx,dy,rep){const c=selClip(),ai=activePt(c);
  if(isCustomSel(c)&&ai!=null){const G=shapePtGeom(c),p=c.shape.pts[ai],v=G.v[ai],l=toLocal(c,{x:v.x+dx,y:v.y+dy});if(!rep)checkpoint();
    p.x=l.x/G.s/G.w;p.y=l.y/G.s/G.h;normalizeCustom(c);dirty=true;syncInspector();renderTimelineSoon();return true;}
  const cs=selIds().map(clipById).filter(o=>o&&visibleNow(o));if(!cs.length)return false;if(P.playing)pause();if(!rep)checkpoint();
  for(const o of cs){autoKeyPos(o);const lt=localT(o);setProp(o,'x',Math.round((kfVal(o,'x',lt)+dx)*100)/100);setProp(o,'y',Math.round((kfVal(o,'y',lt)+dy)*100)/100);}
  dirty=true;syncInspector();renderTimelineSoon();return true;}
/* point editing is a mode: Edit points turns it on for one shape, Done (or Enter / Esc, or selecting something else) turns it off */
function setPtEdit(id){OV.edit=id;OV.pt=null;dirty=true;buildInspector();}
/* crop mode (double-click a video / image clip): its corners and sides become crop handles; Done, Enter / Esc or a double-click ends it */
const isCropSel=c=>(isPic(c)||(c&&c.type==='text'))&&OV.crop===c.id;
function setCropEdit(id){OV.crop=id;dirty=true;buildInspector();}
const activePt=c=>OV.pt&&c&&OV.pt.id===c.id&&c.shape.pts&&OV.pt.i<c.shape.pts.length?OV.pt.i:null;
function hitShapePt(c,pt){if(!isCustomSel(c))return null;const {U}=ovlGeom(),G=shapePtGeom(c);
  // the nearest point or curve handle under the pointer (a short handle can sit right next to its point)
  let best=null,bd=Infinity;const near=(q,r,hit)=>{const d=Math.hypot(pt.x-q.x,pt.y-q.y);if(d<r*U&&d<bd){bd=d;best=hit;}};
  G.v.forEach((v,i)=>near(v,9,{i}));for(const q of G.hd)near(q,8,{i:q.i,h:q.k});if(best)return best;
  if(G.rb&&Math.hypot(pt.x-G.rb.x,pt.y-G.rb.y)<8*U)return {round:G.rb.i};
  for(let i=0;i<G.m.length;i++)if(G.m[i]&&Math.hypot(pt.x-G.m[i].x,pt.y-G.m[i].y)<7*U)return {ins:i};return null;}
function applyTrans(type,c,side){
  if(!c){if(SEL&&SEL.k==='trans'){const sc=clipById(SEL.id),k=SEL.side==='out'?'tOut':'tIn';if(sc&&sc[k]&&!isXf(sc[k])){checkpoint();sc[k].type=type;refreshAll();return;}}
    c=selClip();if(!c){toast('Select a clip first — or use the + on a clip edge');return;}side=c.tIn?'out':'in';}
  if(c.type==='audio'){toast('Audio clips take crossfades — use the + on a cut between two audio clips');return;}
  const r=resolveSlot(c,side||'in');c=r.c;side=r.side;const key=side==='in'?'tIn':'tOut',old=c[key],j=isJunction(c,side);
  checkpoint();c[key]={type,dur:old?old.dur:(TR_DUR[type]||.8),align:old?old.align:'center'};// new transitions default to on the cut (on the edge for a lone start/end)
  let mx=transMax(c,side);
  // a lone edge with no room either side of it (e.g. a clip starting at 0:00) can't be centred — put it in the clip instead
  if(!old&&!j&&mx<c[key].dur){c[key].align='inside';const mi=transMax(c,side);if(mi>mx)mx=mi;else c[key].align='center';}
  if(mx<.1){c[key]=old||null;UNDO.pop();updUndoBtns();toast('No room for a transition there');return;}
  if(c[key].dur>mx)c[key].dur=Math.max(.1,Math.floor(mx*100)/100);select({k:'trans',id:c.id,side});}
function pickTrans(c,side){if(c&&c.type==='audio'){addXfade(c,side);return;}const r=resolveSlot(c,side);if(r.c.type==='audio')return;
  const cur=r.c[r.side==='in'?'tIn':'tOut'];
  openPicker({title:cur?'Change transition':'Add transition',cls:'fx',items:[{id:'__new',label:'New transition'},...transPick().map(t=>({id:t.id,label:t.name}))],
    makeTile:it=>{if(it.id==='__new')return h('button',{class:'tile vis-tile tm-newtile',title:'Make your own transition, in a new tab'},h('div',{class:'tm-newbox',html:icon('plus',26)}),h('div',{class:'tn'},'New transition…'));
      const tr=TRANS_MAP[it.id],cv=h('canvas',{width:192,height:108}),t=h('button',{class:'tile vis-tile'+(cur&&cur.type===it.id?' on':'')},cv,h('div',{class:'tn'},tr.name));
      if(tr.custom){const ed=h('span',{title:'Edit in the transition maker',html:icon('pen',13)}),dl=h('span',{class:'del',title:'Delete',html:icon('trash',13)});
        ed.addEventListener('click',e=>{e.stopPropagation();closePicker();openMakerTab(tr.id);});dl.addEventListener('click',e=>{e.stopPropagation();deleteCustomTrans(tr.id,()=>pickTrans(c,side));});
        t.classList.add('ctr-tile');t.append(h('div',{class:'ctr-acts'},ed,dl));}
      const f=animTrans(cv,tr,false);let a=null;t.addEventListener('mouseenter',()=>{a={cv,t0:performance.now()/1000,fn:f};anims.add(a);});t.addEventListener('mouseleave',()=>{anims.delete(a);f(.35+.5*1.3);});
      t.addEventListener('contextmenu',e=>{e.preventDefault();transCtx(e.clientX,e.clientY,tr,()=>pickTrans(c,side));});return t;},
    onPick:it=>{if(it.id==='__new'){openMakerTab('new');return;}applyTrans(it.id,r.c,r.side);}});}
/* built-in transitions that have a matching recipe in the transition maker: those can open there as an editable copy */
const TR_RECIPE={crossfade:'crossfade',push:'push',spin:'spin',iris:'iris',softwipe:'wipe',flash:'flash',glitchcut:'glitch',stretchl:'stretch'};
/* right-click on a transition in the picker */
function transCtx(x,y,tr,again){const m=$('#ctx');m.innerHTML='';
  const item=(ic,label,fn,o={})=>{const b=h('button',{class:'ctx-i'+(o.danger?' danger':''),html:icon(ic,14)+`<span>${label}</span>`});b.disabled=!!o.dis;b.onclick=()=>{closeCtx();fn();};return b;};
  m.append(h('div',{class:'ctx-h'},tr.name));const pre=TR_RECIPE[tr.id];
  if(tr.custom)m.append(item('pen','Open in transition maker',()=>{closePicker();openMakerTab(tr.id);}),item('trash','Delete…',()=>{closePicker();deleteCustomTrans(tr.id,again);},{danger:true}));
  else if(pre)m.append(item('pen','Open a copy in transition maker',()=>{closePicker();openMakerTab('new',pre,tr.name+' copy');}),
    h('div',{class:'ctx-note'},'Built in, so the maker opens a copy of it for you to change and save as your own.'));
  else m.append(item('pen','Open in transition maker',()=>{},{dis:true}),h('div',{class:'ctx-note'},'Built in, and not made from maker parts, so it can’t be opened there.'),
    item('plus','New transition…',()=>{closePicker();openMakerTab('new');}));
  m.classList.add('on');const r=m.getBoundingClientRect();m.style.left=Math.min(x,window.innerWidth-r.width-8)+'px';m.style.top=Math.min(y,window.innerHeight-r.height-8)+'px';}
function applyFx(type,c,G){c=c||selClip();if(!c){toast('Select a clip first — or drag the effect onto one');return;}
  // audio effects: one on each selected clip that has sound (never joined across clips)
  if(EFFECTS[type].audio){const T=(G&&G.length?G:[c]).filter(hasSound);if(!T.length){toast('Audio effects go on clips with sound');return;}
    checkpoint();let first=null;for(const x of T){const e={id:uid('f'),type,off:0,dur:x.dur,params:fxDefaults(type)};x.fx.push(e);first=first||{k:'fx',id:x.id,fx:e.id};}
    select(first);if(T.length>1)toast(`${EFFECTS[type].name} added to ${T.length} clips`);return;}
  if(G&&G.length>1){const V=G.filter(x=>x.type!=='audio'&&(!EFFECTS[type].textOnly||x.type==='text')).sort((a,b)=>a.start-b.start);
    if(V.length>1&&!touchRun(V)){toast('A multi-clip effect needs clips that touch: one right after another on the same track');return;}
    if(V.length>1){checkpoint();const grp=uid('g'),pr=fxDefaults(type);if(type==='jitter')pr.fonts.forEach(ensureFont);let first=null;
      for(const x of V){const e={id:uid('f'),type,off:0,dur:x.dur,params:JSON.parse(JSON.stringify(pr)),grp};x.fx.push(e);if(!first)first={k:'fx',id:x.id,fx:e.id};}
      select(first);toast(`${EFFECTS[type].name} added to ${V.length} clips`);return;}
    if(V.length)c=V[0];}
  if(c.type==='audio'){toast('Effects apply to visual clips');return;}
  if(EFFECTS[type].textOnly&&c.type!=='text'){toast('Text Jitter works on text clips');return;}
  checkpoint();const e={id:uid('f'),type,off:0,dur:c.dur,params:fxDefaults(type)};if(type==='jitter')e.params.fonts.forEach(ensureFont);c.fx.push(e);select({k:'fx',id:c.id,fx:e.id,w:c._wi});}
function splitClip(c,t){if(t<=c.start+.05||t>=c.start+c.dur-.05)return null;const d=t-c.start,b=JSON.parse(JSON.stringify(c));if(b.text&&b.text.hl&&b.text.hl.times)b.text.hl.times=b.text.hl.times.map(x=>Math.max(0,x-d));b.id=uid('c');b.start=t;const sp=c.speed||1;if(c.rev){b.in=c.in;c.in=c.in+(c.dur-d)*sp;}else b.in=c.in+d*sp;b.dur=c.dur-d;b.tIn=null;b.tOut=c.tOut;c.tOut=null;b.fadeIn=null;c.fadeOut=null;
  const vis=()=>{
  for(const k of PROPS){if(!c.kf[k]||!c.kf[k].length)continue;const v=kfVal(c,k,d);b.kf[k]=c.kf[k].filter(f=>f.t>d+KF_EPS).map(f=>({t:f.t-d,v:f.v}));b.kf[k].unshift({t:0,v});c.kf[k]=c.kf[k].filter(f=>f.t<d-KF_EPS);c.kf[k].push({t:d,v});}
  const fxKfSplit=(e,side)=>{if(!e.kf)return undefined;const o=fxKf(c,e),out={};
    for(const k in e.kf){const arr=e.kf[k];if(!arr.length){out[k]=[];continue;}const v=kfVal(o,k,d);
      out[k]=side?[{t:0,v},...arr.filter(f=>f.t>d+KF_EPS).map(f=>({t:f.t-d,v:f.v}))]:[...arr.filter(f=>f.t<d-KF_EPS),{t:d,v}];}return out;};
  b.fx=c.fx.filter(e=>e.grp||e.off+e.dur>d+.05).map(e=>e.grp?{...e,id:uid('f'),off:0,dur:b.dur}:({...e,id:uid('f'),params:JSON.parse(JSON.stringify(e.params)),kf:fxKfSplit(e,1),off:Math.max(0,e.off-d),dur:e.off+e.dur-Math.max(d,e.off)}));
  c.fx=c.fx.filter(e=>e.grp||e.off<d-.05).map(e=>e.grp?{...e,off:0,dur:d}:({...e,kf:fxKfSplit(e,0),dur:Math.min(e.dur,d-e.off)}));};
  // a clip in parts: each part is cut the same way (the second half's parts are their own copies)
  if(c.parts){const k0=c.parts.cur;for(let i=0;i<c.parts.n;i++){setPart(c,i);setPart(b,i);vis();}setPart(c,k0);setPart(b,k0);}else vis();
  if(c.text&&c.text.wd)for(const i in c.text.wd){const A=c.text.wd[i],Bw=b.text.wd[i],o={p:A.p,kf:A.kf,ease:c.ease,text:null};
    for(const k in A.kf){const arr=A.kf[k];if(!arr||!arr.length)continue;const v=kfVal(o,k,d);Bw.kf[k]=[{t:0,v},...arr.filter(f=>f.t>d+KF_EPS).map(f=>({t:f.t-d,v:f.v}))];A.kf[k]=[...arr.filter(f=>f.t<d-KF_EPS),{t:d,v}];}
    // the word's own effects are cut like the clip's
    if(A.fx&&A.fx.length){const ks=(e,side)=>{if(!e.kf)return undefined;const q={kf:e.kf,p:e.params,ease:c.ease},out={};for(const k in e.kf){const arr=e.kf[k];if(!arr.length){out[k]=[];continue;}const v=kfVal(q,k,d);
        out[k]=side?[{t:0,v},...arr.filter(f=>f.t>d+KF_EPS).map(f=>({t:f.t-d,v:f.v}))]:[...arr.filter(f=>f.t<d-KF_EPS),{t:d,v}];}return out;};
      Bw.fx=A.fx.filter(e=>e.off+e.dur>d+.05).map(e=>({...e,id:uid('f'),params:JSON.parse(JSON.stringify(e.params)),kf:ks(e,1),off:Math.max(0,e.off-d),dur:e.off+e.dur-Math.max(d,e.off)}));
      A.fx=A.fx.filter(e=>e.off<d-.05).map(e=>({...e,kf:ks(e,0),dur:Math.min(e.dur,d-e.off)}));}}
  c.dur=d;eachPart(c,clampInner);eachPart(b,clampInner);S.clips.push(b);return b;}
function doSplit(){const c=selClip(),under=x=>P.t>x.start+.05&&P.t<x.start+x.dur-.05,sel=selIds().map(clipById).filter(under);let targets=sel.length>1?sel:c&&P.t>c.start&&P.t<c.start+c.dur?[c]:S.clips.filter(under);
  if(!targets.length){toast('Move the playhead over a clip to split it');return;}checkpoint();targets=withLinked(targets.map(x=>x.id)).map(clipById).filter(under);const nb=new Map();for(const x of targets){const b=splitClip(x,P.t);if(b)nb.set(x.id,b);}
  relink([...nb.values()]);const last=(c&&nb.get(c.id))||[...nb.values()].pop();
  if(last&&c&&targets.includes(c))SEL={k:'clip',id:last.id};refreshAll();toast(`Split ${targets.length} clip${targets.length>1?'s':''}`);}
/* linked: also take each clip's linked audio / video (Cut does, as it copies them together); Delete takes only what's selected,
   and the partner left behind is unlinked */
function deleteItems(items,linked=true){const ids=items.filter(i=>i.k==='clip').map(i=>i.id),gone=new Set(linked?withLinked(ids):ids);
  for(const i of items){if(gone.has(i.id))continue;const c=clipById(i.id);if(!c)continue;if(i.k==='fx'){const e=c.fx.find(f=>f.id===i.fx);if(isGrp(e))removeGrp(e);else c.fx=c.fx.filter(f=>f.id!==i.fx);}else if(i.k==='trans')c[i.side==='out'?'tOut':'tIn']=null;}
  S.clips=S.clips.filter(x=>!gone.has(x.id));dropLinks();}
// a clip whose linked partner is gone isn't linked any more
function dropLinks(){const n={};for(const c of S.clips)if(c.link)n[c.link]=(n[c.link]||0)+1;for(const c of S.clips)if(c.link&&n[c.link]<2)delete c.link;}
function doDelete(){if(!SEL)return;const items=selItems();if(items.length>1){checkpoint();deleteItems(items,false);SEL=null;refreshAll();return;}
  const c=selClip();if(!c)return;checkpoint();
  if(SEL.k==='fx'){const W=SEL.w!=null?wordClip(c,SEL.w):null;if(W){W.fx=W.fx.filter(e=>e.id!==SEL.fx);select({k:'clip',id:c.id,w:SEL.w});refreshAll();return;}
    const e=c.fx.find(f=>f.id===SEL.fx);if(isGrp(e))removeGrp(e);else c.fx=c.fx.filter(e=>e.id!==SEL.fx);SEL={k:'clip',id:c.id};}else if(SEL.k==='trans'){c[SEL.side==='out'?'tOut':'tIn']=null;SEL={k:'clip',id:c.id};}
  else{S.clips=S.clips.filter(x=>x!==c);dropLinks();SEL=null;}refreshAll();}
/* copies of grouped effects form a new group of their own (one per duplicate / paste), so they don't join the originals */
function regrp(fxs,map={}){for(const e of fxs)if(e.grp)e.grp=map[e.grp]||(map[e.grp]=uid('g'));return map;}
function doDup(){const sel=selIds().length>1?selIds():selClip()?[selClip().id]:[];if(!sel.length)return;checkpoint();
  const cs=withLinked(sel).map(clipById),span=Math.max(...cs.map(x=>x.start+x.dur))-Math.min(...cs.map(x=>x.start)),out=[],map={};
  const gm={},mm={};for(const c of cs){const b=JSON.parse(JSON.stringify(c));b.id=uid('c');b.start=c.start+span;b.fx.forEach(e=>e.id=uid('f'));regrp(b.fx,gm);if(b.merge)b.merge=mm[b.merge]||(mm[b.merge]=uid('m'));ensureFree(b);S.clips.push(b);out.push(b);map[c.id]=b.id;}
  relink(out);const keep=sel.map(id=>map[id]);if(keep.length>1)setSelIds(keep);else select({k:'clip',id:keep[0]});}
/* Duplicate at last frame (images, shapes, text): a copy placed straight after the clip, the same element held as it looks on the clip's last
   frame. Every keyframed setting (its own, each piece's when split into parts, and its effects') is baked to its value at the end
   and its keyframes dropped; effects already over by then are left off, transitions and merges aren't carried over. Text with
   a word highlight keeps the word lit at the end lit throughout (no pop: it's already there). */
const DUP_END=new Set(['image','shape','text']);
function bakeLook(o,lt){if(!o)return;const q={p:o.p,kf:o.kf||{},ease:o.ease};
  for(const k in q.kf){if(q.kf[k]&&q.kf[k].length)o.p[k]=JSON.parse(JSON.stringify(kfVal(q,k,lt)));q.kf[k]=[];}}
function dupAtEnd(c){const src=clipById(c.id);if(!src)return;checkpoint();const lt=src.dur,b=JSON.parse(JSON.stringify(src));
  b.id=uid('c');b.start=src.start+src.dur;b.tIn=null;b.tOut=null;delete b.merge;delete b.link;
  const fxEnd=(look,live)=>(live||[]).map((e,i)=>{const f=look.fx[i];if(!f)return null;if(!isGrp(e)&&!fxOn(e,lt))return null;
    f.params=JSON.parse(JSON.stringify(fxAt(src,e,lt)));f.kf={};delete f.grp;f.id=uid('f');f.off=0;f.dur=b.dur;return f;}).filter(Boolean);
  b.fx=fxEnd(b,src.fx);bakeLook(b,lt);
  if(b.parts){b.parts.list.forEach((st,i)=>{if(!st)return;const live=src.parts.list[i];
      st.fx=(st.fx||[]).filter(f=>!(f.off>lt+1e-6||f.off+f.dur<lt-1e-6)||f.grp).map(f=>{const q={p:f.params,kf:f.kf||{},ease:st.ease};for(const k in q.kf){if(q.kf[k]&&q.kf[k].length)f.params[k]=kfVal(q,k,lt);}f.kf={};delete f.grp;f.id=uid('f');f.off=0;f.dur=b.dur;return f;});
      bakeLook(st,lt);});
    if(b.parts.base)bakeLook(b.parts.base,lt);}
  if(b.type==='text'&&b.text&&b.text.hl&&b.text.hl.on){const n=textWords(b.text.content).length,i=hlAt(src,lt).i;
    b.text.hl.times=Array.from({length:n},(_,j)=>j<=i?0:b.dur+1);if(b.text.hl.anim==='pop')b.text.hl.anim='cut';b.text.hl.fade=0;}
  ensureFree(b);S.clips.push(b);select({k:'clip',id:b.id});refreshAll();toast('Duplicated at its last frame');}
