'use strict';
/* =====================================================================
   SHAPES — c.shape = {kind, n, inner, noFill, invert, pts}. Size (bw × bh), corner radius (rad), fill and outline
   (strokeC / strokeW) are keyframable. Presets are drawn to fit the bw × bh box centred on the clip's position;
   a custom shape keeps its points as fractions of that box (x, y in −0.5 … 0.5).
   ===================================================================== */
const fitPts=(pts,w,h)=>{let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;for(const [x,y] of pts){L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);}
  const sx=w/Math.max(1e-6,R-L),sy=h/Math.max(1e-6,B-T);return pts.map(([x,y])=>[(x-(L+R)/2)*sx,(y-(T+B)/2)*sy]);};
// regular polygon (n corners) or, with inner, a star (n points, inner radius as a fraction of the outer)
const polyPts=(n,inner)=>{const o=[],m=inner==null?n:n*2;for(let i=0;i<m;i++){const a=-Math.PI/2+i*2*Math.PI/m,r=inner!=null&&i%2?inner:1;o.push([Math.cos(a)*r,Math.sin(a)*r]);}return o;};
function polyPath(g,pts){pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}
/* curved points: a custom shape's point is {x, y} plus optional bezier handles hi (towards the previous point) and ho (towards the
   next), stored as offsets from the point in the same box fractions. sm = a smooth point: its two handles stay in line. */
const KAPPA=.5523;
/* A custom shape can have more than one outline (a ring: the outside and the hole). The points of each outline sit together in
   the list, marked by c (outline number, 0 when missing); each outline closes back on its own first point. Where outlines overlap
   the shape is see-through (even-odd fill), so an outline inside another one is a hole. */
const ctr=p=>p.c||0;
function nxt(pts,i){const c=ctr(pts[i]);let j=i+1;if(j<pts.length&&ctr(pts[j])===c)return j;j=i;while(j>0&&ctr(pts[j-1])===c)j--;return j;}
function prv(pts,i){const c=ctr(pts[i]);let j=i-1;if(j>=0&&ctr(pts[j])===c)return j;j=i;while(j+1<pts.length&&ctr(pts[j+1])===c)j++;return j;}
const ctrPts=(pts,c)=>pts.filter(p=>ctr(p)===c);
function customPath(g,pts,w,h){if(pts.length<2)return;
  for(let i=0;i<pts.length;i++){const p=pts[i];if(i===0||ctr(pts[i-1])!==ctr(p))g.moveTo(p.x*w,p.y*h);const j=nxt(pts,i),q=pts[j];
    if(p.ho||q.hi){const a=p.ho||{x:0,y:0},b=q.hi||{x:0,y:0};g.bezierCurveTo((p.x+a.x)*w,(p.y+a.y)*h,(q.x+b.x)*w,(q.y+b.y)*h,q.x*w,q.y*h);}else g.lineTo(q.x*w,q.y*h);
    if(j<=i)g.closePath();}}
// the four control points of the segment from point i to the next one
function segCtl(pts,i){const p=pts[i],q=pts[nxt(pts,i)],a=p.ho||{x:0,y:0},b=q.hi||{x:0,y:0};return [{x:p.x,y:p.y},{x:p.x+a.x,y:p.y+a.y},{x:q.x+b.x,y:q.y+b.y},{x:q.x,y:q.y}];}
const bez=(C,t)=>{const u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;return {x:a*C[0].x+b*C[1].x+c*C[2].x+d*C[3].x,y:a*C[0].y+b*C[1].y+c*C[2].y+d*C[3].y};};
const isCurved=(pts,i)=>!!(pts[i].ho||pts[nxt(pts,i)].hi);
// points along the whole outline, curves sampled (for the box that covers a curved shape)
function outlinePts(pts){const o=[];pts.forEach((p,i)=>{if(isCurved(pts,i)){const C=segCtl(pts,i);for(let k=0;k<16;k++)o.push(bez(C,k/16));}else o.push({x:p.x,y:p.y});});return o;}
// a polygon (corners in px) with rounded corners (radius per corner, px) as curved points in box fractions
function roundPoly(cs,rs,w,h){const n=cs.length,o=[],L=(i,j)=>Math.hypot(cs[j][0]-cs[i][0],cs[j][1]-cs[i][1])||1;
  // each corner's actual radius (never more than half of either edge next to it)
  const R=cs.map((_,i)=>{const r=Array.isArray(rs)?rs[i]:rs;return r>.5?Math.min(r,L(i,(i+n-1)%n)/2,L(i,(i+1)%n)/2):0;});
  cs.forEach(([x,y],i)=>{const rr=R[i];if(!rr){o.push({x:x/w,y:y/h});return;}const ip=(i+n-1)%n,inx=(i+1)%n,[ax,ay]=cs[ip],[bx,by]=cs[inx];
    const la=L(i,ip),lb=L(i,inx),ua=[(ax-x)/la,(ay-y)/la],ub=[(bx-x)/lb,(by-y)/lb],k=KAPPA*rr;
    // both points of a rounded corner get two handles: one bending the corner, one lying along the straight edge (so the edge stays
    // straight) — that one no longer than a third of the straight part, so it never reaches past it
    const sa=Math.min(k,Math.max(0,la-rr-R[ip])/3),sb=Math.min(k,Math.max(0,lb-rr-R[inx])/3);
    o.push({x:(x+ua[0]*rr)/w,y:(y+ua[1]*rr)/h,hi:{x:ua[0]*sa/w,y:ua[1]*sa/h},ho:{x:-ua[0]*k/w,y:-ua[1]*k/h}},
           {x:(x+ub[0]*rr)/w,y:(y+ub[1]*rr)/h,hi:{x:-ub[0]*k/w,y:-ub[1]*k/h},ho:{x:ub[0]*sb/w,y:ub[1]*sb/h}});});return o;}
const HEART_PTS=[{x:0,y:.5,hi:{x:.15,y:-.12},ho:{x:-.15,y:-.12}},{x:-.5,y:-.18,hi:{x:0,y:.3},ho:{x:0,y:-.2},sm:true},{x:-.25,y:-.5,hi:{x:-.12,y:0},ho:{x:.15,y:0},sm:true},
  {x:0,y:-.3,hi:{x:0,y:-.1},ho:{x:0,y:-.1}},{x:.25,y:-.5,hi:{x:-.15,y:0},ho:{x:.12,y:0},sm:true},{x:.5,y:-.18,hi:{x:0,y:-.2},ho:{x:0,y:.3},sm:true}];
