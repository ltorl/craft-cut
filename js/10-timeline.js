'use strict';
/* =====================================================================
   TIMELINE
   ===================================================================== */
const tlScroll=$('#tlScroll'),tlContent=$('#tlContent');
let tlQueued=false;const renderTimelineSoon=()=>{if(!tlQueued){tlQueued=true;requestAnimationFrame(()=>{tlQueued=false;renderTimeline();});}};
// ruler labels with explicit units: 1.5s · 45s · 2m 30s · 1h 05m
function fmtRuler(t,major){t=Math.round(t*10)/10;const h=Math.floor(t/3600),m=Math.floor((t%3600)/60),s=t%60;
  if(h)return m||major<60?`${h}h ${pad2(m)}m`+(major<60&&s?` ${pad2(Math.round(s))}s`:''):`${h}h`;
  if(m)return s?`${m}m ${major<1?s.toFixed(1):pad2(Math.round(s))}s`:`${m}m`;
  return major<1?`${s.toFixed(1)}s`:`${Math.round(s)}s`;}
function selFxGrp(){if(!SEL||SEL.k!=='fx')return null;const c=clipById(SEL.id),e=c&&c.fx.find(f=>f.id===SEL.fx);return e&&e.grp||null;}
function fxLanes(c){const ends=[],map={};
  c.fx.filter(isGrp).sort((a,b)=>a.grp<b.grp?-1:1).forEach((e,i)=>{map[e.id]=i;ends.push(Infinity);});
  for(const e of c.fx.filter(e=>!isGrp(e)).sort((a,b)=>a.off-b.off)){let l=ends.findIndex(x=>x<=e.off+1e-3);if(l<0){l=ends.length;ends.push(0);}ends[l]=e.off+e.dur;map[e.id]=l;}return {n:Math.max(1,ends.length),map};}
const TYPE_ICON={video:'film',image:'image',text:'type',audio:'music',shape:'shapes'};
function fadeHTML(c,w){if(!hasFades(c))return '';const pps=TL.pps,H=CLIP_H,top=3,[di,dO]=fadeDurs(c),yOf=g=>top+(1-g)*(H-top);
  let svg='',dots='';const N=28;
  for(const [side,d,f] of [['in',di,c.fadeIn],['out',dO,c.fadeOut]]){const len=d*pps,on=len>.5,k=f?f.k:0;
    if(on){let pts=[];for(let i=0;i<=N;i++){const p=i/N,x=side==='in'?p*len:w-len+p*len,g=side==='in'?fadeF(p,k):fadeF(1-p,k);pts.push(x.toFixed(1)+','+yOf(g).toFixed(1));}
      const line='M'+pts.join(' L'),edge=side==='in'?`L${len.toFixed(1)},0 L0,0 Z`:`L${w.toFixed(1)},0 L${(w-len).toFixed(1)},0 Z`;
      svg+=`<path d="${line} ${edge}" fill="rgba(0,0,0,.5)"/><path d="${line}" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="1.5"/>`;
      const mx=side==='in'?len/2:w-len/2;dots+=`<i class="fdot mid on" data-fade="${side}" data-mid="1" data-clip="${c.id}" style="left:${mx.toFixed(1)}px;top:${yOf(fadeF(.5,k)).toFixed(1)}px" title="Drag up or down to curve the fade · double-click to straighten"></i>`;}
    // effect bars sit over the clip's top edge, so on a clip with effects the fade handles drop just below them
    const x=side==='in'?Math.max(6,len):Math.min(w-6,w-len),dy=c.fx&&c.fx.length?16:4;
    dots+=`<i class="fdot ${on?'on':''}" data-fade="${side}" data-clip="${c.id}" style="left:${x.toFixed(1)}px;top:${dy}px" title="${on?`Fade ${side} · ${d.toFixed(2)}s — drag along the top`:`Drag along the top to fade ${side}`}"></i>`;}
  return {svg:svg?`<svg class="fade-svg" width="${w.toFixed(1)}" height="${H}" viewBox="0 0 ${w.toFixed(1)} ${H}">${svg}</svg>`:'',dots};}
/* where clip c is being cut by a Cutout shape on the track right above it: [{s,e}] in c's own time */
/* the cutout markers on the timeline: whenever the shape's Cutout switch is on (merging no longer turns it on by itself) */
const cutSeen=s=>cutOn(s);
// on a cutout shape: the stretches where it has something to cut (a clip on the track right below)
function cutsOver(s){if(!cutSeen(s))return [];const ti=trackIdx(s.track),dn=S.tracks[ti+1];if(!dn||dn.hidden)return [];
  return S.clips.filter(c=>c.track===dn.id&&c.type!=='audio'&&c.start<s.start+s.dur&&c.start+c.dur>s.start).map(c=>({s:Math.max(s.start,c.start)-s.start,e:Math.min(s.start+s.dur,c.start+c.dur)-s.start}));}
function cutBy(c){if(c.type==='audio')return [];const ti=trackIdx(c.track);if(ti<1)return [];const up=S.tracks[ti-1];if(!up||up.hidden)return [];
  return S.clips.filter(s=>s.track===up.id&&s.start<c.start+c.dur&&s.start+s.dur>c.start&&cutSeen(s)).map(s=>({s:Math.max(s.start,c.start)-c.start,e:Math.min(s.start+s.dur,c.start+c.dur)-c.start}));}
function mgCls(c){const o=MGI.info[c.id],k=cutOn(c)?' cutter':'';if(!o||!o.m)return k;return ' merged'+(o.l?' mg-l':'')+(o.r?' mg-r':'')+k+(o.row&&mgWholeSel(o.m)?' mg-whole':'');}
/* filmstrip on video clips: each tile shows the frame at the point of the clip where that tile starts. Frames are grabbed in the
   background (one hidden video per source, tiles in view first) at a step that suits the zoom, and kept as small blob URLs;
   until a tile's frame is in, the nearest one already grabbed (or the source's thumbnail) stands in */
const STRIP={src:{},want:new Set(),busy:false,tw:CLIP_H*16/9};
const STRIP_Q=[1/30,.1,.25,.5,1,2,5,10,30,60,120,300];
const stripStep=(c)=>{const d=STRIP.tw/TL.pps*(c.speed||1);return STRIP_Q.find(q=>q>=d*.5)||600;};
function stripSrc(id){return STRIP.src[id]||(STRIP.src[id]={f:new Map(),ts:[],v:null});}
function stripNear(e,t){const ts=e.ts;if(!ts.length)return '';let lo=0,hi=ts.length-1;while(lo<hi){const m=(lo+hi)>>1;if(ts[m]<t)lo=m+1;else hi=m;}
  let k=lo;if(k>0&&Math.abs(ts[k-1]-t)<Math.abs(ts[k]-t))k--;return e.f.get(ts[k]);}
function stripTiles(c){const s=SOURCES[c.src],pps=TL.pps,w=Math.max(6,c.dur*pps),n=Math.min(200,Math.ceil(w/STRIP.tw)),q=stripStep(c),e=stripSrc(c.src),out=[];
  const x0=ORG()+c.start*pps,v0=tlScroll.scrollLeft+HEAD_W-STRIP.tw,v1=tlScroll.scrollLeft+tlScroll.clientWidth+STRIP.tw;
  for(let k=0;k<n;k++){const lt=k*STRIP.tw/pps,st=srcTime(c,Math.min(lt,c.dur-1e-3)),tq=Math.max(0,Math.round(st/q)*q),key=+tq.toFixed(4);
    let u=e.f.get(key);if(!u){if(x0+k*STRIP.tw<v1&&x0+(k+1)*STRIP.tw>v0)STRIP.want.add(c.src+'|'+key);u=stripNear(e,key)||(s&&s.thumb)||'';}out.push(u);}
  if(STRIP.want.size)stripRun();return out;}
async function stripRun(){if(STRIP.busy)return;STRIP.busy=true;let got=0,last=performance.now();
  try{while(STRIP.want.size){const job=STRIP.want.values().next().value;STRIP.want.delete(job);const bar=job.lastIndexOf('|'),id=job.slice(0,bar),t=+job.slice(bar+1),e=stripSrc(id);
      if(e.f.has(t))continue;const s=SOURCES[id];if(!s||s.kind!=='video'||!s.url)continue;
      if(!e.v){const v=e.v=document.createElement('video');v.muted=true;v.preload='auto';v.src=s.url;if(!await once(v,'loadeddata',8000)){e.v=null;continue;}}
      const v=e.v;v.currentTime=Math.min(t+SEEK_PAD,(v.duration||Infinity)-SEEK_PAD);if(!await once(v,'seeked',4000))continue;
      const cv=document.createElement('canvas');cv.width=160;cv.height=90;const g=cv.getContext('2d'),W=v.videoWidth||s.w||160,H=v.videoHeight||s.h||90,k=Math.max(160/W,90/H);
      g.fillStyle='#000';g.fillRect(0,0,160,90);try{g.drawImage(v,(160-W*k)/2,(90-H*k)/2,W*k,H*k);}catch(err){continue;}
      const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.72));if(!b)continue;e.f.set(t,URL.createObjectURL(b));
      const i=e.ts.findIndex(x=>x>t);i<0?e.ts.push(t):e.ts.splice(i,0,t);got++;
      if(performance.now()-last>250){last=performance.now();renderTimelineSoon();}}}
  finally{STRIP.busy=false;}if(got)renderTimelineSoon();}
