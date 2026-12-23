'use strict';
/* =====================================================================
   EFFECTS (14 + text jitter)
   ===================================================================== */
const P_=(k,label,min,max,def,step=1,unit='')=>({k,label,min,max,def,step,unit});
const EFFECTS={
  gblur:{name:'Blur',hue:205,desc:'A plain, even blur. Keyframe the amount to blur in or out of focus.',params:[P_('amount','Amount',0,200,20,.5,'px')],post:blurPost},
  mono:{name:'Monochrome',hue:220,desc:'Silvery black & white with a lift of contrast.',params:[P_('amount','Amount',0,100,100,1,'%')],
    filter:p=>`grayscale(${p.amount}%) contrast(${1+p.amount/700})`},
  sepia:{name:'Sepia',hue:30,desc:'Warm, sun-aged film tone.',params:[P_('amount','Amount',0,100,85,1,'%')],
    filter:p=>`sepia(${p.amount}%) saturate(1.15) contrast(1.04)`},
  vivid:{name:'Vivid Pop',hue:320,desc:'Punchy saturation and contrast.',params:[P_('amount','Amount',0,100,60,1,'%')],
    filter:p=>`saturate(${1+p.amount/45}) contrast(${1+p.amount/350}) brightness(${1+p.amount/1200})`},
  blur:{name:'Dream Blur',hue:200,desc:'Soft, glowing defocus.',params:[P_('amount','Amount',0,100,30,1,'%')],
    filter:(p,W)=>`blur(${(p.amount/100*W/70).toFixed(2)}px) brightness(1.06) saturate(1.1)`},
  hue:{name:'Hue Cycle',hue:280,desc:'Rotates through the colour wheel over time.',params:[P_('speed','Speed',0,100,40)],
    filter:(p,W,t)=>`hue-rotate(${((t*p.speed*7.2)%360).toFixed(1)}deg) saturate(1.25)`},
  invert:{name:'Invert Colors',hue:180,desc:'Flips every colour to its opposite, like a film negative.',params:[P_('amount','Amount',0,100,100,1,'%')],filter:p=>`invert(${p.amount}%)`},
  exposure:{name:'High Exposure',hue:48,desc:'Overexposed: blown-out highlights, washed-out shadows and a soft bloom of light.',params:[P_('amount','Exposure',0,100,60,1,'%'),P_('bloom','Bloom',0,100,50,1,'%')],
    filter:p=>{const a=p.amount/100;return `brightness(${(1+a*1.4).toFixed(3)}) contrast(${(1-a*.12).toFixed(3)}) saturate(${(1-a*.25).toFixed(3)})`;},post:exposurePost},
  chroma:{name:'Chromatic',hue:350,desc:'Breathing red/blue lens fringing.',params:[P_('amount','Amount',0,100,45,1,'%')],
    post:(cv,g,W,H,p,t)=>{const d=p.amount/100*W*.012*(.7+.3*Math.sin(t*6));rgbSplit(cv,d,d*.3);}},
  vhs:{name:'VHS Tape',hue:260,desc:'Tracking wobble, scanlines and colour bleed.',params:[P_('amount','Amount',0,100,60,1,'%')],
    filter:p=>`saturate(${1-p.amount/300}) contrast(1.12) brightness(1.04)`,post:vhsPost},
  glitch:{name:'Glitch',hue:160,desc:'Digital tearing and channel jumps.',params:[P_('amount','Amount',0,100,60,1,'%')],post:glitchPost},
  vignette:{name:'Vignette',hue:40,desc:'Darkened, cinematic edges.',params:[P_('amount','Amount',0,100,70,1,'%')],post:vignettePost},
  grain:{name:'Analog Grain',hue:55,desc:'Animated analog grain.',params:[P_('amount','Amount',0,100,50,1,'%')],post:grainPost},
  filmgrain:{name:'Film Grain',hue:38,desc:'Old film: dust specks, stray hairs and thin scratches drifting down the frame.',
    params:[P_('amount','Amount',0,100,100,1,'%'),P_('dust','Dust',0,100,50,1,'%'),P_('scratch','Scratches',0,100,55,1,'%'),P_('hair','Hairs',0,100,40,1,'%'),P_('grain','Fine grain',0,100,10,1,'%')],
    post:filmGrainPost},
  pixel:{name:'Pixelate',hue:120,desc:'Chunky mosaic blocks.',params:[P_('amount','Block size',0,100,35)],
    post:(cv,g,W,H,p)=>pixelDraw(g,copyOf(cv,'pxc'),W,H,Math.max(2,2+p.amount/100*W/22),true)},
  shake:{name:'Camera Shake',hue:10,desc:'Handheld jolts on position & angle.',params:[P_('amount','Strength',0,100,40)],
    pre:(p,W,H,r)=>({x:(r()-.5)*2*p.amount/100*W*.018,y:(r()-.5)*2*p.amount/100*H*.022,r:(r()-.5)*p.amount/100*3})},
  wander:{name:'Random Move',hue:140,desc:'Moves off in a random direction, then turns back somewhere across the way, again and again, and always ends where it started.',
    params:[{k:'dist',label:'Distance',type:'range',keys:['distLo','distHi'],min:0,max:1000,step:1,unit:'px',def:[40,80]},P_('step','Move time',.05,3,.6,.01,'s'),{...P_('seed','Pattern',1,100,1),kf:false}],
    pre:(p,W,H,r,x)=>{const o=wanderAt(p,x);return {x:o.x,y:o.y,r:0};}},
  sway:{name:'Sway',hue:24,desc:'Rocks from side to side. On several clips at once it keeps swinging across the cuts, and at each cut the picture swipes sideways with motion blur, left then right, alternating.',
    params:[P_('angle','Angle',0,45,3,.1,'°'),{...P_('interval','Interval',.05,5,.5,.01,'s'),solo:true},{...P_('times','Times per clip',1,10,1,1,'×'),multi:true,kf:false},
      {...P_('swipe','Swipe time',0,1,.2,.01,'s'),multi:true},{...P_('blur','Motion blur',0,200,100,1,'%'),multi:true}],
    pre:(p,W,H,r,x)=>({x:0,y:0,r:swayAt(p,x)}),post:swayPost},
  mirror:{name:'Mirror',hue:190,desc:'Kaleidoscopic reflection.',params:[{k:'axis',label:'Axis',type:'select',options:['Horizontal','Vertical','Quad'],def:'Horizontal'}],post:mirrorPost},
  jitter:{name:'Text Jitter',hue:300,textOnly:true,
    params:[{k:'fonts',label:'Fonts',type:'fonts',def:['Bungee','Monoton','Creepster','Press Start 2P']},{...P_('interval','Interval',0.03,1,0.1,0.01,'s'),kf:true}]},
};
/* =====================================================================
   AUDIO EFFECTS: kept in c.fx like the picture effects (same bars on the timeline, same timing, keyframes and inspector), but
   played by Web Audio nodes put between the clip's sound and its volume, so they're heard live, while scrubbing and in the export.
   make(A) builds the effect's nodes {inp,out,set(p,T),kill?}. A "send" effect (Echo, Reverb) keeps ringing out after its time on
   the clip ends; the others switch straight back to the plain sound. With a Mix setting: 0–50% fades the effect in over the full
   plain sound, 50–100% then fades the plain sound out.
   viz(x,t,p,w) draws the picker / inspector preview: the bar height at x (0–1) given the plain bars w(x).
   ===================================================================== */