const ELLIPSE_PTS=(K=>[{x:0,y:-.5,hi:{x:-K,y:0},ho:{x:K,y:0},sm:true},{x:.5,y:0,hi:{x:0,y:-K},ho:{x:0,y:K},sm:true},{x:0,y:.5,hi:{x:K,y:0},ho:{x:-K,y:0},sm:true},{x:-.5,y:0,hi:{x:0,y:K},ho:{x:0,y:-K},sm:true}])(KAPPA/2);
const clonePts=a=>JSON.parse(JSON.stringify(a));
const SHAPE_KINDS={
  rect:{name:'Rectangle',rad:true,pts:(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],
    curve:(w,h,s,r)=>roundPoly([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],clamp(r,0,Math.min(w,h)/2),w,h),
    path:(g,w,h,s,r)=>{r=clamp(r,0,Math.min(w,h)/2);g.moveTo(-w/2+r,-h/2);g.arcTo(w/2,-h/2,w/2,h/2,r);g.arcTo(w/2,h/2,-w/2,h/2,r);g.arcTo(-w/2,h/2,-w/2,-h/2,r);g.arcTo(-w/2,-h/2,w/2,-h/2,r);g.closePath();}},
  ellipse:{name:'Ellipse',curve:()=>clonePts(ELLIPSE_PTS),
    path:(g,w,h)=>{g.moveTo(w/2,0);g.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);g.closePath();}},
  ring:{name:'Ring',inner:'Hole size',curve:(w,h,s)=>{const k=clamp(s.inner??.7,.05,.95),o=clonePts(ELLIPSE_PTS);
      return [...o,...clonePts(ELLIPSE_PTS).map(p=>({...p,x:p.x*k,y:p.y*k,hi:{x:p.hi.x*k,y:p.hi.y*k},ho:{x:p.ho.x*k,y:p.ho.y*k},c:1}))];},path:(g,w,h,s)=>{const k=clamp(s.inner??.7,.05,.95);g.moveTo(w/2,0);g.ellipse(0,0,w/2,h/2,0,0,Math.PI*2);g.closePath();g.moveTo(w/2*k,0);g.ellipse(0,0,w/2*k,h/2*k,0,0,Math.PI*2);g.closePath();}},
  poly:{name:'Polygon',rad:true,sides:'Sides',pts:(w,h,s)=>fitPts(polyPts(clamp(Math.round(s.n)||6,3,24)),w,h)},
  star:{name:'Star',rad:true,sides:'Points',inner:'Inner size',pts:(w,h,s)=>fitPts(polyPts(clamp(Math.round(s.n)||5,3,40),clamp(s.inner??.45,.05,.95)),w,h)},
  rtri:{name:'Right triangle',rad:true,pts:(w,h)=>[[-w/2,-h/2],[w/2,h/2],[-w/2,h/2]]},
  arrow:{name:'Arrow',rad:true,inner:'Shaft thickness',pts:(w,h,s)=>{const t=clamp(s.inner??.42,.05,1)*h/2,hx=w/2-Math.min(w*.5,h*.75);return [[-w/2,-t],[hx,-t],[hx,-h/2],[w/2,0],[hx,h/2],[hx,t],[-w/2,t]];}},
  cross:{name:'Cross',rad:true,inner:'Arm thickness',pts:(w,h,s)=>{const m=Math.min(w,h)*clamp(s.inner??.34,.05,1)/2;
    return [[-m,-h/2],[m,-h/2],[m,-m],[w/2,-m],[w/2,m],[m,m],[m,h/2],[-m,h/2],[-m,m],[-w/2,m],[-w/2,-m],[-m,-m]];}},
  heart:{name:'Heart',curve:()=>clonePts(HEART_PTS),path:(g,w,h)=>customPath(g,HEART_PTS,w,h)},
  bubble:{name:'Speech bubble',rad:true,path:(g,w,h,s,r)=>{const top=-h/2,bot=top+h*.78;r=clamp(r,0,Math.min(w*.2,(bot-top)/2));
    g.moveTo(-w/2+r,top);g.arcTo(w/2,top,w/2,bot,r);g.arcTo(w/2,bot,-w/2,bot,r);g.lineTo(-w*.08,bot);g.lineTo(-w*.32,h/2);g.lineTo(-w*.27,bot);
    g.arcTo(-w/2,bot,-w/2,top,r);g.arcTo(-w/2,top,w/2,top,r);g.closePath();},
    curve:(w,h,s,r)=>{const top=-h/2,bot=top+h*.78;r=clamp(r,0,Math.min(w*.2,(bot-top)/2));
      return roundPoly([[-w/2,top],[w/2,top],[w/2,bot],[-w*.08,bot],[-w*.32,h/2],[-w*.27,bot],[-w/2,bot]],[r,r,r,0,0,0,r],w,h);}},
  custom:{name:'Custom',curve:(w,h,s)=>clonePts(s.pts||[]),path:(g,w,h,s)=>customPath(g,s.pts||[],w,h)},
};
const SHAPE_PRESETS=[
  {id:'rect',name:'Rectangle',kind:'rect',w:560,h:360},{id:'square',name:'Square',kind:'rect',w:400,h:400},
  {id:'rounded',name:'Rounded',kind:'rect',w:560,h:360,rad:60},{id:'bar',name:'Bar',kind:'rect',w:900,h:24},
  {id:'circle',name:'Circle',kind:'ellipse',w:400,h:400},{id:'ellipse',name:'Ellipse',kind:'ellipse',w:600,h:360},
  {id:'ring',name:'Ring',kind:'ring',inner:.7,w:400,h:400},{id:'triangle',name:'Triangle',kind:'poly',n:3,w:440,h:380},
  {id:'rtri',name:'Right triangle',kind:'rtri',w:420,h:380},{id:'diamond',name:'Diamond',kind:'poly',n:4,w:360,h:440},
  {id:'pentagon',name:'Pentagon',kind:'poly',n:5,w:420,h:400},{id:'hexagon',name:'Hexagon',kind:'poly',n:6,w:440,h:400},
  {id:'octagon',name:'Octagon',kind:'poly',n:8,w:420,h:420},{id:'star',name:'Star',kind:'star',n:5,inner:.45,w:440,h:420},
  {id:'burst',name:'Burst',kind:'star',n:14,inner:.72,w:440,h:440},{id:'heart',name:'Heart',kind:'heart',w:440,h:400},
  {id:'arrow',name:'Arrow',kind:'arrow',inner:.42,w:560,h:300},{id:'cross',name:'Cross',kind:'cross',inner:.34,w:400,h:400},
  {id:'bubble',name:'Speech bubble',kind:'bubble',rad:50,w:560,h:400},
];
const shapeDef=s=>SHAPE_KINDS[s&&s.kind]||SHAPE_KINDS.rect;
function traceShape(g,s,w,h,r){const d=shapeDef(s);if(d.path&&(!d.pts||(d.rad&&r>.5)))d.path(g,w,h,s,r);else{const p=d.pts(w,h,s);if(p.length>=2){if(d.rad&&r>.5)roundPolyPath(g,p,r);else polyPath(g,p);}}}
/* corner radius on a straight-sided shape (polygon, star, triangle, arrow, cross): each corner cut back by r along both edges (never
   more than half of either edge) and joined by a curve, the same corners Edit as points gives (roundPoly) */
function roundPolyPath(g,cs,r){const n=cs.length,L=(i,j)=>Math.hypot(cs[j][0]-cs[i][0],cs[j][1]-cs[i][1])||1;
  for(let i=0;i<n;i++){const [x,y]=cs[i],ip=(i+n-1)%n,inx=(i+1)%n,la=L(i,ip),lb=L(i,inx),rr=Math.min(r,la/2,lb/2);
    const ax=x+(cs[ip][0]-x)/la*rr,ay=y+(cs[ip][1]-y)/la*rr,bx=x+(cs[inx][0]-x)/lb*rr,by=y+(cs[inx][1]-y)/lb*rr;
    if(i)g.lineTo(ax,ay);else g.moveTo(ax,ay);g.bezierCurveTo(ax+(x-ax)*KAPPA,ay+(y-ay)*KAPPA,bx+(x-bx)*KAPPA,by+(y-by)*KAPPA,bx,by);}
  g.closePath();}
const shapeSize=(c,lt)=>({w:Math.max(1,kfVal(c,'bw',lt)),h:Math.max(1,kfVal(c,'bh',lt))});
/* the box a shape fills (custom points may reach past their nominal box while being dragged: the box grows to cover them) */
/* any shape (except the ring) as editable points */
function shapeCurvePts(s,w,h,r){const d=shapeDef(s);if(d.curve)return d.curve(w,h,s,r||0);if(d.pts&&d.rad&&r>.5)return roundPoly(d.pts(w,h,s),r,w,h);if(d.pts)return d.pts(w,h,s).map(([x,y])=>({x:x/w,y:y/h}));return null;}
function shapeBounds(s,w,h){if(s.kind!=='custom')return {w,h};let mx=0,my=0;for(const p of outlinePts(s.pts||[])){mx=Math.max(mx,Math.abs(p.x));my=Math.max(my,Math.abs(p.y));}return {w:Math.max(1,2*mx*w),h:Math.max(1,2*my*h)};}
/* edge blur (eb, project px): the whole shape is drawn through a blur, which softens its edges both ways */
function drawShape(g,c,lt){const eb=Math.max(0,kfVal(c,'eb',lt)||0);if(eb<.05)return drawShape0(g,c,lt);
  const f0=g.filter,m=g.getTransform();g.filter=(f0&&f0!=='none'?f0+' ':'')+`blur(${(eb*Math.hypot(m.a,m.b)).toFixed(2)}px)`;try{return drawShape0(g,c,lt);}finally{g.filter=f0;}}
