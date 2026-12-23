'use strict';
/* =====================================================================
   TRANSITIONS (42) — fn(ctx, A, B, easedP, W, H, {raw, seed, hasA})
   ===================================================================== */
const TRANS=[];const TR_=(id,name,fn)=>TRANS.push({id,name,fn});
const dA=(g,img,a=1)=>{if(a<=0)return;g.globalAlpha=Math.min(1,a);g.drawImage(img,0,0);g.globalAlpha=1;};
/* B replaces A inside the shape: erase what's under, then add B ('lighter' on the cleared area keeps anti-aliased edges seamless).
   Plain source-over would let A show through B's transparent pixels and then pop off when the transition ends. */
function clipTo(g,img,path){g.save();g.beginPath();path();g.clip();g.clearRect(0,0,g.canvas.width,g.canvas.height);g.globalCompositeOperation='lighter';g.drawImage(img,0,0);g.restore();}
/* draw img over rect (in the current transform) so it replaces what's under it rather than compositing over it */
function replaceDraw(g,img,...a){const [dx,dy,dw,dh]=a.length>4?a.slice(4):[a[0],a[1],a[2]??img.width,a[3]??img.height];g.save();g.clearRect(dx,dy,dw,dh);g.globalCompositeOperation='lighter';g.drawImage(img,...a);g.restore();}
function tint(g,col,a){if(a<=.002)return;g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=Math.min(1,a);g.fillStyle=col;g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore();}
function dS(g,img,W,H,sx,sy,rot=0,a=1,ox=0,oy=0){if(a<=0||Math.abs(sx)<1e-4||Math.abs(sy)<1e-4)return;g.save();g.globalAlpha=Math.min(1,a);g.translate(W/2+ox,H/2+oy);if(rot)g.rotate(rot);g.scale(sx,sy);g.drawImage(img,-W/2,-H/2,W,H);g.restore();}
function starPath(g,cx,cy,R,r,n,rot){for(let i=0;i<n*2;i++){const a=rot+i*Math.PI/n-Math.PI/2,rr=i%2?r:R,x=cx+Math.cos(a)*rr,y=cy+Math.sin(a)*rr;i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();}
function heartPath(g,cx,cy,s){g.moveTo(cx,cy+s*.35);g.bezierCurveTo(cx-s*.9,cy-s*.25,cx-s*.45,cy-s*.85,cx,cy-s*.4);g.bezierCurveTo(cx+s*.45,cy-s*.85,cx+s*.9,cy-s*.25,cx,cy+s*.35);g.closePath();}
function hexPath(g,cx,cy,r){for(let i=0;i<6;i++){const a=Math.PI/3*i+Math.PI/6,x=cx+Math.cos(a)*r,y=cy+Math.sin(a)*r;i?g.lineTo(x,y):g.moveTo(x,y);}g.closePath();}
function halfPlane(g,W,H,nx,ny,c){const L=(W+H)*3,px=nx*c,py=ny*c,vx=-ny,vy=nx;g.moveTo(px+vx*L,py+vy*L);g.lineTo(px-vx*L,py-vy*L);g.lineTo(px-vx*L+nx*L,py-vy*L+ny*L);g.lineTo(px+vx*L+nx*L,py+vy*L+ny*L);g.closePath();}
function edgeGlow(g,x,W,H){const w=W*.035,gr=g.createLinearGradient(x-w,0,x+w,0);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.5,'rgba(255,255,255,.6)');gr.addColorStop(1,'rgba(255,255,255,0)');
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle=gr;g.fillRect(x-w,0,w*2,H);g.restore();}

TR_('crossfade','Crossfade',(g,A,B,p)=>{g.globalCompositeOperation='lighter';dA(g,A,1-p);dA(g,B,p);});
TR_('dipblack','Dip to Black',(g,A,B,p)=>{if(p<.5){dA(g,A);tint(g,'#000',p*2.2);}else{dA(g,B);tint(g,'#000',(1-p)*2.2);}});
TR_('flash','Flash',(g,A,B,p,W,H,o)=>{g.globalCompositeOperation='lighter';dA(g,A,1-p);dA(g,B,p);g.globalCompositeOperation='source-over';tint(g,'#fff',1-Math.abs(o.raw-.5)*2.6);});
TR_('wipe','Light Wipe',(g,A,B,p,W,H)=>{dA(g,A);const x=p*W;clipTo(g,B,()=>g.rect(0,0,x,H));if(p>0&&p<1)edgeGlow(g,x,W,H);});
TR_('softwipe','Soft Wipe',(g,A,B,p,W,H)=>{dA(g,A);const s=scratch('tw1',W,H);resetG(s.g);s.g.clearRect(0,0,W,H);s.g.drawImage(B,0,0);const e=-.4*W+p*1.8*W,gr=s.g.createLinearGradient(e-.4*W,0,e,0);gr.addColorStop(0,'#000');gr.addColorStop(1,'rgba(0,0,0,0)');s.g.globalCompositeOperation='destination-in';s.g.fillStyle=gr;s.g.fillRect(0,0,W,H);g.save();g.globalCompositeOperation='destination-out';g.fillStyle=gr;g.fillRect(0,0,W,H);g.globalCompositeOperation='lighter';g.drawImage(s.cv,0,0);g.restore();});
TR_('diagonal','Diagonal',(g,A,B,p,W,H)=>{dA(g,A);const n=-Math.SQRT1_2;clipTo(g,B,()=>halfPlane(g,W,H,n,n,-p*(W+H)*Math.SQRT1_2));});
TR_('iris','Iris',(g,A,B,p,W,H)=>{dA(g,A);const r=p*Math.hypot(W,H)/2+.01;clipTo(g,B,()=>g.arc(W/2,H/2,r,0,7));if(p<1){g.save();g.globalCompositeOperation='source-atop';g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=W*.006*(1-p);g.beginPath();g.arc(W/2,H/2,r,0,7);g.stroke();g.restore();}});
TR_('diamond','Diamond',(g,A,B,p,W,H)=>{dA(g,A);const r=p*(W+H)/2+.01;clipTo(g,B,()=>{g.moveTo(W/2,H/2-r);g.lineTo(W/2+r,H/2);g.lineTo(W/2,H/2+r);g.lineTo(W/2-r,H/2);g.closePath();});});
TR_('star','Star Burst',(g,A,B,p,W,H)=>{dA(g,A);const M=Math.max(W,H);clipTo(g,B,()=>starPath(g,W/2,H/2,p*M*1.3+.01,p*M*.62+.01,5,p*1.4));});
TR_('heart','Heart',(g,A,B,p,W,H)=>{dA(g,A);clipTo(g,B,()=>heartPath(g,W/2,H/2+H*.08,p*Math.max(W,H)*2.4+.01));});
TR_('clock','Clock Wipe',(g,A,B,p,W,H)=>{dA(g,A);clipTo(g,B,()=>{const R=Math.hypot(W,H);g.moveTo(W/2,H/2);g.arc(W/2,H/2,R,-Math.PI/2,-Math.PI/2+Math.PI*2*p);g.closePath();});});
TR_('barn','Barn Doors',(g,A,B,p,W,H)=>{dA(g,A);clipTo(g,B,()=>g.rect(W/2*(1-p),0,W*p,H));});
TR_('blinds','Venetian',(g,A,B,p,W,H,o)=>{dA(g,A);const n=9,hh=H/n;clipTo(g,B,()=>{for(let i=0;i<n;i++){const lp=clamp(o.raw*1.6-i/n*.6,0,1);if(lp>0)g.rect(0,i*hh,W,hh*E.inOut(lp)+.5);}});});
TR_('checker','Checkerboard',(g,A,B,p,W,H,o)=>{dA(g,A);const cols=16,rows=Math.max(2,Math.round(cols*H/W)),cw=W/cols,ch=H/rows;clipTo(g,B,()=>{for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const d=((i+j)%2)*.45+(i/cols)*.1;const lp=E.out(clamp((o.raw*1.05-d)/.5,0,1));if(lp>0){const cx=(i+.5)*cw,cy=(j+.5)*ch;g.rect(cx-cw*lp/2-.3,cy-ch*lp/2-.3,cw*lp+.6,ch*lp+.6);}}});});
TR_('dissolve','Pixel Dissolve',(g,A,B,p,W,H,o)=>{dA(g,A);const cols=48,rows=Math.max(2,Math.round(cols*H/W)),cw=W/cols,ch=H/rows,r=rng(o.seed);clipTo(g,B,()=>{for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){if(r()<o.raw)g.rect(i*cw-.3,j*ch-.3,cw+.6,ch+.6);}});});
TR_('mosaic','Mosaic Tiles',(g,A,B,p,W,H,o)=>{dA(g,A);const cols=12,rows=Math.max(2,Math.round(cols*H/W)),tw=W/cols,th=H/rows,md=Math.hypot(cols/2,rows/2);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const d=Math.hypot(i+.5-cols/2,j+.5-rows/2)/md*.5,lp=E.out(clamp((o.raw-d)/.5,0,1));if(lp<=0)continue;g.save();g.translate((i+.5)*tw,(j+.5)*th);g.rotate((1-lp)*Math.PI*.5);g.scale(lp,lp);replaceDraw(g,B,i*tw,j*th,tw,th,-tw/2-.5,-th/2-.5,tw+1,th+1);g.restore();}});
TR_('push','Push',(g,A,B,p,W)=>{g.drawImage(A,-p*W,0);g.drawImage(B,W-p*W,0);});
TR_('slideup','Slide Up',(g,A,B,p,W,H,o)=>{dA(g,A);tint(g,'#000',o.raw*.5);replaceDraw(g,B,0,H*(1-E.back(o.raw)),W,H);});
TR_('whip','Whip Pan',(g,A,B,p,W,H,o)=>{const b=Math.sin(Math.PI*o.raw)*W/45;if(b>.4)g.filter=`blur(${b.toFixed(1)}px)`;const x=p*W;g.drawImage(A,-x,0);g.drawImage(B,W-x,0);g.filter='none';});
/* fills the frame with img scaled by s around the centre, mirrored infinitely — so zooming out never shows empty edges */
function mirrorFill(g,img,W,H,s,a){if(a<=0||s<=0)return;const M=scratch('mirM',W*2,H*2);resetG(M.g);M.g.clearRect(0,0,W*2,H*2);
  for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){M.g.setTransform(fx?-1:1,0,0,fy?-1:1,fx?W*2:0,fy?H*2:0);M.g.drawImage(img,0,0);}resetG(M.g);
  const pat=g.createPattern(M.cv,'repeat');pat.setTransform(new DOMMatrix([s,0,0,s,W/2-s*W/2,H/2-s*H/2]));g.save();g.globalAlpha=Math.min(1,a);g.fillStyle=pat;g.fillRect(0,0,W,H);g.restore();}
