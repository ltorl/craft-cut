'use strict';
/* =====================================================================
   PLAYBACK LOOP
   ===================================================================== */
// timeline length you can scrub/play through (black past the last clip)
function play(){ensureAudio();const end=projectEnd();if(end>0&&Math.abs(P.t-end)<.02)P.t=0;
  P.stopAt=(end>0&&P.t<end)?end:Infinity;P.playing=true;updPlayBtn();}
// times always land on whole frames (independent of the Snap toggle)
const fq=t=>Math.round(t*S.fps+1e-6)/S.fps;
function pause(){P.playing=false;P.t=Math.floor(P.t*S.fps+1e-6)/S.fps;updPlayBtn();dirty=true;updatePlayheadUI();}
function togglePlay(){P.playing?pause():play();}
function seek(t,exact){P.t=Math.max(0,exact?t:fq(t));if(P.t>TL.total-5){TL.extent=P.t+(tlScroll.clientWidth/TL.pps);renderTimeline();}dirty=true;updatePlayheadUI();syncInspector();}
function updPlayBtn(){$('#tpPlay').innerHTML=icon(P.playing?'pause':'play',18);}
const anims=new Set();let lastTs=0;
function loop(ts){
  const dt=lastTs?Math.min(.1,(ts-lastTs)/1000):0;lastTs=ts;
  if(P.playing){P.t+=dt;const end=P.exporting?projectEnd():(P.stopAt||projectEnd());
    if(P.t>=end){if(P.exporting){P.t=end;finishExport();}else if(P.loop&&projectEnd()>0&&end===projectEnd())P.t=0;else{P.t=end;pause();}}
    dirty=true;updatePlayheadUI();autoScroll();}
  syncMedia(P.t,P.playing);
  if(dirty){dirty=false;renderFrame(P.t,view,RSf());drawOverlay();if(!P.exporting)syncInspector();
    if(P.exporting){const ep=$('#expPrev'),g=ep.getContext('2d');g.drawImage(view,0,0,ep.width,ep.height);const end=projectEnd();$('#expBar').style.width=(P.t/end*100)+'%';$('#expPct').textContent=Math.round(P.t/end*100)+'%';$('#expTime').textContent=fmtTC(P.t)+' / '+fmtTC(end);}}
  const now=performance.now()/1000;for(const a of anims){if(!a.cv.isConnected){anims.delete(a);continue;}a.fn(now-a.t0);}
  requestAnimationFrame(loop);
}