function drawShape0(g,c,lt){const s0=c.shape||{kind:'rect'},s=s0.kind==='custom'&&ptsKeyed(c)?{...s0,pts:kfVal(c,'pts',lt)}:s0,{w,h}=shapeSize(c,lt),fill=kfVal(c,'fill',lt),sw=Math.max(0,kfVal(c,'strokeW',lt)),sc=kfVal(c,'strokeC',lt),r=Math.max(0,kfVal(c,'rad',lt));
  const shp=()=>traceShape(g,s,w,h,r);g.lineJoin='round';const b=shapeBounds(s,w,h),F=(v,pad=0)=>paintStyle(g,v,-b.w/2-pad,-b.h/2-pad,b.w+2*pad,b.h+2*pad);// gradients span the shape's box
  if(s.invert){
    // inverse: fill everything in frame except the shape — a polygon over the whole canvas (in local units) with the shape cut out
    const m=g.getTransform().invertSelf(),W=g.canvas.width,H=g.canvas.height;
    const cs=[[-4,-4],[W+4,-4],[W+4,H+4],[-4,H+4]].map(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(m);return [p.x,p.y];});
    if(!s.noFill){g.beginPath();polyPath(g,cs);shp();const xs=cs.map(p=>p[0]),ys=cs.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);// (the fill around a mask spans the whole frame)
      g.fillStyle=paintStyle(g,fill,x0,y0,Math.max(...xs)-x0,Math.max(...ys)-y0);g.fill('evenodd');}
    // the outline sits inside the hole, against the filled area
    if(sw>0){g.save();g.beginPath();shp();g.clip('evenodd');g.lineWidth=sw*(s.noFill?1:2);g.strokeStyle=F(sc,sw);g.stroke();g.restore();}
    return b;}
  g.beginPath();shp();
  if(s.noFill){if(sw>0){g.lineWidth=sw;g.strokeStyle=F(sc,sw/2);g.stroke();}return {w:b.w+sw,h:b.h+sw};}
  // outline: a double-width stroke under the fill, so it grows outwards from the shape like text outlines do
  if(sw>0){g.lineWidth=sw*2;g.strokeStyle=F(sc,sw);g.stroke();}
  g.fillStyle=F(fill);g.fill('evenodd');return {w:b.w+sw*2,h:b.h+sw*2};}
/* small picture of a shape clip for its timeline block */
const _shThumb=new Map();
function shapeThumb(c){const s=c.shape||{kind:'rect'},w=Math.max(1,c.p.bw),hh=Math.max(1,c.p.bh),fill=c.p.fill,key=JSON.stringify([s,Math.round(w),Math.round(hh),c.p.rad,fill,c.p.strokeC]);
  let u=_shThumb.get(key);if(u)return u;const cv=document.createElement('canvas');cv.width=72;cv.height=44;const g=cv.getContext('2d'),k=Math.min(60/w,34/hh);
  g.translate(36,22);g.scale(k,k);g.beginPath();if(s.invert)g.rect(-36/k,-22/k,72/k,44/k);traceShape(g,s,w,hh,c.p.rad||0);
  if(s.noFill){g.lineWidth=2.5/k;g.strokeStyle=c.p.strokeC==='#000000'?'#ddd':paintSolid(c.p.strokeC);g.stroke();}else{g.fillStyle=paintStyle(g,fill,-w/2,-hh/2,w,hh);g.fill('evenodd');}
  u=cv.toDataURL();if(_shThumb.size>300)_shThumb.clear();_shThumb.set(key,u);return u;}
/* picker tile picture of a preset */
function drawShapeTile(cv,pre){const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.fillStyle='#0b0d12';g.fillRect(0,0,W,H);
  const k=Math.min(W*.62/pre.w,H*.66/pre.h);g.translate(W/2,H/2);g.scale(k,k);g.beginPath();traceShape(g,{kind:pre.kind,n:pre.n,inner:pre.inner,pts:pre.pts},pre.w,pre.h,pre.rad||0);
  const gr=g.createLinearGradient(-pre.w/2,-pre.h/2,pre.w/2,pre.h/2);gr.addColorStop(0,'#8f7cff');gr.addColorStop(1,'#ff5ca8');g.fillStyle=gr;g.fill('evenodd');}
function drawContent(g,c,lt,act,RS){
  if(c.type==='shape')return drawShape(g,c,lt);
  if(c.type==='text'){const jit=act.find(e=>e.type==='jitter');let fam=c.text.font;const M0=g.getTransform();
    let tx=txAt(c,lt);
    if(jit){const fs=jit.params.fonts,i=Math.floor(jitterPhase(c,jit,lt)+1e-6)%fs.length,a=jit.params.fadj&&jit.params.fadj[i];fam=fs[i]||fam;
      // per-font tweaks so mismatched fonts line up: size (%), horizontal / vertical nudge (px)
      if(a){if(a.s!==100)tx={...tx,size:tx.size*a.s/100};if(a.x||a.y)g.translate(a.x||0,a.y||0);}}
    // stretch width / height (%): the letters drawn wider / taller on their own
    const kx=Math.max(.01,kfVal(c,'stX',lt)??100)/100,ky=Math.max(.01,kfVal(c,'stY',lt)??100)/100,hlS=hlAt(c,lt);
    const stO={hlIdx:hlS.i,pop:hlS.pop,wA:hlS.al,spacing:kfVal(c,'spacing',lt),strokeW:kfVal(c,'strokeW',lt),glowI:0,fill:'#000',glowC:'#000',strokeC:'#000'};
    let F={ox:0,oy:0,fcx:0,fcy:0};// off-centre focus: measure the unstretched text first (drawn on a 1×1 scratch)
    if(kfVal(c,'sfX',lt)||kfVal(c,'sfY',lt)){const m=scratch('tMeas',1,1);resetG(m.g);const b0=drawText(m.g,tx,fam,RS,stO);resetG(m.g);F=stretchFocus(c,lt,b0.w,b0.h);}
    if(F.ox||F.oy)g.translate(F.ox,F.oy);if(kx!==1||ky!==1)g.scale(kx,ky);
    WQ=tx.sep?{m0:M0.inverse(),list:[]}:null;
    const b=(c.text.invert?drawTextMask:drawText)(g,tx,fam,RS,{wc:c,lt,hlIdx:hlS.i,pop:hlS.pop,wA:hlS.al,spacing:kfVal(c,'spacing',lt),strokeW:kfVal(c,'strokeW',lt),glowI:kfVal(c,'glowI',lt),fill:kfVal(c,'fill',lt),glowC:kfVal(c,'glowC',lt),strokeC:kfVal(c,'strokeC',lt)});
    if(kx!==1||ky!==1)g.scale(1/kx,1/ky);if(F.ox||F.oy)g.translate(-F.ox,-F.oy);
    const full={w:b.w*kx,h:b.h*ky,ox:F.ox,oy:F.oy,fcx:F.fcx,fcy:F.fcy,wq:WQ?WQ.list:null},cr=cropOf(c,lt);WQ=null;if(!cr)return full;
    /* crop: what's past a cropped edge of the text's box is wiped off its layer (a side that isn't cropped keeps all of it, outline
       and glow spilling past the box included); crop blur fades it out towards the cropped edges */
    const r={...cropBox(full,cr),wq:full.wq},BIG=1e5,q=Math.min(cr.bl,r.w/2,r.h/2),x0=cr.L?r.ox-r.w/2+q:-BIG,x1=cr.R?r.ox+r.w/2-q:BIG,y0=cr.T?r.oy-r.h/2+q:-BIG,y1=cr.B?r.oy+r.h/2-q:BIG;
    g.save();g.globalAlpha=1;g.globalCompositeOperation='destination-in';const m=g.getTransform(),k=Math.hypot(m.a,m.b);g.filter=q>.05?`blur(${(q*k/2).toFixed(2)}px)`:'none';
    g.fillStyle='#000';g.fillRect(x0,y0,Math.max(0,x1-x0),Math.max(0,y1-y0));g.restore();return r;}
  let el,iw,ih;
  if(c.type==='image'){const s=SOURCES[c.src];if(!s)return null;el=s.el;iw=s.w;ih=s.h;}
  else{const m=getMedia(c);if(!m)return null;iw=m.el.videoWidth;ih=m.el.videoHeight;el=videoFrame(m.el);if(!el||!iw){const s=SOURCES[c.src];return s&&s.w?cropBox(stretchBox(c,lt,fitBox(s.w,s.h)),cropOf(c,lt)):null;}}
  /* corner radius (rad, px): the picture's corners rounded off, on whatever's left after the crop, never more than half its short side */
  const rad=Math.max(0,+kfVal(c,'rad',lt)||0),rclip=(x,y,w,h)=>{const q=Math.min(rad,w/2,h/2);if(q<.25)return false;g.save();g.beginPath();g.moveTo(x+q,y);g.arcTo(x+w,y,x+w,y+h,q);g.arcTo(x+w,y+h,x,y+h,q);g.arcTo(x,y+h,x,y,q);g.arcTo(x,y,x+w,y,q);g.closePath();g.clip();return true;};
  const b=stretchBox(c,lt,fitBox(iw,ih)),cr=cropOf(c,lt);if(!cr){const k=rclip(b.ox-b.w/2,b.oy-b.h/2,b.w,b.h);g.drawImage(el,b.ox-b.w/2,b.oy-b.h/2,b.w,b.h);if(k)g.restore();if(c.matte)applyMatte(g,c,lt,b.ox-b.w/2,b.oy-b.h/2,b.w,b.h);return b;}
  // crop: only the part left inside the crop is drawn, where it was (the clip doesn't move); the box shrinks to that part
  const ew=el.videoWidth||el.naturalWidth||el.width,eh=el.videoHeight||el.naturalHeight||el.height,r=cropBox(b,cr),dx=r.ox-r.w/2,dy=r.oy-r.h/2;
  if(r.w<.5||r.h<.5)return r;
  // a piece cut at an angle (split into parts): only its strip of the picture
  const sl=c.slice&&c.slice.length>=3?c.slice:null;if(sl){const fl=(b.ox||0)-b.w/2,ft=(b.oy||0)-b.h/2;g.save();g.beginPath();sl.forEach((p,i)=>{const X=fl+p.x*b.w,Y=ft+p.y*b.h;i?g.lineTo(X,Y):g.moveTo(X,Y);});g.closePath();g.clip();}
  const rk=rclip(dx,dy,r.w,r.h);g.drawImage(el,ew*cr.L,eh*cr.T,ew*(1-cr.L-cr.R),eh*(1-cr.T-cr.B),dx,dy,r.w,r.h);if(rk)g.restore();if(sl)g.restore();if(c.matte)applyMatte(g,c,lt,(b.ox||0)-b.w/2,(b.oy||0)-b.h/2,b.w,b.h);
  // crop blur: fade the picture out towards every crop edge (a blurred, inset rectangle as a mask)
  if(cr.bl>.05){const m=g.getTransform(),k=Math.hypot(m.a,m.b),q=Math.min(cr.bl,r.w/2,r.h/2);g.save();g.globalAlpha=1;g.globalCompositeOperation='destination-in';
    g.filter=`blur(${(q*k/2).toFixed(2)}px)`;g.fillStyle='#000';g.fillRect(dx+q,dy+q,Math.max(0,r.w-2*q),Math.max(0,r.h-2*q));g.restore();}
  return r;
}
/* crop of a video / image / text clip at clip time lt: fractions cut off each side (L, R, T, B) and the crop blur (bl, local px) — null if none */
function cropOf(c,lt){if(c.type!=='video'&&c.type!=='image'&&c.type!=='text')return null;const v=k=>Math.max(0,kfVal(c,k,lt)||0);
  const L=Math.min(v('crL'),99)/100,T=Math.min(v('crT'),99)/100,R=Math.min(v('crR'),99-L*100)/100,B=Math.min(v('crB'),99-T*100)/100,bl=v('crBl');
  return L||R||T||B||bl>.05?{L,R,T,B,bl}:null;}