/* Zoom Through: push into A, then keep pushing in on B (which starts zoomed out, mirror-filled) */
TR_('zoomin','Zoom Through',(g,A,B,p,W,H,o)=>{const r=o.raw,b=Math.sin(Math.PI*r)*W/70;if(b>.4)g.filter=`blur(${b.toFixed(1)}px)`;g.globalCompositeOperation='lighter';
  const w=clamp((r-.42)/.16,0,1),sa=1+3*E.in(clamp(r/.55,0,1)),sb=.35+.65*E.out(clamp((r-.45)/.55,0,1));
  if(w<1)dS(g,A,W,H,sa,sa,0,1-w);if(w>0)mirrorFill(g,B,W,H,sb,w);g.filter='none';});
/* Zoom Out: pull back from A (mirror-filled as it shrinks), then keep pulling back on B (which starts zoomed in) */
TR_('zoomout','Zoom Out',(g,A,B,p,W,H,o)=>{const r=o.raw,b=Math.sin(Math.PI*r)*W/70;if(b>.4)g.filter=`blur(${b.toFixed(1)}px)`;g.globalCompositeOperation='lighter';
  const w=clamp((r-.42)/.16,0,1),sa=1-.65*E.in(clamp(r/.55,0,1)),sb=4-3*E.out(clamp((r-.45)/.55,0,1));
  if(w<1)mirrorFill(g,A,W,H,sa,1-w);if(w>0)dS(g,B,W,H,sb,sb,0,w);g.filter='none';});
/* Zoom In: Zoom Out played backwards — push into A, then B grows from small (mirror-filled) to fill the frame */
TR_('zoomin2','Zoom In',(g,A,B,p,W,H,o)=>TRANS_MAP.zoomout.fn(g,B,A,1-p,W,H,{...o,raw:1-o.raw}));
TR_('crosszoom','Cross Zoom',(g,A,B,p,W,H,o)=>{const b=Math.sin(Math.PI*o.raw)*W/55;if(b>.4)g.filter=`blur(${b.toFixed(1)}px)`;g.globalCompositeOperation='lighter';dS(g,A,W,H,1+p*.8,1+p*.8,0,1-p);dS(g,B,W,H,1.8-.8*p,1.8-.8*p,0,p);g.filter='none';});
TR_('spin','Spin',(g,A,B,p,W,H)=>{dS(g,A,W,H,1-p,1-p,p*Math.PI);dS(g,B,W,H,p,p,-(1-p)*Math.PI);});
TR_('flip','3D Flip',(g,A,B,p,W,H)=>{const c=Math.cos(Math.PI*p),sy=1-.1*Math.sin(Math.PI*p);if(c>0){dS(g,A,W,H,c,sy);tint(g,'#000',(1-c)*.6);}else{dS(g,B,W,H,-c,sy);tint(g,'#000',(1+c)*.6);}});
TR_('cube','Cube Turn',(g,A,B,p,W,H)=>{const x=W*(1-p),sA=1-.14*p,sB=1-.14*(1-p);
  if(x>.5){g.drawImage(A,0,H*(1-sA)/2,x,H*sA);g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=p*.65;g.fillStyle='#000';g.fillRect(0,0,x,H);g.restore();}
  if(W-x>.5){g.drawImage(B,x,H*(1-sB)/2,W-x,H*sB);g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=(1-p)*.65;g.fillStyle='#000';g.fillRect(x,0,W-x,H);g.restore();}});
TR_('page','Page Turn',(g,A,B,p,W,H)=>{dA(g,A);const n=Math.SQRT1_2,c=(W+H-p*(W+H)*1.05)*n;
  g.save();g.beginPath();halfPlane(g,W,H,n,n,c);g.clip();g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter';g.drawImage(B,0,0);g.globalCompositeOperation='source-over';const gr=g.createLinearGradient(c*n,c*n,(c+W*.1)*n,(c+W*.1)*n);gr.addColorStop(0,'rgba(0,0,0,.55)');gr.addColorStop(1,'rgba(0,0,0,0)');g.globalCompositeOperation='source-atop';g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore();
  g.save();g.beginPath();halfPlane(g,W,H,-n,-n,-c);g.clip();const g2=g.createLinearGradient((c-W*.07)*n,(c-W*.07)*n,c*n,c*n);g2.addColorStop(0,'rgba(255,255,255,0)');g2.addColorStop(1,'rgba(255,255,255,.45)');g.globalCompositeOperation='source-atop';g.fillStyle=g2;g.fillRect(0,0,W,H);g.restore();});
TR_('ripple','Ripple',(g,A,B,p,W,H,o)=>{const n=30,hh=H/n,amp=Math.sin(Math.PI*o.raw)*W*.06;g.globalCompositeOperation='lighter';
  for(let i=0;i<n;i++){const y=i*hh,sh=Math.min(hh+1,H-y),dx=Math.sin(i*.55+o.raw*12)*amp;g.globalAlpha=1-p;g.drawImage(A,0,y,W,sh,dx,y,W,sh);g.globalAlpha=p;g.drawImage(B,0,y,W,sh,-dx,y,W,sh);}g.globalAlpha=1;});
TR_('glitchcut','Glitch Cut',(g,A,B,p,W,H,o)=>{const r=rng(o.seed+Math.floor(o.raw*24)),k=Math.sin(Math.PI*o.raw);g.drawImage(o.raw<.5?A:B,0,0);
  for(let i=0;i<9;i++){const y=r()*H,hh=Math.min(H-y,r()*H*.08+2),dx=(r()-.5)*W*.18*k,src=r()<1-o.raw?A:B;if(hh<1)continue;g.clearRect(0,y,W,hh);g.drawImage(src,0,y,W,hh,dx,y,W,hh);}
  resetG(g);rgbSplit(g.canvas,(r()-.5)*W*.05*k,0);});
