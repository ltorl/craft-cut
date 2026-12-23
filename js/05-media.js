'use strict';
/* =====================================================================
   MEDIA
   ===================================================================== */
let AC=null,REC_DEST=null;
function ensureAudio(){try{if(!AC){AC=new (window.AudioContext||window.webkitAudioContext)();REC_DEST=AC.createMediaStreamDestination();pshLoad(AC).catch(()=>{});}if(AC.state==='suspended')AC.resume();}catch(e){}}
function getMedia(c){
  {const tw=mtTwin(c);if(tw)return getMedia(tw);}
  let m=MEDIA[c.id];if(m)return m;const src=SOURCES[c.src];if(!src||src.kind==='image')return null;
  const el=document.createElement(src.kind==='audio'?'audio':'video');el.preload='auto';el.playsInline=true;el.src=src.url;
  // keep the frame the moment a seek lands: reverse playback starts the next seek before the screen redraws
  el.addEventListener('seeked',()=>{cacheFrame(el);dirty=true;});el.addEventListener('loadeddata',()=>{cacheFrame(el);dirty=true;});
  m={el,gain:null};ensureAudio();
  if(AC){try{const n=AC.createMediaElementSource(el),gn=AC.createGain();n.connect(gn);gn.connect(AC.destination);gn.connect(REC_DEST);m.gain=gn;m.src=n;}catch(e){}}
  MEDIA[c.id]=m;return m;
}
function once(el,ev,ms=6000){return new Promise(res=>{let done=false;const f=()=>{if(done)return;done=true;el.removeEventListener(ev,f);res(true);};el.addEventListener(ev,f);setTimeout(()=>{if(!done){done=true;el.removeEventListener(ev,f);res(false);}},ms);});}
function makeThumb(el,w,h){const c=document.createElement('canvas');c.width=160;c.height=90;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,160,90);const s=Math.max(160/w,90/h);g.drawImage(el,(160-w*s)/2,(90-h*s)/2,w*s,h*s);return c.toDataURL('image/jpeg',.72);}
async function loadSource(file,id){
  const kind=file.type.startsWith('video')?'video':file.type.startsWith('image')?'image':file.type.startsWith('audio')?'audio':null;if(!kind)return null;
  const src={id:id||uid('s'),kind,name:file.name.replace(/\.[^.]+$/,''),url:URL.createObjectURL(file)};
  if(kind==='image'){const img=new Image();img.src=src.url;try{await img.decode();}catch(e){return null;}src.el=img;src.w=img.naturalWidth;src.h=img.naturalHeight;src.duration=Infinity;src.thumb=makeThumb(img,src.w,src.h);}
  else{const v=document.createElement(kind==='audio'?'audio':'video');v.preload='auto';v.muted=true;v.src=src.url;
    if(!await once(v,'loadedmetadata'))return null;let d=v.duration;
    if(!isFinite(d)){v.currentTime=1e7;await once(v,'seeked',4000);d=v.duration;if(!isFinite(d))d=v.currentTime||10;v.currentTime=0;}
    src.duration=d;
    if(kind==='video'){let ha=true;try{if(v.captureStream){const ms=v.captureStream();ha=ms.getAudioTracks().length>0;ms.getTracks().forEach(t=>t.stop());}}catch(e){}src.hasAudio=ha;}// unknown → assume it has sound
    if(kind==='video'){src.w=v.videoWidth;src.h=v.videoHeight;v.currentTime=Math.min(d*.2,1.5);await once(v,'seeked',4000);try{src.thumb=makeThumb(v,src.w,src.h);}catch(e){}}}
  SOURCES[src.id]=src;return src;
}
let fpsAuto=false;
function detectFps(url){return new Promise(res=>{const v=document.createElement('video');v.muted=true;v.playsInline=true;v.src=url;
  if(!v.requestVideoFrameCallback){res(null);return;}const ds=[];let last=null,done=false;
  const fin=()=>{if(done)return;done=true;v.pause();v.removeAttribute('src');v.load();if(ds.length<4){res(null);return;}ds.sort((a,b)=>a-b);res(1/ds[ds.length>>1]);};
  const cb=(now,m)=>{if(last&&m.presentedFrames-last.presentedFrames===1&&m.mediaTime>last.mediaTime)ds.push(m.mediaTime-last.mediaTime);last=m;if(ds.length>=24)fin();else v.requestVideoFrameCallback(cb);};
  v.requestVideoFrameCallback(cb);v.play().catch(()=>fin());setTimeout(fin,3000);});}
