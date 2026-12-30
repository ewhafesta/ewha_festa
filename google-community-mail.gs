// Add to the existing festival mail Apps Script project.
function setupCommunity() {
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'pollCommunity')) {
    ScriptApp.newTrigger('pollCommunity').timeBased().everyMinutes(1).create();
  }
}
function pollCommunity() {
  const lock=LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const props=PropertiesService.getScriptProperties();
    const saved=props.getProperties();
    Object.keys(saved).filter(k=>k.startsWith('community_sent_')).forEach(k=>{
      try { callEdge('community-finish',{id:k.slice('community_sent_'.length),sent:true}); props.deleteProperty(k); } catch(e) {}
    });
    const jobs=callEdge('community-poll').jobs || [];
    jobs.forEach(job=>{
      const marker='community_sent_'+job.id;
      let sent=props.getProperty(marker)==='yes';
      if (!sent) {
        try {
          MailApp.sendEmail(job.email,'[EWHA FESTA] 이화 메일 인증번호','벗과 함께 인증번호는 '+job.code+' 입니다.\n홈페이지에 번호를 입력해 주세요. 요청하지 않았다면 무시해 주세요.');
          props.setProperty(marker,'yes');sent=true;
        } catch(e) { sent=false; }
      }
      try { callEdge('community-finish',{id:job.id,sent:sent});if(sent)props.deleteProperty(marker); } catch(e) {}
    });
  } finally { lock.releaseLock(); }
}
