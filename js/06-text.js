'use strict';
/* =====================================================================
   RENDERING
   ===================================================================== */
const FONT_OK=new Set();
/* shrink font-name previews (inspector font button, font picker tiles) until they fit their box instead of cutting off with "…" */
function fitText(el,min=8){el.style.fontSize='';const w=el.clientWidth;if(!w)return;let fs=parseFloat(getComputedStyle(el).fontSize);
  for(let i=0;i<6&&el.scrollWidth>w+.5&&fs>min;i++){fs=Math.max(min,Math.floor(fs*w/el.scrollWidth*10)/10-(i?.5:0));el.style.fontSize=fs+'px';}}
function fitFontNames(root=document){root.querySelectorAll('.font-btn .fb-s,.pk-font .fs').forEach(el=>fitText(el));}
let _fitQ=0;function fitFontNamesSoon(){if(_fitQ)return;_fitQ=requestAnimationFrame(()=>{_fitQ=0;fitFontNames();});}
document.fonts.addEventListener('loadingdone',fitFontNamesSoon);window.addEventListener('resize',fitFontNamesSoon);
function ensureFont(f){if(FONT_OK.has(f))return;FONT_OK.add(f);document.fonts.load(`64px "${f}"`).then(()=>{dirty=true;}).catch(()=>{});}
/* st = the keyframable text values at this moment: {spacing, strokeW, glowI, fill, glowC, strokeC} */
/* WORD HIGHLIGHT. (tx.wrap, the old wrap width, is no longer used: lines break only where you break them.)
   tx.hl = {on, times, size (%), color, strokeC, font, anim:'cut'|'pop'}: one word drawn bigger, in its own colour (and outline
   colour / font if set), moving word to word over the clip: evenly, or at the times in hl.times (seconds into the clip, one per
   word) set by dragging the ticks between the words on the clip in the timeline.
   With it on, the text is laid out word by word: lines grow to fit the big word, words sit on a shared baseline.
   WORD APPEARING is the same timing in hl with hl.mode 'appear' (it and the highlight are never on together): no word is made
   big, each word shows from its time on (popping in with anim 'pop', fading in over hl.fade seconds, 0 = at once); the layout is
   the whole text's, so nothing moves. */
const hlMode=tx=>tx&&tx.hl&&tx.hl.on?(tx.hl.mode==='appear'?'appear':'hl'):null;
const HL_DEF={on:true,size:170,color:'#ff9a3c',anim:'cut'};
const textWords=content=>String(content||'').split(/\s+/).filter(Boolean);
// when each word's highlight starts (s into the clip): the tapped / dragged times, the rest spread evenly; never going backwards
function wordTimes(c,n){const T=(c.text.hl&&c.text.hl.times)||[],out=[];
  for(let i=0;i<n;i++){const v=T[i],ev=i*c.dur/n;let t=isFinite(v)&&v!=null?v:(i?Math.max(out[i-1]+.05,ev):0);out.push(clamp(i?Math.max(t,out[i-1]):t,0,c.dur));}return out;}
// the highlighted word at clip time lt (−1: none) and the pop scale (1 = none)
function hlAt(c,lt){const hl=c.text&&c.text.hl;if(!hl||!hl.on)return {i:-1,pop:1};const n=textWords(c.text.content).length;if(!n)return {i:-1,pop:1};
  const T=wordTimes(c,n);let i=0;while(i+1<n&&lt>=T[i+1]-1e-6)i++;const d=lt-T[i];
  const fd=hl.mode==='appear'?+hl.fade||0:0,al=fd>0?T.map(t=>clamp((lt-t)/fd,0,1)):null;// word appearing: each word's fade-in
  return {i,al,pop:hl.anim==='pop'&&d>=0&&d<.24?1+.3*Math.sin(Math.PI*d/.24):1};}