let _stripQ=0;function stripScanSoon(){if(!_stripQ)_stripQ=requestAnimationFrame(()=>{_stripQ=0;let miss=false;
  for(const c of S.clips){if(c.type!=='video'||c.matte)continue;const n0=STRIP.want.size;stripTiles(c);if(STRIP.want.size>n0)miss=true;}if(miss)stripRun();});}
function clipHTML(c,padTop,lanes){
  const pps=TL.pps,x=c.start*pps,w=Math.max(6,c.dur*pps),csel=isSel({k:'clip',id:c.id}),lp=linkOf(c),sel=csel||(SEL&&SEL.id===c.id)||(lp&&isSel({k:'clip',id:lp.id})),selCls=csel?'sel':sel?'sel-soft':'';
  let bg='',inner='';
  if(c.type==='video'&&!c.matte&&SOURCES[c.src]){const ts=stripTiles(c),tw=STRIP.tw.toFixed(2);if(ts.some(Boolean))bg=`background-image:linear-gradient(180deg,rgba(8,9,14,0) 30%,rgba(8,9,14,.85)),${ts.map(u=>u?`url('${u}')`:'none').join(',')};`+
      `background-size:100% 100%,${ts.map(()=>`${tw}px 100%`).join(',')};background-position:0 0,${ts.map((_,k)=>`${(k*STRIP.tw).toFixed(2)}px 0`).join(',')};background-repeat:no-repeat`;}
  else if(c.type==='video'||c.type==='image'){const th=c.matte?mtThumb(c):SOURCES[c.src]&&SOURCES[c.src].thumb;if(th)bg=`background-image:linear-gradient(180deg,rgba(8,9,14,0) 30%,rgba(8,9,14,.85)),url('${th}')`;}
  else if(c.type==='text')inner=`<div class="txt-prev" style="font-family:'${c.text.font}'">${esc(c.text.content.replace(/\n/g,' '))}</div>`;
  else if(c.type==='shape')inner=`<div class="shp-prev"><img src="${shapeThumb(c)}" alt=""></div>`;
  if(c.type==='audio')inner='<div class="wave"><canvas></canvas></div>';
  else if(c.type==='video'&&!c.noAud&&SOURCES[c.src]&&SOURCES[c.src].hasAudio)inner='<div class="wave v"><canvas></canvas></div>';
  const kfs=kfTimes(c).map(t=>`<i class="kf" data-t="${(c.start+t).toFixed(4)}" style="left:${(t*pps).toFixed(1)}px" title="Keyframe @ ${t.toFixed(2)}s"></i>`).join('');
  const sg=selFxGrp(),fx=c.fx.map(e=>{const d=EFFECTS[e.type],l=lanes.map[e.id]||0;
    const sp=e.grp?grpSpan(e):null;if(sp){if(sp.g[0].e!==e)return '';const s=isSel({k:'fx',id:c.id,fx:e.id})||e.grp===sg;
      return `<div class="fx-pill grp ${s?'sel':''}" data-fx="${e.id}" data-clip="${c.id}" style="left:${((sp.s-c.start)*pps).toFixed(1)}px;width:${Math.max(18,sp.d*pps).toFixed(1)}px;top:${-9-l*15}px;--h:${d.hue}" title="${esc(fxName(e))} — one effect across ${sp.n} clips">${icon('link',10)}<span>${esc(fxName(e))} · ${sp.n} clips</span></div>`;}
    const s=isSel({k:'fx',id:c.id,fx:e.id});
    return `<div class="fx-pill ${s?'sel':''}" data-fx="${e.id}" data-clip="${c.id}" style="left:${(e.off*pps).toFixed(1)}px;width:${Math.max(18,e.dur*pps).toFixed(1)}px;top:${-9-l*15}px;--h:${d.hue}" title="${esc(fxName(e))} — drag to move, edges to trim"><i class="h l"></i>${d.audio?icon('vol',10):''}<span>${esc(fxName(e))}</span><i class="h r"></i></div>`;}).join('');
  const tb='',fd=fadeHTML(c,w)||{svg:'',dots:''},cb=cutBy(c);
  // a stepping word highlight: a tick where each word after the first starts (drag to retime)
  // the clip shows each word in its own stretch of time, with a tick to drag between them
  let wt='';if(c.type==='text'&&c.text.hl&&c.text.hl.on){const ws=textWords(c.text.content),T=wordTimes(c,ws.length);
    if(ws.length)inner=`<div class="wsegs">${ws.map((x,i)=>{const a=T[i],b=i+1<ws.length?T[i+1]:c.dur;return `<span class="wseg" style="left:${(a*pps).toFixed(1)}px;width:${Math.max(0,(b-a)*pps).toFixed(1)}px">${esc(x)}</span>`;}).join('')}</div>`;
    for(let i=1;i<ws.length;i++)wt+=`<i class="wtick" data-wi="${i}" style="left:${(T[i]*pps).toFixed(1)}px" title="“${esc(ws[i])}” ${hlMode(c.text)==='appear'?'appears':'starts'} at ${T[i].toFixed(2)}s — drag to move"></i>`;}
  if(cb.length)inner+=cb.map(z=>`<i class="cut-zone" style="left:${(z.s*pps).toFixed(1)}px;width:${((z.e-z.s)*pps).toFixed(1)}px"></i>`).join('');
  const co=cutsOver(c);if(co.length)inner+=co.map(z=>`<i class="cut-zone cutter-zone" style="left:${(z.s*pps).toFixed(1)}px;width:${((z.e-z.s)*pps).toFixed(1)}px"></i>`).join('');
  return `<div class="clip ${c.type} ${selCls}${TL.speedClip===c.id?' speed-mode':''}${mgCls(c)}" data-clip="${c.id}" style="left:${x.toFixed(1)}px;width:${w.toFixed(1)}px;top:${padTop}px;height:${CLIP_H}px"><div class="clip-body" style="${bg}">${inner}<div class="clip-label">${icon(TYPE_ICON[c.type],12)}${cutSeen(c)?`<span class="c-merge" title="Cutout: cuts its shape out of the track right below">${icon('scissors',11)}</span>`:MGI.info[c.id]&&MGI.info[c.id].m?`<span class="c-merge" title="Grouped with ${MGI.info[c.id].n-1} other clip${MGI.info[c.id].n>2?'s':''}">${icon('merge',11)}</span>`:''}${lp?`<span class="c-link" title="Linked to its ${c.type==='audio'?'video':'audio'}">${icon('link',11)}</span>`:''}${cb.length?`<span class="c-merge cut-me" title="A Cutout on the track above cuts its shape out of this clip">${icon('scissors',11)}</span>`:''}<span class="cn">${esc(c.name)}</span>${c.parts?`<span class="c-parts" title="In ${c.parts.n} parts">${c.parts.n} parts</span>`:''}<span class="cd">${isMedia(c)&&(c.speed||1)!==1?Math.round(c.speed*100)+'% · ':''}${isMedia(c)&&c.rev?'⟲ ':''}${c.dur.toFixed(1)}s</span></div>${kfs}${fd.svg}</div>${tb}<div class="trim l" data-trim="l"></div><div class="trim r" data-trim="r"></div>${wt}${fd.dots}${fx}</div>`;
}

/* ---------- real audio waveforms: each file is decoded once (resampled to 8 kHz), boiled down to 200 peak/loudness values
   per second, and kept with the file in IndexedDB; clips draw only the part of their waveform that's on screen ---------- */
const PK_V=1,PK_RATE=200,PK_SR=8000,PEAKS={};// file id → peaks | null while decoding
let _pkQ=Promise.resolve(),_wvQ=0,WAVE_C=null;
function decodePeaks(buf){// one file at a time, so a few big imports don't decode all at once
  const job=_pkQ.then(async()=>{let ab;try{ab=await new OfflineAudioContext(1,1,PK_SR).decodeAudioData(buf);}catch(e){return {v:PK_V,none:true};}
    const n=ab.length,step=PK_SR/PK_RATE,bins=Math.ceil(n/step),pk=new Uint8Array(bins),rm=new Uint8Array(bins),chs=[];
    for(let k=0;k<ab.numberOfChannels;k++)chs.push(ab.getChannelData(k));
    for(let b=0;b<bins;b++){const i0=b*step,i1=Math.min(n,i0+step);let mx=0,sq=0;
      for(const d of chs)for(let i=i0;i<i1;i++){const v=d[i],a=v<0?-v:v;if(a>mx)mx=a;sq+=v*v;}
      pk[b]=Math.min(255,Math.round(mx*255));rm[b]=Math.min(255,Math.round(Math.sqrt(sq/Math.max(1,(i1-i0)*chs.length))*255));}
    return {v:PK_V,rate:PK_RATE,pk,rm};});
  _pkQ=job.catch(()=>{});return job;}