TR_('rgb','RGB Split',(g,A,B,p,W,H,o)=>{g.globalCompositeOperation='lighter';dA(g,A,1-p);dA(g,B,p);resetG(g);const k=Math.sin(Math.PI*o.raw);rgbSplit(g.canvas,W*.035*k,H*.01*k);});
TR_('blurfade','Blur Fade',(g,A,B,p,W)=>{const m=W/40;g.globalCompositeOperation='lighter';if(p*m>.3)g.filter=`blur(${(p*m).toFixed(1)}px)`;dA(g,A,1-p);g.filter=(1-p)*m>.3?`blur(${((1-p)*m).toFixed(1)}px)`:'none';dA(g,B,p);g.filter='none';});
TR_('pixelate','Pixelate',(g,A,B,p,W,H,o)=>{const k=Math.sin(Math.PI*o.raw),bs=1+k*W/18,base=o.raw<.5?A:B;if(bs<1.6)g.drawImage(base,0,0);else pixelDraw(g,base,W,H,bs,false);});
TR_('ink','Ink Bleed',(g,A,B,p,W,H,o)=>{dA(g,A);const r=rng(o.seed),M=Math.max(W,H);clipTo(g,B,()=>{for(let i=0;i<26;i++){const x=r()*W,y=r()*H,d=r()*.5,rad=Math.max(0,o.raw*1.5-d)*M*.55;
  const sat=[[r(),r()],[r(),r()],[r(),r()]];if(rad<=0)continue;g.moveTo(x+rad,y);g.arc(x,y,rad,0,7);for(const [a,b] of sat){const ang=a*7,rr=rad*(.3+b*.35),sx=x+Math.cos(ang)*rad*.9,sy=y+Math.sin(ang)*rad*.9;g.moveTo(sx+rr,sy);g.arc(sx,sy,rr,0,7);}}});});
