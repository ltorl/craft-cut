'use strict';
/* =====================================================================
   AUTO TRANSCRIBE — right-click an audio clip (or a video that carries its own sound) → captions as text clips.
   Speech recognition runs entirely in this browser with OpenAI's Whisper (via transformers.js, in a background worker);
   the model is downloaded once and cached. Word-level timestamps are grouped into short, readable captions.
   ===================================================================== */
const TR_LIB='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const TR_SR=16000;
// sizes are the download for each setup (MB)
const TR_MODELS={
  best:{name:'Most accurate',model:'onnx-community/whisper-large-v3-turbo_timestamped',gpuOnly:true,
    gpu:f16=>f16?{dtype:{encoder_model:'fp16',decoder_model_merged:'q4'},mb:1610}:{dtype:{encoder_model:'q4',decoder_model_merged:'q4'},mb:760}},
  good:{name:'Accurate',model:'onnx-community/whisper-small_timestamped',
    gpu:f16=>f16?{dtype:{encoder_model:'fp16',decoder_model_merged:'q4'},mb:410}:{dtype:{encoder_model:'fp32',decoder_model_merged:'q4'},mb:586},
    cpu:{dtype:{encoder_model:'fp32',decoder_model_merged:'q8'},mb:510}},
  quick:{name:'Quick',model:'onnx-community/whisper-base_timestamped',
    gpu:()=>({dtype:{encoder_model:'fp32',decoder_model_merged:'q4'},mb:206}),
    cpu:{dtype:{encoder_model:'fp32',decoder_model_merged:'q8'},mb:136}}};
const TR_LANGS=[['','Detect automatically'],['en','English'],['es','Spanish'],['fr','French'],['de','German'],['it','Italian'],['pt','Portuguese'],['nl','Dutch'],
  ['pl','Polish'],['ru','Russian'],['uk','Ukrainian'],['tr','Turkish'],['ar','Arabic'],['hi','Hindi'],['ja','Japanese'],['ko','Korean'],['zh','Chinese'],['vi','Vietnamese'],['id','Indonesian'],['sv','Swedish']];
// the message handler is attached before anything is awaited: a module worker drops messages that arrive while its top level is still waiting
const TR_WORKER_SRC=`let lib=null,pipe=null,key='';
async function T(){if(!lib){lib=await import('${TR_LIB}');lib.env.allowLocalModels=false;try{await caches.open('transformers-cache');}catch(e){lib.env.useBrowserCache=false;}}return lib;}
self.onmessage=async e=>{const m=e.data;
  try{const {pipeline}=await T();
    if(m.type==='load'){if(key!==m.key){if(pipe){try{await pipe.dispose();}catch(x){}}pipe=null;key='';
        pipe=await pipeline('automatic-speech-recognition',m.model,{device:m.device,dtype:m.dtype,progress_callback:p=>self.postMessage({id:m.id,type:'progress',p})});key=m.key;}
      self.postMessage({id:m.id,type:'done'});}
    else if(m.type==='run'){const out=await pipe(m.audio,{chunk_length_s:30,stride_length_s:5,return_timestamps:'word',task:'transcribe',...(m.language?{language:m.language}:{})});
      self.postMessage({id:m.id,type:'done',out});}
  }catch(err){self.postMessage({id:m.id,type:'error',msg:String((err&&err.message)||err)});}};`;
let TR_W=null,TR_N=0,TR=null;const TR_PEND=new Map();
function trWorker(){if(TR_W)return TR_W;TR_W=new Worker(URL.createObjectURL(new Blob([TR_WORKER_SRC],{type:'text/javascript'})),{type:'module'});
  TR_W.onmessage=e=>{const m=e.data,p=TR_PEND.get(m.id);if(!p)return;if(m.type==='progress'){p.onProgress&&p.onProgress(m.p);return;}
    TR_PEND.delete(m.id);m.type==='error'?p.rej(new Error(m.msg)):p.res(m.out);};
  TR_W.onerror=e=>{for(const p of TR_PEND.values())p.rej(new Error(e.message||'The speech engine couldn’t start'));TR_PEND.clear();TR_W=null;};
  return TR_W;}
