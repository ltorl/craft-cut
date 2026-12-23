'use strict';
/* =====================================================================
   DATA: fonts
   ===================================================================== */
const FONTS=['Bebas Neue','Anton','Abril Fatface','Bungee','Bungee Shade','Monoton','Lobster','Pacifico','Permanent Marker','Press Start 2P',
'Righteous','Russo One','Black Ops One','Bangers','Creepster','Fascinate','Faster One','Frijole','Rubik Glitch','Rubik Mono One',
'Shrikhand','Ultra','Audiowide','Orbitron','Syncopate','Major Mono Display','Megrim','Nosifer','Plaster','Poiret One',
'Rampart One','Rye','Sancreek','Six Caps','Special Elite','Staatliches','Titan One','Vast Shadow','Wallpoet','Zen Dots','Yeseva One','Lilita One','Arial'];
const SYS_FONTS=new Set(['Arial']);// already on the computer: not fetched from Google Fonts
(()=>{const fams=['Inter:wght@400;500;600;700;800','JetBrains+Mono:wght@500;600',...FONTS.filter(f=>!SYS_FONTS.has(f)).map(f=>f.replace(/ /g,'+'))];
  const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?'+fams.map(f=>'family='+f).join('&')+'&display=swap';document.head.appendChild(l);})();

/* =====================================================================
   UTILITIES
   ===================================================================== */
const $=s=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let _uid=0;const uid=(p='c')=>p+Date.now().toString(36)+(_uid++).toString(36)+Math.random().toString(36).slice(2,5);
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const E={linear:t=>t,inOut:t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out:t=>1-Math.pow(1-t,3),in:t=>t*t*t,smooth:t=>t*t*(3-2*t),
  back:t=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2);},
  bounce:t=>{const n=7.5625,d=2.75;if(t<1/d)return n*t*t;if(t<2/d)return n*(t-=1.5/d)*t+.75;if(t<2.5/d)return n*(t-=2.25/d)*t+.9375;return n*(t-=2.625/d)*t+.984375;}};
const KF_EASE={smooth:E.smooth,linear:E.linear,'ease-in':E.in,'ease-out':E.out,overshoot:E.back,bounce:E.bounce};
const fxName=e=>e.name||(EFFECTS[e.type]||{}).name||e.type;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad2=n=>String(n).padStart(2,'0');
function fmtTC(t){t=Math.max(0,t);const fps=S.fps;const f=Math.floor((t%1)*fps+1e-6);const s=Math.floor(t)%60;const m=Math.floor(t/60)%60,h=Math.floor(t/3600);return `${h?h+':':''}${pad2(m)}:${pad2(s)}:${pad2(f)}`;}
function h(tag,props={},...kids){const e=document.createElement(tag);for(const k in props){const v=props[k];if(v==null||v===false)continue;
  if(k==='class')e.className=v;else if(k==='style')e.style.cssText=v;else if(k==='html')e.innerHTML=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
  else if(k==='value'||k==='checked')e[k]=v;else e.setAttribute(k,v===true?'':v);}
  for(const c of kids.flat()){if(c==null||c===false)continue;e.append(c.nodeType?c:document.createTextNode(c));}return e;}

