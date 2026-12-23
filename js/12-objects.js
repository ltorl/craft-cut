'use strict';
/* =====================================================================
   OBJECT LAYERS — Separate object… (right-click a video or image clip). Paint over what you want to lift out: the selection
   grows from your paint out to the object's edges by colour and contrast (no AI: a geodesic split between the object and the
   background), onto a copy of the clip on its own track just above, with an empty track between the two, so text can go
   behind the object. In a video the selection then follows the object frame by frame: each piece is lined up with where it
   moved to, then its edges are found again in a narrow band around it. Refine object… fixes a frame (and re-follows from there).
   The cut-outs (mattes: one mask per source frame) live in IndexedDB, too big for the project's localStorage; a clip only
   names its matte (c.matte). Edge softness (mSoft, px) and Grow / shrink (mGrow, matte px) are applied when it's drawn.
   ===================================================================== */
const MATTES={},MT_LOAD={};
const MTDB={_p:null,open(){return this._p||(this._p=new Promise((res,rej)=>{const r=indexedDB.open('craftcut-mattes',1);r.onupgradeneeded=()=>r.result.createObjectStore('m',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}));},
  put(rec){return this.open().then(db=>new Promise((res,rej)=>{const t=db.transaction('m','readwrite');t.objectStore('m').put(rec);t.oncomplete=()=>res();t.onerror=t.onabort=()=>rej(t.error);}));},
  get(id){return this.open().then(db=>new Promise((res,rej)=>{const r=db.transaction('m','readonly').objectStore('m').get(id);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error);}));}};
// a mask is stored run-length coded: alternating runs of 0 and 1 (starting with 0), each length a 7-bit varint
function rleEnc(m){const out=[];let v=0,run=0;const put=n=>{while(n>=128){out.push(n&127|128);n=Math.floor(n/128);}out.push(n);};
  for(let i=0;i<m.length;i++){const b=m[i]?1:0;if(b===v)run++;else{put(run);v=b;run=1;}}put(run);return Uint8Array.from(out);}
function rleDec(r,N){const m=new Uint8Array(N);let p=0,v=0,i=0;while(i<r.length&&p<N){let n=0,k=1,b;do{b=r[i++];n+=(b&127)*k;k*=128;}while(b&128);if(v)m.fill(1,p,Math.min(N,p+n));p+=n;v^=1;}return m;}
function saveMatte(m){MATTES[m.id]=m;return MTDB.put({id:m.id,w:m.w,h:m.h,sw:m.sw||m.w,sh:m.sh||m.h,v:m.v||1,fps:m.fps,frames:m.frames,thumb:m.thumb||''}).catch(()=>toast('Couldn’t store the object’s cut-out — browser storage may be full'));}
function loadMatte(id){if(MATTES[id])return Promise.resolve(MATTES[id]);
  return MT_LOAD[id]||(MT_LOAD[id]=MTDB.get(id).then(r=>{if(r){MATTES[id]=r;dirty=true;}return r;}).catch(()=>null).finally(()=>{delete MT_LOAD[id];}));}
/* the timeline picture of an object layer: just the object (the rest see-through), from one frame of its cut-out — made when the
   object is separated or refined, or worked out the first time an older one is shown */
function objThumbOf(D,M,w,h){const t=document.createElement('canvas');t.width=w;t.height=h;const tg=t.getContext('2d'),im=tg.createImageData(w,h);
  for(let i=0,j=0;i<M.length;i++,j+=4){const a=M[i]>1?M[i]:M[i]*255;if(a){im.data[j]=D[j];im.data[j+1]=D[j+1];im.data[j+2]=D[j+2];im.data[j+3]=a;}}tg.putImageData(im,0,0);
  const c=document.createElement('canvas');c.width=160;c.height=90;const g=c.getContext('2d'),s=Math.min(160/w,90/h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
  g.drawImage(t,(160-w*s)/2,(90-h*s)/2,w*s,h*s);return c.toDataURL('image/png');}
function mtThumb(c){const m=MATTES[c.matte];if(!m){loadMatte(c.matte).then(r=>{if(r)renderTimelineSoon();});return '';}if(m.thumb)return m.thumb;
  if(!m._tg){m._tg=true;(async()=>{const ks=Object.keys(m.frames).map(Number).sort((a,b)=>a-b).filter(k=>m.frames[k].length>(m.v>=2?3:2));const i=ks[ks.length>>1];if(i==null)return;
      const s0=SOURCES[c.src]||await ensureSource(c.src);if(!s0)return;let el=s0.el,v=null;
      if(s0.kind==='video'){v=document.createElement('video');v.muted=true;v.preload='auto';v.src=s0.url;if(v.readyState<2)await once(v,'loadeddata',8000);v.currentTime=Math.min(i/m.fps+SEEK_PAD,(v.duration||Infinity)-SEEK_PAD);await once(v,'seeked',4000);el=v;}
      try{m.thumb=objThumbOf(objGrab(el,m.w,m.h),mtDecode(m,i),m.w,m.h);saveMatte(m);renderTimelineSoon();}catch(e){}
      if(v){v.removeAttribute('src');v.load();}})();}
  return '';}
const ensureMattes=()=>Promise.all([...new Set(S.clips.map(c=>c.matte).filter(Boolean))].map(loadMatte));
// which of the matte's frames is shown at clip time lt (a still has just one)
const mtIdx=(m,c,lt)=>m.fps?Math.floor(srcTime(c,lt)*m.fps+1e-3):0;
const MT_CACHE=new Map();
/* the matte for clip time lt as a canvas (alpha = the object), Grow / shrink applied; null: nothing to show (no object here) */
function matteCanvas(c,lt){const m=MATTES[c.matte];if(!m){loadMatte(c.matte);return null;}
  const i0=mtIdx(m,c,lt),i=m.frames[i0]?i0:m.fps&&m.frames[i0-1]?i0-1:m.fps&&m.frames[i0+1]?i0+1:null;if(i==null)return null;
  const gr=Math.round(c.mGrow||0),key=c.matte+':'+i+':'+gr;let cv=MT_CACHE.get(key);if(cv){MT_CACHE.delete(key);MT_CACHE.set(key,cv);return cv;}
  let a=mtDecode(m,i);if(gr)a=alphaMorph(a,m.w,m.h,gr);
  cv=document.createElement('canvas');cv.width=m.w;cv.height=m.h;const g=cv.getContext('2d'),im=g.createImageData(m.w,m.h);
  for(let k=0,j=3;k<a.length;k++,j+=4)im.data[j]=a[k];g.putImageData(im,0,0);cv._a=a;
  MT_CACHE.set(key,cv);if(MT_CACHE.size>24)MT_CACHE.delete(MT_CACHE.keys().next().value);return cv;}
/* cut the picture just drawn (whole picture's box x,y,w,h, in the clip's own units) down to its object */
function applyMatte(g,c,lt,x,y,w,h){const M=matteCanvas(c,lt);g.save();g.globalAlpha=1;g.globalCompositeOperation='destination-in';
  if(!M){g.setTransform(1,0,0,1,0,0);g.fillStyle='rgba(0,0,0,0)';g.fillRect(0,0,g.canvas.width,g.canvas.height);g.restore();return;}
  const sf=Math.max(0,+c.mSoft||0);if(sf>.05){const t=g.getTransform();g.filter=`blur(${(sf*Math.hypot(t.a,t.b)).toFixed(2)}px)`;}
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(M,x,y,w,h);g.restore();}
/* a video object layer lined up with its clip (same file, timing, speed, direction) plays from that clip's video element, so the
   two can never drift apart while playing */
function mtTwin(c){if(!c.matte||c.type!=='video')return null;
  for(const o of S.clips)if(o!==c&&!o.matte&&o.type==='video'&&o.src===c.src&&Math.abs(o.start-c.start)<1e-4&&Math.abs(o.dur-c.dur)<1e-4&&Math.abs((o.in||0)-(c.in||0))<1e-4&&(o.speed||1)===(c.speed||1)&&!!o.rev===!!c.rev)return o;
  return null;}
/* is the object (not just its box) under pt — clicking the empty part of an object layer reaches what's below */
function matteHit(c,pt){const m=MATTES[c.matte],s0=SOURCES[c.src];if(!m||!s0||!s0.w)return true;const lt=P.t-c.start,M=matteCanvas(c,lt);if(!M)return false;
  const fb=stretchBox(c,lt,fitBox(s0.w,s0.h)),l=toLocal(c,pt),s=l.T.scale/100||1,u=(l.x/s-(fb.ox||0)+fb.w/2)/fb.w,v=(l.y/s-(fb.oy||0)+fb.h/2)/fb.h;
  const x=Math.floor(u*m.w),y=Math.floor(v*m.h);if(x<0||y<0||x>=m.w||y>=m.h)return false;
  // a few pixels of slack round thin parts
  for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){const X=x+dx,Y=y+dy;if(X>=0&&Y>=0&&X<m.w&&Y<m.h&&M._a[Y*m.w+X]>127)return true;}return false;}