function trCall(msg,onProgress,transfer){const id=++TR_N;return new Promise((res,rej)=>{TR_PEND.set(id,{res,rej,onProgress});trWorker().postMessage({...msg,id},transfer||[]);});}
function trStop(){if(TR_W){TR_W.terminate();TR_W=null;}for(const p of TR_PEND.values())p.rej(new Error('cancelled'));TR_PEND.clear();}
let _trGpu=null;
function trGpu(){return _trGpu||(_trGpu=(async()=>{try{if(!navigator.gpu)return null;const a=await navigator.gpu.requestAdapter();return a?{f16:a.features.has('shader-f16')}:null;}catch(e){return null;}})());}
const canTranscribe=c=>c&&(c.type==='audio'||(c.type==='video'&&!c.noAud&&SOURCES[c.src]&&SOURCES[c.src].hasAudio));

/* the clip's sound as 16 kHz mono, just the part of the file the clip plays */
async function trClipAudio(c){const s=SOURCES[c.src];if(!s)throw new Error('The media for this clip isn’t loaded');
  const fid=s.sub?s.sub.of:s.id;let blob=null;try{const r=await MDB.get(fid);blob=r&&r.blob;}catch(e){}
  if(!blob)blob=await fetch(s.url).then(r=>r.blob());
  const ab=await new OfflineAudioContext(1,1,TR_SR).decodeAudioData(await blob.arrayBuffer());
  const sp=c.speed||1,lo=c.in,hi=Math.min(ab.duration,c.in+c.dur*sp),i0=Math.max(0,Math.floor(lo*TR_SR)),i1=Math.max(i0,Math.min(ab.length,Math.ceil(hi*TR_SR)));
  const pcm=new Float32Array(i1-i0),n=ab.numberOfChannels;
  for(let k=0;k<n;k++){const d=ab.getChannelData(k);for(let i=i0;i<i1;i++)pcm[i-i0]+=d[i]/n;}
  return {pcm,sp};}
const trRms=(pcm,a,b)=>{a=Math.max(0,a|0);b=Math.min(pcm.length,b|0);if(b<=a)return 0;let s=0;for(let i=a;i<b;i++)s+=pcm[i]*pcm[i];return Math.sqrt(s/(b-a));};
/* cut long audio into ~2-minute blocks, each cut at the quietest moment near the boundary so no word is split */
function trBlocks(pcm){const L=pcm.length,B=120*TR_SR,W=8*TR_SR,win=TR_SR/10,out=[];let a=0;
  while(L-a>B+W){let best=a+B,bv=Infinity;for(let x=a+B-W;x<a+B+W;x+=win/2){const v=trRms(pcm,x,x+win);if(v<bv){bv=v;best=x;}}const cut=best+(win>>1);out.push([a,cut]);a=cut;}
  out.push([a,L]);return out;}
/* Whisper's word times are only roughly placed (and the first word often sits at 0:00), so each word's edges are moved onto where the
   voice really starts and stops. That's judged on the voice band only (≈250 Hz–4 kHz, so bass and kick drums don't count) and against
   the sound around the word rather than against silence — so in a song, music under the voice isn't mistaken for singing. Where the
   voice doesn't stand out clearly from what's around it, Whisper's own timing is kept. */
function trBiquad(x,type,f0){const w=2*Math.PI*f0/TR_SR,c=Math.cos(w),al=Math.sin(w)/(2*Math.SQRT1_2),a0=1+al,a1=-2*c/a0,a2=(1-al)/a0;
  const k=type==='hp'?[(1+c)/2,-(1+c),(1+c)/2]:[(1-c)/2,1-c,(1-c)/2],b0=k[0]/a0,b1=k[1]/a0,b2=k[2]/a0,y=new Float32Array(x.length);
  let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const xi=x[i],yi=b0*xi+b1*x1+b2*x2-a1*y1-a2*y2;y[i]=yi;x2=x1;x1=xi;y2=y1;y1=yi;}return y;}