const sp=(a,v,T,tc=.02)=>{if(isFinite(v))a.setTargetAtTime(v,T,tc);};
const AFX_IR=new Map();
function afxImpulse(A,sec){const k=Math.round(sec*10)/10;if(AFX_IR.has(k))return AFX_IR.get(k);const n=Math.max(1,Math.round(A.sampleRate*k)),b=A.createBuffer(2,n,A.sampleRate);
  for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-6.9*i/n)*(i<A.sampleRate*.004?i/(A.sampleRate*.004):1);}
  AFX_IR.set(k,b);return b;}
const afxCurve=(n,f)=>{const c=new Float32Array(n);for(let i=0;i<n;i++)c[i]=f(i/(n-1)*2-1);return c;};
const afxOsc=(A,type,f)=>{const o=A.createOscillator();o.type=type;o.frequency.value=f;o.start();return o;};
const burst=(x,t)=>{const u=(x-.04)/.24;return u<0||u>1?0:Math.min(1,u*8)*Math.pow(1-u,.7)*(.55+.45*Math.abs(Math.sin(x*90+t*9)));};
/* PITCH SHIFT (Sped Up): an audio-thread processor keeps the last ~1.4 s of sound and reads it back r times as fast as it comes in,
   so it comes out r times higher. Reading faster gets ahead, so now and then the reader jumps back (lower: forward) by about a
   pitch period, crossfading the two reads; each jump is picked where the waveform there best matches the waveform here, so the
   two reads line up and nothing cancels out — the level holds and the pitch stays clean. The sound keeps its timing: it only
   gets a few hundredths of a second later. */
const PSH_SRC=`class CraftPitch extends AudioWorkletProcessor{
  static get parameterDescriptors(){return [{name:'ratio',defaultValue:1,minValue:.25,maxValue:4,automationRate:'k-rate'}];}
  constructor(){super();const sr=sampleRate;this.N=1<<16;this.M=this.N-1;this.b=[new Float32Array(this.N),new Float32Array(this.N)];this.w=0;
    this.Dmin=Math.round(.002*sr);this.Jlo=Math.round(.012*sr);this.Jhi=Math.round(.03*sr);this.F=Math.round(.012*sr);this.L=Math.round(.01*sr);
    this.rp=-(this.Dmin+this.Jhi);this.rp2=0;this.fd=0;}
  rd(c,p){const i=Math.floor(p),f=p-i,b=this.b[c],M=this.M;return b[i&M]*(1-f)+b[(i+1)&M]*f;}
  find(p,dir){const L=this.L,M=this.M,b0=this.b[0],b1=this.b[1],ip=Math.floor(p)-L;let best=this.Jlo,bv=-Infinity;
    for(let J=this.Jlo;J<=this.Jhi;J+=2){const q=ip+dir*J;let s=0,e=0;for(let i=0;i<L;i+=2){const x=b0[(ip+i)&M]+b1[(ip+i)&M],y=b0[(q+i)&M]+b1[(q+i)&M];s+=x*y;e+=y*y;}
      const v=s/Math.sqrt(e+1e-9);if(v>bv){bv=v;best=J;}}return best;}
  process(ins,outs,pars){const inp=ins[0],out=outs[0],n=out[0].length,r=pars.ratio[0],F=this.F,o0=out[0],o1=out[1]||out[0];
    const i0=inp&&inp[0],i1=inp&&(inp[1]||inp[0]);
    for(let k=0;k<n;k++){const wi=this.w&this.M;this.b[0][wi]=i0?i0[k]:0;this.b[1][wi]=i1?i1[k]:0;this.w++;
      if(!this.fd){const D=this.w-this.rp;
        if(r>1&&D<this.Dmin+F*(r-1)+2){this.rp2=this.rp-this.find(this.rp,-1);this.fd=F;}
        else if(r<1&&D>this.Dmin+this.Jhi+F+2){this.rp2=this.rp+this.find(this.rp,1);this.fd=F;}}
      if(this.fd){const a=this.fd/F;o0[k]=this.rd(0,this.rp)*a+this.rd(0,this.rp2)*(1-a);o1[k]=this.rd(1,this.rp)*a+this.rd(1,this.rp2)*(1-a);
        this.rp+=r;this.rp2+=r;if(!--this.fd)this.rp=this.rp2;}
      else{o0[k]=this.rd(0,this.rp);o1[k]=this.rd(1,this.rp);this.rp+=r;}}
    return true;}}
registerProcessor('craft-pitch',CraftPitch);`;
/* loaded as a data: URL first — a page opened from a file (origin "null") can't load a worklet from a blob: URL — then a blob: URL */
const PSH_LOAD=new WeakMap();
function pshLoad(A){let p=PSH_LOAD.get(A);if(p)return p;if(!A.audioWorklet)return Promise.reject(new Error('no worklets'));
  const data='data:text/javascript;base64,'+btoa(unescape(encodeURIComponent(PSH_SRC)));
  p=A.audioWorklet.addModule(data).catch(()=>A.audioWorklet.addModule(URL.createObjectURL(new Blob([PSH_SRC],{type:'text/javascript'})))).then(()=>{A._psh=true;});PSH_LOAD.set(A,p);return p;}