/* the box of a cropped picture: its size, and where its centre sits (ox, oy) relative to the clip's position */
function cropBox(b,cr){if(!cr)return b;const w=b.w*(1-cr.L-cr.R),h=b.h*(1-cr.T-cr.B);return {w,h,ox:(b.ox||0)-b.w/2+b.w*cr.L+w/2,oy:(b.oy||0)-b.h/2+b.h*cr.T+h/2,fw:b.w,fh:b.h,fcx:b.fcx,fcy:b.fcy};}
// the whole (uncropped) picture's size — it always sits centred on the clip's position
const fullBox=b=>({w:b.fw||b.w,h:b.fh||b.h});
/* stretch (stX / stY, % of the fitted size): the picture's width and height on their own. It stretches away from its focus
   (sfX / sfY, −100 = left / top edge … 0 = centre … 100 = right / bottom edge): that line of the picture stays where it is, so
   the box can end up off the clip's centre (ox / oy). fcx / fcy: where the focus lines are, from the clip's centre. */
function stretchFocus(c,lt,w0,h0){const kx=Math.max(.01,kfVal(c,'stX',lt)??100)/100,ky=Math.max(.01,kfVal(c,'stY',lt)??100)/100,
    fx=clamp((kfVal(c,'sfX',lt)||0)/100,-1,1),fy=clamp((kfVal(c,'sfY',lt)||0)/100,-1,1);
  return {kx,ky,ox:fx*w0/2*(1-kx),oy:fy*h0/2*(1-ky),fcx:fx*w0/2,fcy:fy*h0/2};}
function stretchBox(c,lt,b){const f=stretchFocus(c,lt,b.w,b.h);return {w:b.w*f.kx,h:b.h*f.ky,ox:f.ox,oy:f.oy,fcx:f.fcx,fcy:f.fcy};}
const isPic=c=>!!c&&(c.type==='video'||c.type==='image');// video or image: a picture that crops and stretches
function mediaEl(c){if(c.type==='image'){const s=SOURCES[c.src];return s&&s.el;}const m=getMedia(c);return m&&m.el.videoWidth?videoFrame(m.el):null;}
/* While a video is seeking it has no picture to give (drawing it then shows black — every pause, frame step and scrub seeks).
   So each video keeps a copy of the last frame it showed, and that copy is drawn until the new frame is decoded. */
const FRAME_CACHE=new WeakMap();
function cacheFrame(el){if(!(el.readyState>=2&&el.videoWidth>0))return;let fc=FRAME_CACHE.get(el);
  if(!fc){const k=Math.min(1,1920/el.videoWidth),cv=document.createElement('canvas');cv.width=Math.round(el.videoWidth*k);cv.height=Math.round(el.videoHeight*k);fc={cv,g:cv.getContext('2d'),t:-1};FRAME_CACHE.set(el,fc);}
  if(fc.t!==el.currentTime){fc.g.drawImage(el,0,0,fc.cv.width,fc.cv.height);fc.t=el.currentTime;}}
function videoFrame(el){if(el.readyState>=2&&!el.seeking&&el.videoWidth>0){cacheFrame(el);return el;}const fc=FRAME_CACHE.get(el);return fc&&fc.t>=0?fc.cv:null;}
function fitBox(iw,ih){const s=Math.min(S.w/iw,S.h/ih);return {w:iw*s,h:ih*s};}
/* ---------- colour grading: one WebGL pass over a layer ----------
   the grade at local time lt, or null when nothing is changed. A Mask shape's grade is for what's behind it (maskFxLayer), so
   it only counts with forMask */
const canGrade=c=>c.type==='video'||c.type==='image'||c.type==='shape'||c.type==='text';
function gradeAt(c,lt,forMask){if(c.noGrade||!canGrade(c)||(!forMask&&((c.type==='shape'&&c.shape&&c.shape.invert)||(c.type==='text'&&c.text&&c.text.invert))))return null;const v=k=>+kfVal(c,k,lt)||0;
  const hsl=HSL_COLS.map(([k])=>[v('h'+k+'H')/100,v('h'+k+'S')/100,v('h'+k+'L')/100]),wh=WHEELS.map(([k])=>[v('w'+k+'R'),v('w'+k+'G'),v('w'+k+'B'),v('w'+k+'S')/100]);
  return hsl.some(a=>a.some(x=>Math.abs(x)>1e-4))||wh.some(a=>a.some(x=>Math.abs(x)>1e-4))?{hsl,wh}:null;}