/* FONT ROUNDING: tx.round (px of the text's own size), the letters' outer corners rounded off, on any font. The text is drawn as
   usual on a scratch (A). A mask is made from its outer shape (fill or outline, whichever reaches further): blurred and cut back
   to a hard edge at half strength, which keeps straight edges where they are and rounds the corners (and keeps strokes far
   thinner than the radius). A is cut to that mask, so nothing is ever added: colours, outline and words fading in stay exactly
   as drawn and letters never run together. */
let RND_EL=null;
function roundFilter(sd){if(!RND_EL){const NS='http://www.w3.org/2000/svg',sv=document.createElementNS(NS,'svg');sv.setAttribute('width','0');sv.setAttribute('height','0');sv.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
    sv.innerHTML='<filter id="ccRound" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2"/><feComponentTransfer><feFuncA type="linear" slope="5" intercept="-2"/></feComponentTransfer></filter>';
    document.body.append(sv);RND_EL={blur:sv.querySelector('feGaussianBlur'),a:sv.querySelector('feFuncA')};}
  const k=Math.max(2,sd*2.5);RND_EL.blur.setAttribute('stdDeviation',sd.toFixed(3));RND_EL.a.setAttribute('slope',k.toFixed(3));RND_EL.a.setAttribute('intercept',(.5-.5*k).toFixed(3));}
function roundRuns(g,runs,sw,d,rr){const W=g.canvas.width,H=g.canvas.height,M=g.getTransform(),sc=Math.hypot(M.a,M.b)||1,sd=rr*sc*.6;
  if(sd<.3)return inkRuns(g,runs,sw,d,0);
  const ls=g.letterSpacing,bl=g.textBaseline,al=g.textAlign;
  const prep=(key,fn)=>{const S=scratch(key,W,H),q=S.g;q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.globalAlpha=1;q.filter='none';q.clearRect(0,0,W,H);
    try{q.letterSpacing=ls;}catch(e){}q.textBaseline=bl;q.textAlign=al;q.lineJoin='round';q.setTransform(M);fn(q);q.setTransform(1,0,0,1,0,0);return S;};
  const A=prep('rndA',q=>inkRuns(q,runs,sw,d,0));
  // the outer shape, solid: the letters grown by the outline and weight (worn down when the weight is lighter than the outline)
  const g0=sw>0?sw+d:d,each=(q,fn)=>{for(const r of runs){q.save();if(r.tf)r.tf(q);q.font=r.font;fn(r);q.restore();}};
  const B=prep('rndB',q=>{q.fillStyle='#fff';q.strokeStyle='#fff';each(q,r=>{q.fillText(r.t,r.x,r.y);if(g0>0){q.lineWidth=g0*2;q.strokeText(r.t,r.x,r.y);}});
    if(g0<0){q.globalCompositeOperation='destination-out';each(q,r=>{q.lineWidth=-g0*2;q.strokeText(r.t,r.x,r.y);});q.globalCompositeOperation='source-over';}});
  // where the text is on the canvas (device px), so the filter only runs there
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const mg=Math.abs(g0)+4;
  for(const r of runs){const q=A.g;q.font=r.font;q.textAlign=al;q.textBaseline=bl;const mt=q.measureText(r.t),a=mt.actualBoundingBoxAscent||0,de=mt.actualBoundingBoxDescent||0,lf=mt.actualBoundingBoxLeft||0,rt=mt.actualBoundingBoxRight||mt.width;
    for(const [px,py] of [[r.x-lf-mg,r.y-a-mg],[r.x+rt+mg,r.y-a-mg],[r.x-lf-mg,r.y+de+mg],[r.x+rt+mg,r.y+de+mg]]){const X=M.a*px+M.c*py+M.e,Y=M.b*px+M.d*py+M.f;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);}}
  const pad=sd*4+4;x0=Math.max(0,Math.floor(x0-pad));y0=Math.max(0,Math.floor(y0-pad));x1=Math.min(W,Math.ceil(x1+pad));y1=Math.min(H,Math.ceil(y1+pad));
  if(!(x1>x0&&y1>y0))return;const bw=x1-x0,bh=y1-y0;
  const C=scratch('rndC',W,H),cq=C.g;cq.setTransform(1,0,0,1,0,0);cq.globalCompositeOperation='source-over';cq.globalAlpha=1;cq.clearRect(0,0,W,H);
  roundFilter(sd);cq.filter='url(#ccRound)';cq.drawImage(B.cv,x0,y0,bw,bh,x0,y0,bw,bh);cq.filter='none';
  const aq=A.g;aq.globalCompositeOperation='destination-in';aq.drawImage(C.cv,x0,y0,bw,bh,x0,y0,bw,bh);aq.globalCompositeOperation='source-over';
  g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(A.cv,x0,y0,bw,bh,x0,y0,bw,bh);g.restore();}