/* the effect's nodes: the sound passes straight through until the processor has loaded (a moment, once), then goes through it */
function pitchShifter(A){const inp=A.createGain(),out=A.createGain();inp.connect(out);let wk=null,r=1,dead=false;
  const hook=()=>{if(dead||wk)return;try{wk=new AudioWorkletNode(A,'craft-pitch',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});
    wk.parameters.get('ratio').value=r;inp.disconnect();inp.connect(wk);wk.connect(out);}catch(e){wk=null;fallback();}};
  // where the processor can't load at all, the same code runs on the page instead (a ScriptProcessor: a little more delay, same sound)
  const fallback=()=>{if(dead||wk||!A.createScriptProcessor)return;try{const K=new Function('AudioWorkletProcessor','registerProcessor','sampleRate',PSH_SRC.replace("registerProcessor('craft-pitch',CraftPitch);",'return CraftPitch;'))(class{},()=>{},A.sampleRate);
      const pr=new K(),sp2=A.createScriptProcessor(1024,2,2),pars={ratio:[1]};
      sp2.onaudioprocess=ev=>{const I=ev.inputBuffer,O=ev.outputBuffer;pars.ratio[0]=r;pr.process([[I.getChannelData(0),I.numberOfChannels>1?I.getChannelData(1):I.getChannelData(0)]],[[O.getChannelData(0),O.getChannelData(1)]],pars);};
      wk={parameters:{get:()=>({setTargetAtTime(){},set value(v){}})},disconnect:()=>sp2.disconnect()};inp.disconnect();inp.connect(sp2);sp2.connect(out);}catch(e){wk=null;}};
  if(A._psh)hook();else pshLoad(A).then(hook,fallback);
  return {inp,out,set(x,T){r=Math.max(.25,Math.min(4,x||1));if(wk)sp(wk.parameters.get('ratio'),r,T,.01);},kill(){dead=true;try{wk&&wk.disconnect();}catch(_){}}};}