/* ---------- the selection itself ---------- */
const OBJ_RES=640;// the long side of the frame the selection works on (and of the stored masks)
const objDims=(iw,ih)=>{const k=Math.min(1,OBJ_RES/Math.max(iw,ih));return {w:Math.max(8,Math.round(iw*k)),h:Math.max(8,Math.round(ih*k))};};
const OBJ_CV=document.createElement('canvas');
function objGrab(el,w,h){if(OBJ_CV.width!==w||OBJ_CV.height!==h){OBJ_CV.width=w;OBJ_CV.height=h;}const g=OBJ_CV.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.clearRect(0,0,w,h);g.drawImage(el,0,0,w,h);return g.getImageData(0,0,w,h).data;}
function ObjHeap(n){this.k=new Float64Array(Math.max(16,n));this.v=new Int32Array(Math.max(16,n));this.n=0;}
ObjHeap.prototype.push=function(key,val){if(this.n>=this.k.length){const k=new Float64Array(this.k.length*2);k.set(this.k);this.k=k;const v=new Int32Array(this.v.length*2);v.set(this.v);this.v=v;}
  const K=this.k,V=this.v;let i=this.n++;while(i>0){const p=(i-1)>>1;if(K[p]<=key)break;K[i]=K[p];V[i]=V[p];i=p;}K[i]=key;V[i]=val;};
ObjHeap.prototype.pop=function(){const K=this.k,V=this.v,top=V[0],n=--this.n;if(n>0){const key=K[n],val=V[n];let i=0;
    for(;;){let l=2*i+1;if(l>=n)break;if(l+1<n&&K[l+1]<K[l])l++;if(K[l]>=key)break;K[i]=K[l];V[i]=V[l];i=l;}K[i]=key;V[i]=val;}return top;};
/* distance (px) from each pixel where m is v to the nearest pixel where it isn't (chamfer 3-4); 0 elsewhere */
function objDist(m,w,h,v){const N=w*h,d=new Float32Array(N),BIG=1e9;for(let i=0;i<N;i++)d[i]=(m[i]?1:0)===v?BIG:0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!d[i])continue;let b=d[i];if(x>0)b=Math.min(b,d[i-1]+3);
    if(y>0){b=Math.min(b,d[i-w]+3);if(x>0)b=Math.min(b,d[i-w-1]+4);if(x<w-1)b=Math.min(b,d[i-w+1]+4);}d[i]=b;}
  for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){const i=y*w+x;if(!d[i])continue;let b=d[i];if(x<w-1)b=Math.min(b,d[i+1]+3);
    if(y<h-1){b=Math.min(b,d[i+w]+3);if(x<w-1)b=Math.min(b,d[i+w+1]+4);if(x>0)b=Math.min(b,d[i+w-1]+4);}d[i]=b;}
  for(let i=0;i<N;i++)d[i]/=3;return d;}
// grow (r > 0) or shrink (r < 0) a mask by r px
function objMorph(a,w,h,r){const o=new Uint8Array(a.length);if(r>0){const d=objDist(a,w,h,0);for(let i=0;i<a.length;i++)o[i]=a[i]||d[i]<=r?1:0;}
  else{const d=objDist(a,w,h,1);for(let i=0;i<a.length;i++)o[i]=a[i]&&d[i]>-r?1:0;}return o;}
/* the connected pieces of a mask (4-neighbours): lab = piece of each pixel (-1: none), out = [{px, x0,y0,x1,y1}] */
function objComps(m,w,h){const N=w*h,lab=new Int32Array(N).fill(-1),out=[],st=new Int32Array(N);
  for(let i=0;i<N;i++){if(!m[i]||lab[i]>=0)continue;const id=out.length,px=[];let sp=0,x0=w,y0=h,x1=0,y1=0;st[sp++]=i;lab[i]=id;
    while(sp){const p=st[--sp];px.push(p);const x=p%w,y=(p-x)/w;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x>0&&m[p-1]&&lab[p-1]<0){lab[p-1]=id;st[sp++]=p-1;}if(x<w-1&&m[p+1]&&lab[p+1]<0){lab[p+1]=id;st[sp++]=p+1;}
      if(y>0&&m[p-w]&&lab[p-w]<0){lab[p-w]=id;st[sp++]=p-w;}if(y<h-1&&m[p+w]&&lab[p+w]<0){lab[p+w]=id;st[sp++]=p+w;}}
    out.push({px,x0,y0,x1,y1});}
  return {lab,out};}
// colour histograms: 32 levels a channel; smoothed one level each way, so near colours count as alike
const OBJ_NB=32768,objBin=(D,j)=>(D[j]>>3)<<10|(D[j+1]>>3)<<5|(D[j+2]>>3);
function objHBlur(H){const T=new Float32Array(OBJ_NB);for(const st of [1024,32,1]){for(let i=0;i<OBJ_NB;i++){const c=(i/st|0)%32;T[i]=H[i]*2+(c>0?H[i-st]:0)+(c<31?H[i+st]:0);}H.set(T);}}
const OBJ_DX=[1,-1,0,0,1,1,-1,-1],OBJ_DY=[0,0,1,-1,1,-1,1,-1],OBJ_DL=[1,1,1,1,1.4142,1.4142,1.4142,1.4142];
/* following the object into the next frame: each piece of the last mask is lined up (the shift whose pixels match best, coarse to
   fine, starting from how far it moved last time), then the object is found again in a band round the moved mask */
const objGray=(D,N)=>{const G=new Uint8Array(N);for(let i=0,j=0;i<N;i++,j+=4)G[i]=(D[j]*77+D[j+1]*150+D[j+2]*29)>>8;return G;};
function objShrink4(G,w,h){const w4=Math.ceil(w/4),h4=Math.ceil(h/4),o=new Float32Array(w4*h4),n=new Float32Array(w4*h4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y>>2)*w4+(x>>2);o[k]+=G[y*w+x];n[k]++;}for(let k=0;k<o.length;k++)o[k]/=n[k]||1;return {g:o,w:w4,h:h4};}
function objShift(Gp,Gc,w,h,px,init,R,C){// C: the coarse (¼) copies {p,c}
  const fit=(gp,gc,W,H,xs,ys,dx,dy)=>{let s=0;for(let k=0;k<xs.length;k++){const x=xs[k]+dx,y=ys[k]+dy;s+=x<0||y<0||x>=W||y>=H?80:Math.abs(gp[ys[k]*W+xs[k]]-gc[y*W+x]);}return s/xs.length;};
  // coarse: one sample per ¼-size cell the piece covers
  const seen=new Set(),cx=[],cy=[];for(const p of px){const x=p%w,y=(p-x)/w,k=(y>>2)*C.w+(x>>2);if(!seen.has(k)){seen.add(k);cx.push(x>>2);cy.push(y>>2);}}
  let bx=Math.round(init[0]/4),by=Math.round(init[1]/4),best=Infinity;const r4=Math.ceil(R/4),ix=bx,iy=by;
  for(let dy=-r4;dy<=r4;dy++)for(let dx=-r4;dx<=r4;dx++){const v=fit(C.p.g,C.c.g,C.w,C.h,cx,cy,ix+dx,iy+dy)+.02*(dx*dx+dy*dy)/(r4*r4);if(v<best){best=v;bx=ix+dx;by=iy+dy;}}
  // fine: full size, at most ~1500 samples, ±5 round the coarse answer
  const st=Math.max(1,Math.floor(px.length/1500)),fx=[],fy=[];for(let k=0;k<px.length;k+=st){const p=px[k],x=p%w;fx.push(x);fy.push((p-x)/w);}
  let ox=bx*4,oy=by*4;best=Infinity;const fx0=ox,fy0=oy;
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){const v=fit(Gp,Gc,w,h,fx,fy,fx0+dx,fy0+dy);if(v<best){best=v;ox=fx0+dx;oy=fy0+dy;}}
  return [ox,oy];}
