import {createRemoteJWKSet,jwtVerify} from 'npm:jose@5';
import { createClient } from "npm:@supabase/supabase-js@2";
const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth:{persistSession:false,autoRefreshToken:false}});
const key = Deno.env.get("RESEND_API_KEY");
const from = Deno.env.get("NOTIFY_FROM");
const admin = Deno.env.get("NOTIFY_ADMIN_EMAIL");
const ready = Boolean(key && from && admin);
const audience = Deno.env.get('GOOGLE_SCRIPT_AUDIENCE');
const guestReady = Boolean(audience && admin);
const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const origin = "https://ewhafesta.github.io";
const headers = {"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const reply = (body: unknown, status=200) => new Response(JSON.stringify(body),{status,headers});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function deliver(id:string,kind:string) {
 const {data:job,error} = await service.rpc("festival_inquiry_mail_claim",{p_id:id,p_kind:kind});
 if(error || !job) return "skipped";
 let sent=false;
 try {
  const guest=kind === "guest";
  const res=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json","Idempotency-Key":job.job},body:JSON.stringify({from,to:[guest?job.email:admin],subject:guest?"해방이화 축제 1:1 문의에 답변이 등록됐어요":"해방이화 축제 새 1:1 문의가 등록됐어요",text:guest?"홈페이지 1:1 문의에서 문의 확인 코드로 답변을 확인해 주세요.\nhttps://ewhafesta.github.io/ewha_festa/":"관리자 페이지에서 새 문의를 확인해 주세요.\nhttps://ewhafesta.github.io/ewha_festa/inquiry-admin.html"})});
  sent=res.ok;
 } catch { /* retry later */ }
 await service.rpc("festival_inquiry_mail_finish",{p_job:job.job,p_sent:sent});
 return sent?"sent":"pending";
}
Deno.serve(async req=>{
 if(req.method==="OPTIONS") return new Response(null,{status:204,headers});
 if(req.method!=="POST") return reply({error:"method"},405);
 try {
  const raw=await req.text(); if(raw.length>2048) return reply({error:"size"},413);
  const b=JSON.parse(raw);
  if(b.action==='private-media') {
   if(typeof b.code!=='string' || !/^[0-9a-f]{64}$/.test(b.code)) return reply({error:'invalid'},400);
   const {data:row,error}=await service.rpc('festival_inquiry_lookup',{p_code:b.code});
   if(error || !row) return reply({error:'not-found'},404);
   const urls=[]; for(const path of (Array.isArray(row.answer_media)?row.answer_media:[]).slice(0,4)) {
    if(typeof path!=='string' || !new RegExp('^notices/[0-9a-f-]{36}[.](jpg|png|webp|gif)$').test(path)) continue;
    const {data,error}=await service.storage.from('notice-media').createSignedUrl(path,900);
    if(!error && data) urls.push(data.signedUrl);
   }
   return reply({urls});
  }
  if(b.action==="status") return reply({ready:guestReady,adminReady:ready});
  if(b.action==='community-poll' || b.action==='community-finish') {
   if(!guestReady) return reply({error:'unavailable'},503);
   const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
   let claims; try { ({payload:claims}=await jwtVerify(token,googleKeys,{issuer:['https://accounts.google.com','accounts.google.com'],audience})); } catch { return reply({error:'unauthorized'},401); }
   if(claims.email_verified!==true || typeof claims.email!=='string' || claims.email.toLowerCase()!==admin!.toLowerCase()) return reply({error:'forbidden'},403);
   if(b.action==='community-finish'){
    if(typeof b.id!=='string'||!uuid.test(b.id)||typeof b.sent!=='boolean')return reply({error:'invalid'},400);
    const r=await service.rpc('festa_otp_queue_finish',{p_id:b.id,p_sent:b.sent});
    return r.error?reply({error:'finish'},500):reply({ok:true});
   }
   const r=await service.rpc('festa_otp_queue_claim');if(r.error)return reply({error:'queue'},500);
   const jobs=[];
   for(const job of (r.data||[])){
    const generated=await service.auth.admin.generateLink({type:'magiclink',email:job.email});
    const code=generated.data?.properties?.email_otp;
    if(generated.error||!code||!/^\d{6}$/.test(code)){
     await service.rpc('festa_otp_queue_finish',{p_id:job.id,p_sent:false});continue;
    }
    jobs.push({id:job.id,email:job.email,code});
   }
   return reply({jobs});
  }
  if(b.action==='google-poll' || b.action==='google-finish') {
   if(!guestReady) return reply({error:'unavailable'},503);
   const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');
   let claims; try { ({payload:claims}=await jwtVerify(token,googleKeys,{issuer:['https://accounts.google.com','accounts.google.com'],audience})); } catch { return reply({error:'unauthorized'},401); }
   if(claims.email_verified!==true || typeof claims.email!=='string' || claims.email.toLowerCase()!==admin!.toLowerCase()) return reply({error:'forbidden'},403);
   if(b.action==='google-finish') {
    if(typeof b.job!=='string' || !uuid.test(b.job) || typeof b.sent!=='boolean') return reply({error:'invalid'},400);
    const {data:job,error}=await service.from('festival_inquiry_mail_jobs').select('id').eq('id',b.job).eq('kind','guest').eq('state','sending').maybeSingle();
    if(error || !job) return reply({error:'invalid'},400);
    const result=await service.rpc('festival_inquiry_mail_finish',{p_job:b.job,p_sent:b.sent});
    if(result.error) return reply({error:'finish'},500);
    return reply({ok:true});
   }
   const {data:rows,error}=await service.from('festival_inquiry_mail_jobs').select('inquiry_id').eq('kind','guest').in('state',['pending','failed','sending']).lt('attempts',5).gt('updated_at',new Date(Date.now()-86400000).toISOString()).order('updated_at').limit(10);
   if(error) return reply({error:'queue'},500);
   const jobs=[];
   for(const row of rows||[]) { const {data:job}=await service.rpc('festival_inquiry_mail_claim',{p_id:row.inquiry_id,p_kind:'guest'}); if(job?.email) jobs.push(job); }
   return reply({jobs});
  }
  if(!ready && !guestReady) return reply({ready:false});
  if(b.action==="register" && !guestReady) return reply({ready:false});
  if(b.action==="register" && typeof b.code==="string" && /^[0-9a-f]{64}$/.test(b.code)) {
   const {data:id,error}=await service.rpc("festival_inquiry_mail_register",{p_code:b.code,p_email:typeof b.email==="string"?b.email:null,p_consent:b.consent===true});
   if(error || !id) return reply({error:"invalid"},400);
   return reply({ready:true,registered:true});
  }
  if(b.action==="wake" && typeof b.id==="string" && uuid.test(b.id) && ["admin","guest"].includes(b.kind)) {
   if(b.kind==="guest") return reply({ready:guestReady});
   await deliver(b.id,b.kind); return reply({ready:true});
  }
  return reply({error:"invalid"},400);
 } catch { return reply({error:"request"},400); }
});
