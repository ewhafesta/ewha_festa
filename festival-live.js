(() => {
'use strict';
const $=id=>document.getElementById(id);
const db=window.supabase?.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co','sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9',{auth:{storageKey:'ewha-festa-community-auth',persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const activities=['공연 같이 보기','부스 같이 돌기','사진 찍기','먹거리 즐기기','축제 산책'];
const places=['정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞','박물관 앞','스포츠트랙','기타 교내 장소'];
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n};
const btn=(t,fn,cls='live-secondary')=>{const b=node('button',t,cls);b.type='button';b.onclick=fn;return b};
const msg=t=>$('pageStatus').textContent=t;
const dialogMsg=t=>$('createStatus').textContent=t;
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t));
const local=t=>new Date(t+9*3600000).toISOString().slice(0,16);
async function rpc(name,args){if(!db)throw Error('연결을 불러오지 못했어요.');const {data,error}=await db.rpc(name,args);if(error)throw error;return data}
let kind='lounge',stream=null,photo='',email='',pending=null,session=null,otpAttempt=0;
const pages={live:0,lounge:0,mine:0};
const escErr=e=>e?.message||'처리하지 못했어요. 다시 시도해 주세요.';
function showForm(){ $('verifySection').hidden=true;$('createForm').hidden=false; }
async function open(type,action=null){
 kind=type;pending=action;dialogMsg('');$('createForm').reset();clearPhoto();
 $('dialogTitle').textContent=action?'이화 메일 인증':type==='lounge'?'벗 모집하기':'익명 현장 글쓰기';
 $('activityField').hidden=type!=='lounge'||!!action;$('meetFields').hidden=type!=='lounge'||!!action;
 $('createForm').hidden=type==='lounge';
 $('verifySection').hidden=type!=='lounge';
 $('codeForm').hidden=true;$('emailForm').hidden=false;
 if(type==='lounge'&&db){const r=await db.auth.getSession();session=r.data.session}
 if(type==='live'||session){$('verifySection').hidden=true;if(action){await action();return}showForm()}
 const now=Date.now();$('meetAt').min=local(now+10*60000);$('meetAt').max=local(now+48*3600000);$('meetAt').value=local(now+30*60000);
 $('createDialog').showModal();
}
function stopCamera(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('camera').srcObject=null;$('camera').hidden=true;$('takePhoto').hidden=true}
function clearPhoto(){stopCamera();photo='';$('preview').removeAttribute('src');$('preview').hidden=true;$('retake').hidden=true;$('startCamera').hidden=false}
$('closeCreate').onclick=()=>$('createDialog').close();
$('createDialog').addEventListener('close',()=>{clearPhoto();pending=null;otpAttempt++});

$('openCreate').onclick=()=>open('lounge').catch(e=>msg(escErr(e)));
$('emailForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button'),attempt=++otpAttempt;b.disabled=true;try{
 email=$('studentEmail').value.trim().toLowerCase();if(!/^[^\s@]+@(?:ewha\.ac\.kr|ewhain\.net)$/.test(email))throw Error('이화 메일 주소를 입력해 주세요.');
 if(!db)throw Error('연결을 불러오지 못했어요.');
 const endpoint='https://rmjwvfbhtesmhgmsgzeg.supabase.co/functions/v1/community-otp';
 const call=async body=>{const res=await fetch(endpoint,{method:'POST',headers:{apikey:'sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9','Content-Type':'application/json'},body:JSON.stringify(body)});const data=await res.json();if(!res.ok)throw Error(data.error||'메일을 보내지 못했어요.');return data};
 const result=await call({email});if(!result.queued)throw Error('메일 발송을 요청하지 못했어요.');
 dialogMsg('메일 발송을 기다리고 있어요. 최대 2분 정도 걸릴 수 있어요.');
 for(let i=0;i<48;i++){
  await new Promise(resolve=>setTimeout(resolve,5000));
  if(!$('createDialog').open||attempt!==otpAttempt)return;
  const state=await call({action:'delivery-status',request_id:result.request_id});
  if(state.state==='sent'){$('codeForm').hidden=false;dialogMsg('메일로 보낸 6자리 번호를 입력해 주세요.');return}
  if(state.state==='failed')throw Error('메일 발송에 실패했어요. 다시 요청해 주세요.');
 }
 throw Error('발송이 지연되고 있어요. 잠시 후 다시 요청해 주세요.');
 }catch(ex){dialogMsg(escErr(ex))}finally{b.disabled=false}};