function trSnapWords(words,pcm){const F=Math.round(TR_SR*.02),v=trBiquad(trBiquad(pcm,'hp',250),'lp',4000),n=Math.floor(v.length/F),fr=new Float32Array(n);
  for(let f=0;f<n;f++){let s=0;for(let i=f*F,e=i+F;i<e;i++)s+=v[i]*v[i];fr[f]=Math.sqrt(s/F);}
  const at=t=>clamp(Math.round(t*TR_SR/F),0,n),pct=(a,b,q)=>{a=Math.max(0,a);b=Math.min(n,b);if(b<=a)return 0;const arr=Array.from(fr.subarray(a,b)).sort((x,y)=>x-y);return arr[Math.floor((arr.length-1)*q)];};
  const orig=words.map(w=>[w.s,w.e]);
  for(let i=0;i<words.length;i++){const w=words[i];let a=at(w.s),b=Math.max(a+1,at(w.e));
    const bg=pct(a-75,b+75,.1),lv=pct(a,b,.95);// quietest bit within ±1.5 s vs. the word's loudest part
    if(!(lv>.002&&lv>bg*2.5))continue;// voice doesn't stand clear of the music/noise here: keep Whisper's timing
    const thr=Math.max(Math.sqrt(bg*lv),lv*.12),lo=i?at(words[i-1].e):0,hi=i<words.length-1?at(orig[i+1][0]):n,G=15;// grow at most 0.3 s
    while(b-a>4&&fr[a]<thr)a++;while(b-a>4&&fr[b-1]<thr)b--;// trim quiet edges
    const a0=a,b0=b;while(a-1>=Math.max(lo,a0-G)&&fr[a-1]>=thr)a--;while(b+1<=Math.min(hi,b0+G)&&fr[b]>=thr)b++;// grow over the voice
    w.s=a*F/TR_SR;w.e=Math.max(b*F/TR_SR,w.s+.05);}
  for(let i=1;i<words.length;i++)if(words[i].s<words[i-1].e)words[i].s=Math.min(words[i-1].e,words[i].e-.02);
  return words;}
const trJoin=(a,t)=>a+(/^[,.!?;:%)\]'’…]/.test(t)||/^n't$/i.test(t)||/^-\w/.test(t)||/[-‘“(]$/.test(a)?'':' ')+t;
/* words → captions.
   Words: one caption per word (punctuation and "-click" style pieces stay with their word).
   Lines: a sentence (or a run of speech without a long pause) is one caption if it fits; longer ones are cut into balanced pieces at the
   best places — after a comma or before a joining word — never leaving one word on its own. With 2 lines, a caption holds twice as much
   and is broken into two even lines. */
