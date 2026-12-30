// Public OTP queue. Delivery is performed by the existing authenticated Google mail worker.
import {createClient} from 'npm:@supabase/supabase-js@2';
const headers={'Access-Control-Allow-Origin':'https://ewhafesta.github.io','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'요청을 확인해 주세요.'},405);
 try{
  const body=await req.json();
  if(body.action==='status')return reply({ready:true});
  if(body.action==='delivery-status'){
   if(!uuid.test(String(body.request_id||'')))return reply({error:'요청을 확인해 주세요.'},400);
   const r=await db.rpc('festa_otp_queue_status',{p_id:body.request_id});
   if(r.error)return reply({error:'발송 상태를 확인하지 못했어요.'},503);
   return reply({state:r.data});
  }
  const email=String(body.email||'').trim().toLowerCase();
  if(!/^[^\s@]+@(?:ewha\.ac\.kr|ewhain\.net)$/.test(email)||email.length>254)return reply({error:'이화 메일을 입력해 주세요.'},400);
  const ip=req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if(!ip)return reply({error:'네트워크 정보를 확인할 수 없어요.'},503);
  const r=await db.rpc('festa_otp_enqueue',{p_email:email,p_ip:ip});
  if(r.error){
   if(r.error.code==='P0001' && /요청이 많|이용이 제한/.test(r.error.message))return reply({error:'인증번호 요청이 많거나 이용이 제한됐어요. 1분 후 다시 시도해 주세요.'},429);
   console.error('queue_failed',r.error.code||'unknown');return reply({error:'메일 발송 요청을 등록하지 못했어요.'},503);
  }
  return reply({queued:true,request_id:r.data});
 }catch{return reply({error:'요청을 처리하지 못했어요.'},503)}
});