function objTrack(st,D,w,h){const N=w*h,Gc=objGray(D,N),Gp=st.G||objGray(st.D,N),C={p:st.C||objShrink4(Gp,w,h),c:objShrink4(Gc,w,h)};C.w=C.c.w;C.h=C.c.h;
  const {out:cs}=objComps(st.M,w,h),pred=new Uint8Array(N),vel=[],R=Math.max(10,Math.round(.12*Math.max(w,h)));let big=0;
  for(const pc of cs){if(pc.px.length<6)continue;let sx=0,sy=0;for(const p of pc.px){const x=p%w;sx+=x;sy+=(p-x)/w;}const mx=sx/pc.px.length,my=sy/pc.px.length;
    // its last movement: from the nearest piece last time
    let init=[0,0],bd=Infinity;for(const v of st.vel||[]){const dd=Math.hypot(v.x-mx,v.y-my);if(dd<bd&&dd<Math.max(30,Math.sqrt(pc.px.length))){bd=dd;init=[v.vx,v.vy];}}
    const [dx,dy]=objShift(Gp,Gc,w,h,pc.px,init,R,C);
    for(const p of pc.px){const x=p%w+dx,y=(p-p%w)/w+dy;if(x>=0&&y>=0&&x<w&&y<h)pred[y*w+x]=1;}
    vel.push({x:mx+dx,y:my+dy,vx:dx,vy:dy});big=Math.max(big,pc.px.length);}
  let any=false;for(let i=0;i<N;i++)if(pred[i]){any=true;break;}
  if(!any)return {D,G:Gc,C:C.c,M:pred,vel:[],ref:st.ref};
  // the band: r px either side of the moved mask is worked out again; past 4r outside is plain background
  const r=clamp(Math.round(.07*Math.sqrt(big)),3,14),din=objDist(pred,w,h,1),dout=objDist(pred,w,h,0),seed=new Uint8Array(N);
  // a piece thinner than the band keeps its middle as object (its core is what's deeper than half its own thickness)
  const {lab:pl,out:ps}=objComps(pred,w,h),core=ps.map(()=>0);for(let i=0;i<N;i++)if(pl[i]>=0&&din[i]>core[pl[i]])core[pl[i]]=din[i];
  for(let i=0;i<N;i++){if(pred[i]){if(din[i]>Math.min(r,core[pl[i]]*.5))seed[i]=1;}else if(dout[i]>4*r)seed[i]=4;else if(dout[i]>r)seed[i]=2;}
  /* the object's own colours (from the frame you painted on) against the background's here (the ring round it): what was
     object last frame but doesn't look like it any more (background the selection has picked up) isn't trusted as object */
  if(!st.ref){st.ref=new Float32Array(OBJ_NB);let n=0;for(let i=0,j=0;i<N;i++,j+=4)if(st.M[i]){st.ref[objBin(st.D,j)]++;n++;}objHBlur(st.ref);const s=1/Math.max(1,n*64);for(let i=0;i<OBJ_NB;i++)st.ref[i]*=s;}
  {const hb=new Float32Array(OBJ_NB);let n=0;for(let i=0,j=0;i<N;i++,j+=4)if(seed[i]===2){hb[objBin(D,j)]++;n++;}
    if(n){objHBlur(hb);const s=1/(n*64);for(let i=0,j=0;i<N;i++,j+=4)if(seed[i]===1){const b=objBin(D,j),f=st.ref[b]+1e-7,g=hb[b]*s+1e-7;if(f/(f+g)<.3)seed[i]=0;}}}
  const M=objCut(D,w,h,seed,{hole:.01});
  return {D,G:Gc,C:C.c,M,vel,ref:st.ref};}

/* max-flow / min-cut on a pixel grid (Boykov–Kolmogorov): nodes are pixels, nb[i*8+k] the k-th neighbour (-1: none),
   cap[i*8+k] the capacity from i to that neighbour, tr[i] the terminal capacity (> 0 from the source, < 0 to the sink).
   Returns a Uint8Array: 1 = source side. */
const MF_OPP=[1,0,3,2,7,6,5,4];
function maxflowGrid(N,nb,cap,tr){const rc=cap,TR=tr,NONE=-1,TERM=-2,ORPH=-3;
  const par=new Int32Array(N).fill(NONE),sink=new Uint8Array(N),ts=new Int32Array(N),dist=new Int32Array(N);
  const sis=a=>{const j=nb[a];return j*8+MF_OPP[a&7];};
  let q=new Int32Array(Math.max(1024,N*2)),qh=0,qt=0;const inq=new Uint8Array(N);
  const act=i=>{if(inq[i])return;inq[i]=1;if(qt>=q.length){const n=new Int32Array(q.length*2);n.set(q.subarray(qh,qt));qt-=qh;qh=0;q=n;}else if(qt===q.length&&qh>0){}q[qt++]=i;};
  const deq=()=>{while(qh<qt){const i=q[qh++];inq[i]=0;if(qh>65536&&qh*2>qt){q.copyWithin(0,qh,qt);qt-=qh;qh=0;}if(par[i]!==NONE)return i;}return -1;};
  for(let i=0;i<N;i++){if(TR[i]>0){sink[i]=0;par[i]=TERM;act(i);ts[i]=0;dist[i]=1;}else if(TR[i]<0){sink[i]=1;par[i]=TERM;act(i);ts[i]=0;dist[i]=1;}}
  let TIME=0;const orph=[];let flow=0;
  const mkOrph=i=>{par[i]=ORPH;orph.push(i);};
  let cur=-1;
  for(;;){let i=cur;if(i>=0&&par[i]===NONE)i=-1;if(i<0){i=deq();if(i<0)break;}cur=-1;
    let af=-1;const b=i*8;
    if(!sink[i]){for(let k=0;k<8;k++){const a=b+k;if(rc[a]<=0)continue;const j=nb[a];if(j<0)continue;
        if(par[j]===NONE){sink[j]=0;par[j]=sis(a);ts[j]=ts[i];dist[j]=dist[i]+1;act(j);}
        else if(sink[j]){af=a;break;}
        else if(ts[j]<=ts[i]&&dist[j]>dist[i]){par[j]=sis(a);ts[j]=ts[i];dist[j]=dist[i]+1;}}}
    else{for(let k=0;k<8;k++){const a=b+k,j=nb[a];if(j<0)continue;const sa=sis(a);if(rc[sa]<=0)continue;
        if(par[j]===NONE){sink[j]=1;par[j]=sa;ts[j]=ts[i];dist[j]=dist[i]+1;act(j);}
        else if(!sink[j]){af=sa;break;}
        else if(ts[j]<=ts[i]&&dist[j]>dist[i]){par[j]=sa;ts[j]=ts[i];dist[j]=dist[i]+1;}}}
    TIME++;
    if(af<0)continue;
    cur=i;
    // augment along source … tail(af) → head(af) … sink
    const p=af>>3,qn=nb[af];let bn=rc[af];
    for(let x=p;;){const pa=par[x];if(pa===TERM){if(TR[x]<bn)bn=TR[x];break;}const s=sis(pa);if(rc[s]<bn)bn=rc[s];x=nb[pa];}
    for(let x=qn;;){const pa=par[x];if(pa===TERM){if(-TR[x]<bn)bn=-TR[x];break;}if(rc[pa]<bn)bn=rc[pa];x=nb[pa];}
    rc[sis(af)]+=bn;rc[af]-=bn;
    for(let x=p;;){const pa=par[x];if(pa===TERM){TR[x]-=bn;if(TR[x]<=0){TR[x]=0;mkOrph(x);}break;}const s=sis(pa);rc[pa]+=bn;rc[s]-=bn;if(rc[s]<=0){rc[s]=0;mkOrph(x);}x=nb[pa];}
    for(let x=qn;;){const pa=par[x];if(pa===TERM){TR[x]+=bn;if(TR[x]>=0){TR[x]=0;mkOrph(x);}break;}rc[sis(pa)]+=bn;rc[pa]-=bn;if(rc[pa]<=0){rc[pa]=0;mkOrph(x);}x=nb[pa];}
    flow+=bn;
    // adoption
    while(orph.length){const o=orph.pop(),ob=o*8,sk=sink[o];let amin=-1,dmin=1e9;
      for(let k=0;k<8;k++){const a0=ob+k,j=nb[a0];if(j<0)continue;
        if(sk?rc[a0]<=0:rc[sis(a0)]<=0)continue;if(sink[j]!==sk||par[j]===NONE)continue;
        let d=0,x=j,ok=true;for(;;){if(ts[x]===TIME){d+=dist[x];break;}const pa=par[x];d++;if(pa===TERM){ts[x]=TIME;dist[x]=1;break;}if(pa===ORPH||pa===NONE){ok=false;break;}x=nb[pa];}
        if(!ok)continue;if(d<dmin){amin=a0;dmin=d;}
        for(let y=j;ts[y]!==TIME;y=nb[par[y]]){ts[y]=TIME;dist[y]=d--;}}
      if(amin>=0){par[o]=amin;ts[o]=TIME;dist[o]=dmin+1;continue;}
      for(let k=0;k<8;k++){const a0=ob+k,j=nb[a0];if(j<0)continue;if(sink[j]!==sk)continue;const pa=par[j];if(pa===NONE)continue;
        if(sk?rc[a0]>0:rc[sis(a0)]>0)act(j);if(pa!==TERM&&pa!==ORPH&&nb[pa]===o)mkOrph(j);}
      par[o]=NONE;}
  }
  const out=new Uint8Array(N);for(let i=0;i<N;i++)out[i]=par[i]!==NONE&&!sink[i]?1:0;out.flow=flow;return out;}
const GC_NB={};
function gcNb(w,h){const k=w+'x'+h;if(GC_NB[k])return GC_NB[k];const N=w*h,nb=new Int32Array(N*8).fill(-1);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;for(let q=0;q<8;q++){const X=x+OBJ_DX[q],Y=y+OBJ_DY[q];if(X>=0&&Y>=0&&X<w&&Y<h)nb[i*8+q]=Y*w+X;}}
  return GC_NB[k]=nb;}
/* graph-cut split (GrabCut-style, colour histograms instead of mixtures): each pixel pays for the side its colour looks least
   like, each neighbouring pair pays for being split apart unless there's an edge between them; the cheapest split is found
   exactly (max-flow), then the colour models are re-learnt from it and it's cut again.
   seed: 1 object, 2 background, 4 background not counted in the colours, 5 / 6 object / background paint that's only a strong
   hint (brush paint across an edge from where it was put down: it may have spilled over); prior (optional, 0..1): where the object is expected */
