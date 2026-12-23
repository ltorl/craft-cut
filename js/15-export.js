'use strict';
/* =====================================================================
   EXPORT
   ===================================================================== */
let EXP=null;
function pickMime(){const c=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];return c.find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m))||'';}
function openExport(){if(projectEnd()<=0){toast('Add some clips before exporting');return;}const m=pickMime();
  $('#expRes').textContent=`${S.w}×${S.h}`;$('#expFps').textContent=S.fps+' fps';$('#expFmt').textContent=m?(m.includes('mp4')?'MP4':'WebM'):'—';
  $('#expBar').style.width='0';$('#expPct').textContent='0%';$('#expTime').textContent='Ready · '+fmtTC(projectEnd());$('#expGo').textContent='Start export';$('#expGo').disabled=false;$('#expCancel').textContent='Close';
  const ep=$('#expPrev');ep.width=480;ep.height=Math.round(480*S.h/S.w);renderFrame(0,view,RSf());ep.getContext('2d').drawImage(view,0,0,ep.width,ep.height);$('#expModal').classList.add('on');}
async function startExport(){
  const mime=pickMime();if(!mime||!view.captureStream){toast('This browser cannot record video — try Chrome');return;}
  ensureAudio();if(AC)try{await AC.resume();}catch(e){}
  await ensureMattes();// object layers' cut-outs, before the first frame is drawn
  pause();P.exporting=true;resizeView();seek(0);SEL_BEFORE=SEL;$('#expGo').disabled=true;$('#expGo').textContent='Rendering…';$('#expCancel').textContent='Cancel';
  await new Promise(r=>setTimeout(r,700));
  const vs=view.captureStream(S.fps),tracks=[...vs.getVideoTracks()];if(REC_DEST)tracks.push(...REC_DEST.stream.getAudioTracks());
  const rec=new MediaRecorder(new MediaStream(tracks),{mimeType:mime,videoBitsPerSecond:clamp(S.w*S.h*S.fps*.16,4e6,40e6)});
  const chunks=[];rec.ondataavailable=ev=>{if(ev.data&&ev.data.size)chunks.push(ev.data);};
  EXP={rec,chunks,mime,cancelled:false};
  rec.onstop=()=>{vs.getTracks().forEach(t=>t.stop());if(EXP.cancelled){$('#expTime').textContent='Cancelled';$('#expGo').disabled=false;$('#expGo').textContent='Start export';return;}
    const blob=new Blob(chunks,{type:mime.split(';')[0]}),url=URL.createObjectURL(blob),ext=mime.includes('mp4')?'mp4':'webm',name=($('#projName').value||'craftcut').replace(/[^\w\- ]+/g,'').trim()+'.'+ext;
    const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    $('#expTime').textContent=`Saved ${name} · ${(blob.size/1048576).toFixed(1)} MB`;$('#expPct').textContent='100%';$('#expBar').style.width='100%';
    $('#expGo').disabled=false;$('#expGo').textContent='Download again';$('#expGo').onclick=()=>{const b=document.createElement('a');b.href=url;b.download=name;b.click();};$('#expCancel').textContent='Done';};
  rec.start(250);P.t=0;P.playing=true;updPlayBtn();
}
let SEL_BEFORE=null;
function finishExport(){P.playing=false;P.exporting=false;updPlayBtn();if(EXP&&EXP.rec.state!=='inactive')EXP.rec.stop();resizeView();}
$('#expGo').onclick=startExport;
$('#expCancel').onclick=()=>{if(P.exporting){EXP.cancelled=true;finishExport();}else{$('#expModal').classList.remove('on');$('#expGo').onclick=startExport;}};
