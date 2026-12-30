// Deploy as Supabase Edge Function community-otp. Uses existing RESEND_API_KEY and NOTIFY_FROM.
import {createClient} from 'npm:@supabase/supabase-js@2';
const origin='https://ewhafesta.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Content-Type':'application/json','Cache-Control':'no-store'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return reply({error:'요청을 확인해 주세요.'},405);
 try{
  const body=await req.json();
  if(body.action==='status')return reply({ready:Boolean(Deno.env.get('RESEND_API_KEY')&&Deno.env.get('NOTIFY_FROM'))});
  const email=String(body.email||'').trim().toLowerCase();
  if(!/^[^\s@]+@(?:ewha\.ac\.kr|ewhain\.net)$/.test(email)||email.length>254)return reply({error:'이화 메일을 입력해 주세요.'},400);
  const forwarded=req.headers.get('x-forwarded-for')?.split(',');
  const ip=forwarded?.at(-1)?.trim();
  if(!ip)return reply({error:'네트워크 정보를 확인할 수 없어요.'},503);
  const reserved=await db.rpc('festa_community_mail_reserve',{p_email:email,p_ip:ip});
  if(reserved.error)return reply({error:'인증번호 요청이 많거나 이용이 제한됐어요. 잠시 후 다시 시도해 주세요.'},429);
  const key=Deno.env.get('RESEND_API_KEY'),from=Deno.env.get('NOTIFY_FROM');
  if(!key||!from)return reply({error:'메일 발송 설정을 확인해 주세요.'},503);
  const result=await db.auth.admin.generateLink({type:'magiclink',email});
  const code=result.data?.properties?.email_otp;
  if(result.error||!code||!/^\d{6}$/.test(code))return reply({error:'인증번호를 만들지 못했어요.'},503);
  const sent=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({from,to:[email],subject:'[EWHA FESTA] 이화 메일 인증번호',text:'벗과 함께 인증번호는 '+code+' 입니다.\n홈페이지에 번호를 입력해 주세요. 요청하지 않았다면 무시해 주세요.'})});
  if(!sent.ok)return reply({error:'메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'},503);
  return reply({sent:true});
 }catch{return reply({error:'요청을 처리하지 못했어요.'},503)}
});