function objCut(D,w,h,seed,o={}){const N=w*h,S2=Uint8Array.from(seed),bin=new Uint16Array(N);for(let i=0,j=0;i<N;i++,j+=4)bin[i]=objBin(D,j);
  let hf=new Float32Array(OBJ_NB),hb=new Float32Array(OBJ_NB),nf=0,nb=0;
  for(let i=0;i<N;i++){const s=S2[i];if(s===1){hf[bin[i]]++;nf++;}else if(s===2){hb[bin[i]]++;nb++;}}
  // (hint paint doesn't teach the colours: spilled paint would teach the object the background's colours)
  const out=new Uint8Array(N);if(!nf)return out;
  objHBlur(hf);
  if(o.border){const smp=[];for(let i=0;i<N;i+=3)if(S2[i]===1)smp.push(hf[bin[i]]);smp.sort((a,b)=>a-b);const med=smp[smp.length>>1]||0,near=objDist(S2.map(v=>v===1||v===5?1:0),w,h,0);
    const edge=[];for(let x=0;x<w;x++)edge.push(x,(h-1)*w+x);for(let y=1;y<h-1;y++)edge.push(y*w,y*w+w-1);
    for(const i of edge)if(!S2[i]&&hf[bin[i]]<.04*med&&near[i]>12){S2[i]=2;hb[bin[i]]++;nb++;}}
  objHBlur(hb);
  // contrast: β from the frame's mean squared neighbour difference
  let ss=0,cnt=0;for(let i=0;i<N-1;i+=3)if((i+1)%w){const a=i*4,b=a+4,dr=D[a]-D[b],dg=D[a+1]-D[b+1],db=D[a+2]-D[b+2];ss+=dr*dr+dg*dg+db*db;cnt++;}
  const beta=1/(2*Math.max(1,ss/cnt)),lam=o.lam??30,nbr=gcNb(w,h),W8=new Float64Array(N*8);
  for(let i=0;i<N;i++){const a=i*4;for(let q=0;q<8;q++){const j=nbr[i*8+q];if(j<0)continue;const b=j*4,dr=D[a]-D[b],dg=D[a+1]-D[b+1],db=D[a+2]-D[b+2];W8[i*8+q]=lam*Math.exp(-beta*(dr*dr+dg*dg+db*db))/OBJ_DL[q];}}
  const HARD=1e9;let M=null;
  for(let it=0;it<(o.iters??2);it++){
    if(it){// re-learn the colours from the last split (the paint still counts extra)
      hf=new Float32Array(OBJ_NB);nf=0;hb=new Float32Array(OBJ_NB);nb=0;
      for(let i=0;i<N;i++){if(M[i]){hf[bin[i]]+=S2[i]===1?3:1;nf++;}else if(S2[i]!==4){hb[bin[i]]+=S2[i]===2?3:1;nb++;}}
      objHBlur(hf);objHBlur(hb);}
    const sf=1/Math.max(1,nf),sb=1/Math.max(1,nb),tr=new Float64Array(N);
    for(let i=0;i<N;i++){const s=S2[i];if(s===1){tr[i]=HARD;continue;}if(s===2||s===4){tr[i]=-HARD;continue;}
      const f=hf[bin[i]]*sf+1e-6,b=nb?hb[bin[i]]*sb+1e-6:1e-6*OBJ_NB;let P=f/(f+b);P=Math.min(.995,Math.max(.005,P));
      let dF=-Math.log(P),dB=-Math.log(1-P);if(o.prior){const pr=Math.min(.98,Math.max(.02,o.prior[i])),mu=o.mu??1.5;dF+=-mu*Math.log(pr);dB+=-mu*Math.log(1-pr);}
      tr[i]=dB-dF+(s===5?4:s===6?-4:0);}
    M=maxflowGrid(N,nbr,W8.slice(),tr);}
  // only the pieces holding some object paint stay; small holes are filled
  {const {lab:cl,out:cs}=objComps(M,w,h),keep=new Uint8Array(cs.length);for(let i=0;i<N;i++)if((S2[i]===1||S2[i]===5)&&cl[i]>=0)keep[cl[i]]=1;for(let i=0;i<N;i++)if(cl[i]>=0&&!keep[cl[i]])M[i]=0;}
  {let area=0;for(let i=0;i<N;i++)area+=M[i];const inv=new Uint8Array(N);for(let i=0;i<N;i++)inv[i]=M[i]?0:1;const {out:hs}=objComps(inv,w,h),lim=area*(o.hole??.02);
    for(const hc of hs){if(hc.x0===0||hc.y0===0||hc.x1===w-1||hc.y1===h-1||hc.px.length>lim)continue;if(hc.px.some(p=>S2[p]===2||S2[p]===6))continue;for(const p of hc.px)M[p]=1;}}
  const R=new Uint8Array(N);R.set(M);return R;}
/* ---------- soft edges at full size ----------
   The selection is worked out on a 640 px frame (fast); the stored cut-out is made at the picture's own size (up to 1280 px
   for a video, 1920 for a still): the small mask is scaled up, and in a narrow band along its outline each pixel gets a real
   alpha — how far its colour lies between the object's colour and the background's colour just next to it (local averages
   from the sure parts either side). Hair-thin edges, soft focus and motion blur blend instead of stair-stepping. */
const objHR=(iw,ih,still)=>{const k=Math.min(1,(still?1920:1280)/Math.max(iw,ih));return {W:Math.max(8,Math.round(iw*k)),H:Math.max(8,Math.round(ih*k))};};
const OBJ_HCV=document.createElement('canvas'),OBJ_LCV=document.createElement('canvas');
/* the frame at full (W×H) and selection (w×h) size, from one draw of the element */
function objGrab2(el,W,H,w,h){if(OBJ_HCV.width!==W||OBJ_HCV.height!==H){OBJ_HCV.width=W;OBJ_HCV.height=H;}const g=OBJ_HCV.getContext('2d',{willReadFrequently:true});
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.clearRect(0,0,W,H);g.drawImage(el,0,0,W,H);const I=g.getImageData(0,0,W,H).data;
  if(OBJ_LCV.width!==w||OBJ_LCV.height!==h){OBJ_LCV.width=w;OBJ_LCV.height=h;}const l=OBJ_LCV.getContext('2d',{willReadFrequently:true});
  l.imageSmoothingEnabled=true;l.imageSmoothingQuality='high';l.clearRect(0,0,w,h);l.drawImage(OBJ_HCV,0,0,w,h);return {I,D:l.getImageData(0,0,w,h).data};}