function peaksOf(s){const fid=s.sub?s.sub.of:s.id;
  if(PEAKS[fid]===undefined){PEAKS[fid]=null;
    (async()=>{let r=null;try{r=await MDB.get(fid);}catch(e){}
      if(r&&r.peaks&&r.peaks.v===PK_V)return r.peaks;
      const blob=r&&r.blob?r.blob:await fetch(s.url).then(x=>x.blob());
      if(blob.size>2e9)return {v:PK_V,none:true};
      const pk=await decodePeaks(await blob.arrayBuffer());
      if(r&&r.blob)MDB.get(fid).then(r2=>r2&&MDB.put({...r2,peaks:pk})).catch(()=>{});
      return pk;})().catch(()=>({v:PK_V,none:true})).then(pk=>{PEAKS[fid]=pk;drawWavesSoon();});}
  return PEAKS[fid];}
function drawWavesSoon(){if(!_wvQ)_wvQ=requestAnimationFrame(()=>{_wvQ=0;drawWaves();});}
function drawWaves(){const els=tlContent.querySelectorAll('.wave');if(!els.length)return;
  if(!WAVE_C)WAVE_C=getComputedStyle(document.documentElement).getPropertyValue('--c-audio').trim()||'#34d399';
  const pps=TL.pps,sl=tlScroll.scrollLeft,v0=sl+HEAD_W,v1=sl+tlScroll.clientWidth,dpr=devicePixelRatio||1;
  for(const el of els){const ce=el.closest('.clip'),c=ce&&clipById(ce.dataset.clip),cv=el.firstElementChild;if(!c||!cv)continue;
    const s=SOURCES[c.src],x0=ORG()+c.start*pps,w=Math.max(6,c.dur*pps),a=Math.max(0,Math.floor(v0-x0)),b=Math.min(w,Math.ceil(v1-x0));
    const pk=s?peaksOf(s):null,isV=el.classList.contains('v');
    if(b<=a||(isV&&(!pk||pk.none))){cv.style.display='none';continue;}
    const H=el.clientHeight,W=Math.max(1,Math.round((b-a)*dpr)),Hp=Math.max(1,Math.round(H*dpr));
    cv.style.display='';cv.style.left=a+'px';cv.style.width=(b-a)+'px';
    if(cv.width!==W)cv.width=W;if(cv.height!==Hp)cv.height=Hp;
    const g=cv.getContext('2d');g.clearRect(0,0,W,Hp);g.fillStyle=WAVE_C;
    const tr=S.tracks.find(t=>t.id===c.track),dim=tr&&tr.muted?.45:1,mid=Hp/2,line=Math.max(1,Math.round(dpr));
    if(!pk||pk.none){g.globalAlpha=.35*dim;g.fillRect(0,Math.round(mid-line/2),W,line);continue;}
    const sp=c.speed||1,R=pk.rate,n=pk.pk.length,gain=clamp((c.volume??100)/100,0,2),amp=v=>Math.min(1,Math.pow(v/255*gain,.7));
    const P=new Float32Array(W),Q=new Float32Array(W);
    for(let i=0;i<W;i++){const lt0=(a+i/dpr)/pps,lt1=(a+(i+1)/dpr)/pps;
      let t0=c.rev?c.in+(c.dur-lt1)*sp:c.in+lt0*sp,t1=c.rev?c.in+(c.dur-lt0)*sp:c.in+lt1*sp;
      const f0=t0*R,f1=t1*R;let p=0,q=0;
      if(f1-f0>=1){const b0=Math.max(0,Math.floor(f0)),b1=Math.min(n,Math.ceil(f1));let qs=0;
        for(let k=b0;k<b1;k++){if(pk.pk[k]>p)p=pk.pk[k];qs+=pk.rm[k];}if(b1>b0)q=qs/(b1-b0);}
      else{const f=(f0+f1)/2-.5,k=Math.floor(f),u=f-k,at=(arr,j)=>j>=0&&j<n?arr[j]:0;
        p=at(pk.pk,k)*(1-u)+at(pk.pk,k+1)*u;q=at(pk.rm,k)*(1-u)+at(pk.rm,k+1)*u;}
      const fm=fadeMul(c,(a+(i+.5)/dpr)/pps);P[i]=amp(p)*fm;Q[i]=amp(q)*fm;}
    const hh=mid*.96;
    g.globalAlpha=.42*dim;for(let i=0;i<W;i++){const y=Math.max(line/2,P[i]*hh);g.fillRect(i,mid-y,1,y*2);}
    g.globalAlpha=.95*dim;for(let i=0;i<W;i++){const y=Q[i]*hh;if(y>=.5)g.fillRect(i,mid-y,1,y*2);}}
}
tlScroll.addEventListener('scroll',drawWavesSoon);
function transHTML(trackId,pad){
  const pps=TL.pps;let out='';
  for(const z of transLayout(trackId)){const sel=isSel({k:'trans',id:z.owner.id,side:z.side}),nm=TRANS_MAP[z.t.type].name,w=(z.e-z.s)*pps,room=z.d>.04;
    const left=room?z.s*pps:z.edge*pps-7,width=room?Math.max(14,w):14;
    out+=`<div class="tz ${z.junction?'':z.side} ${sel?'sel':''} ${room?'':'noroom'}" data-owner="${z.owner.id}" data-side="${z.side}" style="left:${left.toFixed(1)}px;width:${width.toFixed(1)}px;top:${pad+11}px;height:${CLIP_H-22}px" title="${esc(nm)} · ${z.d.toFixed(2)}s${room?'':' — no room here'}${z.f<.999?' (shortened to fit)':''} — drag outward to lengthen"><span>${icon('wand',10,2.4)}${w>80?esc(nm):''}</span></div>`;}
  for(const c of S.clips.filter(o=>o.track===trackId&&o.type==='audio')){if(!xfPrev(c))continue;const d=xfD(c),y=pad+CLIP_H-9;
    if(d>0){const sel=isSel({k:'trans',id:c.id,side:'in'}),w=d*pps;
      out+=`<div class="tz xf ${sel?'sel':''}" data-owner="${c.id}" data-side="in" style="left:${((c.start-d/2)*pps).toFixed(1)}px;width:${Math.max(14,w).toFixed(1)}px;top:${pad+11}px;height:${CLIP_H-22}px" title="Crossfade · ${d.toFixed(2)}s — drag outward to lengthen"><span>${icon('xfade',10,2.4)}${w>80?'Crossfade':''}</span></div>`;}
    else out+=`<button class="tslot junction xf" data-owner="${c.id}" data-side="in" style="left:${(c.start*pps).toFixed(1)}px;top:${y}px" title="Add crossfade">${icon('plus',11,2.6)}</button>`;}
  for(const c of trackVis(trackId)){const {prev,next}=neighbors(c),y=pad+CLIP_H-9;
    if(!c.tIn){const j=touching(prev,c)&&!ownOut(prev);out+=`<button class="tslot ${j?'junction':''}" data-owner="${c.id}" data-side="in" style="left:${(c.start*pps+(j?0:11)).toFixed(1)}px;top:${y}px" title="${j?'Add transition between clips':'Add transition at start'}">${icon('plus',11,2.6)}</button>`;}
    if(!c.tOut&&!touching(c,next))out+=`<button class="tslot" data-owner="${c.id}" data-side="out" style="left:${((c.start+c.dur)*pps-11).toFixed(1)}px;top:${y}px" title="Add transition at end">${icon('plus',11,2.6)}</button>`;}
  return out;
}
/* Resize-all bar: with several clips selected, a bar under them (on the lowest of their tracks) from the first one's start to
   the last one's end. Dragging an end handle stretches or squeezes the whole selection in time as one block, about the other
   end: every clip's start, length, keyframes, effects, fades and transitions scale together, and video / audio change speed
   so they keep the same content. It stops where a clip would run into one that isn't selected, before 0, or past 10%–800% speed. */
/* ---------- Merged clips (c.merge = group id) ----------
   Clips that touch side by side on a track, or overlap in time on different tracks, can be merged. A merge selects and drags
   as one (first click); clicking a part again selects that clip on its own, with its own settings. A part of clips merged side
   by side still drags them all, like one clip; a part stacked over / under the others moves on its own (through time).
   A merged shape (not a Mask) with its fill on cuts its shape out of the merged clips on tracks below it (just those, not
   everything below), all the way, and is drawn over the hole as usual: so where it's see-through (fill or clip opacity under
   100%, down to 0% for a clean hole) the tracks under the merged clip show through it, as if that clip were faded out there. */