const AFX={
  spedup:{name:'Sped Up',hue:330,audio:true,desc:'Makes the sound higher, like a sped-up song, without making it any faster or shorter.',
    params:[P_('amount','Amount',100,200,125,1,'%')],
    make(A){const ps=pitchShifter(A);return {inp:ps.inp,out:ps.out,set(p,T){ps.set((+(p.amount??p.rate)||125)/100,T);},kill(){ps.kill();}};},
    viz:(x,t,p,w)=>w(x)*(.55+.45*Math.abs(Math.sin(x*90*p.amount/100+t*9)))},
  echo:{name:'Echo',hue:200,audio:true,send:true,desc:'Repeats the sound, each repeat a little quieter and darker.',
    params:[P_('delay','Delay',.05,1.5,.35,.01,'s'),P_('feedback','Repeats',0,90,45,1,'%'),P_('mix','Mix',0,100,50,1,'%')],
    make(A){const d=A.createDelay(2),fb=A.createGain(),lp=A.createBiquadFilter();lp.type='lowpass';lp.frequency.value=4500;d.connect(lp);lp.connect(fb);fb.connect(d);
      return {inp:d,out:d,set(p,T){sp(d.delayTime,p.delay,T,.05);sp(fb.gain,p.feedback/100,T);}};},
    viz:(x,t,p)=>{let a=0;const dn=.06+p.delay/1.5*.3;for(let k=0;k<6;k++)a+=burst(x-k*dn,t)*Math.pow(k?p.feedback/100+.15:1,k);return Math.min(1,a);}},
  reverb:{name:'Reverb',hue:250,audio:true,send:true,desc:'Puts the sound in a room, from a small booth to a huge hall.',
    params:[{...P_('size','Room size',.3,8,2.2,.1,'s'),kf:false},P_('bright','Brightness',0,100,55,1,'%'),P_('mix','Mix',0,100,35,1,'%')],
    make(A){const cv=A.createConvolver(),lp=A.createBiquadFilter(),mk=A.createGain();lp.type='lowpass';mk.gain.value=3;cv.connect(lp);lp.connect(mk);let cur=null;
      return {inp:cv,out:mk,set(p,T){if(cur!==p.size){cur=p.size;cv.buffer=afxImpulse(A,p.size);}sp(lp.frequency,500*Math.pow(36,p.bright/100),T);}};},
    viz:(x,t,p)=>{const b=burst(x,t),e=.26;return Math.min(1,b+(x>e?.55*Math.exp(-(x-e)/(.03+p.size/8*.5))*(.7+.3*Math.abs(Math.sin(x*140+t*5))):0)+(x<=e?.3*b:0));}},
  muffle:{name:'Muffle',hue:215,audio:true,desc:'Cuts the highs, like sound through a wall or under water.',
    params:[P_('amount','Amount',0,100,70,1,'%'),P_('reso','Resonance',0,100,10,1,'%')],
    make(A){const f=A.createBiquadFilter();f.type='lowpass';return {inp:f,out:f,set(p,T){sp(f.frequency,20000*Math.pow(120/20000,p.amount/100),T);sp(f.Q,.7+p.reso/100*14,T);}};},
    viz:(x,t,p,w)=>{const a=p.amount/100,s=(w(x-.01)+w(x)+w(x+.01))/3;return (w(x)*(1-a)+s*a)*(1-a*.35);}},
  lowcut:{name:'Low Cut',hue:180,audio:true,desc:'Cuts the lows: thinner and brighter, takes out rumble and boom.',
    params:[P_('amount','Amount',0,100,50,1,'%')],
    make(A){const f=A.createBiquadFilter();f.type='highpass';f.Q.value=.7;return {inp:f,out:f,set(p,T){sp(f.frequency,20*Math.pow(200,p.amount/100),T);}};},
    viz:(x,t,p,w)=>w(x)*(1-p.amount/100*.45)*(.5+.5*Math.abs(Math.sin(x*160+t*11)))},
  phone:{name:'Telephone',hue:40,audio:true,desc:'Small and crackly, like a voice down a phone line or an old radio.',
    params:[P_('tone','Tone',400,3500,1600,10,'Hz'),P_('drive','Crackle',0,100,30,1,'%')],
    make(A){const hp=A.createBiquadFilter(),bp=A.createBiquadFilter(),lp=A.createBiquadFilter(),ws=A.createWaveShaper(),mk=A.createGain();hp.type='highpass';hp.frequency.value=300;
      bp.type='peaking';bp.Q.value=1;bp.gain.value=8;lp.type='lowpass';lp.frequency.value=3400;hp.connect(bp);bp.connect(ws);ws.connect(lp);lp.connect(mk);let cur=null;
      return {inp:hp,out:mk,set(p,T){sp(bp.frequency,p.tone,T);if(cur!==p.drive){cur=p.drive;const k=1+p.drive/4;ws.curve=afxCurve(1024,x=>Math.tanh(k*x)/Math.tanh(k));}sp(mk.gain,.5/(1+p.drive/100),T);}};},
    viz:(x,t,p,w)=>Math.min(.55,w(x)*(1+p.drive/60))*.95},
  eq:{name:'Equalizer',hue:150,audio:true,desc:'Turn the bass, middle and treble up or down.',
    params:[P_('bass','Bass',-24,24,8,.5,'dB'),P_('mid','Middle',-24,24,0,.5,'dB'),P_('treble','Treble',-24,24,3,.5,'dB')],
    make(A){const lo=A.createBiquadFilter(),mi=A.createBiquadFilter(),hi=A.createBiquadFilter();lo.type='lowshelf';lo.frequency.value=180;mi.type='peaking';mi.frequency.value=1200;mi.Q.value=.8;
      hi.type='highshelf';hi.frequency.value=4500;lo.connect(mi);mi.connect(hi);return {inp:lo,out:hi,set(p,T){sp(lo.gain,p.bass,T);sp(mi.gain,p.mid,T);sp(hi.gain,p.treble,T);}};},
    viz:(x,t,p,w)=>Math.min(1,w(x)*Math.pow(10,((x<.33?p.bass:x<.66?p.mid:p.treble)/2)/20))},
  distort:{name:'Distortion',hue:8,audio:true,desc:'Overdrives the sound until it crunches.',
    params:[P_('drive','Drive',0,100,55,1,'%'),P_('mix','Mix',0,100,100,1,'%')],
    make(A){const ws=A.createWaveShaper(),g=A.createGain();ws.oversample='2x';ws.connect(g);let cur=null;
      return {inp:ws,out:g,set(p,T){if(cur!==p.drive){cur=p.drive;const k=1+p.drive*.6;ws.curve=afxCurve(2048,x=>(1+k)*x/(1+k*Math.abs(x)));}sp(g.gain,1/(1+p.drive/22),T);}};},
    viz:(x,t,p,w)=>Math.min(.85,w(x)*(1+p.drive/25))},
  tremolo:{name:'Tremolo',hue:320,audio:true,desc:'Pulses the volume up and down.',
    params:[P_('rate','Speed',.5,20,6,.1,'Hz'),P_('depth','Depth',0,100,70,1,'%')],
    make(A){const g=A.createGain(),o=afxOsc(A,'sine',6),dg=A.createGain();o.connect(dg);dg.connect(g.gain);
      return {inp:g,out:g,set(p,T){sp(o.frequency,p.rate,T);sp(g.gain,1-p.depth/200,T);sp(dg.gain,p.depth/200,T);},kill(){o.stop();}};},
    viz:(x,t,p,w)=>w(x)*(1-p.depth/100*(.5+.5*Math.sin(2*Math.PI*(x*p.rate*.6-t*1.5))))},
  robot:{name:'Robot',hue:95,audio:true,desc:'A metallic, robotic voice (ring modulation).',
    params:[P_('freq','Pitch',20,400,60,1,'Hz'),P_('mix','Mix',0,100,100,1,'%')],
    make(A){const g=A.createGain(),o=afxOsc(A,'sine',60);g.gain.value=0;o.connect(g.gain);return {inp:g,out:g,set(p,T){sp(o.frequency,p.freq,T);},kill(){o.stop();}};},
    viz:(x,t,p,w)=>w(x)*Math.abs(Math.sin(x*p.freq*.5+t*8))},
  chorus:{name:'Chorus',hue:280,audio:true,desc:'Thickens the sound with a slightly wobbly copy of itself.',
    params:[P_('rate','Speed',.1,8,1.2,.1,'Hz'),P_('depth','Depth',0,100,50,1,'%'),P_('mix','Mix',0,100,50,1,'%')],
    make(A){const d=A.createDelay(.1),o=afxOsc(A,'sine',1.2),dg=A.createGain();d.delayTime.value=.022;o.connect(dg);dg.connect(d.delayTime);
      return {inp:d,out:d,set(p,T){sp(o.frequency,p.rate,T);sp(dg.gain,p.depth/100*.008,T);},kill(){o.stop();}};},
    viz:(x,t,p,w)=>Math.min(1,(w(x)+w(x-.012-.01*p.depth/100*Math.sin(t*p.rate)))*.6)},
  lofi:{name:'Lo-fi',hue:60,audio:true,desc:'Crunchy and old: fewer bits and a duller top end.',
    params:[P_('bits','Bits',2,12,5,1,''),P_('tone','Tone',0,100,40,1,'%')],
    make(A){const ws=A.createWaveShaper(),lp=A.createBiquadFilter();lp.type='lowpass';ws.connect(lp);let cur=null;
      return {inp:ws,out:lp,set(p,T){const b=Math.round(p.bits);if(cur!==b){cur=b;const L=Math.pow(2,b-1);ws.curve=afxCurve(16384,x=>Math.round(x*L)/L);}sp(lp.frequency,1500*Math.pow(8,p.tone/100),T);}};},
    viz:(x,t,p,w)=>{const L=Math.pow(2,Math.round(p.bits)/2);return Math.round(w(Math.floor(x*24)/24)*L)/L;}},
  pan:{name:'Pan',hue:170,audio:true,desc:'Moves the sound to the left or right. Keyframe it to make it travel.',
    params:[P_('pan','Position',-100,100,-60,1,'%')],
    make(A){const n=A.createStereoPanner();return {inp:n,out:n,set(p,T){sp(n.pan,p.pan/100,T);}};},
    viz:(x,t,p,w,ch)=>w(x)*(ch<0?Math.min(1,1-p.pan/100):ch>0?Math.min(1,1+p.pan/100):1)},
};
const isAfx=e=>!!(e&&EFFECTS[e.type]&&EFFECTS[e.type].audio);
// a clip whose own sound plays: audio clips, and videos with sound that isn't on a linked audio clip
const hasSound=c=>c.type==='audio'||(c.type==='video'&&!c.noAud&&!linkOf(c)&&!!(SOURCES[c.src]&&SOURCES[c.src].hasAudio));
/* keep m's chain of effect nodes matching the clip's audio effects, and set them for local time lt */
function afxSync(m,c,lt){if(!AC||!m.src||!m.gain)return;const list=c.fx.filter(isAfx),sig=list.map(e=>e.id+':'+e.type).join();
  if(m.afxSig!==sig){for(const u of m.afx||[])u.kill();try{m.src.disconnect();}catch(_){}
    m.afx=list.map(e=>{const d=EFFECTS[e.type],nd=[AC.createGain(),AC.createGain(),AC.createGain(),AC.createGain(),AC.createGain()],[inp,out,dry,send,wet]=nd,n=d.make(AC);
      inp.connect(dry);dry.connect(out);inp.connect(send);send.connect(n.inp);n.out.connect(wet);wet.connect(out);wet.gain.value=0;send.gain.value=0;
      return {id:e.id,d,inp,out,dry,send,wet,n,kill(){for(const x of nd)try{x.disconnect();}catch(_){}try{n.kill&&n.kill();}catch(_){}}};});
    let prev=m.src;for(const u of m.afx){prev.connect(u.inp);prev=u.out;}prev.connect(m.gain);m.afxSig=sig;}
  const T=AC.currentTime;
  for(const u of m.afx){const e=list.find(f=>f.id===u.id);if(!e)continue;const on=fxOn(e,lt),p=fxAt(c,e,clamp(lt,e.off,e.off+e.dur)),mx=p.mix!=null?p.mix/100:1;
    u.n.set(p,T);const W=Math.min(1,2*mx),D=u.d.params.some(q=>q.k==='mix')?Math.min(1,2*(1-mx)):0;
    sp(u.send.gain,on?1:0,T,.01);sp(u.dry.gain,on?D:1,T,.01);sp(u.wet.gain,on||u.d.send?W:0,T,.01);}}
