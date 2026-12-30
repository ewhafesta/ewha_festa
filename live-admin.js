(() => {
'use strict';
const $=id=>document.getElementById(id),storage={getItem(k){return localStorage.getItem(k)||sessionStorage.getItem(k)},setItem(k,v){const to=$('remember').checked?localStorage:sessionStorage,other=$('remember').checked?sessionStorage:localStorage;other.removeItem(k);to.setItem(k,v)},removeItem(k){localStorage.removeItem(k);sessionStorage.removeItem(k)}};
const db=window.supabase?.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co','sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9',{auth:{persistSession:true,autoRefreshToken:true,storage}});
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n};
const btn=(t,fn)=>{const b=node('button',t,'live-secondary');b.type='button';b.onclick=fn;return b};
const status=t=>$('adminStatus').textContent=t;
const local=t=>new Date(new Date(t).getTime()+9*3600000).toISOString().slice(0,16);
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t));
let editing=null,allowed=false;
function reset(){editing=null;$('updateForm').reset();$('starts').value=local(Date.now());$('ends').value=local(Date.now()+2*3600000)}
async function auth(){if(!db){status('연결을 불러오지 못했어요.');return}const {data:{session}}=await db.auth.getSession();let ok=false;if(session){const r=await db.rpc('is_festival_admin');ok=!r.error&&r.data===true}
 allowed=ok;$('auth').hidden=ok;$('panel').hidden=!ok;if(ok){status('관리자 로그인 완료');await load()}else if(session)status('관리자 권한이 없는 계정이에요.');}
async function load(){if(!allowed)return;try{
 const [u,m]=await Promise.all([db.from('festa_live_updates').select('*').order('updated_at',{ascending:false}).limit(100),db.rpc('festa_lounge_moderate_list')]);
 if(u.error)throw u.error;if(m.error)throw m.error;
 $('updates').replaceChildren(...(u.data||[]).map(r=>{const c=node('article',null,'live-card');c.append(node('span',(r.published?'공개':'비공개')+' · '+r.status,'live-tag'),node('h3',r.title),node('p',fmt(r.starts_at)+' ~ '+fmt(r.ends_at),'live-meta'),btn('수정',()=>{editing=r.id;for(const k of ['title','category','message'])$(k).value=r[k];$('location').value=r.place;$('updateState').value=r.status;$('starts').value=local(r.starts_at);$('ends').value=local(r.ends_at);$('published').checked=r.published;$('updateForm').scrollIntoView({block:'start'})}),btn(r.published?'비공개로 전환':'공개하기',()=>run(async()=>{const {error}=await db.from('festa_live_updates').update({published:!r.published,updated_at:new Date().toISOString()}).eq('id',r.id);if(error)throw error;await load()})));return c}));
 const rows=m.data||[];const visible=rows.filter(r=>['pending','approved'].includes(r.state)||r.reports>0);
 $('moderation').replaceChildren(...(visible.length?visible.map(r=>{const c=node('article',null,'live-card');c.append(node('span',r.state+' · 신고 '+r.reports+'건','live-tag'),node('h3',r.activity),node('p',r.nickname+' · '+r.place),node('p',fmt(r.meet_at)+' · '+r.capacity+'명','live-meta'));for(const [label,state] of [['승인','approved'],['반려','rejected'],['종료','closed']])c.append(btn(label,()=>run(async()=>{const a=await db.rpc('festa_lounge_moderate',{p_id:r.id,p_state:state});if(a.error)throw a.error;await load()})));return c}):[node('p','검토할 모집글이 없어요.','live-empty')]));
 }catch(e){status(e.message||'목록을 불러오지 못했어요.')}}
async function run(fn){try{await fn()}catch(e){status(e.message||'처리하지 못했어요.')}}
$('login').onsubmit=async e=>{e.preventDefault();await run(async()=>{const r=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(r.error)throw r.error;$('password').value='';await auth()})};
$('logout').onclick=()=>run(async()=>{await db.auth.signOut();await auth()});
$('reset').onclick=reset;$('reload').onclick=()=>run(load);
$('updateForm').onsubmit=async e=>{e.preventDefault();await run(async()=>{
 const start=new Date($('starts').value+':00+09:00'),end=new Date($('ends').value+':00+09:00');if(!Number.isFinite(start.getTime())||end<=start)throw Error('종료 시간을 확인해 주세요.');
 const payload={title:$('title').value.trim(),category:$('category').value,message:$('message').value.trim(),place:$('location').value.trim(),status:$('updateState').value,starts_at:start.toISOString(),ends_at:end.toISOString(),published:$('published').checked,updated_at:new Date().toISOString()};
 const r=editing?await db.from('festa_live_updates').update(payload).eq('id',editing):await db.from('festa_live_updates').insert(payload);if(r.error)throw r.error;reset();status('현장 안내를 저장했어요.');await load();
 })};
reset();run(auth);
})();