// each colour range fades out towards its neighbours' centres: (centre, gap to the previous, gap to the next), hue as 0 … 1
const HSL_GAPS=HSL_COLS.map(([,,hu],i)=>{const n=HSL_COLS.length,pv=HSL_COLS[(i+n-1)%n][2],nx=HSL_COLS[(i+1)%n][2];return [hu/360,((hu-pv+360)%360)/360,((nx-hu+360)%360)/360];});
const GRADE_FS=`precision highp float;varying vec2 uv;uniform sampler2D T;uniform vec3 uH[8];uniform vec3 uG[8];uniform vec4 uW[4];
vec3 toHsl(vec3 c){float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),l=(mx+mn)*.5,d=mx-mn,h=0.,s=0.;
  if(d>1e-5){s=d/(1.-abs(2.*l-1.)+1e-5);if(mx==c.r)h=mod((c.g-c.b)/d,6.);else if(mx==c.g)h=(c.b-c.r)/d+2.;else h=(c.r-c.g)/d+4.;h/=6.;}return vec3(h,s,l);}
vec3 toRgb(vec3 x){vec3 k=mod(vec3(0.,8.,4.)+x.x*12.,12.);float a=x.y*min(x.z,1.-x.z);return x.z-a*max(min(min(k-3.,9.-k),1.),-1.);}
void main(){vec4 t=texture2D(T,uv);if(t.a<=0.){gl_FragColor=t;return;}vec3 c=t.rgb;
  // HSL: each colour range's hue shift (±30°), saturation (×0 … ×2) and brightness, blended by how close the pixel's hue is; greys are left alone
  vec3 x=toHsl(c);float dh=0.,ds=0.,dl=0.;
  for(int i=0;i<8;i++){float d=x.x-uG[i].x;d-=floor(d+.5);float w=d>=0.?1.-d/uG[i].z:1.+d/uG[i].y;w=clamp(w,0.,1.);dh+=w*uH[i].x;ds+=w*uH[i].y;dl+=w*uH[i].z;}
  float cw=smoothstep(.03,.2,x.y)*smoothstep(0.,.08,x.z)*smoothstep(1.,.92,x.z);
  x.x=fract(x.x+dh*cw/12.);x.y=clamp(x.y*(1.+ds*cw),0.,1.);x.z=clamp(x.z+dl*cw*.6*(dl>0.?1.-x.z:x.z),0.,1.);c=toRgb(x);
  // wheels: offset, then shadows (lift), highlights (gain), midtones (gamma); then each range's saturation
  c+=uW[3].rgb;c+=uW[0].rgb*(1.-c);c*=1.+uW[2].rgb;c=pow(max(c,0.),1./max(vec3(.05),1.+uW[1].rgb));
  float Y=dot(clamp(c,0.,1.),vec3(.2126,.7152,.0722)),ws=1.-smoothstep(0.,.5,Y),wh=smoothstep(.5,1.,Y);
  c=Y+(c-Y)*max(0.,1.+uW[0].a*ws+uW[1].a*(1.-ws-wh)+uW[2].a*wh+uW[3].a);
  gl_FragColor=vec4(clamp(c,0.,1.),t.a);}`;
let GLG=null;
function glGrade(cv,gr){if(!GLG){GLG={fail:true};try{const c=document.createElement('canvas'),gl=c.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
    const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,GRADE_FS));
    gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.uniform3fv(gl.getUniformLocation(pr,'uG'),HSL_GAPS.flat());
    GLG={c,gl,uH:gl.getUniformLocation(pr,'uH'),uW:gl.getUniformLocation(pr,'uW')};}catch(e){console.warn('Colour grading unavailable:',e);}}
  if(GLG.fail)return;const {c,gl}=GLG,W=cv.width,H=cv.height;if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
  gl.viewport(0,0,W,H);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);
  gl.uniform3fv(GLG.uH,gr.hsl.flat());gl.uniform4fv(GLG.uW,gr.wh.flat());gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,W,H);g.drawImage(c,0,0);}