/* TEXT WEIGHT: tx.weight 100–900, 400 = the font as it is. It works on every font, whatever weights it comes in: heavier grows
   each letter by d (stroked in its own fill, round joins), lighter wears its edges down by |d| (erased on a scratch layer). The
   outline follows the new edge, and the letters move apart (or together) by 2d so the gaps between them stay as they were, as a
   real bold is wider. d is a share of the text size: up to 3.5% at 900, down to −2.5% at 100. */
const TW_DEF=400;
const weightD=tx=>{const w=+tx.weight||TW_DEF;return w>=TW_DEF?(w-TW_DEF)/500*tx.size*.035:(w-TW_DEF)/300*tx.size*.025;};
// draw text runs [{t,x,y,font,fill,stroke,a (alpha),tf (extra transform)}] with outline width sw and weight change d
function inkRuns(g,runs,sw,d,rr){if(rr>0)return roundRuns(g,runs,sw,d,rr);
  if(d>=0){for(const r of runs){g.save();if(r.tf)r.tf(g);g.font=r.font;g.globalAlpha*=r.a??1;g.lineJoin='round';
      if(sw>0){g.lineWidth=(sw+d)*2;g.strokeStyle=r.stroke;g.strokeText(r.t,r.x,r.y);}
      if(d>0){g.lineWidth=d*2;g.strokeStyle=r.fill;g.strokeText(r.t,r.x,r.y);}
      g.fillStyle=r.fill;g.fillText(r.t,r.x,r.y);g.restore();}return;}
  // lighter: the outline (letters grown by sw + d, itself a wear-down when the outline is thinner than |d|) and then the fill, each
  // drawn whole on a scratch and its edges erased, then laid on g
  const W=g.canvas.width,H=g.canvas.height,M=g.getTransform(),ls=g.letterSpacing,bl=g.textBaseline,al=g.textAlign;
  const layer=(key,grow,col)=>{const S=scratch(key,W,H),q=S.g;q.setTransform(1,0,0,1,0,0);q.globalCompositeOperation='source-over';q.globalAlpha=1;q.clearRect(0,0,W,H);
    try{q.letterSpacing=ls;}catch(e){}q.textBaseline=bl;q.textAlign=al;q.lineJoin='round';
    const each=fn=>{for(const r of runs){q.setTransform(M);q.save();if(r.tf)r.tf(q);q.font=r.font;fn(r);q.restore();}};
    each(r=>{q.globalAlpha=r.a??1;q.fillStyle=col(r);q.fillText(r.t,r.x,r.y);if(grow>0){q.lineWidth=grow*2;q.strokeStyle=col(r);q.strokeText(r.t,r.x,r.y);}});
    if(grow<0){q.globalCompositeOperation='destination-out';each(r=>{q.globalAlpha=1;q.lineWidth=-grow*2;q.strokeStyle='#000';q.strokeText(r.t,r.x,r.y);});q.globalCompositeOperation='source-over';}
    q.setTransform(1,0,0,1,0,0);g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(S.cv,0,0);g.restore();};
  if(sw>0)layer('tWo',sw+d,r=>r.stroke);layer('tWf',d,r=>r.fill);}