function mergeOf(c){if(!c||!c.merge)return null;const a=S.clips.filter(o=>o.merge===c.merge);return a.length>1?a:null;}
const mgAdj=(a,b)=>a.track===b.track?(Math.abs(a.start+a.dur-b.start)<.02||Math.abs(b.start+b.dur-a.start)<.02):(a.start<b.start+b.dur-1e-3&&b.start<a.start+a.dur-1e-3);
function mergeable(cs){if(cs.length<2)return false;const seen=new Set([cs[0]]),q=[cs[0]];while(q.length){const a=q.pop();for(const b of cs)if(!seen.has(b)&&mgAdj(a,b)){seen.add(b);q.push(b);}}return seen.size===cs.length;}
// the selection plus every clip already merged with one of them
function mergeSet(cs){const out=new Set(cs);for(const c of cs){const m=mergeOf(c);if(m)m.forEach(o=>out.add(o));}return [...out];}
function doMerge(){const cs=mergeSet(selIds().map(clipById).filter(Boolean));
  if(!mergeable(cs)){toast('Group clips that touch side by side on a track, or overlap in time on other tracks');return;}
  checkpoint();const m=uid('m');cs.forEach(c=>c.merge=m);setSelIds(cs.map(c=>c.id));toast(`Grouped ${cs.length} clips`);}
function unmerge(m){for(const c of S.clips)if(c.merge===m)delete c.merge;}
function normMerges(){const n={};for(const c of S.clips)if(c.merge)n[c.merge]=(n[c.merge]||0)+1;for(const c of S.clips)if(c.merge&&n[c.merge]<2)delete c.merge;}
const trackIdx=id=>S.tracks.findIndex(t=>t.id===id);// 0 is the top track (drawn last)
const mgBelow=c=>{if(!c.merge)return [];const ti=trackIdx(c.track);return S.clips.filter(o=>o!==c&&o.merge===c.merge&&o.type!=='audio'&&trackIdx(o.track)>ti);};
/* a shape or text that cuts itself out of the one track right below it: only when its Cutout switch is on (never with a shape's Mask). Merging
   doesn't turn it on. */
const cutOn=c=>(c.type==='shape'&&!!c.shape&&!c.shape.invert&&c.shape.cut===true)||(c.type==='text'&&!!c.text&&!c.text.invert&&c.text.cut===true);
const isCutter=(c,lt)=>cutOn(c);
// the cutters over clip c at time t: Cutout shapes on the track right above c's (shown), on screen now
function cuttersFor(c,t){const ti=trackIdx(c.track);if(ti<1)return [];const up=S.tracks[ti-1];if(!up||up.hidden)return [];
  return S.clips.filter(s=>s!==c&&s.track===up.id&&shownAt(s,t)&&cutOn(s));}
// cut the cutters' shapes out of layer B: fill and outline, solid and at full opacity whatever the shape's own opacity (fades
// still count, so a shape fading in cuts in with it), moved and distorted the way the shape is
function applyCut(B,cut,t,RS){const W=B.width,H=B.height,M=scratch('MCUT',W,H),bg=B.getContext('2d');
  for(const s of cut){const solid={...s,noGrade:true,glow:false,shN:1,p:{...s.p,fill:'#ffffff',strokeC:'#ffffff',shI:0,opacity:100},kf:{...s.kf,fill:[],strokeC:[],shI:[],opacity:[]}};
    renderClipLayer(solid,ltShown(s,t),M.cv,RS);resetG(bg);bg.globalCompositeOperation='destination-out';bg.drawImage(M.cv,0,0);resetG(bg);}}
/* timeline: per clip {m,n,l,r,cut,row} (l / r: joined to a merged clip on that side) and the outline boxes of side-by-side runs */
let MGI={info:{},boxes:[]};
function mergeInfo(){const by={},info={},boxes=[];for(const c of S.clips)if(c.merge)(by[c.merge]||(by[c.merge]=[])).push(c);
  for(const m in by){const a=by[m];if(a.length<2)continue;const tr={};for(const c of a)(tr[c.track]||(tr[c.track]=[])).push(c);
    for(const tid in tr){const r=tr[tid].sort((x,y)=>x.start-y.start);let ch=[r[0]];
      const flush=()=>{if(ch.length<2)return;boxes.push({m,track:tid,s:ch[0].start,e:ch[ch.length-1].start+ch[ch.length-1].dur,ids:ch.map(c=>c.id)});
        ch.forEach((c,i)=>{const o=info[c.id]||(info[c.id]={});o.l=i>0;o.r=i<ch.length-1;o.row=true;});};
      for(let i=1;i<r.length;i++){if(Math.abs(r[i-1].start+r[i-1].dur-r[i].start)<.02)ch.push(r[i]);else{flush();ch=[r[i]];}}flush();}
    for(const c of a){const o=info[c.id]||(info[c.id]={});o.m=m;o.n=a.length;o.cut=isCutter(c,0);}}
  return {info,boxes};}
const mgWholeSel=m=>{const its=selItems(),a=S.clips.filter(c=>c.merge===m);return a.length>1&&its.length===a.length&&its.every(i=>i.k==='clip'&&clipById(i.id).merge===m);};
function mergeBoxes(tid,pad){const pps=TL.pps;return MGI.boxes.filter(b=>b.track===tid).map(b=>`<div class="merge-box${mgWholeSel(b.m)?' mb-on':''}" style="left:${(b.s*pps-1).toFixed(1)}px;width:${((b.e-b.s)*pps+2).toFixed(1)}px;top:${pad-1}px;height:${CLIP_H+2}px"></div>`).join('');}
function mgDrag(e,c,others,keepSel){const group=withLinked([c.id,...others.map(o=>o.id)]).filter(id=>id!==c.id).map(id=>{const o=clipById(id);return {o,s0:o.start};});
  startDrag(e,{mode:'move',c,start0:c.start,group,minS:Math.min(c.start,...group.map(g=>g.s0)),keepSel});}
function raClips(){const ids=selIds();return ids.length>1?withLinked(ids).map(clipById).filter(Boolean):[];}
function raBar(tid,pad){const cs=raClips();if(cs.length<2)return '';const ord=S.tracks.map(t=>t.id),low=cs.reduce((m,c)=>Math.max(m,ord.indexOf(c.track)),-1);if(ord[low]!==tid)return '';
  const A=Math.min(...cs.map(c=>c.start)),E=Math.max(...cs.map(c=>c.start+c.dur)),pps=TL.pps;
  return `<div class="ra-bar" style="left:${(A*pps).toFixed(1)}px;width:${Math.max(24,(E-A)*pps).toFixed(1)}px;top:${pad+CLIP_H+1}px"><i class="h l" data-ra="l"></i><i class="h r" data-ra="r"></i></div>`;}
function startRA(e,side){e.preventDefault();e.stopPropagation();const cs=raClips();if(cs.length<2)return;
  const A=Math.min(...cs.map(c=>c.start)),E0=Math.max(...cs.map(c=>c.start+c.dur)),P=side==='r'?A:E0,span=Math.max(1e-6,E0-A),set=new Set(cs);
  const snap=cs.map(c=>({c,s0:c.start,d0:c.dur,sp0:c.speed||1,kf0:JSON.parse(JSON.stringify(c.kf)),fx0:JSON.parse(JSON.stringify(c.fx)),
    fi:c.fadeIn&&{...c.fadeIn},fo:c.fadeOut&&{...c.fadeOut},ti:c.tIn&&{...c.tIn},to:c.tOut&&{...c.tOut}}));
  // limits on the scale k: a point a of the selection ends up at P+(a−P)·k
  let lo=0,hi=Infinity;const ge=(a,b)=>{const m=a-P;if(Math.abs(m)<1e-9)return;const v=(b-P)/m;if(m>0)lo=Math.max(lo,v);else hi=Math.min(hi,v);},// P+(a−P)k ≥ b
    le=(a,b)=>{const m=a-P;if(Math.abs(m)<1e-9)return;const v=(b-P)/m;if(m>0)hi=Math.min(hi,v);else lo=Math.max(lo,v);};// P+(a−P)k ≤ b
  for(const x of snap){const s0=x.s0,e0=x.s0+x.d0;lo=Math.max(lo,(1/S.fps)/x.d0);if(isMedia(x.c)){lo=Math.max(lo,x.sp0/8);hi=Math.min(hi,x.sp0/.1);}ge(s0,0);
    for(const o of S.clips){if(set.has(o)||o.track!==x.c.track)continue;if(o.start>=e0-1e-3)le(e0,o.start);else if(o.start+o.dur<=s0+1e-3)ge(s0,o.start+o.dur);}}
  lo=Math.min(lo,1);hi=Math.max(hi,1);
  const x0=e.clientX;let moved=false;
  const mv=ev=>{if(!moved){if(Math.abs(ev.clientX-x0)<3)return;checkpoint();moved=true;}
    const dt=(ev.clientX-x0)/TL.pps;let edge=side==='r'?E0+dt:A+dt;TL.snapAt=null;
    // the dragged end snaps to other clips' edges and the playhead (Snap on, Alt held = off), else to whole frames
    edge=TL.snap&&!ev.altKey?snapPoint(edge,cs):edge;if(TL.snapAt==null)edge=fq(edge);
    const k0=side==='r'?(edge-A)/span:(E0-edge)/span,k=clamp(k0,lo,hi);if(k!==k0)TL.snapAt=null;
    for(const x of snap){const c=x.c;c.start=P+(x.s0-P)*k;c.dur=x.d0*k;if(isMedia(c))c.speed=x.sp0/k;scaleKfs(c,x.kf0,x.d0);
      c.fx=x.fx0.map(f=>{const o={...f,params:JSON.parse(JSON.stringify(f.params)),off:f.off*k,dur:f.dur*k};
        if(f.kf){o.kf={};for(const q in f.kf)o.kf[q]=(f.kf[q]||[]).map(z=>({t:z.t*k,v:z.v}));}return o;});
      c.fadeIn=x.fi&&{...x.fi,dur:x.fi.dur*k};c.fadeOut=x.fo&&{...x.fo,dur:x.fo.dur*k};c.tIn=x.ti&&{...x.ti,dur:x.ti.dur*k};c.tOut=x.to&&{...x.to,dur:x.to.dur*k};}
    normalizeCuts();dirty=true;renderTimeline();syncInspector();};
  const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);TL.snapAt=null;if(moved)buildInspector();renderTimeline();};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);}