function snapFps(f){const std=[23.976,24,25,29.97,30,48,50,59.94,60,120];const b=std.reduce((a,x)=>Math.abs(x-f)<Math.abs(a-f)?x:a);return Math.abs(b-f)/b<.06?Math.round(b):Math.round(f);}
async function importFiles(files,trackId,at){
  const list=[...files].filter(f=>/^(video|image|audio)\//.test(f.type));if(!list.length){toast('Unsupported file type — try video, image or audio');return;}
  ensureAudio();toast(`Importing ${list.length} file${list.length>1?'s':''}…`);
  const wasEmpty=!S.clips.length,place=trackId!=null;/* importing only fills Media; dropping files on a track also places them */if(place)checkpoint();let first=null,cursor=at,added=0;
  for(const f of list){const src=await loadSource(f);if(!src){toast('Could not read '+f.name);continue;}BIN.push(src.id);added++;storeMedia(src,f,false);
    if(!fpsAuto&&src.kind==='video'){fpsAuto=true;detectFps(src.url).then(f=>{if(!f)return;const n=clamp(snapFps(f),1,120);if(n!==S.fps){S.fps=n;setZoom(TL.pps);}toast(`Frame rate set to ${n} fps to match “${src.name}”`);});}if(!place)continue;
    if(wasEmpty&&!first)matchCanvasTo(src);
    const tr=trackId||defaultTrack(src.kind),start=cursor!=null?cursor:trackEnd(tr);
    const c=newClip(src.kind,{track:tr,start,dur:src.kind==='image'?4:src.duration,src:src.id,name:src.name});ensureFree(c);S.clips.push(c);addLinkedAudio(c);if(cursor!=null)cursor+=c.dur;first=first||c;}
  renderBin();if(first){SEL={k:'clip',id:first.id};}refreshAll();
  if(!place&&added)toast(`Added ${added} to Media — click or drag onto the timeline`);
}
/* the first clip placed on an empty timeline sets a portrait canvas when the media is portrait */
function matchCanvasTo(src){if(src.w&&src.h&&src.h>src.w*1.1&&S.w>S.h){S.w=1080;S.h=1920;toast('Canvas switched to 9:16 to match your media');}}
function placeSource(id,track,time){const src=SOURCES[id];if(!src)return;checkpoint();if(!S.clips.length)matchCanvasTo(src);const tr=track||defaultTrack(src.kind);
  const lo=src.lo||0,c=newClip(src.kind,{track:tr,start:time!=null?time:trackEnd(tr),dur:src.kind==='image'?4:src.duration-lo,in:lo,src:src.id,name:src.name});ensureFree(c);S.clips.push(c);addLinkedAudio(c);SEL={k:'clip',id:c.id};refreshAll();}

const SEEK_PAD=.001;
/* the playhead exactly on a clip's end (snapped there) shows the clip's last frame, unless something on its own track starts
   there: a clip covers start … end, and its end counts too when nothing follows on in its track. A Cutout shape held like this
   still cuts (cuttersFor / applyCut use the same rule). ltShown: the clip time to show (at the end, the middle of its last
   frame, so a video lands on its last picture). */
const END_EPS=1e-4;
function atClipEnd(c,t){return Math.abs(t-(c.start+c.dur))<END_EPS&&!S.clips.some(o=>o!==c&&o.track===c.track&&t>=o.start-END_EPS&&t<o.start+o.dur);}
const shownAt=(c,t)=>t>=c.start&&(t<c.start+c.dur||atClipEnd(c,t));
const ltShown=(c,t)=>Math.min(t-c.start,Math.max(0,c.dur-.5/(S.fps||30)));
function syncMedia(t,playing){
  const want=new Map(),holds=new Map();
  for(const tr of S.tracks)for(const z of transLayout(tr.id)){if(z.d<=.04||t<z.s||t>=z.e)continue;for(const c of [z.A,z.B])if(c&&c.type==='video'&&!(t>=c.start&&t<c.start+c.dur))holds.set(c.id,srcTime(c,Math.min(clipLt(c,t),Math.max(0,c.dur-.05))));}
  for(const c of S.clips){if(!isMedia(c)||mtTwin(c))continue;const tr=S.tracks.find(x=>x.id===c.track);const audible=tr&&!tr.muted&&!(tr.hidden&&c.type==='video');
    // reversed clips can't play backwards natively: they're held paused and stepped frame by frame (and are silent)
    const xf=xfAt(c,t),base=audible&&!(playing&&c.rev)&&!(c.type==='video'&&c.noAud)?c.volume/100:0;
    if(t>=c.start&&t<c.start+c.dur)want.set(c.id,{c,time:srcTime(c,t-c.start),play:playing&&!c.rev,vol:base*(xf?xf.g:1)*fadeMul(c,t-c.start),rate:c.speed||1});
    else if(xf&&xf.ext)want.set(c.id,{c,time:xf.time,play:playing,vol:base*xf.g,rate:c.speed||1});// playing on past its edge inside a crossfade
    else if(c.type==='video'&&!playing&&atClipEnd(c,t))want.set(c.id,{c,time:srcTime(c,ltShown(c,t)),play:false,vol:0});// paused on its end: its last frame
    else if(holds.has(c.id))want.set(c.id,{c,time:holds.get(c.id),play:false,vol:0});
    else if(c.start>t&&c.start-t<1.2)want.set(c.id,{c,time:srcTime(c,0),play:false,vol:0,pre:true});}
  for(const [id,w] of want){const m=getMedia(w.c);if(!m)continue;const el=m.el;
    if(m.gain)m.gain.gain.value=w.vol;else el.volume=clamp(w.vol,0,1);
    if(m.afx||w.c.fx.some(isAfx))afxSync(m,w.c,w.time!=null&&t>=w.c.start&&t<w.c.start+w.c.dur?t-w.c.start:-1);
    // seek a hair (1 ms) past the wanted time: asking for a frame's exact start can round down in the decoder and show the frame before it
    const tt=Math.min(w.time+SEEK_PAD,(el.duration||Infinity)-SEEK_PAD);
    if(w.play){const r=clamp(w.rate||1,.0625,16);if(el.playbackRate!==r)el.playbackRate=r;if(el.paused){if(Math.abs(el.currentTime-tt)>.5/S.fps)el.currentTime=tt;el.play().catch(()=>{});}else if(Math.abs(el.currentTime-tt)>.3)el.currentTime=tt;}
    // paused: any difference re-seeks (a fixed threshold would skip single-frame steps at high frame rates)
    else{if(!el.paused)el.pause();if(!el.seeking&&Math.abs(el.currentTime-tt)>SEEK_PAD/2&&!(w.pre&&el.readyState>=2&&Math.abs(el.currentTime-tt)<.1))el.currentTime=tt;}}
  for(const id in MEDIA){if(!want.has(id)){const el=MEDIA[id].el;if(!el.paused)el.pause();}}
}