$('codeForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{
 const r=await db.auth.verifyOtp({email,token:$('otp').value,type:'email'});if(r.error)throw r.error;session=r.data.session;
 dialogMsg('인증했어요.');if(pending){const fn=pending;pending=null;$('createDialog').close();await fn()}else showForm();
 }catch(ex){dialogMsg(escErr(ex))}finally{b.disabled=false}};
$('startCamera').onclick=async()=>{try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('카메라를 사용할 수 없는 브라우저예요. HTTPS 주소를 지원하는 브라우저에서 열어 주세요.');
 stopCamera();stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
 if(!$('createDialog').open){stopCamera();return}
 $('camera').srcObject=stream;$('camera').hidden=false;$('takePhoto').hidden=false;$('startCamera').hidden=true;dialogMsg('');
 }catch(e){dialogMsg(e.name==='NotAllowedError'?'카메라 권한을 허용해 주세요.':escErr(e))}};
$('takePhoto').onclick=()=>{const v=$('camera');if(!v.videoWidth){dialogMsg('카메라가 준비되면 다시 눌러 주세요.');return}
 const c=document.createElement('canvas'),scale=Math.min(1,720/v.videoWidth,720/v.videoHeight);c.width=Math.round(v.videoWidth*scale);c.height=Math.round(v.videoHeight*scale);c.getContext('2d').drawImage(v,0,0,c.width,c.height);
 photo=c.toDataURL('image/jpeg',.72);if(photo.length>400000)photo=c.toDataURL('image/jpeg',.45);
 stopCamera();$('preview').src=photo;$('preview').hidden=false;$('retake').hidden=false;dialogMsg('촬영한 사진을 확인해 주세요.');
};
$('retake').onclick=clearPhoto;
$('activityChecks').replaceChildren(...activities.map(a=>{const l=node('label'),i=node('input');i.type='checkbox';i.value=a;l.append(i,document.createTextNode(a));return l}));
$('place').replaceChildren(...places.map(a=>{const o=node('option',a);o.value=a;return o}));
$('capacity').replaceChildren(...[2,3,4,5,6].map(a=>{const o=node('option',a+'명');o.value=a;return o}));
$('createForm').onsubmit=async e=>{e.preventDefault();const b=e.currentTarget.querySelector('[type=submit]');b.disabled=true;try{
 const description=$('description').value.trim(),acts=[...$('activityChecks').querySelectorAll('input:checked')].map(i=>i.value);
 if(!photo||photo.length>400000)throw Error('현장 사진을 다시 촬영해 주세요.');
 if(description.length>1000)throw Error('설명은 최대 1,000자로 적어 주세요.');
 if(kind==='lounge'&&!acts.length)throw Error('함께할 활동을 하나 이상 선택해 주세요.');
 const meet=kind==='lounge'?new Date($('meetAt').value+':00+09:00'):null;
 if(meet&&!Number.isFinite(meet.getTime()))throw Error('시간을 확인해 주세요.');
 await rpc('festa_community_create',{p_kind:kind,p_activities:kind==='lounge'?acts:[],p_title:$('postTitle').value.trim(),p_description:description,p_place:$('place').value,p_detail:$('detail').value.trim(),p_meet_at:meet?.toISOString()||null,p_capacity:kind==='lounge'?Number($('capacity').value):null,p_photo:photo,p_consent:$('rights').checked});
 $('createDialog').close();pages[kind]=0;msg('글을 공개했어요.');await load(kind);if(kind==='lounge')await load('mine');
 }catch(ex){dialogMsg(escErr(ex))}finally{b.disabled=false}};