function objMatte(I,W,H,M,w,h){const N=W*H,A=new Uint8Array(N),B0=new Uint8Array(N),sx=w/W,sy=h/H;
  // scale the mask up (bilinear), its half-way line is the outline
  const up=new Float32Array(N);let any=false;
  for(let y=0;y<H;y++){const fy=Math.min(h-1,Math.max(0,(y+.5)*sy-.5)),y0=Math.floor(fy),y1=Math.min(h-1,y0+1),ty=fy-y0;
    for(let x=0;x<W;x++){const fx=Math.min(w-1,Math.max(0,(x+.5)*sx-.5)),x0=Math.floor(fx),x1=Math.min(w-1,x0+1),tx=fx-x0;
      const v=(M[y0*w+x0]*(1-tx)+M[y0*w+x1]*tx)*(1-ty)+(M[y1*w+x0]*(1-tx)+M[y1*w+x1]*tx)*ty,i=y*W+x;up[i]=v;if(v>=.5){B0[i]=1;any=true;}}}
  if(!any)return A;
  const rb=Math.max(2,Math.round(1.6*W/w)),din=objDist(B0,W,H,1),dout=objDist(B0,W,H,0),R=2*rb+3;
  // the band's box (plus the averaging reach), so the sums only cover what's needed
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let i=0;i<N;i++){if(B0[i]){if(din[i]>rb){A[i]=255;continue;}}else if(dout[i]>rb)continue;const x=i%W,y=(i-x)/W;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  if(x1<0)return A;
  const bx0=Math.max(0,x0-R),by0=Math.max(0,y0-R),bx1=Math.min(W-1,x1+R),by1=Math.min(H-1,y1+R),bw=bx1-bx0+1,bh=by1-by0+1,S1=(bw+1)*(bh+1);
  // summed-area tables of colour and count over the sure object (f) and sure background (b)
  const fR=new Float64Array(S1),fG=new Float64Array(S1),fB=new Float64Array(S1),fN=new Float64Array(S1),gR=new Float64Array(S1),gG=new Float64Array(S1),gB=new Float64Array(S1),gN=new Float64Array(S1);
  for(let y=0;y<bh;y++){let a=0,b=0,c=0,n=0,d=0,e=0,f=0,m=0;const Y=y+by0;
    for(let x=0;x<bw;x++){const i=Y*W+x+bx0,j=i*4;if(B0[i]&&din[i]>rb){a+=I[j];b+=I[j+1];c+=I[j+2];n++;}else if(!B0[i]&&dout[i]>rb){d+=I[j];e+=I[j+1];f+=I[j+2];m++;}
      const k=(y+1)*(bw+1)+x+1,u=k-(bw+1);fR[k]=fR[u]+a;fG[k]=fG[u]+b;fB[k]=fB[u]+c;fN[k]=fN[u]+n;gR[k]=gR[u]+d;gG[k]=gG[u]+e;gB[k]=gB[u]+f;gN[k]=gN[u]+m;}}
  const box=(T,xa,ya,xb,yb)=>T[(yb+1)*(bw+1)+xb+1]-T[ya*(bw+1)+xb+1]-T[(yb+1)*(bw+1)+xa]+T[ya*(bw+1)+xa];
  const K2=3*28*28,tmp=new Float32Array(N).fill(-1);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x;if(B0[i]?din[i]>rb:dout[i]>rb)continue;
    const xa=Math.max(0,x-R-bx0),xb=Math.min(bw-1,x+R-bx0),ya=Math.max(0,y-R-by0),yb=Math.min(bh-1,y+R-by0),nf=box(fN,xa,ya,xb,yb),ng=box(gN,xa,ya,xb,yb);let a=up[i];
    if(nf>0&&ng>0){const Fr=box(fR,xa,ya,xb,yb)/nf,Fg=box(fG,xa,ya,xb,yb)/nf,Fb=box(fB,xa,ya,xb,yb)/nf,Gr=box(gR,xa,ya,xb,yb)/ng,Gg=box(gG,xa,ya,xb,yb)/ng,Gb=box(gB,xa,ya,xb,yb)/ng;
      const j=i*4,dr=Fr-Gr,dg=Fg-Gg,db=Fb-Gb,L=dr*dr+dg*dg+db*db,est=Math.min(1,Math.max(0,((I[j]-Gr)*dr+(I[j+1]-Gg)*dg+(I[j+2]-Gb)*db)/(L+1e-6))),cf=L/(L+K2);
      // where the two sides' colours are close the estimate means little: lean on the scaled-up outline instead; and never far from it
      a=cf*est+(1-cf)*up[i];const dd=B0[i]?din[i]:-dout[i];a=Math.min(a,Math.min(1,.5+(dd+1)/(2*rb)+.25));a=Math.max(a,Math.max(0,.5+(dd-1)/(2*rb)-.25));}
    tmp[i]=a;}
  // a light 3×3 smoothing along the band (camera noise makes single pixels flicker)
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const i=y*W+x;if(tmp[i]<0)continue;let s=0,n=0;
    for(let dy=-1;dy<=1;dy++){const Y=y+dy;if(Y<0||Y>=H)continue;for(let dx=-1;dx<=1;dx++){const X=x+dx;if(X<0||X>=W)continue;const k=Y*W+X;s+=tmp[k]>=0?tmp[k]:A[k]/255;n++;}}
    A[i]=Math.round(Math.min(1,Math.max(0,s/n))*255);}
  return A;}
/* soft masks are stored as runs: varint(len<<2|kind) — kind 0: zeros, 1: 255s, 2: len literal bytes follow */
function alphaEnc(a){const out=[];const put=n=>{while(n>=128){out.push(n&127|128);n=Math.floor(n/128);}out.push(n);};let i=0;const N=a.length;
  while(i<N){const v=a[i];if(v===0||v===255){let j=i;while(j<N&&a[j]===v)j++;put((j-i)*4+(v?1:0));i=j;}
    else{let j=i;while(j<N&&a[j]!==0&&a[j]!==255)j++;put((j-i)*4+2);for(let k=i;k<j;k++)out.push(a[k]);i=j;}}
  return Uint8Array.from(out);}
function alphaDec(r,N){const a=new Uint8Array(N);let p=0,i=0;while(i<r.length&&p<N){let n=0,k=1,b;do{b=r[i++];n+=(b&127)*k;k*=128;}while(b&128);const kind=n%4,len=Math.floor(n/4);
    if(kind===1)a.fill(255,p,Math.min(N,p+len));else if(kind===2){a.set(r.subarray(i,i+len),p);i+=len;}p+=len;}return a;}
/* a frame of a matte as alpha 0…255 (old mattes were plain on/off masks) */
function mtDecode(m,i){const r=m.frames[i];if(!r)return null;if(m.v>=2)return alphaDec(r,m.w*m.h);const a=rleDec(r,m.w*m.h);for(let k=0;k<a.length;k++)a[k]*=255;return a;}
// grow (r > 0) / shrink (r < 0) a soft mask by r px: the largest / smallest value around each pixel (square reach, two passes)
function alphaMorph(a,w,h,r){const R=Math.abs(r),mx=r>0,T=new Uint8Array(a.length),O=new Uint8Array(a.length);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=mx?0:255;for(let d=-R;d<=R;d++){const X=x+d;if(X<0||X>=w)continue;const u=a[y*w+X];v=mx?Math.max(v,u):Math.min(v,u);}T[y*w+x]=v;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=mx?0:255;for(let d=-R;d<=R;d++){const Y=y+d;if(Y<0||Y>=h)continue;const u=T[Y*w+x];v=mx?Math.max(v,u):Math.min(v,u);}O[y*w+x]=v;}
  return O;}
/* ---------- the selection mode on the preview ---------- */
const OBJ={on:false,c:null,refine:false,w:0,h:0,D:null,seed:null,mask:null,prior:null,undo:[],brush:'fg',size:14,hover:null,paint:null,busy:null,stop:false,t:0,ov:null,fb:null,m:null};
function objFrameEl(c){if(c.type==='image'){const s=SOURCES[c.src];return s&&s.el;}const m=getMedia(c);return m&&m.el;}
// wait for the clip's picture at the playhead to be decoded (a video may still be seeking)
async function objReady(c){const end=performance.now()+4000;
  for(;;){if(c.type==='image'){const s=SOURCES[c.src];if(s&&s.el&&s.w)return s.el;}
    else{const m=getMedia(c),el=m&&m.el,want=srcTime(c,P.t-c.start)+SEEK_PAD;if(el&&el.readyState>=2&&!el.seeking&&el.videoWidth&&Math.abs(el.currentTime-want)<.02)return el;}
    if(performance.now()>end)return null;dirty=true;await new Promise(r=>setTimeout(r,40));}}
async function startObjSelect(c,refine){if(!isPic(c)){toast('Pick a video or image clip');return;}if(P.playing)pause();closeCtx();if(DRAW.on)endShapeDraw(false);
  if(!shownAt(c,P.t)||!(P.t<c.start+c.dur))seek(c.start);select({k:'clip',id:c.id});OV.crop=OV.edit=null;
  Object.assign(OBJ,{on:true,c,refine:!!refine,brush:'fg',seed:null,mask:null,prior:null,undo:[],hover:null,paint:null,busy:null,stop:false,ov:null,D:null});objHintUpd();
  if(!await objLoadFrame()){objEnd();toast('Couldn’t read this frame — try again in a moment');return;}dirty=true;}
/* (re)read the frame under the playhead: a new frame keeps the paint, and works the selection out again on it */
async function objLoadFrame(){const c=OBJ.c,el=await objReady(c);if(!el||!OBJ.on||OBJ.c!==c)return false;const s0=SOURCES[c.src];
  const iw=c.type==='image'?s0.w:el.videoWidth,ih=c.type==='image'?s0.h:el.videoHeight;let {w,h}=objDims(iw,ih),prior=null,m=null;
  if(OBJ.refine&&c.matte){m=await loadMatte(c.matte);if(m){w=m.sw||m.w;h=m.sh||m.h;const a=mtDecode(m,mtIdx(m,c,P.t-c.start));prior=new Uint8Array(w*h);
      if(a)for(let y=0;y<h;y++)for(let x=0;x<w;x++)prior[y*w+x]=a[Math.min(m.h-1,Math.floor((y+.5)*m.h/h))*m.w+Math.min(m.w-1,Math.floor((x+.5)*m.w/w))]>127?1:0;}}
  const lt=P.t-c.start;OBJ.t=P.t;OBJ.fb=stretchBox(c,lt,fitBox(iw,ih));OBJ.m=m;
  if(OBJ.w!==w||OBJ.h!==h||!OBJ.seed){OBJ.seed=new Uint8Array(w*h);OBJ.undo=[];}OBJ.w=w;OBJ.h=h;
  OBJ.D=objGrab(el,w,h);OBJ.prior=prior;objCompute();return true;}
function objCompute(){const {w,h,seed}=OBJ,N=w*h;let sd=seed,any=false;for(let i=0;i<N;i++)if(seed[i]===1||seed[i]===5){any=true;break;}
  if(OBJ.prior){// refining: the cut-out holds where you haven't painted — except near your paint, and a few px round its edge
    let paint=false;for(let i=0;i<N;i++)if(seed[i]){paint=true;break;}
    if(!paint){OBJ.mask=OBJ.prior.slice();objOvl();return;}
    const near=objDist(seed,w,h,0),pin=objDist(OBJ.prior,w,h,1),pout=objDist(OBJ.prior,w,h,0),free=OBJ.size*3*objPxK();sd=new Uint8Array(N);
    for(let i=0;i<N;i++){if(seed[i])sd[i]=seed[i];else if(near[i]>free){if(OBJ.prior[i]&&pin[i]>3)sd[i]=1;else if(!OBJ.prior[i]&&pout[i]>3)sd[i]=2;}}
    OBJ.mask=objCut(OBJ.D,w,h,sd,{});}
  else OBJ.mask=any?objCut(OBJ.D,w,h,sd,{border:true}):new Uint8Array(N);
  objOvl();}