/* the picker / inspector preview: bars of a sound before (dim) and after (bright) the effect */
function drawAfxPreview(cv,type,t,p){const g=cv.getContext('2d'),W=cv.width,H=cv.height,d=EFFECTS[type];p=p||fxDefaults(type);resetG(g);
  const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,`hsl(${d.hue} 45% 13%)`);gr.addColorStop(1,'#0b0b10');g.fillStyle=gr;g.fillRect(0,0,W,H);
  const w=x=>{x=((x%1)+1)%1;const env=Math.max(burst(x,t),burst(x-.34,t+1)*.8,burst(x-.66,t+2)*.9);return env;};
  const N=44,bw=W/N,rows=type==='pan'?[[-1,H*.3],[1,H*.72]]:[[0,H/2]],hh=type==='pan'?H*.2:H*.38;
  for(const [ch,cy] of rows)for(let i=0;i<N;i++){const x=(i+.5)/N,a0=w(x),a=clamp(d.viz?d.viz(x,t,p,w,ch):a0,0,1);
    g.fillStyle='rgba(255,255,255,.1)';g.fillRect(i*bw+bw*.2,cy-Math.max(1,a0*hh),bw*.6,Math.max(2,a0*hh*2));
    g.fillStyle=`hsl(${d.hue} 88% 64%)`;g.fillRect(i*bw+bw*.2,cy-Math.max(1,a*hh),bw*.6,Math.max(2,a*hh*2));}
  if(type==='pan'){g.fillStyle='rgba(255,255,255,.55)';g.font=`600 ${H*.09}px Inter,sans-serif`;g.fillText('L',W*.03,H*.12);g.fillText('R',W*.03,H*.54);}}
Object.assign(EFFECTS,AFX);
const FX_KEYS=Object.keys(EFFECTS).filter(k=>!EFFECTS[k].audio),AFX_KEYS=Object.keys(AFX);
function fxDefaults(type){const o={};for(const p of EFFECTS[type].params){if(p.type==='range'){o[p.keys[0]]=p.def[0];o[p.keys[1]]=p.def[1];}else o[p.k]=Array.isArray(p.def)?[...p.def]:p.def;}return o;}
function vhsPost(cv,g,W,H,p,t,r){
  const a=p.amount/100,sl=[];for(let i=0;i<4;i++)if(r()<.55)sl.push({y:r()*H,h:(r()*.035+.004)*H,dx:(r()-.5)*W*.035*a});
  if(sl.length)sliceShift(cv,sl);rgbSplit(cv,W*.0045*a,0);resetG(g);
  g.save();g.globalCompositeOperation='source-atop';
  const per=Math.max(1,Math.round(H/360));g.globalAlpha=.22*a;g.fillStyle='#000';for(let y=0;y<H;y+=per*2)g.fillRect(0,y,W,per);
  const by=((t*.22)%1.3-.15)*H,bh=H*.05;g.globalAlpha=.22*a;g.drawImage(noiseCanvas(),(r()*190)|0,(r()*190)|0,60,60,0,by,W,bh);
  g.globalAlpha=.1*a;g.fillStyle='#fff';g.fillRect(0,by+bh*.4,W,Math.max(1,bh*.12));g.restore();
}
function glitchPost(cv,g,W,H,p,t,r){
  const a=p.amount/100;if(r()>.2+.55*a)return;
  const sl=[],n=3+((r()*7)|0);for(let i=0;i<n;i++)sl.push({y:r()*H,h:(r()*.09+.005)*H,dx:(r()-.5)*W*.16*a});
  sliceShift(cv,sl);rgbSplit(cv,(r()-.5)*W*.035*a,(r()-.5)*H*.01*a);resetG(g);
  g.save();g.globalCompositeOperation='source-atop';
  for(let i=0;i<3;i++){const go=r()<.5,col=r()<.5?'#00ffe1':'#ff2bd6',x=r()*W,y=r()*H,w=r()*W*.3,hh=r()*H*.04+2;if(go){g.globalAlpha=.4*a;g.fillStyle=col;g.fillRect(x,y,w,hh);}}
  g.restore();
}
/* bloom: a blurred, brightened copy of the layer added on top (light spills out past bright edges) */
function exposurePost(cv,g,W,H,p){const k=(p.bloom??50)/100*(.4+.6*p.amount/100);if(k<=.01)return;
  const s=scratch('bloom',W,H);resetG(s.g);s.g.clearRect(0,0,W,H);s.g.filter=`blur(${(W*.022).toFixed(2)}px) brightness(1.25)`;s.g.drawImage(cv,0,0);resetG(s.g);
  g.save();g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,k*.75);g.drawImage(s.cv,0,0);g.restore();}