function trCaptions(words,maxChars,o=TR_STYLE_DEF){const ws0=[];
  for(const w of words){const t=w.text.trim();if(!t)continue;const prev=ws0[ws0.length-1];
    if(prev&&(/^[,.!?;:%)\]'’…]+$/.test(t)||/^n't$/i.test(t)||/^-\w/.test(t))){prev.text=trJoin(prev.text,t);prev.e=Math.max(prev.e,w.e);continue;}
    ws0.push({...w,text:t});}
  const caps=[];
  if(o.mode==='words')for(const w of ws0)caps.push({s:w.s,e:w.e,text:w.text});
  else{const L=o.lines===2?2:1,maxC=maxChars*L,maxW=Math.max(1,o.maxWords||7)*L,maxD=L===2?7:5;
    const segs=[];let cur=[];const flush=()=>{if(cur.length)segs.push(cur);cur=[];};
    for(const w of ws0){if(cur.length&&w.s-cur[cur.length-1].e>.7)flush();cur.push(w);if(o.sentences&&/[.!?…]["”’)]?$/.test(w.text))flush();}
    flush();
    const txt=ws=>ws.reduce((a,w)=>a?trJoin(a,w.text):w.text,'');
    const JOIN=/^(and|but|or|so|because|then|that|which|who|when|where|while|if|to|with|for|of|in|on|at|from|the|a|an)$/i;
    const split=ws=>{const s=txt(ws),dur=ws[ws.length-1].e-ws[0].s;
      if((s.length<=maxC&&ws.length<=maxW&&dur<=maxD)||ws.length<2){caps.push({s:ws[0].s,e:ws[ws.length-1].e,text:s,ws});return;}
      const n=Math.max(2,Math.ceil(s.length/maxC),Math.ceil(ws.length/maxW),Math.ceil(dur/maxD)),target=s.length/n;let best=-1,bs=Infinity;
      for(let i=1;i<ws.length;i++){const acc=txt(ws.slice(0,i)).length;
        let sc=Math.abs(acc-target)+(s.length-acc>maxC*(n-1)?100:0)+(ws.length>=4&&(i<2||ws.length-i<2)?target:0)+(i>maxW?200:0);
        if(/[.!?…]["”’)]?$/.test(ws[i-1].text))sc-=target*.7;else if(/[,;:–—]$/.test(ws[i-1].text))sc-=target*.45;else if(JOIN.test(ws[i].text.replace(/[^\w']/g,'')))sc-=target*.2;
        if(ws[i].s-ws[i-1].e>.25)sc-=target*.3;if(sc<bs){bs=sc;best=i;}}
      split(ws.slice(0,best));split(ws.slice(best));};
    segs.forEach(split);
    // two lines: break where the halves come out most even (preferring after a comma)
    if(L===2)for(const c of caps){if(c.text.length<=maxChars||c.ws.length<2)continue;let best=1,bs=Infinity;
      for(let i=1;i<c.ws.length;i++){const a=txt(c.ws.slice(0,i)),b=txt(c.ws.slice(i));let sc=Math.abs(a.length-b.length)+(Math.max(a.length,b.length)>maxChars?60:0);
        if(/[,;:–—]$/.test(c.ws[i-1].text))sc-=6;if(sc<bs){bs=sc;best=i;}}
      c.text=txt(c.ws.slice(0,best))+'\n'+txt(c.ws.slice(best));}}
  // timing follows the audio: a real pause between words / lines stays a gap with nothing on screen. Only a sliver of a gap (too short to
  // see, it would just flicker) is closed, and a caption too short to read is stretched into the silence after it, never past the next one
  const minD=o.mode==='words'?.2:.6,SLIVER=.12;
  for(let i=0;i<caps.length;i++){const c=caps[i],nx=caps[i+1];if(nx&&nx.s-c.e<SLIVER)c.e=nx.s;if(c.e-c.s<minD)c.e=c.s+minD;if(nx&&c.e>nx.s)c.e=nx.s;}
  for(const c of caps){let t=c.text;if(!o.punct)t=t.replace(/[.,!?;:…"“”()\[\]]|(^|\s)[-–—](?=\s|$)/g,'$1').replace(/[ \t]+/g,' ').replace(/ ?\n ?/g,'\n').trim();
    if(o.caseMode==='upper')t=t.toUpperCase();else if(o.caseMode==='lower')t=t.toLowerCase();c.text=t;delete c.ws;}
  return caps.filter(c=>c.e-c.s>.05&&c.text.trim());}

/* ---------- caption style: one word at a time, or lines (with their own options) ---------- */
const TR_STYLE_DEF={mode:'lines',maxWords:7,lines:1,sentences:true,caseMode:'as',punct:true};
function trStyle(){return {...TR_STYLE_DEF,...lsGet('craftcut.trStyle',{})};}
function buildTrStyle(o){const box=$('#trStyle');box.innerHTML='';const save=()=>lsSet('craftcut.trStyle',o);
  const seg=(opts,get,set)=>{const el=h('div',{class:'seg'});const draw=()=>{el.innerHTML='';for(const [v,l] of opts)el.append(h('button',{class:get()===v?'on':'',onclick:()=>{set(v);save();draw();}},l));};draw();return el;};
  const tog=(get,set)=>{const b=h('button',{class:'toggle'+(get()?' on':'')});b.onclick=()=>{set(!get());save();b.classList.toggle('on',get());};return b;};
  const row=(label,ctl)=>h('div',{class:'field row'},h('label',{},label),ctl);
  const rng=(label,min,max,get,set,fmt)=>{const val=h('b',{}),r=h('input',{type:'range',min,max,step:1}),inf=infRange(r,[min,Infinity]);
    const upd=()=>{inf.fit(get());r.value=get();val.textContent=fmt(get());r.style.setProperty('--pct',inf.pct(get())+'%');};
    r.addEventListener('input',()=>{set(+r.value);save();upd();});upd();return h('div',{class:'field tr-rng'},h('div',{class:'f-top'},h('label',{},label),val),r);};
  const more=h('div',{class:'tr-more'},
    rng('Words per line',2,14,()=>o.maxWords,v=>o.maxWords=v,v=>`up to ${v}`),
    row('Lines on screen',seg([[1,'1 line'],[2,'2 lines']],()=>o.lines,v=>o.lines=v)),
    row('Start a new line at each sentence',tog(()=>o.sentences,v=>o.sentences=v)));
  const showMore=()=>{more.hidden=o.mode!=='lines';};
  box.append(row('Captions',seg([['words','Words'],['lines','Lines']],()=>o.mode,v=>{o.mode=v;showMore();})),more,
    row('Letter case',seg([['as','As spoken'],['upper','ABC'],['lower','abc']],()=>o.caseMode,v=>o.caseMode=v)),
    row('Punctuation',tog(()=>o.punct,v=>o.punct=v)));
  showMore();}

/* ---------- the dialog ---------- */
async function openTranscribe(c){if(!canTranscribe(c))return;if(TR){toast('A transcription is already running');return;}
  if(c.rev){toast('Turn off Reverse on this clip to transcribe it');return;}
  const gpu=await trGpu();let pick=lsGet('craftcut.trModel','')||(gpu?'best':'good');if(!gpu&&TR_MODELS[pick].gpuOnly)pick='good';
  $('#trSub').textContent=c.name;$('#trSetup').hidden=false;$('#trRun').hidden=true;$('#trGo').hidden=false;$('#trGo').disabled=false;$('#trCancel').textContent='Cancel';
  const opts=$('#trOpts');opts.innerHTML='';
  for(const [k,m] of Object.entries(TR_MODELS)){const cfg=gpu?m.gpu(gpu.f16):m.cpu,ok=!!cfg;
    const b=h('button',{class:'res-opt'+(k===pick?' on':''),html:`<span class="ro-ic">${icon(k==='best'?'sparkle':k==='good'?'check':'clock',18)}</span><span class="ro-t"><b>${m.name}</b><span>${ok?`${m.model.split('/')[1].replace('_timestamped','').replace(/-/g,' ').replace('whisper','Whisper')} · ${cfg.mb>=1000?(cfg.mb/1000).toFixed(1)+' GB':cfg.mb+' MB'} download, once`:'Needs a graphics card this browser can use (WebGPU)'}</span></span>`});
    b.disabled=!ok;b.onclick=()=>{pick=k;opts.querySelectorAll('.res-opt').forEach(x=>x.classList.toggle('on',x===b));};opts.append(b);}
  const ls=$('#trLang');ls.innerHTML='';for(const [v,l] of TR_LANGS)ls.append(h('option',{value:v},l));ls.value=lsGet('craftcut.trLang','');
  const sty=trStyle();buildTrStyle(sty);
  $('#trGo').onclick=()=>{lsSet('craftcut.trModel',pick);lsSet('craftcut.trLang',ls.value);runTranscribe(c,pick,ls.value,gpu,sty);};
  $('#trCancel').onclick=()=>{if(TR){TR.cancelled=true;trStop();}closeTranscribe();};
  $('#trModal').classList.add('on');}
function closeTranscribe(){$('#trModal').classList.remove('on');}
const fmtMS=t=>{t=Math.max(0,Math.round(t));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
function trSay(msg,frac,num='',note=''){$('#trStatus').textContent=msg;$('#trNum').textContent=num;$('#trNote').textContent=note;const b=$('#trBar');if(frac==null){b.parentElement.classList.add('busy');}else{b.parentElement.classList.remove('busy');b.style.width=(clamp(frac,0,1)*100).toFixed(1)+'%';}}
async function runTranscribe(c,pick,lang,gpu,sty=trStyle()){const m=TR_MODELS[pick],cfg=gpu?m.gpu(gpu.f16):m.cpu,job={cancelled:false};TR=job;
  $('#trSetup').hidden=true;$('#trRun').hidden=false;$('#trGo').hidden=true;$('#trLive').textContent='';
  try{
    trSay('Reading the audio…',null);const {pcm,sp}=await trClipAudio(c);if(job.cancelled)return;
    if(trRms(pcm,0,pcm.length)<1e-4){toast('This clip is silent — nothing to transcribe');closeTranscribe();return;}
    // download / load the model (cached after the first time)
    const files={};trSay('Getting the speech model ready…',0);
    await trCall({type:'load',key:m.model+JSON.stringify(cfg.dtype)+(gpu?'gpu':'cpu'),model:m.model,device:gpu?'webgpu':'wasm',dtype:cfg.dtype},p=>{
      if(p.status==='progress'&&p.file){files[p.file]={l:p.loaded||0,t:p.total||0};let l=0,t=0;for(const f of Object.values(files)){l+=f.l;t+=f.t;}
        const T=Math.max(t,cfg.mb*1e6);trSay('Downloading the speech model…',l/T,`${(l/1e6).toFixed(0)} / ${(T/1e6).toFixed(0)} MB`,'Only the first time');}
      else if(p.status==='ready')trSay('Starting the speech model…',null);});
    if(job.cancelled)return;
    const blocks=trBlocks(pcm),total=pcm.length,words=[];let live='';
    for(let bi=0;bi<blocks.length;bi++){const [a,b]=blocks[bi];if(job.cancelled)return;
      trSay('Transcribing…',a/total,`${fmtMS(a/TR_SR)} / ${fmtMS(total/TR_SR)}`);
      if(trRms(pcm,a,b)<2e-3)continue;// a silent stretch: Whisper tends to invent words there
      const seg=pcm.slice(a,b),out=await trCall({type:'run',audio:seg,language:lang},null,[seg.buffer]);if(job.cancelled)return;
      for(const w of (out&&out.chunks)||[]){const ts=w.timestamp||[];let s=ts[0],e=ts[1];if(s==null)continue;if(e==null||e<s)e=s+.3;
        s+=a/TR_SR;e+=a/TR_SR;
        // drop words over near-silence (hallucinations)
        if(trRms(pcm,s*TR_SR,Math.max(e*TR_SR,s*TR_SR+TR_SR*.08))<1.2e-3)continue;
        words.push({s,e,text:w.text});}
      live=words.map(w=>w.text).join('').trim();$('#trLive').textContent=live.length>320?'…'+live.slice(-320):live;}
    trSay('Placing captions…',1);
    if(!words.length){toast('No speech was found in this clip');closeTranscribe();return;}
    trSnapWords(words,pcm);placeCaptions(c,words,sp,sty);closeTranscribe();
  }catch(err){if(!job.cancelled){console.error(err);toast('Transcription failed — '+(err.message||err));closeTranscribe();}}
  finally{if(TR===job)TR=null;}}

/* captions go on an empty video track that sits above everything visible at that time (so they aren't covered) — else a new top track */
function placeCaptions(c,words,sp,sty=TR_STYLE_DEF){const size=Math.round(Math.min(S.w,S.h)*.065),font='Lilita One',maxChars=Math.max(14,Math.floor(S.w*.86/(size*.52)));
  const caps=trCaptions(words,maxChars,sty).map(k=>({s:c.start+k.s/sp,e:Math.min(c.start+c.dur,c.start+k.e/sp),text:k.text})).filter(k=>k.e-k.s>.05&&k.s<c.start+c.dur);
  if(!caps.length){toast('No speech was found in this clip');return;}
  checkpoint();const t0=caps[0].s,t1=caps[caps.length-1].e,idx=id=>S.tracks.findIndex(t=>t.id===id);
  const over=o=>o.start<t1-1e-3&&o.start+o.dur>t0+1e-3,busyVis=S.clips.filter(o=>o.type!=='audio'&&over(o)).map(o=>idx(o.track)),topBusy=busyVis.length?Math.min(...busyVis):Infinity;
  let tr=null;for(let i=Math.min(topBusy,S.tracks.length)-1;i>=0;i--){const t=S.tracks[i];if(trackKind(t)==='video'&&!S.clips.some(o=>o.track===t.id&&over(o))){tr=t;break;}}
  if(!tr){tr={id:uid('t'),name:'Captions',hidden:false,muted:false};S.tracks.unshift(tr);}
  ensureFont(font);const ids=[];
  for(const k of caps){const cl=newClip('text',{track:tr.id,start:fq(k.s),dur:Math.max(.1,fq(k.e)-fq(k.s)),name:(t=>t.length>28?t.slice(0,27)+'…':t)(k.text.replace(/\n/g,' ')),text:{content:k.text,font,size,glow:false}});
    cl.p.y=Math.round(S.h/2-size*(1.4+.55*(k.text.split('\n').length)));cl.p.strokeW=Math.round(size*.09);cl.p.strokeC='#000000';S.clips.push(cl);ids.push(cl.id);}
  setSel(ids.map(id=>({k:'clip',id})));refreshAll();toast(`Added ${caps.length} caption${caps.length>1?'s':''} on “${tr.name}”`);}

buildLibrary();setZoom(80);refreshAll();centerPlayhead(false);updUndoBtns();requestAnimationFrame(loop);bootHome();loadCustomFonts();