function renderClipLayer(c,lt,cv,RS){
  if(c.parts){const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);const L=scratch('LPT',cv.width,cv.height).cv;// all its pieces, one over the other
    for(const pc of partClips(c)){renderClipLayer(pc,lt,L,RS);g.drawImage(L,0,0);}return;}
  const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);
  const act=c.fx.filter(e=>fxOn(e,lt));
  const fr=Math.floor(lt*24),seed=(hashStr(c.seedKey||c.id)+fr*7919)>>>0,T=transformAt(c,lt);
  const filt=[];let sx=0,sy=0,sr=0;
  for(const e of act){const d=EFFECTS[e.type];if(!d)continue;if(d.filter)filt.push(d.filter(fxAt(c,e,lt),cv.width,lt));if(d.pre){const o=d.pre(fxAt(c,e,lt),S.w,S.h,rng(seed^hashStr(e.seed||e.id)),fxCtx(c,e,lt));sx+=o.x;sy+=o.y;sr+=o.r;}}
  g.setTransform(RS,0,0,RS,0,0);if(filt.length)g.filter=filt.join(' ');g.globalAlpha=clamp(T.opacity/100*fadeMul(c,lt),0,1);
  if(c._Md){g.setTransform(c._Md);g.translate(T.x+sx,T.y+sy);}else g.translate(S.w/2+T.x+sx,S.h/2+T.y+sy);// a word drawn on its own: c._Md puts it where it sits in its text
  g.rotate((T.rotation+sr)*Math.PI/180);const s=T.scale/100;g.scale(s,s);
  const M0=g.getTransform(),b=c.tile?drawTiled(g,c,lt,act,RS,s,T):drawContent(g,c,lt,act,RS);if(b)boxes[c.ghost?partKey(c,c.partI):c.id]=b;resetG(g);
  // perspective before effects and grade (they work on the tilted picture); the shadow is made from the flat picture and tilted with it
  const SHS=[];for(let n=1;n<=clamp(c.shN||1,1,SH_MAX);n++){const I=+kfVal(c,shK('shI',n),lt)||0;if(I>.5)SHS.push({n,I});}
  warpLayer(cv,c,lt,M0,b);
  const flat=b&&SHS.length&&perspOf(c,lt)?copyOf(cv,'pflat'):null,Hi=b?perspWarp(cv,c,lt,M0,b):null;
  for(const e of act){const d=EFFECTS[e.type];if(d&&d.post){d.post(cv,g,cv.width,cv.height,fxAt(c,e,lt),lt,rng((seed*31)^hashStr(e.seed||e.id)),fxCtx(c,e,lt));resetG(g);}}
  {const gr=gradeAt(c,lt);if(gr)glGrade(cv,gr);}
  /* GLOW (text clips): a blurred copy of the clip in the glow colour behind it. Intensity stacks passes (50% = 2), Size is the blur,
     Offset X / Y move the glow (project px, along the screen) */
  if(c.glow&&c.type==='text'){const gi=Math.max(0,kfVal(c,'glowI',lt))/100,gb=Math.max(0,kfVal(c,'glowB',lt))*RS;
    if(gi>0&&gb>0){const src=copyOf(cv,'glowSrc'),far=Math.ceil(cv.width+cv.height+gb*4+1000),n=gi*4;g.clearRect(0,0,cv.width,cv.height);
      g.shadowColor=paintSolid(kfVal(c,'glowC',lt));g.shadowBlur=gb;g.shadowOffsetX=far+Math.round((+kfVal(c,'glowX',lt)||0)*RS);g.shadowOffsetY=Math.round((+kfVal(c,'glowY',lt)||0)*RS);
      for(let i=0;i<n;i++){g.globalAlpha=Math.min(1,n-i);g.drawImage(src,-far,0);}resetG(g);g.drawImage(src,0,0);}}
  if(SHS.length){const sc=copyOf(cv,'shadow'),tilt=Hi&&flat,src=tilt?flat:sc;g.clearRect(0,0,cv.width,cv.height);
    // with perspective the shadow is laid out on the flat picture (same offset, blur and layers) and then tilted like the picture,
    // so it lies in the picture's plane
    const SW=tilt?scratch('SHW',cv.width,cv.height):null,sg=tilt?SW.g:g;if(tilt){resetG(sg);sg.clearRect(0,0,cv.width,cv.height);}
    // every shadow, the last one first (shadow 1 lies nearest the clip). Size scales a shadow around the clip's middle.
    const mid=b?[M0.a*(b.ox||0)+M0.c*(b.oy||0)+M0.e,M0.b*(b.ox||0)+M0.d*(b.oy||0)+M0.f]:[cv.width/2,cv.height/2];
    for(const {n,I} of [...SHS].reverse()){const K=k=>shK(k,n),o=shOpt(c,n),z=clamp((+kfVal(c,K('shS'),lt)||100)/100,.01,20);
      const a=clamp(I/100,0,1),N=clamp(Math.round(o.shLayers||1),1,10),ox=kfVal(c,K('shX'),lt)*RS,oy=kfVal(c,K('shY'),lt)*RS,far=Math.ceil((cv.width+cv.height)*Math.max(1,z)+Math.abs(ox)*N+Math.abs(oy)*N+1000);// whole pixels, or the parked copy gets resampled
      sg.shadowBlur=Math.max(0,kfVal(c,K('shB'),lt))*RS;
      // layer i sits at i× the offset; draw farthest first. The source is drawn far off-canvas so only its shadow lands in frame.
      for(let i=N;i>=1;i--){sg.shadowColor=shadowLayerColor(paintSolid(kfVal(c,K('shC'),lt)),a,o.shMode,o.shStep||0,i-1);sg.shadowOffsetX=ox*i+far;sg.shadowOffsetY=oy*i;
        if(z===1)sg.drawImage(src,-far,0);else sg.drawImage(src,mid[0]*(1-z)-far,mid[1]*(1-z),cv.width*z,cv.height*z);}}
    if(tilt){resetG(sg);const o=glPersp(SW.cv,Hi);resetG(g);if(o)g.drawImage(o,0,0);}
    resetG(g);g.drawImage(sc,0,0);}
}
/* Mirror tile: render the element once, build a 2x2 mirrored cell, then fill the whole frame with it as a pattern */
const TILE_CV=document.createElement('canvas'),TILE_CV2=document.createElement('canvas');
function drawTiled(g,c,lt,act,RS,s,T){
  const W=g.canvas.width,H=g.canvas.height,src=scratch('tileSrc',W,H),sg=src.g;resetG(sg);sg.clearRect(0,0,W,H);
  const m0=g.getTransform(),k=Math.max(1e-3,Math.hypot(m0.a,m0.b));sg.setTransform(k,0,0,k,W/2,H/2);const b=drawContent(sg,c,lt,act,RS);resetG(sg);if(!b||b.w<1||b.h<1)return b;
  const tw=Math.max(1,Math.min(W,Math.round(b.w*k))),th=Math.max(1,Math.min(H,Math.round(b.h*k))),M=WDEP?TILE_CV2:TILE_CV;
  // extra space around the element inside each tile (project px, keyframable). Mirroring puts like sides together,
  // so neighbouring copies end up 2× that side's spacing apart. Capped so the cell canvas stays a sane size.
  const sp=p=>Math.max(0,kfVal(c,p,lt)),cap=v=>Math.min(Math.round(v*k),4*Math.max(W,H));
  const ol=cap(sp('tsL')),or=cap(sp('tsR')),ot=cap(sp('tsT')),ob=cap(sp('tsB')),qw=tw+ol+or,qh=th+ot+ob;
  if(M.width!==qw*2||M.height!==qh*2){M.width=qw*2;M.height=qh*2;}const mg=M.getContext('2d');resetG(mg);mg.clearRect(0,0,qw*2,qh*2);
  const sx=(W-tw)/2+(b.ox||0)*k,sy=(H-th)/2+(b.oy||0)*k;// a cropped picture's box can sit off the clip's centre
  for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){mg.setTransform(fx?-1:1,0,0,fy?-1:1,fx?qw*2:0,fy?qh*2:0);mg.drawImage(src.cv,sx,sy,tw,th,ol,ot,tw,th);}
  resetG(mg);const pat=g.createPattern(M,'repeat'),u=1/k;// local units per cell pixel
  pat.setTransform(new DOMMatrix([u,0,0,u,-(ol+tw/2)*u+(b.ox||0),-(ot+th/2)*u+(b.oy||0)]));// the unflipped copy sits centred on the element
  const reach=(Math.hypot(W,H)+Math.hypot(m0.e-W/2,m0.f-H/2))/k+2*(qw+qh)*u;g.fillStyle=pat;
  // Tiles opacity (tsO, %): the mirrored copies fade; the element's own cell stays at the clip's opacity
  const to=clamp((kfVal(c,'tsO',lt)??100)/100,0,1);
  if(to>=.999)g.fillRect(-reach,-reach,reach*2,reach*2);
  else{const cx=-(ol+tw/2)*u+(b.ox||0),cy=-(ot+th/2)*u+(b.oy||0),cw=qw*u,ch=qh*u;
    if(to>.001){g.save();g.beginPath();g.rect(-reach,-reach,reach*2,reach*2);g.rect(cx,cy,cw,ch);g.clip('evenodd');g.globalAlpha*=to;g.fillRect(-reach,-reach,reach*2,reach*2);g.restore();}
    g.fillRect(cx,cy,cw,ch);}
  return b;
}
/* ---------- transitions: every clip has a start slot and an end slot.
   Where two clips touch, the end of the first IS the start of the second: one shared transition on the cut — unless the first clip keeps
   its own end transition, in which case both clips fade separately, each inside itself (see normalizeCuts).
   Each transition sits before / on / after its edge (align). Hard limits:
   - it never reaches past a neighbouring clip (into the next clip, or back before the previous one ends)
   - an end-of-clip and start-of-next-clip transition in the same gap never overlap
   - a clip's own start and end transitions never overlap
   Stored durations are kept; anything that doesn't fit is shortened proportionally at layout time. */
const T_FRAC={inside:[0,1],center:[.5,.5],outside:[1,0]};
/* only a transition on a cut between two clips can sit fully outside its clip; a lone start/end one that is 'outside' (e.g. after its
   neighbour moved away) is treated as on the edge */
const alignOf=(t,junction)=>!junction&&t.align==='outside'?'center':(t.align||'center');
function reqExt(t,side,junction){const f=T_FRAC[alignOf(t,junction)]||T_FRAC.center;return side==='in'?[t.dur*f[0],t.dur*f[1]]:[t.dur*f[1],t.dur*f[0]];}
const touching=(a,b)=>!!(a&&b&&Math.abs(a.start+a.dur-b.start)<.05);
function trackVis(id){return S.clips.filter(c=>c.track===id&&c.type!=='audio').sort((a,b)=>a.start-b.start);}
function neighbors(c){const cl=trackVis(c.track),i=cl.indexOf(c);return {prev:i>0?cl[i-1]:null,next:i>=0?cl[i+1]||null:null};}
/* ---------- clips on a track never overlap (touching is fine) ---------- */
const clashes=(c,s,d,others)=>others.some(o=>o!==c&&o.track===c.track&&s<o.start+o.dur-1e-3&&o.start<s+d-1e-3);
/* the time shift closest to `want` (and ≥ minD) at which every clip in grp ([{o,s0}], each already on its target track) sits clear of all
   other clips. Candidates are the shifts that butt a group clip against a neighbour, so a drag stops at the neighbour — or, dragged far
   enough past it, lands on its other side. null = nowhere fits. */
function freeDelta(grp,want,minD=-Infinity){const mem=new Set(grp.map(g=>g.o)),others=S.clips.filter(c=>!mem.has(c));
  const ok=dl=>dl>=minD-1e-9&&grp.every(g=>!clashes(g.o,g.s0+dl,g.o.dur,others));if(ok(want))return want;
  const cand=[minD];for(const g of grp)for(const o of others)if(o.track===g.o.track)cand.push(o.start+o.dur-g.s0,o.start-g.s0-g.o.dur);
  let best=null;for(const dl of cand)if(isFinite(dl)&&ok(dl)&&(best===null||Math.abs(dl-want)<Math.abs(best-want)))best=dl;return best;}
/* a newly placed clip that would overlap something goes onto a free track of its kind at that time (a new one if needed) */
function ensureFree(c){const kind=c.type==='audio'?'audio':'video',free=tid=>!clashes({...c,track:tid},c.start,c.dur,S.clips.filter(o=>o!==c));
  const tr=S.tracks.find(t=>t.id===c.track);if(tr&&trackKind(tr)===kind&&free(c.track))return;
  let tid=S.tracks.find(t=>trackKind(t)===kind&&free(t.id))?.id;
  if(!tid){const nt={id:uid('t'),name:(kind==='audio'?'Audio ':'Video ')+(S.tracks.filter(t=>trackKind(t)===kind).length+1),hidden:false,muted:false};if(kind==='audio')S.tracks.push(nt);else S.tracks.unshift(nt);tid=nt.id;}
  c.track=tid;}