const ICONS={
merge:'<rect x="3" y="3" width="12" height="12" rx="2.5"/><rect x="9" y="9" width="12" height="12" rx="2.5"/>',
pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
target:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
play:'<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
pause:'<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
skipBack:'<path d="M19 20 9 12l10-8z" fill="currentColor" stroke="none"/><path d="M5 19V5"/>',
skipFwd:'<path d="m5 4 10 8-10 8z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
stepBack:'<path d="m15 18-6-6 6-6"/>',stepFwd:'<path d="m9 18 6-6-6-6"/>',
scissors:'<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
trash:'<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
upload:'<path d="M12 15V3M7 8l5-5 5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>',
type:'<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
eyeOff:'<path d="M9.9 4.24A9 9 0 0 1 12 4c6.5 0 10 8 10 8a18 18 0 0 1-2.16 3.19M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20"/>',
vol:'<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
volX:'<path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
magnet:'<path d="m6 15-4-4 6.75-6.77a7.79 7.79 0 0 1 11 11L13 22l-4-4 6.39-6.36a2.14 2.14 0 0 0-3-3L6 15"/><path d="m5 8 4 4M12 15l4 4"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
sliders:'<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
folder:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
dots:'<circle cx="12" cy="5" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/><circle cx="12" cy="19" r="1.7" fill="currentColor" stroke="none"/>',
check:'<path d="M5 12.5l4.5 4.5L19 7"/>',
captions:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 11h3M12 11h5M7 15h6M15 15h2"/>',
clipboard:'<rect x="6" y="4" width="12" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/>',
copy:'<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
film:'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M7 3v18M17 3v18M2 8h5M2 16h5M17 8h5M17 16h5"/>',
image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
sparkle:'<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
xfade:'<path d="M3 6c7 0 11 12 18 12M3 18c7 0 11-12 18-12"/>',
wand:'<path d="m3 21 12-12M14 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1zM19 11l.7 1.3L21 13l-1.3.7L19 15l-.7-1.3L17 13l1.3-.7z"/>',
loop:'<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
chev:'<path d="m6 9 6 6 6-6"/>',link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',arrUp:'<path d="M12 19V5M5 12l7-7 7 7"/>',arrDown:'<path d="M12 5v14M19 12l-7 7-7-7"/>',back:'<path d="M19 12H5M12 19l-7-7 7-7"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',
zoomIn:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6M11 8v6"/>',zoomOut:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8 11h6"/>',
fit:'<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
diamond:'<path d="M12 2 22 12 12 22 2 12z"/>',
move:'<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
swap:'<path d="M7 4 3 8l4 4M3 8h18M17 20l4-4-4-4M21 16H3"/>',
palette:'<path d="M12 2a10 10 0 0 0 0 20c1 0 1.6-.8 1.6-1.7 0-.5-.2-.8-.4-1.1-.3-.3-.5-.7-.5-1.1 0-.9.8-1.7 1.7-1.7h2a5.5 5.5 0 0 0 5.6-5.5C22 6 17.5 2 12 2z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="6.8" r="1.2"/><circle cx="15" cy="7" r="1.2"/>',
pipette:'<path d="m2 22 1-1h3l9-9M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>',
reset:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
shadow:'<rect x="3" y="3" width="13" height="13" rx="2"/><path d="M20 8v10a2 2 0 0 1-2 2H8"/>',
glow:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M2 12h2.5M19.5 12H22M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
mirrorTile:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
shapes:'<rect x="3" y="13" width="8" height="8" rx="1"/><circle cx="17" cy="7" r="4"/><path d="M13.5 21 17 14l3.5 7z"/><path d="M7 3 3.5 9h7z"/>',
nodes:'<circle cx="5" cy="18" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="16" r="2"/><path d="m6.2 16.2 4.6-9.4M13.3 6.6l4.5 7.6M17 16.4 7 17.7"/>',
keyboard:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
};
const icon=(n,s=16,sw=2)=>`<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]||''}</svg>`;

/* scratch canvases */
const _scr={};
function scratch(key,W,H){const k=key+(WDEP?'~'+WDEP:'')+'|'+W+'x'+H;let s=_scr[k];if(!s){const cv=document.createElement('canvas');cv.width=W;cv.height=H;s=_scr[k]={cv,g:cv.getContext('2d')};}return s;}
function resetG(g){g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';g.shadowBlur=0;g.shadowOffsetX=0;g.shadowOffsetY=0;g.shadowColor='transparent';g.imageSmoothingEnabled=true;}
function copyOf(cv,key){const s=scratch(key,cv.width,cv.height);resetG(s.g);s.g.clearRect(0,0,cv.width,cv.height);s.g.drawImage(cv,0,0);return s.cv;}
let NOISE=null;
function noiseCanvas(){if(NOISE)return NOISE;const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');const id=g.createImageData(256,256);
  for(let i=0;i<id.data.length;i+=4){const v=Math.random()*255;id.data[i]=id.data[i+1]=id.data[i+2]=v;id.data[i+3]=255;}g.putImageData(id,0,0);return NOISE=c;}

/* =====================================================================
   PIXEL HELPERS (GPU-friendly compositing tricks, no getImageData)
   ===================================================================== */
function rgbSplit(cv,dx,dy){
  if(Math.abs(dx)+Math.abs(dy)<0.4)return;
  const W=cv.width,H=cv.height,src=copyOf(cv,'rgbsrc'),g=cv.getContext('2d');resetG(g);g.clearRect(0,0,W,H);
  const ch=scratch('rgbch',W,H),cg=ch.g;
  for(const [col,ox,oy] of [['#ff0000',-dx,-dy],['#00ff00',0,0],['#0000ff',dx,dy]]){
    resetG(cg);cg.clearRect(0,0,W,H);cg.drawImage(src,0,0);
    cg.globalCompositeOperation='multiply';cg.fillStyle=col;cg.fillRect(0,0,W,H);
    cg.globalCompositeOperation='destination-in';cg.drawImage(src,0,0);
    g.globalCompositeOperation='lighter';g.drawImage(ch.cv,ox,oy);
  }
  resetG(g);
}
function sliceShift(cv,slices){
  const W=cv.width,H=cv.height,src=copyOf(cv,'slsrc'),g=cv.getContext('2d');resetG(g);
  for(const s of slices){const y=clamp(s.y|0,0,H-1),hh=clamp(s.h|0,1,H-y);g.clearRect(0,y,W,hh);g.drawImage(src,0,y,W,hh,s.dx,y,W,hh);}
}
function pixelDraw(g,img,W,H,bs,clear){
  const sw=Math.max(1,Math.ceil(W/bs)),sh=Math.max(1,Math.ceil(H/bs)),s=scratch('pxs',W,H);
  resetG(s.g);s.g.clearRect(0,0,Math.min(W,sw+2),Math.min(H,sh+2));s.g.drawImage(img,0,0,sw,sh);
  g.save();if(clear)g.clearRect(0,0,W,H);g.imageSmoothingEnabled=false;g.drawImage(s.cv,0,0,sw,sh,0,0,W,H);g.restore();
}
