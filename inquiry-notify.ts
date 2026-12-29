import { createClient } from "npm:@supabase/supabase-js@2";
const url = Deno.env.get("SUPABASE_URL")!;
const service = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {auth:{persistSession:false,autoRefreshToken:false}});
const key = Deno.env.get("RESEND_API_KEY");
const from = Deno.env.get("NOTIFY_FROM");
const admin = Deno.env.get("NOTIFY_ADMIN_EMAIL");
const ready = Boolean(key && from && admin);
const guestReady = ready && !from?.toLowerCase().includes("onboarding@resend.dev");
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
  if(b.action==="status") return reply({ready:guestReady,adminReady:ready});
  if(!ready) return reply({ready:false});
  if(b.action==="register" && !guestReady) return reply({ready:false});
  if(b.action==="register" && typeof b.code==="string" && /^[0-9a-f]{64}$/.test(b.code)) {
   const {data:id,error}=await service.rpc("festival_inquiry_mail_register",{p_code:b.code,p_email:typeof b.email==="string"?b.email:null,p_consent:b.consent===true});
   if(error || !id) return reply({error:"invalid"},400);
   await deliver(id,"guest"); return reply({ready:true,registered:true});
  }
  if(b.action==="wake" && typeof b.id==="string" && uuid.test(b.id) && ["admin","guest"].includes(b.kind)) {
   if(b.kind==="guest" && !guestReady) return reply({ready:false});
   await deliver(b.id,b.kind); return reply({ready:true});
  }
  return reply({error:"invalid"},400);
 } catch { return reply({error:"request"},400); }
});