/* LETTER WIDTH / HEIGHT: tx.lw / tx.lh (%), the letters drawn narrower / wider and shorter / taller around the text's middle
   (100 = as the font draws them). The box, handles and stretch focus follow; letter spacing stays in plain px. */
const txLW=tx=>clamp((+tx.lw||100)/100,.1,5),txLH=tx=>clamp((+tx.lh||100)/100,.1,5);
/* Mask text (like a Mask shape): the fill covers the whole frame except the letters, which are see-through windows; the outline
   sits inside the letters, against the filled area. The letters are drawn solid on a scratch canvas (same transform) and wiped out
   of the fill. Returns the text's box, as drawText does. */
function drawTextMask(g,tx,fam,RS,st){const W=g.canvas.width,H=g.canvas.height,m=g.getTransform(),T=scratch('TXM',W,H);
  resetG(T.g);T.g.clearRect(0,0,W,H);T.g.setTransform(m);const b=drawText(T.g,tx,fam,RS,{...st,fill:'#ffffff',strokeW:0,glowI:0});resetG(T.g);
  const mi=DOMMatrix.fromMatrix(m).invertSelf(),cs=[[-4,-4],[W+4,-4],[W+4,H+4],[-4,H+4]].map(([x,y])=>{const p=new DOMPoint(x,y).matrixTransform(mi);return [p.x,p.y];});
  const xs=cs.map(p=>p[0]),ys=cs.map(p=>p[1]),x0=Math.min(...xs),y0=Math.min(...ys);
  g.save();g.fillStyle=paintStyle(g,st.fill,x0,y0,Math.max(...xs)-x0,Math.max(...ys)-y0);g.beginPath();polyPath(g,cs);g.fill();
  g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='destination-out';g.drawImage(T.cv,0,0);g.restore();
  if((st.strokeW||0)>0){const O=scratch('TXMO',W,H);resetG(O.g);O.g.clearRect(0,0,W,H);O.g.setTransform(m);drawText(O.g,tx,fam,RS,{...st,fill:'rgba(0,0,0,0)',glowI:0});
    resetG(O.g);O.g.globalCompositeOperation='destination-in';O.g.drawImage(T.cv,0,0);resetG(O.g);g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(O.cv,0,0);g.restore();}
  return b;}
function drawText(g,tx,fam,RS,st){const lw=txLW(tx),lh=txLH(tx);if(lw===1&&lh===1)return drawText1(g,tx,fam,RS,st);
  g.save();g.scale(lw,lh);const b=drawText1(g,tx,fam,RS,st);g.restore();return {w:b.w*lw,h:b.h*lh};}
/* JUSTIFY: tx.just on, the text sits in a box tx.jw px wide (the width as drawn, letter width included). Words wrap to it and every
   line is spread to fill it edge to edge (a line of one word starts at the left); your own line breaks still count. Dragging a
   corner on the canvas sets the box's width instead of zooming the text. */