TR_('burn','Film Burn',(g,A,B,p,W,H,o)=>{g.globalCompositeOperation='lighter';dA(g,A,1-p);dA(g,B,p);g.globalCompositeOperation='source-over';const k=Math.sin(Math.PI*o.raw);if(k<.01)return;
  g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=k*.9;const cx=W*(.15+.7*o.raw),cy=H*(.5+.25*Math.sin(o.raw*5)),gr=g.createRadialGradient(cx,cy,0,cx,cy,W*.75);gr.addColorStop(0,'rgba(255,255,230,1)');gr.addColorStop(.25,'rgba(255,170,50,.9)');gr.addColorStop(.6,'rgba(230,60,10,.45)');gr.addColorStop(1,'rgba(120,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore();});
TR_('shatter','Shatter',(g,A,B,p,W,H,o)=>{dA(g,B);const cols=8,rows=Math.max(2,Math.round(cols*H/W)),tw=W/cols,th=H/rows,r=rng(o.seed);
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const d=r()*.4,rot=(r()-.5)*2,dx=(r()-.5)*W*.25,lp=clamp((o.raw-d)/.6,0,1),e=lp*lp;if(lp>=1)continue;
    g.save();g.globalAlpha=1-lp;g.translate(i*tw+tw/2+dx*e,j*th+th/2+e*H*1.2);g.rotate(rot*e*2);g.globalCompositeOperation='destination-out';g.fillRect(-tw/2-.3,-th/2-.3,tw+.6,th+.6);g.globalCompositeOperation='lighter';g.drawImage(A,i*tw,j*th,tw,th,-tw/2-.3,-th/2-.3,tw+.6,th+.6);g.restore();}});
TR_('stairs','Staircase',(g,A,B,p,W,H,o)=>{dA(g,A);const n=10,cw=W/n;for(let i=0;i<n;i++){const lp=E.out(clamp(o.raw*1.6-i/n*.6,0,1));if(lp>0)replaceDraw(g,B,i*cw,0,cw,H,i*cw,-H*(1-lp),cw+.5,H);}});
TR_('split','Split Slide',(g,A,B,p,W,H)=>{dS(g,B,W,H,1.15-.15*p,1.15-.15*p);const x=p*W;replaceDraw(g,A,0,0,W,H/2,-x,0,W,H/2);replaceDraw(g,A,0,H/2,W,H/2,x,H/2,W,H/2);});
TR_('zigzag','Zigzag',(g,A,B,p,W,H)=>{dA(g,A);const amp=W*.05,e=p*(W+amp*2)-amp,n=10;clipTo(g,B,()=>{g.moveTo(-1,0);for(let i=0;i<=n;i++)g.lineTo(e+(i%2?amp:-amp),i*H/n);g.lineTo(-1,H);g.closePath();});});
TR_('wave','Wave Rise',(g,A,B,p,W,H,o)=>{dA(g,A);const amp=H*.06,base=H+amp-p*(H+2*amp);clipTo(g,B,()=>{g.moveTo(0,H+1);for(let x=0;x<=W+1;x+=W/40)g.lineTo(x,base+Math.sin(x/W*Math.PI*4+o.raw*10)*amp);g.lineTo(W,H+1);g.closePath();});});
TR_('hex','Hexagons',(g,A,B,p,W,H,o)=>{dA(g,A);const r=W/14,dx=r*Math.sqrt(3),dy=r*1.5,md=Math.hypot(W,H)/2;clipTo(g,B,()=>{for(let row=-1;row*dy<H+r;row++)for(let col=-1;col*dx<W+dx;col++){const cx=col*dx+(row%2?dx/2:0),cy=row*dy,d=Math.hypot(cx-W/2,cy-H/2)/md*.6,lp=E.out(clamp((o.raw-d)/.4,0,1));if(lp>0)hexPath(g,cx,cy,r*lp*1.04);}});});
TR_('burst','Radial Burst',(g,A,B,p,W,H,o)=>{dA(g,A);const n=14,R=Math.hypot(W,H),rot=o.raw*.6;clipTo(g,B,()=>{for(let i=0;i<n;i++){const a0=rot+i*2*Math.PI/n;g.moveTo(W/2,H/2);g.arc(W/2,H/2,R,a0,a0+p*2*Math.PI/n+.002);g.closePath();}});});
TR_('bounce','Bounce Drop',(g,A,B,p,W,H,o)=>{dA(g,A);tint(g,'#000',o.raw*.45);replaceDraw(g,B,0,-H*(1-E.bounce(o.raw)),W,H);});
TR_('tv','TV Power',(g,A,B,p,W,H,o)=>{const off=(img,q)=>{const sy=q<.55?Math.max(.004,1-q/.55):.004,sx=q<.55?1:Math.max(.002,1-(q-.55)/.45);dS(g,img,W,H,sx,sy);tint(g,'#fff',Math.min(1,q*1.6));};if(o.raw<.5)off(A,o.raw*2);else off(B,(1-o.raw)*2);});
TR_('stretch','Elastic Stretch',(g,A,B,p,W,H)=>{if(p<.5){const q=p*2;dS(g,A,W,H,1+q*3,1-q*.6,0,1-q*.6);}else{const q=(1-p)*2;dS(g,B,W,H,1+q*3,1-q*.6,0,1-q*.6);}});
/* Thunderous Impact: A takes a hit (a shake with a ghosted double image and a burst of light), then pushes in; a hard cut to B,
   which lands with a zoom blur, a lightning flicker and blown-out white light, shakes once more and settles back to normal */
TR_('thunder','Thunderous Impact',(g,A,B,p,W,H,o)=>{const r=o.raw,cut=.52,jit=(t,f)=>Math.sin(t*f)+.5*Math.sin(t*f*2.3+1.7);
  let img,s,dx=0,dy=0,glow,ghost=0,zb=0,flash=0;
  if(r<cut){img=A;const on=Math.min(1,r/.025),k=on*Math.max(0,1-r/.22)**2,push=E.in(clamp((r-.18)/(cut-.18),0,1));dx=W*.035*k*jit(r,61);dy=H*.045*k*jit(r,47);ghost=k;
    s=1+.32*push;glow=.6*on*Math.exp(-(((r-.07)/.06)**2))-.08*push+.3*Math.max(0,(r-cut+.06)/.06);}
  else{img=B;const q=(r-cut)/(1-cut),k=Math.max(0,1-q/.35)**2;dx=W*.025*k*jit(r,53);dy=H*.03*k*jit(r,71);zb=Math.max(0,1-q/.3);
    s=1.3-.3*E.out(clamp(q/.5,0,1));glow=.75*(q<.5?1:1-E.inOut((q-.5)/.5));flash=q<.05?.75:q>.12&&q<.17?.45:0;}
  s*=1+2.2*Math.max(Math.abs(dx)/W,Math.abs(dy)/H);// big enough that the shake never shows an edge
  g.filter=Math.abs(glow)>.01?`brightness(${(1+1.25*glow).toFixed(3)}) saturate(${Math.max(0,1-.4*glow).toFixed(3)})`:'none';g.globalCompositeOperation='lighter';
  if(zb>.02){const n=6;for(let j=0;j<n;j++)dS(g,img,W,H,s*(1+j*.05*zb),s*(1+j*.05*zb),0,1/n,dx,dy);}// zoom blur: stacked, growing copies
  else if(ghost>.02){dS(g,img,W,H,s,s,0,1-.45*ghost,dx,dy);dS(g,img,W,H,s*1.04,s*1.04,0,.45*ghost,-dx*1.5,-dy*1.5-H*.035*ghost);}
  else dS(g,img,W,H,s,s,0,1,dx,dy);
  g.filter='none';g.globalCompositeOperation='source-over';tint(g,'#fff',Math.max(0,.32*glow)+flash);});
/* Fake Zoom In, measured frame by frame from a reference recording: a fast punch in on A to 2× with a short rounded top, then a
   pull back that keeps speeding up to 0.69× (mirror-filled edges); a hard cut at 69% to B at 1.8×, which settles to 1× by the end.
   An RGB split builds over the last stretch of A, peaks on the cut and is gone shortly after. Fake Zoom Out is the exact inverse
   (each zoom s becomes 1/s): a punch out to 0.5×, a push in to 1.45×, B landing at 0.56× and growing to full */
const FZ_A=[[0,1],[.018,1.08],[.07,1.22],[.105,1.59],[.158,1.9],[.176,1.97],[.228,2],[.3,1.99],[.35,1.98],[.368,1.95],[.403,1.92],[.456,1.78],[.474,1.7],[.526,1.58],[.544,1.48],[.597,1.15],[.614,.83],[.667,.69],[.69,.64],[.73,.57],[.75,.54]],
  FZ_B=[[.63,2.2],[.65,2.05],[.69,1.8],[.737,1.54],[.789,1.39],[.807,1.32],[.842,1.19],[.87,1.1],[.912,1.03],[.965,1.005],[1,1]],FZ_CUT=.69;
// smooth curve through measured points without overshooting them (monotone cubic, Fritsch–Carlson), in log zoom
function monoCurve(P){const x=P.map(p=>p[0]),y=P.map(p=>Math.log(p[1])),n=P.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((y[i+1]-y[i])/(x[i+1]-x[i]));
  m[0]=d[0];m[n-1]=d[n-2];for(let i=1;i<n-1;i++)m[i]=d[i-1]*d[i]<=0?0:(d[i-1]+d[i])/2;
  for(let i=0;i<n-1;i++){if(d[i]===0){m[i]=m[i+1]=0;continue;}const a=m[i]/d[i],b=m[i+1]/d[i],t=a*a+b*b;if(t>9){const k=3/Math.sqrt(t);m[i]=k*a*d[i];m[i+1]=k*b*d[i];}}
  return u=>{if(u<=x[0])return Math.exp(y[0]);if(u>=x[n-1])return Math.exp(y[n-1]);let i=0;while(u>x[i+1])i++;const h=x[i+1]-x[i],t=(u-x[i])/h,t2=t*t,t3=t2*t;
    return Math.exp((2*t3-3*t2+1)*y[i]+(t3-2*t2+t)*h*m[i]+(-2*t3+3*t2)*y[i+1]+(t3-t2)*h*m[i+1]);};}
const fzA=monoCurve(FZ_A),fzB=monoCurve(FZ_B);
const FZ_XF=.05;// the cut is softened by a quick crossfade this far either side of it (≈ 6 frames at the default length)
function fakeZoom(g,A,B,W,H,r,dir){const onB=r>=FZ_CUT,w=E.inOut(clamp((r-FZ_CUT+FZ_XF)/(2*FZ_XF),0,1));
  const split=onB?1-E.out(clamp((r-FZ_CUT)/.09,0,1)):E.in(clamp((r-.58)/(FZ_CUT-.58),0,1));
  if(split>.02)g.filter=`blur(${(split*W/700).toFixed(2)}px)`;g.globalCompositeOperation='lighter';
  for(const [img,a,f] of [[A,1-w,fzA],[B,w,fzB]]){if(a<=.001)continue;let s=f(r);if(dir<0)s=1/s;if(s>=1)dS(g,img,W,H,s,s,0,a);else mirrorFill(g,img,W,H,s,a);}
  g.filter='none';g.globalCompositeOperation='source-over';
  if(split>.01)rgbSplit(g.canvas,W*.02*split,H*.005*split);}
TR_('fakezoomout','Fake Zoom Out',(g,A,B,p,W,H,o)=>fakeZoom(g,A,B,W,H,o.raw,-1));
TR_('fakezoomin','Fake Zoom In',(g,A,B,p,W,H,o)=>fakeZoom(g,A,B,W,H,o.raw,1));
/* Hyper Zoom In, measured from a reference recording (≈ 1.7 s): an RGB split creeps in, then A punches in faster and faster while its
   edges stretch out ahead of the centre, smearing into radial streaks (centre ~9×); hard cut to B pinched in the middle (centre at ~0.4×,
   edges in place) that springs flat while the streaks, blur and split fade. Hyper Zoom Out is it played backwards (B pinches, A pulls out of the streaks). */
const HZ_A=[[0,1],[.22,1.02],[.257,1.1],[.297,1.17],[.317,1.35],[.356,1.49],[.396,1.57],[.416,1.68],[.436,1.86],[.455,2.1],[.475,2.8],[.495,3.6],[.515,5],[.564,9]],
  HZ_B=[[.564,4],[.584,2.6],[.644,1.92],[.703,1.6],[.743,1.36],[.782,1.18],[.822,1.11],[.861,1.08],[.92,1.04],[1,1]],HZ_CUT=.564;// B: 1 + pinch strength
const hzA=monoCurve(HZ_A),hzB=monoCurve(HZ_B);
const WARP_FS=`precision highp float;varying vec2 uv;uniform sampler2D T;uniform float uAsp,uZ,uK,uP,uCA,uRB,uSat;
vec2 mir(vec2 p){return 1.-abs(1.-mod(p,2.));}
vec4 tap(vec2 q){vec2 o=vec2(uCA,0.);vec4 g=texture2D(T,mir(.5+q));return vec4(texture2D(T,mir(.5+q-o)).r,g.g,texture2D(T,mir(.5+q+o)).b,g.a);}
void main(){vec2 d=(uv-.5)*vec2(uAsp,1.);float r2=dot(d,d)/(.25*(uAsp*uAsp+1.));
  // sample scale: <1 magnifies. uZ zooms the centre, uK pushes the edges further in, uP pinches the centre
  float f=(1.+uP*exp(-3.*r2))/(uZ*(1.+uK*r2));vec2 q=d*f/vec2(uAsp,1.);
  vec4 c=vec4(0.);for(int i=0;i<12;i++)c+=tap(q*(1.+uRB*float(i)/11.));c/=12.;// radial streaks: average along the ray to the centre
  float Y=dot(c.rgb,vec3(.2126,.7152,.0722));gl_FragColor=vec4(clamp(Y+(c.rgb-Y)*uSat,0.,1.),c.a);}`;
/* PERSPECTIVE (pT / pB / pL / pR, −100…100 %): each one stretches (+) or squeezes (−) one edge of the clip's box around its middle,
   the opposite edge staying where it is. SHIFT (sH / sV, % of the box): slides two opposite edges along themselves, in opposite
   directions — horizontal: the top right and the bottom left (+); vertical: the right side down and the left side up (+) — a slant
   around the middle. The picture is warped to the resulting
   shape with a true perspective (homography) in WebGL. */
function perspOf(c,lt){const v=k=>clamp(+kfVal(c,k,lt)||0,-98,300)/100,w=k=>clamp(+kfVal(c,k,lt)||0,-500,500)/100,
    t=v('pT'),b=v('pB'),l=v('pL'),r=v('pR'),sh=w('sH'),sv=w('sV'),st=sh,sb=-sh,sr=sv,sl=-sv;
  return t||b||l||r||st||sb||sl||sr?{t,b,l,r,st,sb,sl,sr}:null;}
// the 3×3 matrix (row-major, last entry 1) taking the four points s to the four points d
function homog(s,d){const A=[],B=[];for(let i=0;i<4;i++){const [x,y]=s[i],[u,v]=d[i];A.push([x,y,1,0,0,0,-u*x,-u*y]);B.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);B.push(v);}
  for(let i=0;i<8;i++){let m=i;for(let r=i+1;r<8;r++)if(Math.abs(A[r][i])>Math.abs(A[m][i]))m=r;if(Math.abs(A[m][i])<1e-10)return null;
    [A[i],A[m]]=[A[m],A[i]];[B[i],B[m]]=[B[m],B[i]];for(let r=0;r<8;r++){if(r===i)continue;const f=A[r][i]/A[i][i];if(!f)continue;for(let k=i;k<8;k++)A[r][k]-=f*A[i][k];B[r]-=f*B[i];}}
  const h=B.map((v,i)=>v/A[i][i]);return [...h,1];}
// the corners of box b (local units) with the perspective applied: TL, TR, BR, BL
function perspQuad(b,p){const cx=b.ox||0,cy=b.oy||0,hw=b.w/2,hh=b.h/2,X=k=>(p[k]||0)*b.w,Y=k=>(p[k]||0)*b.h;
  return [[cx-hw*(1+p.t)+X('st'),cy-hh*(1+p.l)+Y('sl')],[cx+hw*(1+p.t)+X('st'),cy-hh*(1+p.r)+Y('sr')],[cx+hw*(1+p.b)+X('sb'),cy+hh*(1+p.r)+Y('sr')],[cx-hw*(1+p.b)+X('sb'),cy+hh*(1+p.l)+Y('sl')]];}
function perspWarp(cv,c,lt,M,b){const p=perspOf(c,lt);if(!p||!(b.w>0&&b.h>0))return;const cx=b.ox||0,cy=b.oy||0,hw=b.w/2,hh=b.h/2;
  const dev=q=>[M.a*q[0]+M.c*q[1]+M.e,M.b*q[0]+M.d*q[1]+M.f],src=[[cx-hw,cy-hh],[cx+hw,cy-hh],[cx+hw,cy+hh],[cx-hw,cy+hh]].map(dev),dst=perspQuad(b,p).map(dev);
  const Hi=homog(dst,src);if(!Hi)return;const out=glPersp(cv,Hi);if(!out)return;const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);g.drawImage(out,0,0);return Hi;}