/* Random Move, the way a hand would do it: every move heads somewhere new. Each turn faces back across the move before it (so it
   zig-zags instead of running off) but never straight back along it (25° – 90° off), well away from the last few headings, and not
   turning the same way over and over. Each move's length is picked at random inside the Distance range. It stays within about one
   move of the centre and is steered home near the end; whatever is left over is spread along the path so it lands exactly on the
   centre. The path is the same every time for an effect (its id and Pattern). Stored per move: heading (dx, dy), where in the
   Distance range its length falls (q, 0 … 1) and when it ends (t, 0 … 1) — the lengths themselves are applied at play time. */
const _wander=new Map();
const angGap=(p,q)=>Math.abs(Math.atan2(Math.sin(p-q),Math.cos(p-q)));
function wanderPath(key,N){let P=_wander.get(key+':'+N);if(P)return P;const r=rng(hashStr(key)),M=[],w=[0],hist=[],turns=[];let a=null,x=0,y=0;
  const allowed=b=>{if(a==null)return b;let d=b-(a+Math.PI);d=Math.atan2(Math.sin(d),Math.cos(d));return a+Math.PI+clamp(d,-Math.PI/2,Math.PI/2);};
  // planned in units of the middle of the range: a move is 0.5 – 1.5 of it
  for(let i=0;i<N;i++){const R=N-i;let b,q=r(),len=.5+q;
    if(R===1){b=allowed(Math.atan2(-y,-x));q=clamp(Math.hypot(x,y)-.5,0,1);len=.5+q;}// last move: home (as near as the turn allows)
    else{const lim=Math.min(1.2,(R-1)*.7);let best=null,bs=-Infinity;
      for(let k=0;k<64;k++){// candidates: 25° – 90° either side of straight back
        const c=a==null?r()*Math.PI*2:a+Math.PI+(r()<.5?-1:1)*(.44+r()*1.13),d=Math.hypot(x+Math.cos(c)*len,y+Math.sin(c)*len),n=hist.length;
        // how new the heading is: its gap to the last few, each against what's wanted (50° from 2 moves back, 40° from 3, 30° from 4)
        let nov=9;[[2,.87],[3,.7],[4,.52]].forEach(([b,want])=>{if(n>=b)nov=Math.min(nov,angGap(c,hist[n-b])/want);});
        let sc=Math.min(nov,1)+r()*.45;// new enough → chance picks among them; otherwise the newest there is
        // turning the same way again and again draws a rotating star / square: a third turn the same way counts against it
        const side=Math.sign(Math.sin(c-a-Math.PI));if(turns.length>=2&&turns[turns.length-1]===side&&turns[turns.length-2]===side)sc-=.6;
        if(d>lim)sc-=10+d;// too far out: only if nothing else fits (then the nearest)
        if(sc>bs){bs=sc;best=c;}}
      b=best;}
    if(a!=null)turns.push(Math.sign(Math.sin(b-a-Math.PI)));
    x+=Math.cos(b)*len;y+=Math.sin(b)*len;a=b;hist.push(b);M.push({dx:Math.cos(b),dy:Math.sin(b),q});w.push(w[i]+len*(.85+.3*r()));}
  const T=w[N];P={M,t:w.map(v=>v/T)};if(_wander.size>200)_wander.clear();_wander.set(key+':'+N,P);return P;}
// Glide: steady speed through each move, slowing only briefly into and out of the turns (the first ¼ and last ¼ of a move)
const glide=(u,a=.25)=>u<a?u*u/(2*a*(1-a)):u>1-a?1-(1-u)*(1-u)/(2*a*(1-a)):(u-a/2)/(1-a);
/* Sway: the angle runs A·cos(π·phase), one unit of phase being one swing from one side to the other. On one clip a swing
   takes Interval; on a group the clips share one swing count, each doing Times per clip swings over its effect's length,
   so clip i picks up where clip i−1 stopped and the motion runs on across the cut. */
function swayAt(p,x){const A=p.angle??3;let ph;
  if(x.gn>1){const n=Math.max(1,Math.round(p.times||1));ph=x.gi*n+n*clamp(x.t/Math.max(.01,x.dur),0,1);}
  else ph=Math.max(0,x.t)/Math.max(.02,p.interval||.5);
  return A*Math.cos(Math.PI*ph);}
/* Sway on a group of clips: at each cut inside the group the picture swipes sideways by one whole frame, wrapping round so
   the next picture follows it in, like a film strip. Over the swipe the strip moves 0→1 frame: a third of the time is
   before the cut (the outgoing clip speeds up, s=sc·u³) and two thirds after it (the incoming one eases in), the two halves
   meeting at the same speed, which is the peak, so the frames around the cut get the heaviest blur. The direction flips
   at every cut, left first. The motion blur averages the picture over the distance it moves in one frame (× Motion blur). */
function swipeAt(p,x){if(!x||x.gn<2)return null;const sd=p.swipe??.2;if(sd<=.001)return null;
  const A=Math.min(sd/3,x.dur*.45),B=Math.min(sd*2/3,x.dur*.45),sc=A/(A+B),dirOf=k=>k%2?1:-1;
  if(x.gi<x.gn-1&&x.t>x.dur-A){const u=clamp((x.t-(x.dur-A))/A,0,1),d=dirOf(x.gi);return {o:d*sc*u*u*u,v:3*sc*u*u/A};}
  if(x.gi>0&&x.t<B){const u=clamp(x.t/B,0,1),w=1-u,d=dirOf(x.gi-1);return {o:d*(sc+(1-sc)*(1-w*w*w)-1),v:3*(1-sc)*w*w/B};}
  return null;}
