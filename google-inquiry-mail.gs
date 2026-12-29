const ENDPOINT = 'https://rmjwvfbhtesmhgmsgzeg.supabase.co/functions/v1/inquiry-notify';
function setup() {
  const token = ScriptApp.getIdentityToken();
  if (!token) throw new Error('Google identity permission is required');
  const claims = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString());
  console.log('AUDIENCE=' + claims.aud);
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'poll')) {
    ScriptApp.newTrigger('poll').timeBased().everyMinutes(5).create();
  }
}
function callEdge(action, extra) {
  const token = ScriptApp.getIdentityToken();
  if (!token) throw new Error('Identity unavailable');
  const res = UrlFetchApp.fetch(ENDPOINT, {method:'post', contentType:'application/json', headers:{Authorization:'Bearer ' + token}, payload:JSON.stringify(Object.assign({action:action},extra || {})), muteHttpExceptions:true});
  if (res.getResponseCode() !== 200) throw new Error('Connection unavailable: HTTP ' + res.getResponseCode() + ' ' + (JSON.parse(res.getContentText()).error || '')); 
  return JSON.parse(res.getContentText());
}
function poll() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const jobs = callEdge('google-poll').jobs || [];
    const props = PropertiesService.getScriptProperties();
    jobs.forEach(job => {
      const marker = 'sent_' + job.job;
      let sent = props.getProperty(marker) === 'yes';
      if (!sent) {
        try {
          MailApp.sendEmail(job.email, '해방이화 축제 1:1 문의에 답변이 등록됐어요', '홈페이지 1:1 문의에서 문의 확인 코드로 답변을 확인해 주세요.\nhttps://ewhafesta.github.io/ewha_festa/');
          props.setProperty(marker, 'yes');
          sent = true;
        } catch (e) { sent = false; }
      }
      try { callEdge('google-finish', {job:job.job, sent:sent}); if (sent) props.deleteProperty(marker); } catch (e) { /* retry acknowledgement */ }
    });
  } finally { lock.releaseLock(); }
}