// each output pixel looks up where it came from (the inverse matrix), 4 samples per pixel so squeezed parts don't shimmer
const PERSP_FS=`precision highp float;uniform sampler2D t;uniform vec3 r0,r1,r2;uniform vec2 sz;
vec4 tap(vec2 q){vec3 p=vec3(q,1.);float w=dot(r2,p);if(w<=0.)return vec4(0.);vec2 s=vec2(dot(r0,p),dot(r1,p))/w;
  if(s.x<0.||s.y<0.||s.x>sz.x||s.y>sz.y)return vec4(0.);return texture2D(t,vec2(s.x/sz.x,1.-s.y/sz.y));}
void main(){vec2 q=vec2(gl_FragCoord.x,sz.y-gl_FragCoord.y);gl_FragColor=(tap(q+vec2(-.25,-.25))+tap(q+vec2(.25,-.25))+tap(q+vec2(-.25,.25))+tap(q+vec2(.25,.25)))*.25;}`;
let GLP=null;
function glPersp(img,H){const W=img.width,Hh=img.height;if(!GLP){GLP={fail:true};try{const c=document.createElement('canvas'),gl=c.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
    const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,PERSP_FS));
    gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
    const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const L={};for(const n of ['r0','r1','r2','sz'])L[n]=gl.getUniformLocation(pr,n);GLP={c,gl,L};}catch(e){console.warn('Perspective unavailable:',e);}}
  if(GLP.fail)return null;const {c,gl,L}=GLP;if(c.width!==W||c.height!==Hh){c.width=W;c.height=Hh;}
  gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.uniform3f(L.r0,H[0],H[1],H[2]);gl.uniform3f(L.r1,H[3],H[4],H[5]);gl.uniform3f(L.r2,H[6],H[7],H[8]);gl.uniform2f(L.sz,W,Hh);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return c;}
/* WARP (warp, −100 … 100 %): a lens over the element. Positive swells the middle (the picture enlarged there, its edges pushed
   out), negative pinches it in. The lens is an ellipse the shape of the element's box (reaching its corners), centred at
   wcX / wcY (% of the box from its middle, like the rotation center); it turns and zooms with the element. Done on the clip's
   own layer before perspective, so a tilt and the shadow both use the warped picture. Each output pixel finds where it came
   from: f(r) = r (1 − k + k r), r the distance from the centre in lens radii (1 at the rim, untouched beyond). */
const WARPL_FS=`precision highp float;uniform sampler2D t;uniform vec3 i0,i1,m0,m1;uniform vec2 sz,C,R;uniform float k;
vec4 tap(vec2 q){vec2 p=vec2(dot(i0,vec3(q,1.)),dot(i1,vec3(q,1.)));vec2 d=(p-C)/R;float r=length(d);vec2 s=q;
  if(r<1.&&r>1e-6){float f=r*(1.-k+k*r);vec2 ps=C+d*(f/r)*R;s=vec2(dot(m0,vec3(ps,1.)),dot(m1,vec3(ps,1.)));}
  if(s.x<0.||s.y<0.||s.x>sz.x||s.y>sz.y)return vec4(0.);return texture2D(t,vec2(s.x/sz.x,1.-s.y/sz.y));}
void main(){vec2 q=vec2(gl_FragCoord.x,sz.y-gl_FragCoord.y);gl_FragColor=(tap(q+vec2(-.25,-.25))+tap(q+vec2(.25,-.25))+tap(q+vec2(-.25,.25))+tap(q+vec2(.25,.25)))*.25;}`;
let GLL=null;
function glLens(img,M,C,Rr,k){const W=img.width,Hh=img.height;if(!GLL){GLL={fail:true};try{const c=document.createElement('canvas'),gl=c.getContext('webgl',{premultipliedAlpha:true,preserveDrawingBuffer:true,antialias:false});
    const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,WARPL_FS));
    gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
    const bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [kk,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,kk,v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    const L={};for(const n of ['i0','i1','m0','m1','sz','C','R','k'])L[n]=gl.getUniformLocation(pr,n);GLL={c,gl,L};}catch(e){console.warn('Warp unavailable:',e);}}
  if(GLL.fail)return null;const {c,gl,L}=GLL;if(c.width!==W||c.height!==Hh){c.width=W;c.height=Hh;}
  const det=M.a*M.d-M.b*M.c;if(Math.abs(det)<1e-12)return null;const ia=M.d/det,ib=-M.b/det,ic=-M.c/det,id=M.a/det,ie=(M.c*M.f-M.d*M.e)/det,iF=(M.b*M.e-M.a*M.f)/det;
  gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  gl.uniform3f(L.i0,ia,ic,ie);gl.uniform3f(L.i1,ib,id,iF);gl.uniform3f(L.m0,M.a,M.c,M.e);gl.uniform3f(L.m1,M.b,M.d,M.f);
  gl.uniform2f(L.sz,W,Hh);gl.uniform2f(L.C,C[0],C[1]);gl.uniform2f(L.R,Rr[0],Rr[1]);gl.uniform1f(L.k,k);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return c;}