function renderTimeline(){normGroups();normMerges();MGI=mergeInfo();
  cleanXfades();
  const lp0=LP,first=!tlContent.firstChild;LP=Math.max(40,Math.round((tlScroll.clientWidth-HEAD_W)/2));
  const pps=TL.pps,end=projectEnd(),total=Math.max(end+20,(tlScroll.clientWidth-HEAD_W)/pps+5,30,P.t+5,TL.extent),laneW=Math.ceil(total*pps);
  const tk=tickScale(pps),major=tk.major,minor=tk.minor;TL.tick=tk;
  let rows='';
  for(const tr of S.tracks){const clips=S.clips.filter(c=>c.track===tr.id).sort((a,b)=>a.start-b.start);const lm=new Map();let maxL=1;
    for(const c of clips){const l=fxLanes(c);lm.set(c.id,l);if(c.fx.length)maxL=Math.max(maxL,l.n);}
    const pad=18+(maxL-1)*15,rowH=pad+CLIP_H+12,extra=transHTML(tr.id,pad);
    rows+=`<div class="track-row ${tr.hidden?'hidden':''}" style="height:${rowH}px"><div class="track-head" style="width:${HEAD_W}px" data-track="${tr.id}"><span class="th-bar ${trackKind(tr)}"></span><input class="th-name" value="${esc(tr.name)}" data-act="rename" data-track="${tr.id}" spellcheck="false"><div class="th-btns"><button data-act="hide" data-track="${tr.id}" title="${tr.hidden?'Show':'Hide'} track">${icon(tr.hidden?'eyeOff':'eye',14)}</button><button data-act="mute" data-track="${tr.id}" title="${tr.muted?'Unmute':'Mute'} track">${icon(tr.muted?'volX':'vol',14)}</button><button class="th-del" data-act="deltrack" data-track="${tr.id}" title="Delete track">${icon('x',13)}</button></div></div><div class="lane" data-track="${tr.id}" style="margin-left:${LP}px;width:${laneW}px;--minor:${major*pps}px">${clips.map(c=>clipHTML(c,pad,lm.get(c.id))).join('')}${extra}${mergeBoxes(tr.id,pad)}${raBar(tr.id,pad)}</div></div>`;}
  tlContent.innerHTML=`<div class="ruler-row"><div class="corner" style="width:${HEAD_W}px" id="tlTc"></div><div class="ruler" style="margin-left:${LP}px;width:${laneW}px;--minor:${(minor*pps).toFixed(2)}px"><div id="tlTicks"></div><div class="kn-lane"><i class="ph-sp" id="knSp"></i><div class="ph-knob" id="phKnob"></div></div></div></div>${rows}<div class="add-track-row"><div class="ath"><button data-act="addtrack" data-kind="video">${icon('plus',12)}Video</button><button data-act="addtrack" data-kind="audio">${icon('plus',12)}Audio</button></div></div><div class="ph-lane"><i class="ph-sp" id="phSp"></i><div class="playhead" id="playhead"></div></div>${TL.snapAt!=null?`<div class="snap-line" style="left:${ORG()+TL.snapAt*pps}px"></div>`:''}`;
  TL.total=total;tlContent.style.width=(ORG()+laneW)+'px';tlContent.style.setProperty('--lp',LP+'px');
  if(first)tlScroll.scrollLeft=0;else if(LP!==lp0)tlScroll.scrollLeft+=LP-lp0;
  $('#tcDur').textContent=fmtTC(end);$('#tZoom').value=Math.log(pps/ZMIN)/Math.log(zmax()/ZMIN)*100;
  renderTicks();updatePlayheadUI();
drawWaves();
}
// ruler steps: whole frames below a second (divisors of the fps, so every second gets a tick), seconds and up above
function tickScale(pps){const fps=Math.max(1,Math.round(S.fps)),fr=[];for(let d=1;d<fps;d++)if(fps%d===0)fr.push(d);
  const big=[1,2,5,10,15,30,60,120,300,600,900,1800,3600,7200,10800,21600,43200,86400].map(s=>s*fps);
  const stepF=[...fr,...big].find(f=>f/fps*pps>=90)||86400*fps;
  // minor ticks: the finest whole-frame (or 1/5, 1/2) subdivision that stays at least 8px apart
  const subs=stepF<fps?[1,2,3,5].filter(m=>stepF%m===0&&m<stepF):[stepF/5,stepF/2].filter(m=>m>=1&&m%1===0);
  const minF=subs.find(m=>m/fps*pps>=8)||stepF;
  return {fps,stepF,major:stepF/fps,minor:minF/fps};}
// only the ticks around the visible part of the ruler are in the DOM (at frame zoom the lane is far too wide for all of them)
function renderTicks(){const box=$('#tlTicks'),tk=TL.tick;if(!box||!tk)return;const pps=TL.pps,sl=tlScroll.scrollLeft,vw=tlScroll.clientWidth;
  const t0=Math.max(0,(sl-ORG()-vw)/pps),t1=Math.min(TL.total,(sl+2*vw-ORG())/pps),i0=Math.floor(t0/tk.major),i1=Math.ceil(t1/tk.major);
  let out='';for(let i=i0;i<=i1;i++){const n=i*tk.stepF,t=n/tk.fps,f=n%tk.fps;
    out+=`<div class="tick${tk.stepF<tk.fps&&f?' fr':''}" style="left:${(t*pps).toFixed(1)}px"><span>${tk.stepF<tk.fps&&f?f+'f':fmtRuler(t,tk.major<1?1:tk.major)}</span></div>`;}
  box.innerHTML=out;}
// the playhead never slides under the track names: when its time is scrolled out of view it docks (dimmed) at the edge
function updatePlayheadUI(){const x=P.t*TL.pps,ph=$('#playhead'),kn=$('#phKnob'),sl=tlScroll.scrollLeft,vw=tlScroll.clientWidth;
  // dimmed only when its time is really off-screen: while a scroll pushes it, it sits up to a frame past the edge (the push rounds
  // outward), which isn't docked, so it doesn't flicker between dim and bright as it's pushed along
  const lo=sl+HEAD_W+8,hi=sl+vw-8,ax=ORG()+x,cx=clamp(ax,lo,Math.max(lo,hi)),dock=Math.abs(cx-ax)>TL.pps/S.fps+.5;
  // placed at the true time; sticky left / right hold them between the names (+8) and the right edge (−8)
  const sp=$('#phSp'),ks=$('#knSp');if(sp)sp.style.width=Math.max(0,ax-1)+'px';if(ks)ks.style.width=Math.max(0,ax-ORG()-7)+'px';
  if(ph){ph.style.left=(HEAD_W+7)+'px';ph.style.right='7px';ph.classList.toggle('docked',dock);}
  if(kn){kn.style.left=(HEAD_W+1)+'px';kn.style.right='0px';kn.classList.toggle('docked',dock);kn.title=dock?'Playhead is off-screen — click to center':'';}
  $('#tcCur').textContent=fmtTC(P.t);const tc=$('#tlTc');if(tc)tc.textContent=fmtTC(P.t);}