// matte px per screen (css) px
function objPxK(){const c=OBJ.c,r=ovl.getBoundingClientRect(),T=transformAt(c,P.t-c.start),s=T.scale/100||1;return (S.w/r.width)/s/OBJ.fb.w*OBJ.w;}
function objPt(pt){const c=OBJ.c,l=toLocal(c,pt),s=l.T.scale/100||1,fb=OBJ.fb;return {x:(l.x/s-(fb.ox||0)+fb.w/2)/fb.w*OBJ.w,y:(l.y/s-(fb.oy||0)+fb.h/2)/fb.h*OBJ.h};}
/* the look of the selection: the rest of the frame dimmed, the object tinted with a bright edge, the paint in green / red */
function objOvl(){const {w,h,mask,seed}=OBJ;if(!mask)return;let cv=OBJ.ov;if(!cv||cv.width!==w||cv.height!==h){cv=OBJ.ov=document.createElement('canvas');cv.width=w;cv.height=h;}
  const g=cv.getContext('2d'),im=g.createImageData(w,h),d=im.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,j=i*4,m=mask[i],s=seed[i];
    const e=m&&((x>0&&!mask[i-1])||(x<w-1&&!mask[i+1])||(y>0&&!mask[i-w])||(y<h-1&&!mask[i+w]));
    if(s===1||s===5){d[j]=80;d[j+1]=230;d[j+2]=120;d[j+3]=150;}else if(s===2||s===6){d[j]=255;d[j+1]=80;d[j+2]=110;d[j+3]=150;}
    else if(e){d[j]=79;d[j+1]=216;d[j+2]=255;d[j+3]=255;}else if(m){d[j]=79;d[j+1]=216;d[j+2]=255;d[j+3]=46;}else{d[j]=6;d[j+1]=7;d[j+2]=12;d[j+3]=150;}}
  g.putImageData(im,0,0);dirty=true;}
function drawObjOverlay(g,U){const c=OBJ.c;if(!c||!clipById(c.id)||P.playing){objEnd();return;}
  if(!OBJ.busy&&Math.abs(P.t-OBJ.t)>1e-6){if(!shownAt(c,P.t)){objEnd();return;}OBJ.t=P.t;clearTimeout(OBJ._rt);OBJ._rt=setTimeout(()=>{if(OBJ.on)objLoadFrame();},120);}
  const T=transformAt(c,P.t-c.start),s=T.scale/100,fb=OBJ.fb,el=objFrameEl(c);if(!fb)return;
  g.save();g.translate(S.w/2+T.x,S.h/2+T.y);g.rotate(T.rotation*Math.PI/180);g.scale(s,s);const x=(fb.ox||0)-fb.w/2,y=(fb.oy||0)-fb.h/2;
  // the whole picture, over whatever covers it, so you can see what you paint
  try{const fr=c.type==='video'?videoFrame(el):el;if(fr)g.drawImage(fr,x,y,fb.w,fb.h);}catch(e){}
  if(OBJ.ov){g.imageSmoothingEnabled=true;g.drawImage(OBJ.ov,x,y,fb.w,fb.h);}
  g.lineWidth=1.5*U/s;g.strokeStyle='rgba(255,255,255,.5)';g.setLineDash([5*U/s,4*U/s]);g.strokeRect(x,y,fb.w,fb.h);g.setLineDash([]);g.restore();
  if(OBJ.hover&&!OBJ.busy){const bg=OBJ.paintAs?OBJ.paintAs===2:OBJ.brush==='bg';g.beginPath();g.arc(OBJ.hover.x,OBJ.hover.y,OBJ.size*U,0,Math.PI*2);g.lineWidth=1.5*U;
    g.strokeStyle=bg?'#ff5c78':'#50e678';g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=3;g.stroke();g.shadowBlur=0;}}
/* the brush paints everything under its circle. Around the middle of each dab — where you're aiming — what it reaches without
   crossing a strong colour edge is held for certain; the rest of the circle is a strong hint only (5 / 6), so paint that slipped
   over the object's outline can still go to the side its colour belongs to */
function objPaintAt(a,b,v){const {w,h,seed,D}=OBJ,N=w*h,r=Math.max(1,OBJ.size*objPxK()),n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/(r*.4)));
  if(!OBJ._st||OBJ._st.length!==N){OBJ._st=new Int32Array(N);OBJ._sn=0;OBJ._q=new Int32Array(N);}
  const st=OBJ._st,q=OBJ._q,T=.11*765,soft=v+4,r2=r*r,c2=(r*.6)**2;
  for(let k=0;k<=n;k++){const cx=a.x+(b.x-a.x)*k/n,cy=a.y+(b.y-a.y)*k/n,x0=Math.round(cx),y0=Math.round(cy);
    const xa=Math.max(0,Math.floor(cx-r)),xb=Math.min(w-1,Math.ceil(cx+r)),ya=Math.max(0,Math.floor(cy-r)),yb=Math.min(h-1,Math.ceil(cy+r));
    for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++)if((x-cx)**2+(y-cy)**2<=r2){const i=y*w+x;if(seed[i]!==v)seed[i]=soft;}
    if(x0<0||y0<0||x0>=w||y0>=h)continue;const id=++OBJ._sn;let qh=0,qt=0;q[qt++]=y0*w+x0;st[y0*w+x0]=id;
    while(qh<qt){const p=q[qh++],x=p%w,y=(p-x)/w,p4=p*4;seed[p]=v;
      for(let d=0;d<4;d++){const X=x+(d===0?1:d===1?-1:0),Y=y+(d===2?1:d===3?-1:0);if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;if(st[j]===id)continue;
        if((X-cx)**2+(Y-cy)**2>c2)continue;const j4=j*4;if(Math.abs(D[p4]-D[j4])+Math.abs(D[p4+1]-D[j4+1])+Math.abs(D[p4+2]-D[j4+2])>T)continue;st[j]=id;q[qt++]=j;}}}}
function objDown(e){if(e.button!==0||OBJ.busy||!OBJ.seed)return;const pt=ptProj(e),q=objPt(pt),v=(OBJ.brush==='bg')!==e.altKey?2:1;
  OBJ.undo.push(OBJ.seed.slice());if(OBJ.undo.length>40)OBJ.undo.shift();OBJ.paint={last:q,v};OBJ.paintAs=v;objPaintAt(q,q,v);objOvl();ovl.setPointerCapture(e.pointerId);}
function objMove(e){const pt=ptProj(e);OBJ.hover=pt;if(!OBJ.paint)OBJ.paintAs=e.altKey?(OBJ.brush==='bg'?1:2):0;ovl.style.cursor='none';
  if(OBJ.paint){const q=objPt(pt);objPaintAt(OBJ.paint.last,q,OBJ.paint.v);OBJ.paint.last=q;objOvl();}dirty=true;}
function objUp(){if(!OBJ.paint)return;OBJ.paint=null;OBJ.paintAs=0;objCompute();objHintUpd();}
function objUndo(){if(!OBJ.undo.length)return;OBJ.seed=OBJ.undo.pop();objCompute();objHintUpd();}
function objClear(){if(!OBJ.seed)return;OBJ.undo.push(OBJ.seed.slice());OBJ.seed=new Uint8Array(OBJ.w*OBJ.h);objCompute();objHintUpd();}
function objEnd(){if(!OBJ.on)return;OBJ.stop=true;Object.assign(OBJ,{on:false,c:null,D:null,seed:null,mask:null,prior:null,undo:[],ov:null,hover:null,paint:null,busy:null});
  clearTimeout(OBJ._rt);ovl.style.cursor='default';objHintUpd();dirty=true;}
function objHintUpd(){const el=$('#objHint');el.classList.toggle('on',OBJ.on);el.innerHTML='';if(!OBJ.on)return;
  if(OBJ.busy){const b=OBJ.busy,pc=b.total?Math.round(b.done/b.total*100):0;
    el.innerHTML=`${icon('target',15)}<span>Following the object… ${pc}%</span><span class="oh-bar"><i style="width:${pc}%"></i></span>`;
    el.append(mini('x','Stop',()=>{OBJ.stop=true;}));return;}
  const vid=OBJ.c&&OBJ.c.type==='video',has=OBJ.mask&&OBJ.mask.some(v=>v);
  const size=h('input',{type:'range',min:4,max:120,step:1,title:'Brush size ([ and ])'});infRange(size,[1,Infinity]).fit(OBJ.size);size.value=OBJ.size;size.oninput=()=>{OBJ.size=+size.value;dirty=true;};
  el.innerHTML=`${icon('target',15)}<span>${OBJ.refine?'Paint to fix the object':'Paint over the object'}</span>`;
  const tool=(ic,label,k)=>{const b=mini(ic,label,()=>{OBJ.brush=k;objHintUpd();},OBJ.brush===k?'on':'');b.classList.add('oh-tool');return b;};
  el.append(tool('plus','Object','fg'),tool('minus','Background','bg'),size,mini('undo','Undo',objUndo),mini('reset','Clear',objClear),mini('x','Cancel',objEnd));
  if(OBJ.refine&&vid){const a=mini('check','This frame',()=>objFinish('frame')),b=mini('check','Fix & follow on',()=>objFinish('fwd'),'on');a.disabled=b.disabled=!has;el.append(a,b);}
  else{const b=mini('check',OBJ.refine?'Apply':'Separate',()=>objFinish(OBJ.refine?'frame':'sep'),'on');b.disabled=!has;el.append(b);}}