function warpLayer(cv,c,lt,M,b){const v=clamp(+kfVal(c,'warp',lt)||0,-100,100);if(!v||!b||!(b.w>0&&b.h>0))return;
  const C=[(b.ox||0)+(+kfVal(c,'wcX',lt)||0)/100*b.w/2,(b.oy||0)+(+kfVal(c,'wcY',lt)||0)/100*b.h/2],Rr=[b.w/2*Math.SQRT2,b.h/2*Math.SQRT2];
  const out=glLens(cv,M,C,Rr,v/100*.85);if(!out)return;const g=cv.getContext('2d');resetG(g);g.clearRect(0,0,cv.width,cv.height);g.drawImage(out,0,0);}
let GLW=null;
function glWarp(img,W,H,u){if(!GLW){GLW={fail:true};try{const c=document.createElement('canvas'),gl=c.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
    const sh=(type,src)=>{const o=gl.createShader(type);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
    const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,WARP_FS));
    gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);
    const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);const L={};for(const n of ['uAsp','uZ','uK','uP','uCA','uRB','uSat'])L[n]=gl.getUniformLocation(pr,n);
    GLW={c,gl,L};}catch(e){console.warn('Hyper Zoom warp unavailable:',e);}}
  if(GLW.fail)return null;const {c,gl,L}=GLW;if(c.width!==W||c.height!==H){c.width=W;c.height=H;}
  gl.viewport(0,0,W,H);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
  for(const [n,v] of [['uAsp',W/H],['uZ',u.z],['uK',u.k],['uP',u.p],['uCA',u.ca],['uRB',u.rb],['uSat',u.sat]])gl.uniform1f(L[n],v);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return c;}
function hyperZoom(g,A,B,W,H,r){const onB=r>=HZ_CUT,ia=E.in(clamp((r-.4)/(HZ_CUT-.4),0,1)),ob=1-E.out(clamp((r-HZ_CUT)/.2,0,1));
  const u=onB?{z:1,k:0,p:hzB(r)-1,ca:.035*(1-E.out(clamp((r-HZ_CUT)/.3,0,1))),rb:.5*ob,sat:1+.6*ob}
    :{z:hzA(r),k:1.2*E.in(clamp((r-.3)/(HZ_CUT-.3),0,1))+5*E.in(clamp((r-.45)/(HZ_CUT-.45),0,1)),p:0,ca:.012*E.smooth(clamp(r/.45,0,1))+.03*ia,rb:.3*E.in(clamp((r-.42)/(HZ_CUT-.42),0,1)),sat:1+1.5*ia};
  const img=onB?B:A,cv=glWarp(img,W,H,u);
  if(cv){const bl=onB?ob*W/300:0;if(bl>.3)g.filter=`blur(${bl.toFixed(2)}px)`;g.drawImage(cv,0,0,W,H);g.filter='none';return;}
  const s=onB?1/(1+u.p):u.z;if(s>=1)dS(g,img,W,H,s,s);else mirrorFill(g,img,W,H,s,1);// no WebGL: plain zoom + split
  rgbSplit(g.canvas,W*u.ca,0);}
TR_('hyperzoomout','Hyper Zoom Out',(g,A,B,p,W,H,o)=>hyperZoom(g,B,A,W,H,1-o.raw));
TR_('hyperzoomin','Hyper Zoom In',(g,A,B,p,W,H,o)=>hyperZoom(g,A,B,W,H,o.raw));
/* Stretch Left / Right / Up / Down, timed from a reference recording of Stretch Left (≈ 1.15 s): A stretches out the way the picture
   moves, pinned at the opposite edge, faster and faster (its content keeps the measured speed) and hugely just before the cut, with a motion
   smear; hard cut to B stretched hugely out from the edge the picture is moving toward, snapping back to ~1.7× in two frames and then
   easing to its own size while the smear fades */
const ST_CUT=.457,stB=monoCurve([[.457,12],[.471,4],[.486,1.68],[.529,1.52],[.543,1.4],[.586,1.32],[.614,1.25],[.643,1.2],[.671,1.15],[.714,1.12],[.757,1.08],[.8,1.06],[.829,1.04],[.914,1.02],[1,1]]);
const ST_SNAP=.486;// B is back to ~1.7× here; the snap before it is too quick to smear
const stA=r=>(1+.87*Math.pow(clamp(r,0,ST_CUT)/ST_CUT,2.2)/.46)*(1+3*E.in(clamp((r-.38)/(ST_CUT-.38),0,1)));// A's stretch (×) by r
function stretchTr(g,A,B,W,H,r,dir){// dir: the way the picture moves — 'l','r','u','d'
  const hz=dir==='l'||dir==='r',sg=dir==='l'||dir==='u'?-1:1,L=hz?W:H,N=7,dt=.022;
  g.globalCompositeOperation='lighter';g.globalAlpha=1/N;
  for(let i=0;i<N;i++){const t=r-dt*i/(N-1);// motion smear: the same move a moment earlier, averaged in
    const a=r<ST_CUT,e=L*(a?stA(t):stB(r<ST_SNAP?r:Math.max(ST_SNAP,t))),img=a?A:B,far=(sg<0)===a;// A is pinned at the far edge, B at the near one
    if(hz)g.drawImage(img,far?W-e:0,0,e,H);else g.drawImage(img,0,far?H-e:0,W,e);}
  g.globalAlpha=1;g.globalCompositeOperation='source-over';}
TR_('stretchd','Stretch Down',(g,A,B,p,W,H,o)=>stretchTr(g,A,B,W,H,o.raw,'d'));
TR_('stretchu','Stretch Up',(g,A,B,p,W,H,o)=>stretchTr(g,A,B,W,H,o.raw,'u'));
TR_('stretchr','Stretch Right',(g,A,B,p,W,H,o)=>stretchTr(g,A,B,W,H,o.raw,'r'));
TR_('stretchl','Stretch Left',(g,A,B,p,W,H,o)=>stretchTr(g,A,B,W,H,o.raw,'l'));
const TRANS_MAP=Object.fromEntries(TRANS.map(t=>[t.id,t]));
const TR_DUR={thunder:1.4,fakezoomin:.95,fakezoomout:.95,hyperzoomin:1.7,hyperzoomout:1.7,stretchl:1.15,stretchr:1.15,stretchu:1.15,stretchd:1.15};// default lengths (s) for transitions that need longer than .8 s
/* the order of the Add transition picker. Transitions not in this list (new ones) come first, newest at the very top.
   Dip to Black and Zoom In (the same as Zoom Through) are left out of the picker; they stay defined so projects that already use them still play */
const TRANS_ORDER=['crossfade','zoomin','zoomout','crosszoom','glitchcut','rgb','blurfade','whip','flash','softwipe','burn','tv',
  'slideup','blinds','checker','dissolve','mosaic','wipe','diagonal','iris','diamond','star','heart','clock','barn','push','spin','flip','cube','page','ripple',
  'pixelate','ink','shatter','stairs','split','zigzag','wave','hex','burst','bounce','stretch'],TRANS_HIDDEN=new Set(['dipblack','zoomin2']);
/* the Add transition picker: custom transitions first (newest at the top), then built-ins not in TRANS_ORDER (newest first), then TRANS_ORDER */
const transPick=()=>[...TRANS.filter(t=>t.custom&&!t.hidden).sort((a,b)=>b.created-a.created),
  ...TRANS.filter(t=>!t.custom&&!TRANS_ORDER.includes(t.id)&&!TRANS_HIDDEN.has(t.id)).reverse(),...TRANS_ORDER.map(id=>TRANS_MAP[id]).filter(Boolean)];

/* =====================================================================
   CUSTOM TRANSITIONS — made in the Transition maker tab (index.html?maker=new|<id>) and kept in localStorage, so every project has them.
   A recipe animates two layers — A (the outgoing clip) and B (the incoming one) — plus a mask and a set of effects, each property with
   keyframes over the transition's progress (0 … 1). A deleted one stays stored (hidden from the picker) so projects using it still play.
   ===================================================================== */