function autoScroll(){const x=ORG()+P.t*TL.pps,vl=tlScroll.scrollLeft,vw=tlScroll.clientWidth;if(x>vl+vw-60)tlScroll.scrollLeft=x-HEAD_W-80;else if(x<vl+HEAD_W)tlScroll.scrollLeft=Math.max(0,x-HEAD_W-80);}
// scrolling the playhead out of view pushes it along with the edge it hits (changes the actual time)
tlScroll.addEventListener('scroll',()=>{if(!P.exporting&&!(performance.now()<(TL.noPush||0))){const sl=tlScroll.scrollLeft,vw=tlScroll.clientWidth,lo=sl+HEAD_W+8,hi=sl+vw-8,ax=ORG()+P.t*TL.pps;
    // pushed to the frame just past the edge (left: down, right: up), so it sits on the edge instead of jittering a part-frame in
    if(hi>lo&&(ax<lo||ax>hi)){const f=((ax<lo?lo:hi)-ORG())/TL.pps*S.fps;seek(Math.max(0,(ax<lo?Math.floor(f+1e-6):Math.ceil(f-1e-6))/S.fps),true);}}
  renderTicks();updatePlayheadUI();stripScanSoon();
  if(tlScroll.scrollLeft+tlScroll.clientWidth>tlScroll.scrollWidth-300){TL.extent=TL.total+2*tlScroll.clientWidth/TL.pps;renderTimeline();}});
function centerPlayhead(smooth=true){tlScroll.scrollTo({left:ORG()+P.t*TL.pps-HEAD_W-(tlScroll.clientWidth-HEAD_W)/2,behavior:smooth?'smooth':'auto'});}
function timeAtClientX(x){const r=tlContent.getBoundingClientRect();return Math.max(0,fq((x-r.left-ORG())/TL.pps));}
function snapCands(self,ph=true){const ex=Array.isArray(self)?self:[self],a=ph?[0,P.t]:[0];for(const o of S.clips)if(!ex.includes(o))a.push(o.start,o.start+o.dur);return a;}
function snapPoint(v,self,ph=true){const thr=9/TL.pps;let best=thr,out=v;TL.snapAt=null;for(const c of snapCands(self,ph)){const d=Math.abs(v-c);if(d<best){best=d;out=c;TL.snapAt=c;}}return out;}
function snapMove(ns,dur,self){const thr=9/TL.pps;let best=thr,out=ns;TL.snapAt=null;for(const c of snapCands(self)){let d=Math.abs(ns-c);if(d<best){best=d;out=c;TL.snapAt=c;}d=Math.abs(ns+dur-c);if(d<best){best=d;out=c-dur;TL.snapAt=c;}}return Math.max(0,out);}
// shows/moves/removes the snap guide without a full timeline re-render
function setSnapLine(at){TL.snapAt=at;let el=tlContent.querySelector('.snap-line');if(at==null){if(el)el.remove();return;}
  if(!el){el=document.createElement('div');el.className='snap-line';tlContent.append(el);}el.style.left=(ORG()+at*TL.pps)+'px';}
// scrubbing snaps the playhead to clip edges (and 0) when snap is on; hold Alt to scrub freely
function scrubFrom(e){if(P.playing)pause();const f=ev=>{let t=timeAtClientX(ev.clientX);if(TL.snap&&!ev.altKey)t=snapPoint(t,null,false);else TL.snapAt=null;setSnapLine(TL.snapAt);seek(t);};f(e);
  const up=()=>{window.removeEventListener('pointermove',f);window.removeEventListener('pointerup',up);setSnapLine(null);};window.addEventListener('pointermove',f);window.addEventListener('pointerup',up);}
/* empty lane: drag draws a selection box (shift adds to the selection), a plain click moves the playhead there */
const elItem=el=>el.classList.contains('clip')?{k:'clip',id:el.dataset.clip}:el.classList.contains('fx-pill')?{k:'fx',id:el.dataset.clip,fx:el.dataset.fx}:{k:'trans',id:el.dataset.owner,side:el.dataset.side};
function laneDown(e){const x0=e.clientX,y0=e.clientY,base=e.shiftKey?selItems():[];let box=null,hits=[];
  const mv=ev=>{if(!box){if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<4)return;box=h('div',{class:'marquee'});}
    if(!box.isConnected)tlContent.append(box);
    const r=tlContent.getBoundingClientRect(),l=Math.min(x0,ev.clientX),rt=Math.max(x0,ev.clientX),tp=Math.min(y0,ev.clientY),bt=Math.max(y0,ev.clientY);
    Object.assign(box.style,{left:(l-r.left)+'px',top:(tp-r.top)+'px',width:(rt-l)+'px',height:(bt-tp)+'px'});
    const els=[...tlContent.querySelectorAll('.clip,.fx-pill,.tz')],inBox=el=>{const b=el.getBoundingClientRect();return b.right>l&&b.left<rt&&b.bottom>tp&&b.top<bt;};
    hits=els.filter(inBox).map(elItem);const on=new Set([...base,...hits].map(itemKey));els.forEach(el=>el.classList.toggle('sel',on.has(itemKey(elItem(el)))));};
  const up=ev=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);
    if(box){box.remove();setSel([...base,...hits]);return;}
    if(P.playing)pause();select(null);let t=timeAtClientX(ev.clientX);if(TL.snap&&!ev.altKey)t=snapPoint(t,null,false);TL.snapAt=null;seek(t);};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);}
function clampInner(c){c.dur=Math.max(.1,c.dur);const fit=e=>{e.off=clamp(e.off,0,Math.max(0,c.dur-.1));e.dur=clamp(e.dur,.1,c.dur-e.off);};c.fx.forEach(fit);
  if(c.text&&c.text.wd)for(const i in c.text.wd)(c.text.wd[i].fx||[]).forEach(fit);}// a word's own effects stay inside the clip too
// drag a word tick: that word's start moves, between its neighbours
function wtickDrag(e,el){const c=clipById(el.closest('.clip').dataset.clip),i=+el.dataset.wi;if(!c||!c.text.hl)return;const n=textWords(c.text.content).length,x0=e.clientX;let moved=false,T0=null;
  const mv=ev=>{if(!moved){if(Math.abs(ev.clientX-x0)<2)return;checkpoint();moved=true;T0=wordTimes(c,n);c.text.hl.times=T0.slice();}
    const lo=(T0[i-1]??0)+.03,hi=(i+1<n?T0[i+1]:c.dur)-.03;let t=T0[i]+(ev.clientX-x0)/TL.pps;TL.snapAt=null;
    // snaps to the playhead (within 8 px; Alt or Snap off: free)
    const pt=P.t-c.start;if(TL.snap&&!ev.altKey&&Math.abs(t-pt)*TL.pps<8&&pt>=lo&&pt<=hi){t=pt;TL.snapAt=P.t;}
    c.text.hl.times[i]=clamp(t,lo,Math.max(lo,hi));dirty=true;renderTimeline();syncInspector();};
  const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);TL.snapAt=null;if(moved){buildInspector();renderTimeline();}else{seek(c.start+wordTimes(c,n)[i]+1e-3);}};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);}
function startDrag(e,d){d.x0=e.clientX;d.y0=e.clientY;d.moved=false;
  if(['move','trimL','trimR'].includes(d.mode))d.tsnap=S.clips.map(c=>[c,c.tIn&&{...c.tIn},c.tOut&&{...c.tOut}]);const mv=ev=>dragMove(ev,d);
  const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);TL.snapAt=null;if(d.moved){clampInner(d.c);buildInspector();}else if(d.keepSel){}else if(d.group||d.fxGroup){select(d.fxGroup?{k:'fx',id:d.c.id,fx:d.fx.id}:{k:'clip',id:d.c.id});return;}renderTimeline();};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);}