const ownOut=c=>!!(c&&c.tOut&&TRANS_MAP[c.tOut.type]);
function resolveSlot(c,side){if(side==='out'){const {next}=neighbors(c);if(touching(c,next)&&!ownOut(c))return {c:next,side:'in'};}return {c,side};}
const isJunction=(c,side)=>{if(side!=='in')return false;const {prev}=neighbors(c);return touching(prev,c)&&!ownOut(prev);};
/* Run while clips are dragged: when two clips end up touching and the first has an end transition —
   · the second has no start transition → the end transition becomes the shared transition on the cut (on edge → on cut, in clip → before cut)
   · the second has one too → they stay two separate transitions, both moved inside their own clip.
   Likewise a clip butted against 0:00 has no room before it, so its on-edge start transition moves inside the clip.
   (As the gap closes, the layout below already shrinks transitions that sit in it.) */
function normalizeCuts(){for(const tr of S.tracks){const cl=trackVis(tr.id);
  const f=cl[0];if(f&&f.start<.05&&f.tIn&&TRANS_MAP[f.tIn.type]&&f.tIn.align!=='inside')f.tIn.align='inside';
  for(let i=0;i<cl.length-1;i++){const a=cl[i],b=cl[i+1];if(!touching(a,b)||!ownOut(a))continue;
  if(!(b.tIn&&TRANS_MAP[b.tIn.type])){b.tIn={...a.tOut,align:a.tOut.align==='inside'?'outside':'center'};a.tOut=null;}
  else{a.tOut.align='inside';b.tIn.align='inside';}}}}

/* ---------- audio crossfades: audio clips don't take visual transitions — where two audio clips touch, the cut can carry a crossfade
   (stored on the later clip as tIn {type:'xfade'}). It always sits centred on the cut: each clip keeps playing past the cut for half
   the crossfade (if its file has sound there; otherwise it just fades), equal-power, so the level doesn't dip. ---------- */
const XF_DEF=.5;
const isXf=t=>!!(t&&t.type==='xfade');
function audioNbrs(c){const cl=S.clips.filter(o=>o.track===c.track&&o.type==='audio').sort((a,b)=>a.start-b.start),i=cl.indexOf(c);
  return {prev:i>0?cl[i-1]:null,next:i>=0?cl[i+1]||null:null};}
const xfPrev=c=>{if(!c||c.type!=='audio')return null;const p=audioNbrs(c).prev;return touching(p,c)?p:null;};
const xfNext=c=>{if(!c||c.type!=='audio')return null;const n=audioNbrs(c).next;return touching(c,n)?n:null;};
// the longest a crossfade into c can be: half of it lies in each clip, and it can't overlap the crossfades at those clips' other ends
function xfMax(c){const a=xfPrev(c);if(!a)return 0;const aIn=isXf(a.tIn)&&xfPrev(a)?a.tIn.dur/2:0,n=xfNext(c),bOut=n&&isXf(n.tIn)?n.tIn.dur/2:0;
  return Math.max(0,Math.min(10,2*(a.dur-Math.min(aIn,a.dur/2)),2*(c.dur-Math.min(bOut,c.dur/2))));}
const xfD=c=>c&&isXf(c.tIn)&&xfPrev(c)?Math.min(c.tIn.dur,xfMax(c)):0;
// gain of an audio clip at time t from the crossfades at its ends, and whether it should be sounding past its own edge
function xfAt(c,t){if(c.type!=='audio')return null;let g=1,ext=false;const sp=c.speed||1,s=SOURCES[c.src],end=c.start+c.dur,src=c.in+(t-c.start)*sp;
  const dI=xfD(c);if(dI>.01){const zs=c.start-dI/2;if(t>=zs&&t<zs+dI){g*=Math.sin(clamp((t-zs)/dI,0,1)*Math.PI/2);if(t<c.start&&!c.rev&&src>=srcLo(c))ext=true;}}
  const n=xfNext(c),dO=n?xfD(n):0;if(dO>.01){const zs=end-dO/2;if(t>=zs&&t<zs+dO){g*=Math.cos(clamp((t-zs)/dO,0,1)*Math.PI/2);if(t>=end&&!c.rev&&s&&src<s.duration-.01)ext=true;}}
  return g===1&&!ext?null:{g,ext,time:src};}
// a crossfade only exists on a cut: once its clips no longer touch, it's gone
function cleanXfades(){for(const c of S.clips)if(c.type==='audio'&&c.tIn&&(!isXf(c.tIn)||!xfPrev(c)))c.tIn=null;}
function addXfade(c,side){if(!c||c.type!=='audio')return;const b=side==='out'?xfNext(c):(xfPrev(c)?c:null);
  if(!b){toast('A crossfade goes on a cut — butt this clip right up against another audio clip');return;}
  if(isXf(b.tIn)){select({k:'trans',id:b.id,side:'in'});return;}
  const mx=xfMax(b);if(mx<.1){toast('No room for a crossfade there');return;}
  checkpoint();b.tIn={type:'xfade',dur:Math.min(XF_DEF,Math.floor(mx*100)/100),align:'center'};select({k:'trans',id:b.id,side:'in'});}
const transName=t=>isXf(t)?'Crossfade':TRANS_MAP[t.type]?TRANS_MAP[t.type].name:'Transition';
function transLayout(trackId){
  const cl=trackVis(trackId),items=[],inOf=new Map(),outOf=new Map();
  cl.forEach((c,i)=>{const prev=cl[i-1],next=cl[i+1],tp=touching(prev,c),j=tp&&!ownOut(prev),inn=t=>({...t,align:'inside'});
    // butted clips that each keep their own transition: both are drawn inside their clip (there's no gap to sit in)
    if(c.tIn&&TRANS_MAP[c.tIn.type]){const it={owner:c,side:'in',t:c.tIn,edge:c.start,req:reqExt(tp&&!j?inn(c.tIn):c.tIn,'in',j),f:1,A:j?prev:null,B:c,junction:j};items.push(it);inOf.set(c.id,it);}
    if(ownOut(c)){const it={owner:c,side:'out',t:c.tOut,edge:c.start+c.dur,req:reqExt(touching(c,next)?inn(c.tOut):c.tOut,'out',false),f:1,A:c,B:null,junction:false};items.push(it);outOf.set(c.id,it);}});
  const seg=(mem,cap)=>{const sum=mem.reduce((s,[it,k])=>s+it.req[k],0);if(sum>1e-9&&sum>cap+1e-6){const r=Math.max(0,cap)/sum;for(const [it,k] of mem)if(it.req[k]>1e-9)it.f=Math.min(it.f,r);}};
  cl.forEach((c,i)=>{const prev=cl[i-1],next=cl[i+1],mem=[],iIn=inOf.get(c.id),iOut=outOf.get(c.id),nIn=next&&inOf.get(next.id);
    if(iIn)mem.push([iIn,1]);if(iOut)mem.push([iOut,0]);else if(nIn&&nIn.junction)mem.push([nIn,0]);
    seg(mem,c.dur);                                                     // inside this clip
    if(!touching(prev,c)){const g=[],pOut=prev&&outOf.get(prev.id);if(iIn)g.push([iIn,0]);if(pOut)g.push([pOut,1]);
      seg(g,prev?c.start-(prev.start+prev.dur):c.start);}               // the gap before this clip (or before 0:00)
  });
  for(const it of items){it.before=it.req[0]*it.f;it.after=it.req[1]*it.f;it.s=it.edge-it.before;it.e=it.edge+it.after;it.d=it.t.dur*it.f;}
  return items;
}
function transMax(c,side){const t=c[side==='in'?'tIn':'tOut'];if(!t)return 0;const keep=t.dur;t.dur=60;const it=transLayout(c.track).find(i=>i.owner===c&&i.side===side);t.dur=keep;return it?Math.min(10,it.d):0;}
const clipLt=(c,t)=>clamp(t-c.start,0,Math.max(0,c.dur-.001));
function clearCv(cv){const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);}
/* everything drawn so far (the layers below c), through c's effects and colour grade, into scratch MKO */
function fxBackdrop(c,lt,cv,RS,act,gr){const W=cv.width,H=cv.height,fr=Math.floor(lt*24),seed=(hashStr(c.seedKey||c.id)+fr*7919)>>>0;
  const O=scratch('MKO',W,H),og=O.g,filt=[];let sx=0,sy=0,sr=0;resetG(og);og.clearRect(0,0,W,H);
  for(const e of act){const d=EFFECTS[e.type];if(d.filter)filt.push(d.filter(fxAt(c,e,lt),W,lt));if(d.pre){const o=d.pre(fxAt(c,e,lt),S.w,S.h,rng(seed^hashStr(e.seed||e.id)),fxCtx(c,e,lt));sx+=o.x;sy+=o.y;sr+=o.r;}}
  if(filt.length)og.filter=filt.join(' ');og.setTransform(RS,0,0,RS,0,0);og.translate(S.w/2+sx,S.h/2+sy);og.rotate(sr*Math.PI/180);og.drawImage(cv,-S.w/2,-S.h/2,S.w,S.h);resetG(og);
  for(const e of act){const d=EFFECTS[e.type];if(d.post){d.post(O.cv,og,W,H,fxAt(c,e,lt),lt,rng((seed*31)^hashStr(e.seed||e.id)),fxCtx(c,e,lt));resetG(og);}}
  if(gr)glGrade(O.cv,gr);return O;}