const jwOf=tx=>Math.max(20,+tx.jw||600);
function drawText1(g,tx,fam,RS,st){if(tx.just||tx.sep||(tx.hl&&tx.hl.on))return drawTextWords(g,tx,fam,RS,st);
  ensureFont(fam);g.font=`${tx.size}px "${fam}"`;try{g.letterSpacing=((st.spacing||0)/txLW(tx)+2*weightD(tx))+'px';}catch(e){}
  const a0=g.globalAlpha,gi=Math.max(0,st.glowI)/100;
  g.textBaseline='middle';g.textAlign='center';
  const lines=String(tx.content||'').split('\n'),lh=tx.size*1.05,ws=lines.map(l=>g.measureText(l).width),mw=Math.max(1,...ws),th=lh*lines.length;
  // the box hugs the letters actually drawn (fonts differ a lot in how much empty room they reserve above/below and in
  // how far a script's swashes reach past it), and the text is shifted so that ink sits centred on the clip's position
  let L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;
  lines.forEach((l,i)=>{if(!l.trim())return;const m=g.measureText(l),y=-th/2+lh*(i+.5);
    if(!(m.actualBoundingBoxRight+m.actualBoundingBoxLeft>0))return;
    L=Math.min(L,-m.actualBoundingBoxLeft);R=Math.max(R,m.actualBoundingBoxRight);T=Math.min(T,y-m.actualBoundingBoxAscent);B=Math.max(B,y+m.actualBoundingBoxDescent);});
  if(!(R>L&&B>T)){L=-mw/2;R=mw/2;T=-th/2;B=th/2;}// nothing visible (empty / spaces): keep a box the size of the line
  const sw=Math.max(0,st.strokeW||0),wd=weightD(tx),ex=Math.max(0,sw>0?sw+wd:wd);L-=ex;R+=ex;T-=ex;B+=ex;
  const ax=-(L+R)/2,ay=-(T+B)/2,pw=R-L,ph=B-T,gb=tx._gb||[-pw/2,-ph/2,pw,ph],fillS=paintStyle(g,st.fill,...gb),strokeS=paintStyle(g,st.strokeC,...gb);// gradients span the text's box (a word drawn on its own: the whole text's)
  const rnd=Math.max(0,+tx.round||0);
  if(wd||rnd){inkRuns(g,lines.map((l,i)=>({t:l,x:ax,y:-th/2+lh*(i+.5)+ay,font:g.font,fill:fillS,stroke:strokeS})),sw,wd,rnd);try{g.letterSpacing='0px';}catch(e){}return {w:R-L,h:B-T};}
  lines.forEach((l,i)=>{const y=-th/2+lh*(i+.5)+ay;
    if(st.strokeW>0){g.lineJoin='round';g.lineWidth=st.strokeW*2;g.strokeStyle=strokeS;g.strokeText(l,ax,y);}
    // glow: intensity sets how many blurred passes stack up (50% = 2 passes) and widens the blur a little
    if(false&&gi>0){g.save();g.shadowColor=paintSolid(st.glowC);g.shadowBlur=tx.size*.35*RS*(.5+gi);g.fillStyle=fillS;const n=gi*4;for(let i=0;i<n;i++){g.globalAlpha=a0*Math.min(1,n-i);g.fillText(l,ax,y);}g.restore();}
    g.fillStyle=fillS;g.fillText(l,ax,y);});
  try{g.letterSpacing='0px';}catch(e){}
  return {w:R-L,h:B-T};
}
function drawTextWords(g,tx,fam,RS,st){
  const md=hlMode(tx),hl=md==='hl'?tx.hl:null,hi=hl?(st.hlIdx??-1):-1,shown=md==='appear'?(st.hlIdx??Infinity):Infinity,base=tx.size,hs=hl?Math.max(.1,(hl.size??170)/100):1,hfam=hl&&hl.font||fam;
  ensureFont(fam);if(hfam!==fam)ensureFont(hfam);try{g.letterSpacing=((st.spacing||0)/txLW(tx)+2*weightD(tx))+'px';}catch(e){}
  const font=big=>`${big?base*hs:base}px "${big?hfam:fam}"`;g.textBaseline='alphabetic';g.textAlign='left';
  g.font=font(false);const spw=g.measureText(' ').width,just=!!tx.just,maxW=just?jwOf(tx)/txLW(tx):Infinity;
  // words, measured
  let idx=0;const paras=String(tx.content||'').split('\n').map(p=>p.split(/\s+/).filter(Boolean).map(t=>{const big=idx===hi,i=idx++;g.font=font(big);const m=g.measureText(t);
    return {t,i,big,w:m.width,aL:m.actualBoundingBoxLeft||0,aR:m.actualBoundingBoxRight||m.width,asc:m.actualBoundingBoxAscent||0,des:m.actualBoundingBoxDescent||0,
      fA:m.fontBoundingBoxAscent??(big?base*hs:base)*.8,fD:m.fontBoundingBoxDescent??(big?base*hs:base)*.2,sz:big?base*hs:base};}));
  // lines: wrap each paragraph at maxW
  const lines=[];for(const ws of paras){if(!ws.length){lines.push({ws:[],w:0});continue;}let cur=[],cw=0;
    for(const w of ws){const add=(cur.length?spw:0)+w.w;if(cur.length&&cw+add>maxW){lines.push({ws:cur,w:cw});cur=[w];cw=w.w;}else{cur.push(w);cw+=add;}}lines.push({ws:cur,w:cw});}
  // line heights grow with the biggest word on them; words share the line's baseline
  let th=0;for(const l of lines){const sz=Math.max(base,...l.ws.map(w=>w.sz));l.lh=sz*1.05;l.asc=Math.max(base*.8,...l.ws.map(w=>w.fA));l.des=Math.max(base*.2,...l.ws.map(w=>w.fD));th+=l.lh;}
  let y=-th/2,L=Infinity,R=-Infinity,T=Infinity,B=-Infinity;const mw=Math.max(1,...lines.map(l=>l.w));
  for(const l of lines){l.by=y+(l.lh-(l.asc+l.des))/2+l.asc;let x=just?-maxW/2:-l.w/2;
      const gap=just&&l.ws.length>1?(maxW-l.ws.reduce((a,w)=>a+w.w,0))/(l.ws.length-1):spw;// justified: the room left is shared out between the words
      for(const w of l.ws){w.x=x;w.y=l.by;x+=w.w+gap;
      if(w.aR+w.aL>0){L=Math.min(L,w.x-w.aL);R=Math.max(R,w.x+w.aR);T=Math.min(T,w.y-w.asc);B=Math.max(B,w.y+w.des);}}y+=l.lh;}
  if(!(R>L&&B>T)){L=-mw/2;R=mw/2;T=-th/2;B=th/2;}
  if(just){L=Math.min(L,-maxW/2);R=Math.max(R,maxW/2);}// the box is the full justified width
  const sw=Math.max(0,st.strokeW||0),wd=weightD(tx),ex=Math.max(0,sw>0?sw+wd:wd);L-=ex;R+=ex;T-=ex;B+=ex;
  const ax=-(L+R)/2,ay=-(T+B)/2,pw=R-L,ph=B-T,P=v=>paintStyle(g,v,-pw/2,-ph/2,pw,ph),fillS=P(st.fill),strokeS=P(st.strokeC),hFill=hl?P(hl.color||st.fill):fillS,hStroke=hl&&hl.strokeC?P(hl.strokeC):strokeS;
  const a0=g.globalAlpha;
  const rnd=Math.max(0,+tx.round||0);
  /* separate selection: a word with settings of its own is drawn as its own layer (wordLayer), centred where its letters are, after
     the rest; rec notes where each word lands (corners relative to drawContent's starting point, and lin: how the word's own px
     map there) */
  const lwP=txLW(tx),lhP=txLH(tx),SEP=tx.sep&&st.wc&&st.wc.text.wd?st.wc:null,layers=[],
    wMat=(w,x,yy)=>g.getTransform().translate(x+(w.aR-w.aL)/2,yy-(w.asc-w.des)/2).scale(1/lwP,1/lhP),
    rec=(w,x,yy,q)=>{if(!WQ||!tx.sep)return;const G=WQ.m0.multiply(wMat(w,x,yy)),Q=q||G,p=ex,cx=x+(w.aR-w.aL)/2,cy=yy-(w.asc-w.des)/2;
      const pts=q?q.pts:[[x-w.aL-p,yy-w.asc-p],[x+w.aR+p,yy-w.asc-p],[x+w.aR+p,yy+w.des+p],[x-w.aL-p,yy+w.des+p]].map(([a,b])=>[(a-cx)*lwP,(b-cy)*lhP]);
      WQ.list[w.i]={q:pts.map(([a,b])=>{const t=(q?q.M:G).transformPoint(new DOMPoint(a,b));return [t.x,t.y];}),lin:[G.a,G.b,G.c,G.d]};},
    layered=(w,x,yy)=>{if(!SEP)return false;const L=wordLayer(SEP,w.i,w.t,fam);if(!L)return false;layers.push({w,x,yy,L});return true;},
    drawLayers=()=>{for(const {w,x,yy,L} of layers){const M=wMat(w,x,yy),cv=g.canvas,lt=st.lt||0;L._Md=M;
      L.text._gb=[-pw/2-(x+(w.aR-w.aL)/2),-ph/2-(yy-(w.asc-w.des)/2),pw,ph];// a gradient the word shares with the text spans the whole text
      if(cv.width<8||cv.height<8){rec(w,x,yy);continue;}
      const keep=WQ;let b=null,T=null;WDEP++;try{const S2=scratch('WLY',cv.width,cv.height);renderClipLayer(L,lt,S2.cv,RS);b=boxes[L.id];delete boxes[L.id];T=transformAt(L,lt);
        g.save();g.setTransform(1,0,0,1,0,0);g.drawImage(S2.cv,0,0);g.restore();}finally{WDEP--;WQ=keep;}
      if(b&&T&&WQ){const QM=WQ.m0.multiply(M).translate(T.x,T.y).rotate(T.rotation).scale(Math.max(1e-4,T.scale/100)),ox=b.ox||0,oy=b.oy||0;
        rec(w,x,yy,{M:QM,pts:[[ox-b.w/2,oy-b.h/2],[ox+b.w/2,oy-b.h/2],[ox+b.w/2,oy+b.h/2],[ox-b.w/2,oy+b.h/2]]});}else rec(w,x,yy);}};
  if(wd||rnd){const runs=[];for(const l of lines)for(const w of l.ws){const x=w.x+ax,yy=w.y+ay;if(w.i>shown)continue;if(layered(w,x,yy))continue;rec(w,x,yy);const wa=st.wA?st.wA[w.i]??1:1;if(wa<=0)continue;
      const pop=(w.big||(md==='appear'&&w.i===shown))&&st.pop&&st.pop!==1?st.pop:0,cx=x+w.w/2,cy=yy-(w.asc-w.des)/2;
      runs.push({t:w.t,x,y:yy,font:font(w.big),a:wa,fill:w.big?hFill:fillS,stroke:w.big?hStroke:strokeS,tf:pop?q=>{q.translate(cx,cy);q.scale(pop,pop);q.translate(-cx,-cy);}:null});}
    inkRuns(g,runs,sw,wd,rnd);try{g.letterSpacing='0px';}catch(e){}drawLayers();return {w:R-L,h:B-T};}
  for(const l of lines)for(const w of l.ws){const x=w.x+ax,yy=w.y+ay;if(w.i>shown)continue;if(layered(w,x,yy))continue;rec(w,x,yy);const wa=st.wA?st.wA[w.i]??1:1;if(wa<=0)continue;g.font=font(w.big);g.save();g.globalAlpha=a0*wa;
    if((w.big||(md==='appear'&&w.i===shown))&&st.pop&&st.pop!==1){const cx=x+w.w/2,cy=yy-(w.asc-w.des)/2;g.translate(cx,cy);g.scale(st.pop,st.pop);g.translate(-cx,-cy);}
    if(sw>0){g.lineJoin='round';g.lineWidth=sw*2;g.strokeStyle=w.big?hStroke:strokeS;g.strokeText(w.t,x,yy);}
    g.fillStyle=w.big?hFill:fillS;g.fillText(w.t,x,yy);g.restore();}
  try{g.letterSpacing='0px';}catch(e){}drawLayers();
  return {w:R-L,h:B-T};
}