function dragMove(e,d){
  if(!d.moved){if(Math.hypot(e.clientX-d.x0,e.clientY-d.y0)<3)return;checkpoint();d.moved=true;}
  const dt=(e.clientX-d.x0)/TL.pps,c=d.c,sn=TL.snap&&!e.altKey,fx=d.fx;TL.snapAt=null;
  switch(d.mode){
    case 'move':{let ns=Math.max(0,d.start0+dt);if(sn)ns=snapMove(ns,c.dur,d.group?[c,...d.group.map(g=>g.o)]:d.lp?[c,d.lp]:c);ns=Math.max(0,fq(ns));
      /* a multi-selection moves together: the same time offset, and up or down the same number of tracks of the grabbed clip's kind
         (video clips through the video tracks, audio through the audio ones; clips of the other kind stay on their tracks). Never off the
         top or bottom track, before 0 or into another clip: if the tracks under the pointer are taken it stays on the last ones that fit. */
      if(d.group){const grp=[{o:c,s0:d.start0},...d.group],kind=c.type==='audio'?'audio':'video',KT=S.tracks.filter(t=>trackKind(t)===kind),ki=id=>KT.findIndex(t=>t.id===id);
        if(!d.tr0){d.tr0=new Map(grp.map(g=>[g.o,g.o.track]));d.sh=0;}
        const mvs=grp.filter(g=>(g.o.type==='audio'?'audio':'video')===kind&&ki(d.tr0.get(g.o))>=0);
        // the track of that kind level with the pointer (by height only; above the first one counts as the top one, below the last as the bottom one)
        const LR=KT.map(t=>{const l=document.querySelector(`.lane[data-track="${t.id}"]`);return l&&l.getBoundingClientRect();});
        let li=LR.findIndex(r=>r&&e.clientY>=r.top&&e.clientY<r.bottom);if(li<0&&LR[0]&&e.clientY<LR[0].top)li=0;if(li<0&&LR.at(-1)&&e.clientY>=LR.at(-1).bottom)li=KT.length-1;
        let sh=d.sh;if(li>=0&&ki(d.tr0.get(c))>=0)sh=li-ki(d.tr0.get(c));
        if(mvs.length)sh=clamp(sh,-Math.min(...mvs.map(g=>ki(d.tr0.get(g.o)))),KT.length-1-Math.max(...mvs.map(g=>ki(d.tr0.get(g.o)))));else sh=0;
        const place=k=>{for(const g of grp)g.o.track=d.tr0.get(g.o);for(const g of mvs)g.o.track=KT[ki(d.tr0.get(g.o))+k].id;},want=Math.max(ns-d.start0,-d.minS);
        let dl=null;for(const k of [...new Set([sh,d.sh,0])]){place(k);dl=freeDelta(grp,want,-d.minS);if(dl!=null){d.sh=k;break;}}
        if(dl!=null)for(const g of grp)g.o.start=Math.max(0,g.s0+dl);else place(d.sh);break;}
      const lane=document.elementsFromPoint(e.clientX,e.clientY).find(x=>x.classList&&x.classList.contains('lane'));
      // only onto a track of the clip's kind: video/image/text clips stay off audio tracks (and audio off video tracks)
      const tk0=c.track,lt=lane&&S.tracks.find(t=>t.id===lane.dataset.track);if(lt&&lt.id!==c.track&&trackKind(lt)===(c.type==='audio'?'audio':'video'))c.track=lt.id;
      const lp=d.lp,off=lp?d.lp0-d.start0:0,gl=()=>lp?[{o:c,s0:0},{o:lp,s0:off}]:[{o:c,s0:0}],mn=lp?Math.max(0,-off):0;
      let st=freeDelta(gl(),ns,mn);if(st==null){c.track=tk0;st=freeDelta(gl(),ns,mn);}if(st!=null){c.start=st;if(lp)lp.start=st+off;}break;}
    case 'trimL':{const media=isMedia(c),sp=c.speed||1,sd=media&&SOURCES[c.src]?SOURCES[c.src].duration:Infinity,end0=d.start0+d.dur0,span=d.dur0*d.sp0;
      const prevEnd=Math.max(0,...S.clips.filter(o=>o!==c&&o!==d.lp&&(o.track===c.track||(d.lp&&o.track===d.lp.track))&&o.start<d.start0-1e-3).map(o=>o.start+o.dur));let ns=d.start0+dt;if(sn)ns=snapPoint(ns,c);ns=fq(ns);
      // speed-by-time: same content, the new length sets the speed (10%–800%)
      if(media&&TL.speedClip===c.id){ns=clamp(ns,Math.max(prevEnd,end0-span/.1),end0-span/8);c.start=ns;c.dur=end0-ns;c.speed=span/c.dur;scaleKfs(c,d.kf0,d.dur0);break;}
      const lo=media?srcLo(c):0,srcMin=media?(c.rev?d.start0-(sd-d.in0-d.dur0*sp)/sp:d.start0-(d.in0-lo)/sp):0;
      ns=clamp(ns,Math.max(prevEnd,srcMin),end0-.1);const delta=ns-d.start0;c.start=ns;if(media&&!c.rev)c.in=Math.max(lo,d.in0+delta*sp);c.dur=d.dur0-delta;scaleKfs(c,d.kf0,d.dur0);break;}
    case 'trimR':{const media=isMedia(c),sp=c.speed||1,lim=nextStartAfterL(c);let ne=d.start0+d.dur0+dt;if(sn)ne=snapPoint(ne,c);ne=Math.min(fq(ne),lim);
      if(media&&TL.speedClip===c.id){const span=d.dur0*d.sp0;c.dur=Math.min(Math.max(ne-c.start,span/8),span/.1,lim-c.start);c.speed=span/c.dur;scaleKfs(c,d.kf0,d.dur0);break;}
      const sd=media&&SOURCES[c.src]?SOURCES[c.src].duration:Infinity,lo=media?srcLo(c):0,max=media?(c.rev?d.dur0+(d.in0-lo)/sp:(sd-d.in0)/sp):3600;
      c.dur=clamp(ne-c.start,.1,Math.max(.1,max));if(media&&c.rev)c.in=Math.max(lo,d.in0-(c.dur-d.dur0)*sp);scaleKfs(c,d.kf0,d.dur0);break;}
    case 'fxMove':fx.off=clamp(fq(d.off0+dt),0,Math.max(0,c.dur-fx.dur));if(d.fxGroup)for(const g of d.fxGroup)g.fx.off=clamp(fq(g.off0+dt),0,Math.max(0,g.c.dur-g.fx.dur));break;
    case 'fxL':{const no=clamp(fq(d.off0+dt),0,d.off0+d.dur0-.1);fx.dur=d.dur0-(no-d.off0);fx.off=no;break;}
    case 'fxR':fx.dur=clamp(fq(d.dur0+dt),.1,c.dur-fx.off);break;
    case 'fade':{const other=fadeDurs(c)[d.side==='in'?1:0];let nd=clamp(fq(d.dur0+(d.side==='in'?dt:-dt)),0,Math.max(0,c.dur-other));if(nd*TL.pps<4)nd=0;
      if(nd>0)c[d.key]={dur:nd,k:c[d.key]?c[d.key].k:0};else c[d.key]=null;break;}
    case 'fadeCurve':{const f=c[d.key];if(f)f.k=kFromMid(d.v0-(e.clientY-d.y0)/d.h);break;}
    case 'transDur':{const t=c[d.key];if(t)t.dur=clamp(fq(d.dur0+d.sign*dt*(alignOf(t,d.key==='tIn'&&isJunction(c,'in'))==='center'?2:1)),.1,Math.max(.1,d.max));break;}}
  if(d.lp&&(d.mode==='trimL'||d.mode==='trimR'))syncLink(c);
  if(d.tsnap){for(const [x,i,o2] of d.tsnap){x.tIn=i&&{...i};x.tOut=o2&&{...o2};}normalizeCuts();}
  dirty=true;renderTimeline();syncInspector();
}
tlContent.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;const t=e.target;
  if(t.closest('.track-head')||t.closest('.add-track-row'))return;
  if(t.closest('.ph-knob.docked')){e.preventDefault();centerPlayhead();return;}
  if(t.closest('.ruler')||t.classList.contains('ruler-row')){e.preventDefault();scrubFrom(e);return;}
  const kf=t.closest('.kf');if(kf){if(P.playing)pause();seek(+kf.dataset.t,true);return;}
  const wtk=t.closest('.wtick');if(wtk){e.preventDefault();e.stopPropagation();wtickDrag(e,wtk);return;}
  const ra=t.closest('.ra-bar');if(ra){if(t.dataset.ra)startRA(e,t.dataset.ra);else e.preventDefault();return;}
  const pill=t.closest('.fx-pill');
  if(pill){const c=clipById(pill.dataset.clip),fx=c&&c.fx.find(f=>f.id===pill.dataset.fx);if(!fx)return;
    const it={k:'fx',id:c.id,fx:fx.id};if(e.shiftKey||e.metaKey||e.ctrlKey){toggleSel(it);return;}
    if(isGrp(fx)){select(it);return;}// one effect across clips: it follows them, so there's nothing to drag
    const mode=t.matches('.h.l')?'fxL':t.matches('.h.r')?'fxR':'fxMove',items=selItems(),inGrp=mode==='fxMove'&&items.length>1&&isSel(it);
    if(!inGrp)select(it);
    const fxGroup=inGrp?items.filter(i=>i.k==='fx'&&i.fx!==fx.id).map(i=>{const oc=clipById(i.id),of=oc.fx.find(f=>f.id===i.fx);return {c:oc,fx:of,off0:of.off};}):null;
    startDrag(e,{mode,c,fx,off0:fx.off,dur0:fx.dur,fxGroup});return;}
  const fdt=t.closest('.fdot');if(fdt){e.preventDefault();const c=clipById(fdt.dataset.clip);if(!c)return;const side=fdt.dataset.fade,key=side==='in'?'fadeIn':'fadeOut';
    if(!(SEL&&SEL.k==='clip'&&SEL.id===c.id&&!SEL.ids))select({k:'clip',id:c.id});
    if(fdt.dataset.mid){const now=performance.now(),lm=TL.lastMid;TL.lastMid={id:c.id+key,t:now};
      if(lm&&lm.id===c.id+key&&now-lm.t<400&&c[key]){TL.lastMid=null;checkpoint();c[key].k=0;renderTimeline();dirty=true;return;}// double-click: straight again
      startDrag(e,{mode:'fadeCurve',c,key,v0:fadeF(.5,c[key]?c[key].k:0),h:CLIP_H-3});return;}
    startDrag(e,{mode:'fade',c,key,side,dur0:fadeDurs(c)[side==='in'?0:1]});return;}
  const slot=t.closest('.tslot');if(slot){e.preventDefault();const c=clipById(slot.dataset.owner);if(c)pickTrans(c,slot.dataset.side);return;}
  const tz=t.closest('.tz');if(tz){const c=clipById(tz.dataset.owner),side=tz.dataset.side,key=side==='in'?'tIn':'tOut';if(!c||!c[key])return;if(e.shiftKey||e.metaKey||e.ctrlKey){toggleSel({k:'trans',id:c.id,side});return;}select({k:'trans',id:c.id,side});
    const r=tz.getBoundingClientRect();startDrag(e,{mode:'transDur',c,key,dur0:c[key].dur,sign:e.clientX>r.left+r.width/2?1:-1,max:isXf(c[key])?xfMax(c):transMax(c,side)});return;}
  const clipEl=t.closest('.clip');
  if(clipEl){const c=clipById(clipEl.dataset.clip);if(!c)return;
    if(e.shiftKey||e.metaKey||e.ctrlKey){toggleSel({k:'clip',id:c.id});return;}
    const trim=t.closest('.trim'),ids=selIds(),grp=!trim&&ids.length>1&&ids.includes(c.id);
    const mg=!trim&&mergeOf(c);
    if(mg){const set=new Set(mg.map(o=>o.id)),its=selItems(),inside=its.length>0&&its.every(i=>i.k==='clip'&&set.has(i.id)),whole=inside&&its.length===mg.length,others=mg.filter(o=>o!==c);
      if(!inside){setSelIds(mg.map(o=>o.id));mgDrag(e,c,others,true);return;}// first click: the whole merge
      if(whole){mgDrag(e,c,others,false);return;}// clicked again (no drag): just this part
      if(!(SEL&&SEL.k==='clip'&&SEL.id===c.id&&!SEL.ids))select({k:'clip',id:c.id});
      if(others.some(o=>o.track===c.track)){mgDrag(e,c,others,true);return;}}// side by side: still drags as one clip
    if(!grp&&!mg&&!(SEL&&SEL.k==='clip'&&SEL.id===c.id&&!SEL.ids))select({k:'clip',id:c.id});
    if(trim)startDrag(e,{mode:trim.dataset.trim==='l'?'trimL':'trimR',c,start0:c.start,dur0:c.dur,in0:c.in,sp0:c.speed||1,kf0:JSON.parse(JSON.stringify(c.kf)),lp:linkOf(c)});
    else if(grp){const group=withLinked(ids).filter(id=>id!==c.id).map(id=>{const o=clipById(id);return {o,s0:o.start};});startDrag(e,{mode:'move',c,start0:c.start,group,minS:Math.min(c.start,...group.map(g=>g.s0))});}
    else{const lp=linkOf(c);startDrag(e,{mode:'move',c,start0:c.start,lp,lp0:lp?lp.start:0});}return;}
  if(t.closest('.lane')||t.classList.contains('track-row'))laneDown(e);
});
tlContent.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b)return;const act=b.dataset.act,tr=S.tracks.find(x=>x.id===b.dataset.track);
  if(act==='hide'){checkpoint();tr.hidden=!tr.hidden;}else if(act==='mute'){checkpoint();tr.muted=!tr.muted;}
  else if(act==='deltrack'){if(S.tracks.length<=1){toast('Keep at least one track');return;}const n=S.clips.filter(c=>c.track===tr.id).length;if(n&&!confirm(`Delete “${tr.name}” and its ${n} clip${n>1?'s':''}?`))return;checkpoint();S.clips=S.clips.filter(c=>c.track!==tr.id);S.tracks=S.tracks.filter(x=>x!==tr);if(SEL&&!clipById(SEL.id))SEL=null;buildInspector();}
  else if(act==='addtrack')addTrack(b.dataset.kind);
  renderTimeline();dirty=true;});