/* See-through text (fill below full opacity) with effects or a colour grade: they work on what's behind it too, inside the letters.
   What's behind goes through the effects, is cut to the area of the letters (their fill, drawn solid, moved and distorted the way the
   text is, faded with it) and drawn back; then the text itself is drawn over it, effects and all. So Invert Colors keeps the words
   readable and flips the picture showing through them. Returns false when this isn't such a text (it's then drawn the normal way). */
const paintAlpha=v=>{const p=parsePaint(v);return Math.min(alphaOf(p.a),alphaOf(p.b));};
function textFxLayer(c,lt,cv,RS){if(c.type!=='text'||c.text.invert||paintAlpha(kfVal(c,'fill',lt))>=.998)return false;
  const act=c.fx.filter(e=>fxOn(e,lt)&&EFFECTS[e.type]&&!EFFECTS[e.type].textOnly),gr=gradeAt(c,lt);if(!act.length&&!gr)return false;
  const W=cv.width,H=cv.height,g=cv.getContext('2d'),O=fxBackdrop(c,lt,cv,RS,act,gr),og=O.g;
  // the letters' area: the same text with a solid white fill and no outline, glow, shadow or grade (effects kept, so it moves with the text)
  const M=scratch('MKM',W,H),solid={...c,noGrade:true,glow:false,shN:1,text:{...c.text},p:{...c.p,fill:'#ffffff',strokeW:0,shI:0},kf:{...c.kf,fill:[],strokeW:[],shI:[]}};
  renderClipLayer(solid,lt,M.cv,RS);og.globalCompositeOperation='destination-in';og.drawImage(M.cv,0,0);resetG(og);
  resetG(g);g.drawImage(O.cv,0,0);
  const B=scratch('LB',W,H).cv;renderClipLayer(c,lt,B,RS);g.drawImage(B,0,0);return true;}
/* A Mask shape (see-through window) with effects or a colour grade: they work on what's behind it, inside the window only — or
   outside it when the shape has no fill or a see-through one (the outside shows through then, so that's where they go).
   A plain shape (Mask off, Cutout off) with no fill or a see-through one works the same way on what's behind its inside. Everything
   drawn so far (the layers below) goes through the effects, is cut to the shape's inside (edge blur and keyframed points
   included) and drawn back, faded by the shape's opacity; then the shape itself is drawn over it, without effects.
   The effects stay on the shape clip. Mask text works the same way, its letters being the windows (see-through text with Mask off
   is textFxLayer's). Returns false when this isn't such a shape (it's then drawn the normal way). */
function maskFxLayer(c,lt,cv,RS){const isT=c.type==='text'&&!!c.text&&!!c.text.invert;if(!isT&&(c.type!=='shape'||!c.shape))return false;
  const inv=isT||c.shape.invert,see=(!isT&&c.shape.noFill)||paintAlpha(kfVal(c,'fill',lt))<.998;if(!inv&&(!see||cutOn(c)))return false;
  const keepFx=c.fx.filter(e=>EFFECTS[e.type]&&EFFECTS[e.type].textOnly);// Text Jitter picks the font: it stays with the text
  const act=c.fx.filter(e=>fxOn(e,lt)&&EFFECTS[e.type]&&!EFFECTS[e.type].textOnly),gr=gradeAt(c,lt,true);if(!act.length&&!gr)return false;
  const W=cv.width,H=cv.height,g=cv.getContext('2d'),T=transformAt(c,lt),s=T.scale/100;
  // 1. what's behind, through the effects
  const O=fxBackdrop(c,lt,cv,RS,act,gr),og=O.g;
  // 2. cut to the inside of the shape (to the outside when the fill is see-through): the shape drawn solid (not inverted, no outline) is the stencil
  const M=scratch('MKM',W,H),mg=M.g;resetG(mg);mg.clearRect(0,0,W,H);
  mg.setTransform(RS,0,0,RS,0,0);mg.translate(S.w/2+T.x,S.h/2+T.y);mg.rotate(T.rotation*Math.PI/180);mg.scale(s,s);
  if(isT)drawContent(mg,{...c,glow:false,text:{...c.text,invert:false},p:{...c.p,fill:'#ffffff',strokeW:0},kf:{...c.kf,fill:[],strokeW:[]}},lt,keepFx.filter(e=>fxOn(e,lt)),RS);
  else drawShape(mg,{...c,shape:{...c.shape,invert:false,noFill:false},p:{...c.p,fill:'#ffffff',strokeW:0},kf:{...c.kf,fill:[],strokeW:[]}},lt);resetG(mg);
  // no fill, or a see-through one: the outside shows what's behind, so the effects go there instead (the stencil flipped)
  if(inv&&see){mg.globalCompositeOperation='source-out';mg.fillStyle='#fff';mg.fillRect(0,0,W,H);resetG(mg);}
  og.globalCompositeOperation='destination-in';og.drawImage(M.cv,0,0);resetG(og);
  resetG(g);g.globalAlpha=clamp(T.opacity/100*fadeMul(c,lt),0,1);g.drawImage(O.cv,0,0);resetG(g);
  // 3. the shape itself on top, its effects left out (they went to the window)
  const B=scratch('LB',W,H).cv;renderClipLayer({...c,fx:keepFx,noGrade:true},lt,B,RS);g.drawImage(B,0,0);return true;}
function renderFrame(t,cv,RS){
  const g=cv.getContext('2d'),W=cv.width,H=cv.height;resetG(g);g.fillStyle=paintStyle(g,S.bg,0,0,W,H);g.fillRect(0,0,W,H);
  for(let i=S.tracks.length-1;i>=0;i--){const tr=S.tracks[i];if(tr.hidden)continue;
    const zones=transLayout(tr.id).filter(z=>z.d>.04&&t>=z.s&&t<z.e),busy=new Set(),draws=[];
    for(const z of zones){if(z.A)busy.add(z.A.id);if(z.B)busy.add(z.B.id);}
    for(const c of S.clips)if(c.track===tr.id&&c.type!=='audio'&&!busy.has(c.id)&&shownAt(c,t))
      draws.push({k:c.start,f:()=>{const cut=cuttersFor(c,t),lt=ltShown(c,t);for(const pc of partClips(c)){if(!cut.length&&(maskFxLayer(pc,lt,cv,RS)||textFxLayer(pc,lt,cv,RS)))continue;const B=scratch('LB',W,H).cv;renderClipLayer(pc,lt,B,RS);if(cut.length)applyCut(B,cut,t,RS);g.drawImage(B,0,0);}}});
    for(const z of zones)draws.push({k:z.edge,f:()=>{
      const A=scratch('LA',W,H).cv,B=scratch('LB',W,H).cv;
      if(z.A)renderClipLayer(z.A,clipLt(z.A,t),A,RS);else clearCv(A);
      if(z.B)renderClipLayer(z.B,clipLt(z.B,t),B,RS);else clearCv(B);
      const O=scratch('LO',W,H);resetG(O.g);O.g.clearRect(0,0,W,H);const raw=clamp((t-z.s)/Math.max(1e-4,z.e-z.s),0,1);
      TRANS_MAP[z.t.type].fn(O.g,A,B,E.inOut(raw),W,H,{raw,seed:hashStr(z.owner.id+z.side),hasA:!!z.A});resetG(O.g);g.drawImage(O.cv,0,0);}});
    draws.sort((a,b)=>a.k-b.k).forEach(d=>d.f());}
}
