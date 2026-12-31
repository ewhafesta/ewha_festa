(() => {
'use strict';
const box=document.getElementById('officialList');
if(!box)return;
const db=window.supabase?.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co','sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const node=(tag,text,cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n};
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t));
(async()=>{
 try{
  if(!db)throw Error();
  const {data,error}=await db.from('festa_live_updates').select('title,message,place,status,starts_at,ends_at').eq('published',true).gt('ends_at',new Date().toISOString()).order('starts_at').limit(50);
  if(error)throw error;
  box.replaceChildren(...(data?.length?data.map(x=>{
   const entry=node('div','','live-entry'),heading=node('button',x.title,'live-entry-title'),dialog=node('dialog','','live-detail'),head=node('div','','live-detail-head'),close=node('button','목록으로','live-secondary'),c=node('article','','live-card');
   heading.type='button';close.type='button';close.onclick=()=>dialog.close();heading.onclick=()=>dialog.showModal();
   dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
   head.append(node('h2',x.title),close);
   c.append(node('p',x.message,'board-body'),node('p',[x.place,fmt(x.starts_at)+' ~ '+fmt(x.ends_at)].join(' · '),'live-meta'));dialog.append(head,c);entry.append(heading,dialog);return entry;
  }):[node('p','공식 안내가 없어요.','live-empty')]));
 }catch{box.replaceChildren(node('p','공식 안내를 불러오지 못했어요.','live-empty'))}
})();
})();
