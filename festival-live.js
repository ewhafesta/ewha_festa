(() => {
'use strict';
const $=id=>document.getElementById(id),db=window.supabase?.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co','sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const activities=['공연 같이 보기','부스 같이 돌기','사진 찍기','먹거리 즐기기','축제 산책'],places=['정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞'];
const node=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const button=(txt,fn,cls='live-secondary')=>{const b=node('button',txt,cls);b.type='button';b.onclick=fn;return b};
const empty=(box,txt)=>box.replaceChildren(node('p',txt,'live-empty'));
const status=txt=>{$('pageStatus').textContent=txt};
let token=null;
try{token=localStorage.getItem('ewha-festa-lounge-token');if(!token){token=crypto.randomUUID();localStorage.setItem('ewha-festa-lounge-token',token)}}catch{token=null}
if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token||''))token=null;
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t));
const local=t=>new Date(t+9*3600000).toISOString().slice(0,16);
async function rpc(name,args){if(!db)throw Error('연결을 불러오지 못했어요.');const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
let filter='전체',liveRows=[],liveVersion=0,loungeVersion=0;
const categories=['전체','공연','부스','먹거리','안내','기타'];
function drawFilters(){const f=$('liveFilters');f.replaceChildren(...categories.map(c=>{const b=button(c,()=>{filter=c;drawFilters();drawLive()});b.setAttribute('aria-pressed',String(c===filter));return b}))}
function drawLive(){const rows=liveRows.filter(r=>filter==='전체'||r.category===filter),box=$('liveList');if(!rows.length)return empty(box,'현재 표시할 현장 안내가 없어요.');box.replaceChildren(...rows.map(r=>{const card=node('article',null,'live-card');card.append(node('span',r.status+' · '+r.category,'live-tag'),node('h3',r.title),node('p',r.message),node('p',[r.place,fmt(r.starts_at)+' ~ '+fmt(r.ends_at)].filter(Boolean).join(' · '),'live-meta'));return card}))}
async function loadLive(){const v=++liveVersion;$('refreshLive').disabled=true;empty($('liveList'),'현장 안내를 불러오고 있어요.');try{
 if(!db)throw Error();const now=new Date(),until=new Date(now.getTime()+12*3600000).toISOString();
 const {data,error}=await db.from('festa_live_updates').select('id,title,category,message,place,status,starts_at,ends_at').eq('published',true).gt('ends_at',now.toISOString()).lte('starts_at',until).order('starts_at').limit(100);
 if(error)throw error;if(v!==liveVersion)return;liveRows=data||[];drawLive();
 }catch{if(v===liveVersion)empty($('liveList'),'현장 안내를 불러오지 못했어요. 다시 시도해 주세요.')}finally{if(v===liveVersion)$('refreshLive').disabled=false}}
async function action(name,args,msg){try{await rpc(name,args);status(msg);await loadLounge()}catch(e){status(e.message||'처리하지 못했어요.')}}
function loungeCard(r,mine){const card=node('article',null,'live-card');card.append(node('span',r.state==='pending'?'검토 중':r.state==='rejected'?'반려':r.state==='closed'?'종료':r.joined_count>=r.capacity?'모집 마감':'모집 중','live-tag'),node('h3',r.activity),node('p',r.nickname+'의 모임'),node('p',fmt(r.meet_at)+' · '+r.place,'live-meta'),node('p',r.joined_count+' / '+r.capacity+'명','live-meta'));
 const actions=node('div',null,'live-actions');
 if(token&&r.is_owner&&['pending','approved'].includes(r.state))actions.append(button('모집 종료',()=>{if(confirm('이 모집을 종료할까요?'))action('festa_lounge_close',{p_id:r.id,p_token:token},'모집을 종료했어요.')}));
 else if(token&&r.state==='approved'&&new Date(r.meet_at)>new Date()){
  if(r.joined)actions.append(button('참여 취소',()=>action('festa_lounge_join',{p_id:r.id,p_token:token,p_join:false},'참여를 취소했어요.')));
  else{const b=button('참여하기',()=>action('festa_lounge_join',{p_id:r.id,p_token:token,p_join:true},'모임에 참여했어요.'),'live-primary');b.disabled=r.joined_count>=r.capacity;actions.append(b)}
  actions.append(button('신고',()=>{if(confirm('이 모집을 관리자에게 신고할까요?'))action('festa_lounge_report',{p_id:r.id,p_token:token},'신고를 전달했어요.')}))
 }
 card.append(actions);return card}
async function loadLounge(){const v=++loungeVersion;$('refreshLounge').disabled=true;empty($('loungeList'),'모임을 불러오고 있어요.');try{
 const [publicRows,mine]=await Promise.all([rpc('festa_lounge_list',{p_token:token,p_mine:false}),token?rpc('festa_lounge_list',{p_token:token,p_mine:true}):Promise.resolve([])]);
 if(v!==loungeVersion)return;
 if(publicRows?.length)$('loungeList').replaceChildren(...publicRows.map(r=>loungeCard(r,false)));else empty($('loungeList'),'아직 모집 중인 모임이 없어요.');
 if(mine?.length)$('mineList').replaceChildren(...mine.map(r=>loungeCard(r,true)));else empty($('mineList'),'내가 만든·참여한 모임이 없어요.');
 }catch{if(v===loungeVersion)empty($('loungeList'),'모임을 불러오지 못했어요. 다시 시도해 주세요.')}finally{if(v===loungeVersion)$('refreshLounge').disabled=false}}
for(const [id,values] of [['activity',activities],['place',places]])$(id).replaceChildren(...values.map(v=>{const o=node('option',v);o.value=v;return o}));
$('capacity').replaceChildren(...[2,3,4,5,6].map(v=>{const o=node('option',v+'명');o.value=String(v);return o}));
$('openCreate').onclick=()=>{if(!token){status('이 브라우저에서 저장소를 사용할 수 없어 모집할 수 없어요.');return}const now=Date.now();$('meetAt').min=local(now+10*60000);$('meetAt').max=local(now+48*3600000);$('meetAt').value=local(now+30*60000);$('createStatus').textContent='';$('createDialog').showModal()};
$('closeCreate').onclick=()=>$('createDialog').close();
$('createForm').onsubmit=async e=>{e.preventDefault();const save=e.currentTarget.querySelector('[type=submit]');save.disabled=true;$('createStatus').textContent='';try{
 const meet=new Date($('meetAt').value+':00+09:00');if(!Number.isFinite(meet.getTime()))throw Error('시간을 확인해 주세요.');
 await rpc('festa_lounge_create',{p_token:token,p_nickname:$('nickname').value.trim(),p_activity:$('activity').value,p_place:$('place').value,p_meet_at:meet.toISOString(),p_capacity:Number($('capacity').value)});
 $('createDialog').close();$('createForm').reset();status('모집글을 제출했어요. 관리자 검토 후 공개돼요.');await loadLounge();
 }catch(ex){$('createStatus').textContent=ex.message||'등록하지 못했어요.'}finally{save.disabled=false}};
$('refreshLive').onclick=loadLive;$('refreshLounge').onclick=loadLounge;
drawFilters();loadLive();loadLounge();
})();