tlContent.addEventListener('change',e=>{if(e.target.dataset.act==='rename'){const tr=S.tracks.find(x=>x.id===e.target.dataset.track);if(tr){checkpoint();tr.name=e.target.value||tr.name;renderTimeline();}}});
tlContent.addEventListener('keydown',e=>{if(e.target.dataset.act==='rename'&&e.key==='Enter')e.target.blur();});
/* drag a track's header up or down to reorder the tracks (higher tracks draw on top). The name stays editable: a drag only
   starts once the pointer has moved a few pixels */
tlContent.addEventListener('pointerdown',e=>{if(e.button!==0)return;const head=e.target.closest('.track-head');if(!head||e.target.closest('button'))return;
  const row=head.parentElement,rows=[...tlContent.querySelectorAll(".track-row")],from=rows.indexOf(row),y0=e.clientY;if(from<0||rows.length<2)return;
  let on=false,to=from,line=null;
  const mv=ev=>{const dy=ev.clientY-y0;
    if(!on){if(Math.abs(dy)<5)return;on=true;const a=document.activeElement;if(a&&a.classList.contains('th-name'))a.blur();getSelection().removeAllRanges();
      row.classList.add('tr-drag');document.body.classList.add('tr-dragging');line=h('div',{class:'tr-drop'});tlContent.append(line);}
    ev.preventDefault();row.style.transform=`translateY(${dy}px)`;
    const others=rows.filter(r=>r!==row),top0=tlContent.getBoundingClientRect().top;to=others.filter(r=>{const b=r.getBoundingClientRect();return ev.clientY>b.top+b.height/2;}).length;
    const ref=others[to],b=ref?ref.getBoundingClientRect():others[others.length-1].getBoundingClientRect();line.style.top=((ref?b.top:b.bottom)-top0)+'px';};
  const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(!on)return;
    row.classList.remove('tr-drag');row.style.transform='';document.body.classList.remove('tr-dragging');line.remove();
    if(to!==from){checkpoint();const [tr]=S.tracks.splice(from,1);S.tracks.splice(to,0,tr);dirty=true;toast(`“${tr.name}” moved`);}renderTimeline();};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);});
function addTrack(kind='video'){checkpoint();const n=S.tracks.filter(t=>trackKind(t)===kind).length+1;const name=kind==='text'?'Text '+n:kind==='audio'?'Audio '+n:'Video '+n;
  const t={id:uid('t'),name,hidden:false,muted:false};if(kind==='audio')S.tracks.push(t);else S.tracks.unshift(t);renderTimeline();}
// over the track names (and the corner / add-track buttons) the wheel scrolls the tracks up and down; over the lanes it zooms
tlScroll.addEventListener('wheel',e=>{if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||e.target.closest('.track-head,.corner,.ath'))return;e.preventDefault();const r=tlScroll.getBoundingClientRect();setZoom(TL.pps*Math.exp(-e.deltaY*.0025),e.clientX-r.left);},{passive:false});
const ZMIN=.02,zmax=()=>Math.max(600,S.fps*120);
// zoom keeps the playhead fixed on screen when it's visible, otherwise the mouse position (or the view centre)
function setZoom(p,mouseX){const vw=tlScroll.clientWidth,phX=ORG()+P.t*TL.pps-tlScroll.scrollLeft;
  const cx=(phX>=HEAD_W&&phX<=vw)?phX:mouseX!=null?mouseX:HEAD_W+(vw-HEAD_W)/2,t=(cx+tlScroll.scrollLeft-ORG())/TL.pps;
  TL.pps=clamp(p,ZMIN,zmax());renderTimeline();tlScroll.scrollLeft=ORG()+t*TL.pps-cx;renderTicks();}
function restoreScroll([tl,y]){const x=LP+tl*TL.pps;TL.extent=Math.max(TL.extent||0,(x+tlScroll.clientWidth)/TL.pps+5);renderTimeline();
  TL.noPush=performance.now()+400;tlScroll.scrollLeft=x;tlScroll.scrollTop=y||0;renderTicks();updatePlayheadUI();}
function fitZoom(){const end=projectEnd()||20;setZoom((tlScroll.clientWidth-HEAD_W-40)/end);tlScroll.scrollLeft=LP-16;}
/* timeline height: a share of the window height (37.5% by default), kept per project once you drag the grip */
const TL_DEFAULT=.375;let TL_FRAC=TL_DEFAULT;
function applyTlH(){document.body.style.setProperty('--tlH',Math.round(clamp(TL_FRAC*innerHeight,170,innerHeight*.7))+'px');}
window.addEventListener('resize',applyTlH);applyTlH();
(()=>{const g=$('#tlGrip');g.addEventListener('pointerdown',e=>{e.preventDefault();g.classList.add('drag');const y0=e.clientY,h0=$('#timeline').getBoundingClientRect().height;
  const mv=ev=>{TL_FRAC=clamp(h0-(ev.clientY-y0),170,innerHeight*.7)/innerHeight;applyTlH();};const up=()=>{g.classList.remove('drag');window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);renderTimeline();};
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);});})();