/* follow the object from source frame i0 (mask M0 on frame D0) forwards to the clip's end (and back to its start) */
async function objFollow(c,m,i0,D0,M0,back){const s0=SOURCES[c.src],F=m.fps,w=m.sw,h=m.sh,v=document.createElement('video');v.muted=true;v.preload='auto';v.playsInline=true;v.src=s0.url;
  if(v.readyState<2&&!await once(v,'loadeddata',8000))throw new Error('load');
  const a=srcTime(c,0),b=srcTime(c,c.dur),lo=Math.min(a,b),hi=Math.max(a,b),iLo=Math.max(0,Math.floor(lo*F+1e-3)),iHi=Math.max(iLo,Math.ceil(hi*F-1e-3)-1);
  const runs=[[1,iHi]];if(back)runs.push([-1,iLo]);OBJ.busy={done:0,total:Math.max(0,iHi-i0)+(back?Math.max(0,i0-iLo):0)};objHintUpd();
  try{for(const [dir,end] of runs){let st={D:D0,M:M0,vel:[]},lost=false;
      for(let i=i0+dir;dir>0?i<=end:i>=end;i+=dir){if(OBJ.stop)throw new Error('stop');
        if(lost){delete m.frames[i];OBJ.busy.done++;continue;}
        v.currentTime=Math.min(i/F+SEEK_PAD,(v.duration||Infinity)-SEEK_PAD);await once(v,'seeked',4000);
        const fr=objGrab2(v,m.w,m.h,w,h);st=objTrack(st,fr.D,w,h);let any=false;for(let k=0;k<st.M.length;k++)if(st.M[k]){any=true;break;}
        m.frames[i]=alphaEnc(any?objMatte(fr.I,m.w,m.h,st.M,w,h):new Uint8Array(m.w*m.h));if(!any)lost=true;OBJ.busy.done++;if(OBJ.busy.done%3===0)objHintUpd();}}}
  finally{v.removeAttribute('src');v.load();}}
async function objFinish(mode){const c=OBJ.c;if(!c||!OBJ.mask||!OBJ.mask.some(v=>v)){toast('Paint over the object first');return;}
  const old=OBJ.refine&&c.matte?MATTES[c.matte]:null,F=c.type==='video'?(old?old.fps:S.fps):0,el=objFrameEl(c),s0=SOURCES[c.src];
  const hr=old?{W:old.w,H:old.h}:objHR(c.type==='image'?s0.w:el.videoWidth,c.type==='image'?s0.h:el.videoHeight,c.type==='image');
  const m={id:uid('mt'),w:hr.W,h:hr.H,sw:OBJ.w,sh:OBJ.h,v:2,fps:F,frames:{}};
  // an older on/off cut-out being refined: its frames are carried over in the soft format
  if(old)for(const k in old.frames)m.frames[k]=old.v>=2?old.frames[k]:alphaEnc(mtDecode(old,k));
  const i0=F?Math.floor(srcTime(c,P.t-c.start)*F+1e-3):0,fr=objGrab2(c.type==='video'?videoFrame(el)||el:el,m.w,m.h,OBJ.w,OBJ.h);
  m.frames[i0]=alphaEnc(objMatte(fr.I,m.w,m.h,OBJ.mask,OBJ.w,OBJ.h));m.thumb=objThumbOf(OBJ.D,OBJ.mask,OBJ.w,OBJ.h);
  if(F&&mode!=='frame'){if(mode==='fwd')for(const k in m.frames)if(+k>i0)delete m.frames[k];
    OBJ.stop=false;try{await objFollow(c,m,i0,OBJ.D,OBJ.mask,mode==='sep');}
    catch(err){const stopped=err&&err.message==='stop';if(OBJ.on){OBJ.busy=null;objHintUpd();}toast(stopped?'Stopped — nothing was changed':'Couldn’t follow the object through the video');return;}}
  if(!OBJ.on)return;
  saveMatte(m);checkpoint();let out=c;
  if(OBJ.refine){c.matte=m.id;}
  else out=objLayerFrom(c,m.id);
  const mid=out._mid;delete out._mid;objEnd();select({k:'clip',id:out.id});refreshAll();
  toast(OBJ.refine?'Object updated':`Object separated — add text on “${mid}” to put it behind`);}
/* the object layer: a copy of the clip (same look, keyframes, effects), cut to the object, on a new track straight above the
   clip — two tracks up, the one between for text (see below for which tracks get used or made) */
function objLayerFrom(c,id){const b=JSON.parse(JSON.stringify(c));b.id=uid('c');b.matte=id;b.seedKey=c.seedKey||c.id;b.name=c.name+' · object';
  (b.fx||[]).forEach(e=>{e.seed=e.seed||e.id;e.id=uid('f');});regrp(b.fx||[]);delete b.merge;delete b.link;if(b.tIn&&isXf(b.tIn))b.tIn=null;
  b.noAud=true;b.mSoft=0;b.mGrow=0;
  /* the object goes two tracks up, with the track between for text. Tracks already there are used: two up, if it's free while
     the clip plays; else a new track straight above the one above (whatever's on that one stays put, now behind the object).
     New tracks are named like any new video track (the next numbers up). */
  const ti=Math.max(0,S.tracks.findIndex(t=>t.id===c.track)),isV=t=>t&&trackKind(t)==='video',free=t=>!S.clips.some(o=>o.track===t.id&&o.start<c.start+c.dur-1e-4&&o.start+o.dur>c.start+1e-4);
  let num=Math.max(S.tracks.filter(isV).length,...S.tracks.map(t=>+(/^Video (\d+)$/.exec(t.name)||[])[1]||0));const nt=()=>({id:uid('t'),name:'Video '+(++num),hidden:false,muted:false});
  const up1=isV(S.tracks[ti-1])?S.tracks[ti-1]:null,up2=up1&&isV(S.tracks[ti-2])?S.tracks[ti-2]:null;let top,mid;
  if(up2&&free(up2)){top=up2;mid=up1;}
  else if(up1){mid=up1;top=nt();S.tracks.splice(ti-1,0,top);}
  else{mid=nt();top=nt();S.tracks.splice(ti,0,top,mid);}
  b.track=top.id;b._mid=mid.name;S.clips.push(b);return b;}
/* clipboard: deep copies of the selected clips (effects, keyframes, transitions included), relative timing and tracks kept */
let CLIPBOARD=null;
/* effects / transitions whose clip is also selected travel with that clip, not on their own */
function doCopy(){const items=selItems();if(!items.length){toast('Select something to copy');return false;}
  const cids=new Set(withLinked(items.filter(i=>i.k==='clip').map(i=>i.id))),cs=[...cids].map(clipById),fx=[],trans=[];
  for(const i of items){if(cids.has(i.id))continue;const c=clipById(i.id);
    if(i.k==='fx'){const e=c.fx.find(f=>f.id===i.fx);if(e)fx.push(JSON.parse(JSON.stringify(e)));}
    else if(i.k==='trans'){const t=c[i.side==='out'?'tOut':'tIn'];if(t&&!isXf(t))trans.push({side:i.side,t:JSON.parse(JSON.stringify(t))});}}
  CLIPBOARD={base:cs.length?Math.min(...cs.map(c=>c.start)):0,clips:JSON.parse(JSON.stringify(cs)),fx,trans};markSysClip();toast('Copied '+selDesc(cs.length,fx.length,trans.length));return true;}
function doCut(){const items=selItems();if(!items.length){toast('Select something to cut');return;}doCopy();checkpoint();deleteItems(items);SEL=null;refreshAll();
  toast('Cut '+selDesc(CLIPBOARD.clips.length,CLIPBOARD.fx.length,CLIPBOARD.trans.length));}
/* paste at time (default: playhead). Each clip goes back on its own track (or onto `track` for a right-click paste, keeping the
   group's track layout below it) — if that spot is taken, onto a free track of the same kind. The playhead moves to the end of the paste. */
/* effects / transitions paste onto: the selected clips → else the clips of the selected effects / transitions → else the top visible clip under the playhead */
function pasteTargets(){const items=selItems();let ids=items.filter(i=>i.k==='clip').map(i=>i.id);if(!ids.length)ids=items.map(i=>i.id);
  let cs=[...new Set(ids)].map(clipById).filter(c=>c&&c.type!=='audio');if(cs.length)return cs;
  const order=S.tracks.map(t=>t.id),hid=new Set(S.tracks.filter(t=>t.hidden).map(t=>t.id));
  return S.clips.filter(c=>c.type!=='audio'&&!hid.has(c.track)&&P.t>=c.start&&P.t<c.start+c.dur).sort((a,b)=>order.indexOf(a.track)-order.indexOf(b.track)).slice(0,1);}