const CTR_KEY='craftcut.customTrans';
// [id, label, default, min, max, step, unit, log] — log ones (sizes) are eased multiplicatively, so a zoom from 1× to 10× feels even
const TM_LAYER=[['zoom','Zoom',1,.05,20,.01,'×',1],['sx','Stretch width',1,.05,20,.01,'×',1],['sy','Stretch height',1,.05,20,.01,'×',1],
  ['x','Move across',0,-200,200,.5,'%'],['y','Move down',0,-200,200,.5,'%'],['rot','Rotate',0,-720,720,1,'°'],
  ['turn','Turn (3D)',0,-180,180,1,'°'],['tilt','Tilt (3D)',0,-180,180,1,'°'],['op','Opacity',100,0,100,1,'%'],
  ['blur','Blur',0,0,10,.05,'%'],['bri','Brightness',100,0,400,1,'%'],['sat','Saturation',100,0,300,1,'%'],['hue','Hue',0,-180,180,1,'°'],
  ['smear','Motion smear',0,0,100,1,'%'],['lens','Bulge / pinch',0,-100,100,1,''],['streak','Zoom streaks',0,0,100,1,'%']];
const TM_MASKP=[['reveal','Mask reveal',100,0,100,.5,'%'],['feather','Mask feather',1,0,30,.25,'%']];
const TM_FX=[['rgb','RGB split',0,0,10,.05,'%'],['shake','Shake',0,0,10,.05,'%'],['flash','Flash',0,0,100,1,'%'],['pixel','Pixelate',0,0,10,.05,'%'],
  ['glitch','Glitch',0,0,20,.1,'%'],['wave','Wave',0,0,10,.05,'%'],['grain','Grain',0,0,100,1,'%']];
const TM_PROPS={};
for(const L of ['A','B'])for(const [k,label,d,min,max,step,unit,log] of TM_LAYER)TM_PROPS[L+'.'+k]={key:L+'.'+k,label,d:L==='B'&&k==='op'?100:d,min,max,step,unit,log:!!log,grp:L};
for(const [k,label,d,min,max,step,unit] of [...TM_MASKP,...TM_FX])TM_PROPS[k]={key:k,label,d,min,max,step,unit,log:false,grp:TM_MASKP.some(m=>m[0]===k)?'mask':'fx'};
const TM_ORDER=Object.keys(TM_PROPS);
const TM_EASE={smooth:E.smooth,linear:E.linear,in:E.in,out:E.out,inOut:E.inOut,back:E.back,bounce:E.bounce,hold:u=>u>=1?1:0};
const TM_MASKS=[['none','No mask'],['linear','Wipe'],['circle','Circle'],['diamond','Diamond'],['box','Box'],['star','Star'],['heart','Heart'],
  ['clock','Clock'],['barn','Barn doors'],['blinds','Blinds'],['checker','Checkerboard'],['dissolve','Dissolve'],['zigzag','Zigzag']];
const tmOptDef=()=>({order:'A',mask:'none',maskAngle:0,maskCount:8,maskX:50,maskY:50,flashColor:'#ffffff',rgbAngle:0,
  A:{edge:'mirror',ax:.5,ay:.5},B:{edge:'mirror',ax:.5,ay:.5}});
function tmNorm(def){def=def||{};const o=tmOptDef(),d={order:'B',...(def.opt||{})};
  return {kf:def.kf||{},opt:{...o,...d,A:{...o.A,...(d.A||{})},B:{...o.B,...(d.B||{})}}};}
function tmVal(def,key,t){const k=def.kf[key],sp=TM_PROPS[key];if(!k||!k.length)return sp?sp.d:0;
  if(t<=k[0].t)return k[0].v;const L=k[k.length-1];if(t>=L.t)return L.v;
  let i=0;while(i<k.length-2&&t>k[i+1].t)i++;const a=k[i],b=k[i+1],u=(t-a.t)/Math.max(1e-6,b.t-a.t),e=(TM_EASE[b.e]||E.smooth)(clamp(u,0,1));
  return sp&&sp.log&&a.v>0&&b.v>0?Math.exp(Math.log(a.v)+(Math.log(b.v)-Math.log(a.v))*e):a.v+(b.v-a.v)*e;}
function tmMirrorPat(g,img,key){const w=img.width,hh=img.height,M=scratch(key,w*2,hh*2);resetG(M.g);M.g.clearRect(0,0,w*2,hh*2);
  for(const [fx,fy] of [[0,0],[1,0],[0,1],[1,1]]){M.g.setTransform(fx?-1:1,0,0,fy?-1:1,fx?w*2:0,fy?hh*2:0);M.g.drawImage(img,0,0);}resetG(M.g);return g.createPattern(M.cv,'repeat');}
/* one layer, with its own motion and look, into dst (cleared). Returns its opacity (0 = nothing to draw). */
function tmLayer(dst,img,def,L,t,W,H){const v=k=>tmVal(def,L+'.'+k,t),o=def.opt[L],g=dst.getContext('2d');resetG(g);g.clearRect(0,0,W,H);
  const op=clamp(v('op')/100,0,1);if(op<=.001)return 0;
  const smear=v('smear'),N=smear>.5?14:1,dt=smear/100*.08,f=[],bl=v('blur'),br=v('bri'),sa=v('sat'),hu=v('hue');
  if(bl>.01)f.push(`blur(${(bl*W/100).toFixed(2)}px)`);if(Math.abs(br-100)>.5)f.push(`brightness(${br.toFixed(0)}%)`);
  if(Math.abs(sa-100)>.5)f.push(`saturate(${sa.toFixed(0)}%)`);if(Math.abs(hu)>.5)f.push(`hue-rotate(${hu.toFixed(0)}deg)`);
  if(f.length)g.filter=f.join(' ');if(N>1){g.globalCompositeOperation='lighter';g.globalAlpha=1/N;}
  const pat=o.edge==='mirror'?tmMirrorPat(g,img,'tmMir'+L):o.edge==='repeat'?g.createPattern(img,'repeat'):null,ax=o.ax*W,ay=o.ay*H;
  for(let i=0;i<N;i++){const tt=t-(N>1?dt*i/(N-1):0),w=k=>tmVal(def,L+'.'+k,tt),z=w('zoom');// motion smear: the same move a moment earlier, averaged in
    const sx=z*w('sx')*Math.cos(w('turn')*Math.PI/180),sy=z*w('sy')*Math.cos(w('tilt')*Math.PI/180);if(Math.abs(sx)<1e-4||Math.abs(sy)<1e-4)continue;
    const m=new DOMMatrix().translate(ax+w('x')*W/100,ay+w('y')*H/100).rotate(w('rot')).scale(sx,sy).translate(-ax,-ay).scale(W/img.width,H/img.height);
    if(pat){pat.setTransform(m);g.fillStyle=pat;g.fillRect(0,0,W,H);}else{g.setTransform(m);g.drawImage(img,0,0);g.setTransform(1,0,0,1,0,0);}}
  resetG(g);
  const lens=v('lens'),st=v('streak');
  if(Math.abs(lens)>.5||st>.5){const cv=glWarp(dst,W,H,{z:1,k:lens>0?lens/100*3:0,p:lens<0?-lens/100*2:0,ca:0,rb:st/100*.6,sat:1});if(cv){g.clearRect(0,0,W,H);g.drawImage(cv,0,0);}}
  return op;}