async function act(name,args,notice){try{await rpc(name,args);msg(notice);await load('lounge');await load('mine')}catch(e){msg(escErr(e))}}
function requireLogin(fn){return async()=>{const r=await db.auth.getSession();if(r.data.session)await fn();else await open('lounge',fn)}}
function card(r){
 const c=node('article',null,'live-card'),im=node('img',null,'community-photo');im.src=r.photo;im.alt='작성자가 촬영한 교내 현장 사진';im.loading='lazy';
 c.append(im,node('span',r.kind==='lounge'?(r.closed?'모집 종료':'벗 모집'):'익명 현장 소식','live-tag'),node('h3',r.title),node('p',r.description,'community-desc'),node('p',r.place+' · '+r.place_detail,'live-meta'),node('p',fmt(r.created_at),'live-meta'));
 if(r.kind==='lounge'){c.append(node('p',(r.activities||[]).join(' · '),'live-meta'),node('p',fmt(r.meet_at)+' · '+r.joined_count+'/'+r.capacity+'명','live-meta'))}
 const a=node('div',null,'live-actions');
 if(r.kind==='lounge'&&!r.closed&&new Date(r.meet_at)>new Date()){
  if(r.is_owner)a.append(btn('모집 종료',requireLogin(()=>act('festa_community_close',{p_id:r.id},'모집을 종료했어요.'))));
  else {const b=btn(r.joined?'참여 취소':'참여하기',requireLogin(()=>act('festa_community_join',{p_id:r.id,p_join:!r.joined},'참여 상태를 변경했어요.')));b.disabled=!r.joined&&r.joined_count>=r.capacity;a.append(b)}
 }
 a.append(btn('신고',async()=>{if(confirm('이 글을 신고할까요?')){try{await rpc('festa_community_report',{p_id:r.id});msg('신고를 전달했어요.')}catch(e){msg(escErr(e))}}}));c.append(a);return c
}
async function load(type){
 const id=type==='live'?'liveList':type==='lounge'?'loungeList':'mineList',box=$(id);
 try{
 const rows=await rpc('festa_community_list',{p_kind:type==='mine'?'lounge':type,p_page:pages[type],p_mine:type==='mine'});
 const data=rows||[];box.replaceChildren(...(data.length?data.slice(0,10).map(card):[node('p','아직 게시글이 없어요.','live-empty')]));
 if(type==='mine'){$('moreMine').hidden=data.length<=10;return}
 const pager=$(type+'Pager');pager.replaceChildren();
 if(pages[type]>0)pager.append(btn('이전',()=>{pages[type]--;load(type)}));
 if(data.length>10)pager.append(btn('다음',()=>{pages[type]++;load(type)}));
 if(pages[type]>0)pager.prepend(node('span',(pages[type]+1)+'페이지'));
 }catch(e){box.replaceChildren(node('p',escErr(e),'live-empty'))}
}
async function official(){try{const r=await db.from('festa_live_updates').select('title,message,place,status,starts_at,ends_at').eq('published',true).gt('ends_at',new Date().toISOString()).order('starts_at').limit(50);if(r.error)throw r.error;
 $('officialList').replaceChildren(...(r.data?.length?r.data.map(x=>{const c=node('article',null,'live-card');c.append(node('h3',x.title),node('p',x.message),node('p',[x.place,fmt(x.starts_at)+' ~ '+fmt(x.ends_at)].join(' · '),'live-meta'));return c}):[node('p','공식 안내가 없어요.','live-empty')]));
 }catch{}}
$('refreshLounge').onclick=()=>load('lounge');
$('moreMine').onclick=async()=>{pages.mine++;try{const rows=await rpc('festa_community_list',{p_kind:'lounge',p_page:pages.mine,p_mine:true});$('mineList').append(...rows.slice(0,10).map(card));$('moreMine').hidden=rows.length<=10}catch(e){msg(escErr(e))}};
load('lounge');load('mine');official();
})();