/* the system clipboard: copying clips here also puts a marker on it (replacing whatever was there, so an image copied earlier in
   another app can't win over these clips); an image copied later (Chrome's Copy image, a screenshot…) replaces the marker, and
   pasting then adds that image at the playhead instead */
const CLIP_MARK='text/x-craftcut-clips';let MARK_NOW=false;
function markSysClip(){MARK_NOW=true;try{document.execCommand('copy');}catch(err){}MARK_NOW=false;}
document.addEventListener('copy',e=>{if(!MARK_NOW||!e.clipboardData)return;e.preventDefault();e.clipboardData.setData(CLIP_MARK,'1');e.clipboardData.setData('text/plain','');});
const imgFilesOf=dt=>{const out=[];if(!dt)return out;for(const it of dt.items||[])if(it.kind==='file'&&/^image\//.test(it.type)){const f=it.getAsFile();if(f)out.push(f);}
  if(!out.length)for(const f of dt.files||[])if(/^image\//.test(f.type))out.push(f);return out;};
/* pasted images become image clips at the playhead (or where you right-clicked), on the top video track or a free one */
function pasteImages(files,time,track){if(!files.length)return;const n=files.length,fs=files.map((f,i)=>new File([f],FRAME_COPY&&f.size===FRAME_COPY.size&&f.type==='image/png'?FRAME_COPY.name:(f.name&&!/^image\.\w+$/.test(f.name)?f.name:'Pasted image'+(n>1?' '+(i+1):'')+'.'+((f.type.split('/')[1]||'png').replace('jpeg','jpg').replace(/\+.*/,''))),{type:f.type}));
  const tk=track&&S.tracks.find(t=>t.id===track&&trackKind(t)==='video');importFiles(fs,tk?tk.id:defaultTrack('image'),fq(time!=null?time:P.t));}
let PASTE_WAIT=null;
document.addEventListener('paste',e=>{const t=e.target;if(t&&t.closest&&t.closest('input,textarea,select,[contenteditable="true"]'))return;
  if($('#picker').classList.contains('on')||document.querySelector('.modal.on'))return;
  clearTimeout(PASTE_WAIT);PASTE_WAIT=null;e.preventDefault();const dt=e.clipboardData,imgs=imgFilesOf(dt);
  if(imgs.length&&!(dt&&[...dt.types].includes(CLIP_MARK)))pasteImages(imgs);else doPaste();});
/* right-click paste: asks the browser for the clipboard (an image there wins, as with ⌘V); falls back to copied clips */
async function pasteAny(time,track){try{if(navigator.clipboard&&navigator.clipboard.read){const items=await navigator.clipboard.read(),fs=[];
      for(const it of items){const ty=it.types.find(x=>/^image\//.test(x));if(ty)fs.push(new File([await it.getType(ty)],'image.'+ty.split('/')[1],{type:ty}));}
      if(fs.length){pasteImages(fs,time,track);return;}}}catch(err){}
  doPaste(time,track);}
/* Copy current frame: the clip alone as it looks at the playhead (effects, crop, place in the frame — no transitions, nothing else),
   at full project size with clear space around it, so pasting it back as an image lines up exactly. It goes on the system clipboard
   as a PNG (so it pastes in other apps too); if the browser won't allow that, it is kept here and pastes in this editor. */
let FRAME_COPY=null;
function clipFrameCanvas(c,t){const W=S.w,H=S.h,cv=h('canvas',{width:W,height:H}),g=cv.getContext('2d'),lt=ltShown(c,t),cut=cuttersFor(c,t);
  for(const pc of partClips(c)){if(pc.ghost)continue;if(!cut.length&&textFxLayer(pc,lt,cv,1))continue;
    const B=scratch('LB',W,H).cv;renderClipLayer(pc,lt,B,1);if(cut.length)applyCut(B,cut,t,1);g.drawImage(B,0,0);}
  dirty=true;return cv;}
function copyFrame(c){if(c.type==='audio'||!(P.t>=c.start&&P.t<c.start+c.dur)){toast('Move the playhead onto the clip to copy its frame');return;}
  const cv=clipFrameCanvas(c,P.t),name=(c.name||'Clip').replace(/\.[a-z0-9]{2,5}$/i,'')+' frame.png';
  const blob=new Promise((ok,no)=>cv.toBlob(b=>b?ok(b):no(new Error('no image')),'image/png'));
  const keep=b=>{FRAME_COPY={size:b.size,name};return new File([b],name,{type:'image/png'});};
  const local=()=>blob.then(b=>{const f=keep(b);markSysClip();CLIPBOARD={base:0,clips:[],fx:[],trans:[],frame:f};toast('Copied the frame — paste it here with ⌘V');}).catch(()=>toast('Couldn’t copy the frame'));
  try{if(!navigator.clipboard||!navigator.clipboard.write||typeof ClipboardItem==='undefined')throw 0;
    navigator.clipboard.write([new ClipboardItem({'image/png':blob})]).then(()=>blob.then(b=>{keep(b);toast('Copied the frame — paste it as an image with ⌘V');}),local);}
  catch(err){local();}}
function doPaste(time,track){const CB=CLIPBOARD;if(!CB){toast('Nothing to paste — copy clips here, or copy an image anywhere');return;}
  if(CB.frame){pasteImages([CB.frame],time,track);return;}
  const targets=CB.fx.length||CB.trans.length?pasteTargets():[];
  if(!CB.clips.length&&!targets.length){toast('Select a clip, or put the playhead over one, to paste onto');return;}
  checkpoint();const items=[],gm={};let nf=0,nt=0;
  for(const tc of targets){
    for(const e0 of CB.fx){if(EFFECTS[e0.type]&&EFFECTS[e0.type].textOnly&&tc.type!=='text')continue;const e=JSON.parse(JSON.stringify(e0));e.id=uid('f');delete e.grp;
      e.dur=Math.min(e.dur,tc.dur);e.off=clamp(e.off,0,Math.max(0,tc.dur-e.dur));if(e.type==='jitter')e.params.fonts.forEach(ensureFont);tc.fx.push(e);items.push({k:'fx',id:tc.id,fx:e.id});nf++;}
    for(const x of CB.trans){const r=resolveSlot(tc,x.side),key=r.side==='out'?'tOut':'tIn';r.c[key]=JSON.parse(JSON.stringify(x.t));
      const m=transMax(r.c,r.side);if(m>0&&r.c[key].dur>m)r.c[key].dur=Math.max(.1,Math.floor(m*100)/100);items.push({k:'trans',id:r.c.id,side:r.side});nt++;}}
  if(!CB.clips.length){setSel(items);toast('Pasted '+(selDesc(0,nf,nt)||'nothing (effects need a matching clip)'));return;}
  const t0=fq(time!=null?time:P.t),cb=JSON.parse(JSON.stringify(CB.clips));relink(cb);
  const order=S.tracks.map(t=>t.id),kindOf=c=>c.type==='audio'?'audio':'video',out=[];
  // right-click paste: the topmost copied clip of the clicked track's kind lands on that track, the rest keep their layout below it
  const tk=track&&S.tracks.find(t=>t.id===track),same=tk?cb.filter(c=>kindOf(c)===trackKind(tk)):[];
  const shift=same.length?order.indexOf(track)-Math.min(...same.map(c=>Math.max(0,order.indexOf(c.track)))):0;
  const free=(tid,c)=>!S.clips.some(o=>o.track===tid&&o.start<c.start+c.dur-1e-3&&o.start+o.dur>c.start+1e-3);
  const mm={};for(const c of cb){c.id=uid('c');c.fx.forEach(e=>e.id=uid('f'));regrp(c.fx,gm);if(c.merge)c.merge=mm[c.merge]||(mm[c.merge]=uid('m'));c.start=Math.max(0,fq(t0+c.start-CLIPBOARD.base));
    let tid=same.includes(c)?(order[order.indexOf(c.track)+shift]??c.track):c.track;const tr=S.tracks.find(t=>t.id===tid);
    if(!tr||trackKind(tr)!==kindOf(c)||!free(tid,c)){tid=S.tracks.find(t=>trackKind(t)===kindOf(c)&&free(t.id,c))?.id;
      if(!tid){const nt={id:uid('t'),name:(kindOf(c)==='audio'?'Audio ':'Video ')+(S.tracks.filter(t=>trackKind(t)===kindOf(c)).length+1),hidden:false,muted:false};
        if(kindOf(c)==='audio')S.tracks.push(nt);else S.tracks.unshift(nt);tid=nt.id;}}
    c.track=tid;S.clips.push(c);out.push(c);}
  for(const c of out)if(c.src&&!BIN.includes(c.src)){BIN.push(c.src);ensureSource(c.src).then(()=>{renderBin();dirty=true;});}renderBin();
  setSel([...out.map(c=>({k:'clip',id:c.id})),...items]);seek(Math.max(...out.map(c=>c.start+c.dur)));toast('Pasted '+selDesc(out.length,nf,nt));}
function refreshAll(){resizeView();renderTimeline();buildInspector();dirty=true;}