/* the mask shape at coverage p (0 = nothing, 1 = everything) — drawn as a fill on g, whose origin is the frame's top-left */
function tmMask(g,o,p,W,H){if(p<=0)return;g.fillStyle='#fff';const cx=o.maskX/100*W,cy=o.maskY/100*H,an=o.maskAngle*Math.PI/180,n=Math.max(1,Math.round(o.maskCount)),B=(W+H)*4;
  const far=Math.max(Math.hypot(cx,cy),Math.hypot(W-cx,cy),Math.hypot(cx,H-cy),Math.hypot(W-cx,H-cy)),R=(Math.abs(W*Math.cos(an))+Math.abs(H*Math.sin(an)))/2;
  const at=(x,y,a,fn)=>{g.save();g.translate(x,y);g.rotate(a);g.beginPath();fn();g.fill();g.restore();};
  switch(o.mask){
    case 'linear':at(W/2,H/2,an,()=>g.rect(-B,-B,B-R+p*2*R,2*B));break;
    case 'zigzag':at(W/2,H/2,an,()=>{const e=-R*1.1+p*2.2*R,amp=R*.06,seg=2*B/(n*8);g.moveTo(-B,-B);for(let y=-B;y<=B;y+=seg)g.lineTo(e+((Math.round((y+B)/seg)%2)?amp:-amp),y);g.lineTo(-B,B);});break;
    case 'barn':at(W/2,H/2,an,()=>g.rect(-p*R,-B,2*p*R,2*B));break;
    case 'blinds':at(W/2,H/2,an,()=>{const bw=2*R/n;for(let i=0;i<n;i++)g.rect(-R+i*bw,-B,bw*p,2*B);});break;
    case 'circle':at(cx,cy,0,()=>g.arc(0,0,p*far,0,Math.PI*2));break;
    case 'diamond':{const d=Math.max(cx+cy,W-cx+cy,cx+H-cy,W-cx+H-cy)*p;at(cx,cy,an,()=>{g.moveTo(0,-d);g.lineTo(d,0);g.lineTo(0,d);g.lineTo(-d,0);});break;}
    case 'box':{const hw=Math.max(cx,W-cx)*p,hh=Math.max(cy,H-cy)*p;at(cx,cy,0,()=>g.rect(-hw,-hh,hw*2,hh*2));break;}
    case 'star':at(cx,cy,an,()=>{const r=p*far*2.1;for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.48:r;g.lineTo(Math.cos(a)*rr,Math.sin(a)*rr);}});break;
    case 'heart':at(cx,cy,an,()=>{const s=p*far*2.4/16;for(let i=0;i<=60;i++){const a=i/60*Math.PI*2;g.lineTo(16*Math.pow(Math.sin(a),3)*s,-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))*s-s*2);}});break;
    case 'clock':at(cx,cy,an-Math.PI/2,()=>{g.moveTo(0,0);g.arc(0,0,far*1.5,0,p*Math.PI*2);});break;
    case 'checker':{const cols=n,rows=Math.max(1,Math.round(n*H/W)),cw=W/cols,ch=H/rows;for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const lp=clamp(p*2-((i+j)%2),0,1);if(lp>0)g.fillRect((i+.5)*cw-cw*lp/2-.3,(j+.5)*ch-ch*lp/2-.3,cw*lp+.6,ch*lp+.6);}break;}
    case 'dissolve':{const cols=n*6,rows=Math.max(1,Math.round(cols*H/W)),cw=W/cols,ch=H/rows,r=rng(12345);for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)if(r()<p)g.fillRect(i*cw-.3,j*ch-.3,cw+.6,ch+.6);break;}}}
/* shifts horizontal slices sideways, wrapping round so no gap opens at the frame edge */
function tmShift(cv,slices){const W=cv.width,H=cv.height,src=copyOf(cv,'tmShSrc'),g=cv.getContext('2d');resetG(g);
  for(const s of slices){const y=clamp(Math.floor(s.y),0,H-1),hh=clamp(Math.ceil(s.h),1,H-y),dx=s.dx%W;g.clearRect(0,y,W,hh);g.drawImage(src,0,y,W,hh,dx,y,W,hh);g.drawImage(src,0,y,W,hh,dx-Math.sign(dx)*W,y,W,hh);}}
function tmRender(def,g,A,B,W,H,t,seed){const o=def.opt,top=o.order==='A'?'A':'B',bot=top==='A'?'B':'A',im={A,B};
  const LB=scratch('tmL1',W,H),LT=scratch('tmL2',W,H),R=scratch('tmR',W,H);resetG(R.g);R.g.clearRect(0,0,W,H);
  const ab=tmLayer(LB.cv,im[bot],def,bot,t,W,H),at=tmLayer(LT.cv,im[top],def,top,t,W,H);
  if(ab>0){R.g.globalAlpha=ab;R.g.drawImage(LB.cv,0,0);}
  if(at>0){const rv=clamp(tmVal(def,'reveal',t)/100,0,1);let show=true;
    const cutA=top==='A';// A on top: the mask cuts A away; B on top: the mask shows B
    if(o.mask&&o.mask!=='none'&&(cutA?rv>0:rv<1)){if(cutA?rv>=1:rv<=0)show=false;else{const fe=Math.max(0,tmVal(def,'feather',t))*Math.min(W,H)/100,m=Math.ceil(fe*2+2);
      // the mask is drawn with a margin so a feathered edge doesn't fade where it meets the frame's own edge
      const M=scratch('tmM',W+m*2,H+m*2);resetG(M.g);M.g.clearRect(0,0,W+m*2,H+m*2);M.g.translate(m,m);
      tmMask(M.g,o,rv,W,H);resetG(M.g);
      resetG(LT.g);if(fe>.2)LT.g.filter=`blur(${fe.toFixed(2)}px)`;LT.g.globalCompositeOperation=cutA?'destination-out':'destination-in';LT.g.drawImage(M.cv,-m,-m);resetG(LT.g);}}
    if(show){R.g.globalAlpha=at;R.g.drawImage(LT.cv,0,0);}}
  resetG(R.g);
  const fx=k=>tmVal(def,k,t),fr=Math.floor(t*60),rr=rng((seed*7919+fr*131)>>>0);
  const wv=fx('wave');if(wv>.02){const sl=[],hh=Math.max(2,Math.round(H/90));for(let y=0;y<H;y+=hh)sl.push({y,h:hh,dx:Math.sin(y/H*Math.PI*6+t*24)*wv*W/100});tmShift(R.cv,sl);}
  const gl=fx('glitch');if(gl>.05){const sl=[],k=4+Math.floor(rr()*6);for(let i=0;i<k;i++)sl.push({y:rr()*H,h:H*(.02+rr()*.12),dx:(rr()-.5)*2*gl*W/100});tmShift(R.cv,sl);rgbSplit(R.cv,gl*W/400*(rr()<.5?-1:1),0);}
  const px=fx('pixel');if(px>.05){const C=copyOf(R.cv,'tmPx');resetG(R.g);pixelDraw(R.g,C,W,H,Math.max(2,px*W/100),true);resetG(R.g);}
  const rg=fx('rgb');if(rg>.01){const a=o.rgbAngle*Math.PI/180;rgbSplit(R.cv,rg*W/100*Math.cos(a),rg*W/100*Math.sin(a));}
  const fl=fx('flash');if(fl>.5){R.g.globalAlpha=clamp(fl/100,0,1);R.g.fillStyle=o.flashColor;R.g.fillRect(0,0,W,H);resetG(R.g);}
  const gr=fx('grain');if(gr>.5){R.g.globalAlpha=clamp(gr/100,0,1)*.6;R.g.globalCompositeOperation='overlay';const pt=R.g.createPattern(noiseCanvas(),'repeat');pt.setTransform(new DOMMatrix([1,0,0,1,rr()*256,rr()*256]));R.g.fillStyle=pt;R.g.fillRect(0,0,W,H);resetG(R.g);}
  const sh=fx('shake');let dx=0,dy=0,sc=1;if(sh>.01){dx=(rr()-.5)*2*sh*W/100;dy=(rr()-.5)*2*sh*H/100;sc=1+sh/50;}
  if(sc!==1){g.save();g.translate(W/2+dx,H/2+dy);g.scale(sc,sc);g.drawImage(R.cv,-W/2,-H/2);g.restore();}else g.drawImage(R.cv,0,0);}
const tmFn=def=>(g,A,B,p,W,H,o)=>tmRender(def,g,A,B,W,H,clamp(o.raw,0,1),o.seed||1);
function ctrList(){try{const l=JSON.parse(localStorage.getItem(CTR_KEY)||'[]');return Array.isArray(l)?l:[];}catch(e){return [];}}
function loadCustomTrans(){for(const r of ctrList()){if(!r||!r.id)continue;const def=tmNorm(r.def);let t=TRANS_MAP[r.id];
    if(!t){t={id:r.id,custom:true};TRANS.push(t);TRANS_MAP[r.id]=t;}
    Object.assign(t,{name:r.name||'Custom transition',fn:tmFn(def),hidden:!!r.deleted,created:r.created||0});TR_DUR[r.id]=r.dur||1;}}
loadCustomTrans();