const wrapX=(g,img,o,W)=>{o=((o%W)+W)%W;g.drawImage(img,o,0);if(o>0)g.drawImage(img,o-W,0);};
function swayPost(cv,g,W,H,p,t,r,x){const sw=swipeAt(p,x);if(!sw)return;
  resetG(g);const T=copyOf(cv,'swT');g.clearRect(0,0,W,H);wrapX(g,T,sw.o*W,W);
  let L=sw.v*W/(x.fps||S.fps||30)*(p.blur??100)/100;// blur length in pixels: how far it moves in one frame
  L=Math.min(L,W*2);
  // box blur along x by repeated halving: each pass averages two copies d/2 either side, d = L/2, L/4, … (2^k samples in k passes)
  for(let d=L/2,k=0;d>=.75&&k<9;d/=2,k++){const C=copyOf(cv,'swB');resetG(g);g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter';g.globalAlpha=.5;
    wrapX(g,C,-d/2,W);wrapX(g,C,d/2,W);}
  resetG(g);}
function wanderAt(p,x){const lo0=p.distLo??(p.dist!=null?p.dist*.8:40),hi0=p.distHi??(p.dist!=null?p.dist*1.2:80),lo=Math.max(0,Math.min(lo0,hi0)),hi=Math.max(0,lo0,hi0);
  if(!x||!(hi>0))return {x:0,y:0};const dur=Math.max(.05,x.dur),N=Math.max(2,Math.round(dur/Math.max(.05,p.step||.45))),P=wanderPath(x.id+'#'+Math.round(p.seed||1),N),M=P.M,k=x.k||1;
  const u=clamp(x.t/dur,0,1);let i=0,hb=N-1;while(i<hb){const m=(i+hb+1)>>1;if(P.t[m]<=u)i=m;else hb=m-1;}
  // where the moves lead at these lengths, then the leftover (where they'd end up) taken off bit by bit so the end is the centre
  let ex=0,ey=0,px=0,py=0;for(let j=0;j<N;j++){const L=lo+(hi-lo)*M[j].q;ex+=M[j].dx*L;ey+=M[j].dy*L;if(j===i-1){px=ex;py=ey;}}
  const L=lo+(hi-lo)*M[i].q,ax=px-ex*P.t[i],ay=py-ey*P.t[i],bx=px+M[i].dx*L-ex*P.t[i+1],by=py+M[i].dy*L-ey*P.t[i+1];
  const e=glide(clamp((u-P.t[i])/Math.max(1e-9,P.t[i+1]-P.t[i]),0,1));
  return {x:(ax+(bx-ax)*e)*k,y:(ay+(by-ay)*e)*k};}
/* Blur: amount in project pixels. The layer is padded with its own edge pixels first, so a clip that fills the frame stays solid
   right up to the frame's edges instead of fading out there (a smaller clip, a shape or text still gets soft edges of its own). */
function blurPost(cv,g,W,H,p,lt,rnd,cx){const r=Math.max(0,+p.amount||0)*W/S.w*(cx&&cx.id==='preview'?3:1);if(r<.3)return;// the picker's small tile: shown stronger so it reads
  const pd=Math.ceil(r*3),P=scratch('BLUR',W+pd*2,H+pd*2),q=P.g;resetG(q);q.clearRect(0,0,W+pd*2,H+pd*2);q.imageSmoothingEnabled=false;
  q.drawImage(cv,pd,pd);q.drawImage(cv,0,0,W,1,pd,0,W,pd);q.drawImage(cv,0,H-1,W,1,pd,H+pd,W,pd);q.drawImage(cv,0,0,1,H,0,pd,pd,H);q.drawImage(cv,W-1,0,1,H,W+pd,pd,pd,H);
  q.drawImage(cv,0,0,1,1,0,0,pd,pd);q.drawImage(cv,W-1,0,1,1,W+pd,0,pd,pd);q.drawImage(cv,0,H-1,1,1,0,H+pd,pd,pd);q.drawImage(cv,W-1,H-1,1,1,W+pd,H+pd,pd,pd);
  resetG(g);g.clearRect(0,0,W,H);g.filter=`blur(${r.toFixed(2)}px)`;g.drawImage(P.cv,-pd,-pd);resetG(g);}
function vignettePost(cv,g,W,H,p){
  const a=p.amount/100,R=Math.hypot(W,H)/2,gr=g.createRadialGradient(W/2,H/2,R*(.7-.45*a),W/2,H/2,R);
  gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,`rgba(0,0,0,${.3+.65*a})`);
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore();
}
function grainPost(cv,g,W,H,p,t,r){
  const a=p.amount/100,s=scratch('grain',W,H);resetG(s.g);s.g.clearRect(0,0,W,H);
  const ox=(r()*256)|0,oy=(r()*256)|0;s.g.fillStyle=s.g.createPattern(noiseCanvas(),'repeat');s.g.translate(-ox,-oy);s.g.fillRect(ox,oy,W,H);
  s.g.setTransform(1,0,0,1,0,0);s.g.globalCompositeOperation='destination-in';s.g.drawImage(cv,0,0);
  g.save();g.globalAlpha=.6*a;g.globalCompositeOperation='overlay';g.drawImage(s.cv,0,0);g.restore();
  g.save();g.globalCompositeOperation='source-atop';g.globalAlpha=r()*.05*a;g.fillStyle='#fff';g.fillRect(0,0,W,H);g.restore();
}
/* FILM GRAIN: old film stock, as it shows on an edit. The picture itself is left alone; on top of it go
   - dust: soft white specks that last one frame, a few per frame (2–13 px on a 720-wide frame, a bit oval, a third of them two
     or three blobs together);
   - hairs: now and then a faint thin curl, for one frame;
   - scratches: thin bright vertical lines that stay for a stretch (about half a second to two), drifting slowly sideways (now
     and then sweeping across), flickering frame to frame and with gentle breaks along their length; some run only part of the height;
   - a touch of fine grain.
   Everything is picked from the frame number (at the project's frame rate) and the effect's id, so a frame looks the same on
   every playback and in the export. Sizes follow the frame's short side. */
function filmGrainPost(cv,g,W,H,p,t,r,x){
  const amt=clamp((p.amount??100)/100,0,1);if(amt<=0)return;
  const u=Math.min(W,H)/720,fps=(x&&x.fps)||S.fps||30,fi=Math.floor(t*fps+1e-6),salt=hashStr(String((x&&x.id)||'film'));
  const R=k=>rng((salt^Math.imul(k|0,0x9E3779B1))>>>0);
  // fine grain, on the picture itself
  const gn=(p.grain??10)/100;
  if(gn>0){const n=scratch('fgN',W,H);resetG(n.g);n.g.clearRect(0,0,W,H);const nr=R(fi*8+5),ox=(nr()*256)|0,oy=(nr()*256)|0;
    n.g.fillStyle=n.g.createPattern(noiseCanvas(),'repeat');n.g.translate(-ox,-oy);n.g.fillRect(ox,oy,W,H);resetG(n.g);
    n.g.globalCompositeOperation='destination-in';n.g.drawImage(cv,0,0);resetG(n.g);
    g.save();g.globalAlpha=.55*gn*amt;g.globalCompositeOperation='overlay';g.drawImage(n.cv,0,0);g.restore();}
  const L=scratch('fgL',W,H),sg=L.g;resetG(sg);sg.clearRect(0,0,W,H);
  const blob=(bx,by,rad,asp,ang,al)=>{sg.save();sg.translate(bx,by);sg.rotate(ang);sg.scale(asp,1);const gr=sg.createRadialGradient(0,0,0,0,0,rad);
    gr.addColorStop(0,`rgba(255,253,247,${al})`);gr.addColorStop(.5,`rgba(255,252,244,${al*.85})`);gr.addColorStop(1,'rgba(255,250,240,0)');
    sg.fillStyle=gr;sg.beginPath();sg.arc(0,0,rad,0,Math.PI*2);sg.fill();sg.restore();};
  // dust: how many this frame (Poisson, about 3 at 50%)
  const dr=R(fi*8+1),mean=(p.dust??50)/100*6;
  if(mean>0){let k=0,pr=dr();const lim=Math.exp(-mean);while(pr>lim&&k<40){k++;pr*=dr();}
    for(let i=0;i<k;i++){const cx=dr()*W,cy=dr()*H,sz=u*(2+Math.pow(dr(),2.2)*11),al=.4+dr()*.5,ang=dr()*Math.PI,asp=1+dr()*1.1;
      blob(cx,cy,sz/2,asp,ang,al);
      if(dr()<.35){const m=1+(dr()<.35);for(let b=0;b<m;b++){const a=dr()*Math.PI*2,d=sz*(.6+dr()*.7);blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d,sz*(.2+dr()*.25),1+dr()*.8,dr()*Math.PI,al*(.6+dr()*.4));}}}}
  // hairs: now and then, one frame
  const hr=R(fi*8+2);
  if(hr()<(p.hair??40)/100*.14){// a soft C-shaped curl: an arc of a circle, with a slight wobble
    const len=u*(22+hr()*55),sw=1.1+hr()*1.6,rad=len/sw,a0=hr()*Math.PI*2,cx=hr()*W,cy=hr()*H,wb=hr()*Math.PI*2;
    const pt=k=>{const a=a0+sw*k,rr=rad*(1+.12*Math.sin(k*5+wb));return [cx+Math.cos(a)*rr,cy+Math.sin(a)*rr];};
    const al=.22+hr()*.28,w=u*(.9+hr()*.8);sg.save();sg.lineCap='round';sg.lineJoin='round';
    for(const [lw,la] of [[w*2.6,al*.3],[w,al]]){sg.strokeStyle=`rgba(255,252,245,${la})`;sg.lineWidth=lw;sg.beginPath();for(let k=0;k<=20;k++){const q=pt(k/20);k?sg.lineTo(q[0],q[1]):sg.moveTo(q[0],q[1]);}sg.stroke();}
    sg.restore();}
  // scratches: three lanes, each on or off for stretches of its own length
  const sp=(p.scratch??55)/100;
  if(sp>0)for(let ln=0;ln<3;ln++){const lr=R(70001+ln*13),per=.55+lr()*1.4,off=lr()*per,ph=(t+off)/per,seg=Math.floor(ph),f=ph-seg;
    const s0=R(90001+ln*977+seg*7919);if(s0()>=sp*[.9,.55,.3][ln])continue;
    const a=s0()*.25,b=1-s0()*.25;if(f<a||f>b)continue;// on for most of its stretch
    const sweep=s0()<.18,v=sweep?(s0()<.5?-1:1)*(.18+s0()*.22)*W:(s0()-.5)*.11*W;// px per second
    const fr=R(fi*8+3+ln*101),since=(f-a)*per;let cx=s0()*W+v*since+(fr()-.5)*u*.9;
    if(fr()<.1)continue;// drops out for a frame now and then
    const full=s0()<.65,y0=full?0:s0()*H*.55,y1=full?H:Math.min(H,y0+H*(.25+s0()*.5)),base=.32+s0()*.5,al=base*(.55+.45*fr()),w=u*(1+s0()*1.1);
    let y=y0;while(y<y1){const ch=u*(30+fr()*110),m=fr()<.05?0:.55+.45*fr(),wx=Math.sin((y/H)*7+ln)*u*.6;
      if(m>0){sg.fillStyle=`rgba(255,252,246,${al*m*.22})`;sg.fillRect(cx+wx-w*1.6,y,w*3.2,Math.min(ch,y1-y));
        sg.fillStyle=`rgba(255,253,248,${al*m})`;sg.fillRect(cx+wx-w/2,y,w,Math.min(ch,y1-y));}
      y+=ch;}}
  // only on the clip's own pixels, lightening them
  resetG(sg);sg.globalCompositeOperation='destination-in';sg.drawImage(cv,0,0);resetG(sg);
  g.save();g.globalAlpha=amt;g.globalCompositeOperation='screen';g.drawImage(L.cv,0,0);g.restore();
}
function mirrorPost(cv,g,W,H,p){
  const ax=p.axis||'Horizontal';
  if(ax!=='Vertical'){const src=copyOf(cv,'mir');g.save();g.clearRect(W/2,0,W/2,H);g.translate(W,0);g.scale(-1,1);g.drawImage(src,0,0,W/2,H,0,0,W/2,H);g.restore();}
  if(ax!=='Horizontal'){const src=copyOf(cv,'mir2');g.save();g.clearRect(0,H/2,W,H/2);g.translate(0,H);g.scale(1,-1);g.drawImage(src,0,0,W,H/2,0,0,W,H/2);g.restore();}
}
