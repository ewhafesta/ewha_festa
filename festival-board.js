(() => {
'use strict';
const $=id=>document.getElementById(id);
const db=window.supabase?.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co','sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'ewha-live-board-anon'}});
const places=['정문','ECC 앞','잔디광장','학생문화관 앞','학생식당 앞','대강당 앞','박물관 앞','스포츠트랙','기타 교내 장소'];
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!=null)n.textContent=t;if(cls)n.className=cls;return n};
const btn=(t,fn)=>{const b=node('button',t,'live-secondary');b.type='button';b.onclick=fn;return b};
const msg=t=>$('pageStatus').textContent=t;
const error=e=>e?.message||'처리하지 못했어요. 다시 시도해 주세요.';
let token;try{token=localStorage.getItem('ewha-live-board-token');if(!token){token=crypto.randomUUID();localStorage.setItem('ewha-live-board-token',token)}}catch{token=crypto.randomUUID()}
async function rpc(name,args){if(!db)throw Error('연결을 불러오지 못했어요.');const r=await db.rpc(name,args);if(r.error)throw r.error;return r.data}
const fmt=t=>new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(t));
function options(id,all){const el=$(id);if(all){const o=node('option','전체 장소');o.value='';el.append(o)}places.forEach(p=>{const o=node('option',p);o.value=p;el.append(o)})}
options('boardPlace',true);options('writePlace',false);
let page=0,filters={place:'',status:'',search:''},version=0;
function commentForm(post,parent,onDone){
 const f=node('form',null,'board-comment-form'),nick=node('input'),body=node('textarea'),save=node('button',parent?'답글 등록':'댓글 등록','live-primary');
 nick.placeholder='닉네임';nick.maxLength=20;nick.required=true;body.placeholder=parent?'답글을 적어 주세요':'댓글을 적어 주세요';body.maxLength=1000;body.required=true;body.rows=3;save.type='submit';
 f.append(nick,body,save);f.onsubmit=async e=>{e.preventDefault();save.disabled=true;try{await rpc('festa_live_comment_create',{p_id:post,p_parent:parent,p_nickname:nick.value.trim(),p_body:body.value.trim()});f.reset();await onDone();msg('댓글을 등록했어요.')}catch(ex){msg(error(ex))}finally{save.disabled=false}};return f
}
async function comments(post,parent,box,index=0,append=false){
 try{const rows=await rpc('festa_live_comments',{p_id:post,p_parent:parent,p_page:index})||[];
 if(!append)box.replaceChildren();
 rows.slice(0,10).forEach(r=>{
  const c=node('div',null,'board-comment');c.append(node('strong',r.nickname),node('p',r.body,'board-body'),node('small',fmt(r.created_at),'live-meta'));
  if(!parent){
   const replyBox=node('div',null,'board-replies'),formBox=node('div');
   c.append(btn('답글 쓰기',()=>{if(formBox.childElementCount)formBox.replaceChildren();else formBox.append(commentForm(post,r.id,async()=>{formBox.replaceChildren();await comments(post,r.id,replyBox)}))}));
   if(r.replies>0)c.append(btn('답글 '+r.replies+'개 보기',()=>comments(post,r.id,replyBox)));
   c.append(formBox,replyBox);
  }box.append(c)
 });
 if(!rows.length&&!append)box.append(node('p','아직 작성된 내용이 없어요.','live-muted'));
 if(rows.length>10){const more=btn('더 보기',()=>{more.remove();comments(post,parent,box,index+1,true)});box.append(more)}
 }catch(e){if(!append)box.replaceChildren(node('p',error(e),'live-muted'));else msg(error(e))}
}
function card(r){
 const entry=node('div',null,'live-entry'),heading=node('button',r.title,'live-entry-title'),dialog=node('dialog',null,'live-detail');
 heading.type='button';
 const c=node('article',null,'live-card');c.append(node('span',r.live_status+' · '+r.place,'live-tag'),node('p',r.description,'board-body'),node('p',r.nickname+' · '+fmt(r.created_at),'live-meta'));
 const head=node('div',null,'live-detail-head'),close=btn('목록으로',()=>dialog.close());
 head.append(node('h2',r.title),close);dialog.append(head,c);entry.append(heading,dialog);
 heading.onclick=()=>dialog.showModal();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 if(r.photos?.length){const ph=node('div',null,'board-photos');r.photos.forEach(src=>{const im=node('img');im.src=src;im.alt='현장 사진';im.loading='lazy';ph.append(im)});c.append(ph)}
 const stateLabel=node('label','현장 상태 변경 '),stateSelect=node('select');
 ['시작전','진행중','완료'].forEach(v=>{const o=node('option',v);o.value=v;stateSelect.append(o)});
 stateSelect.value=r.live_status==='종료'?'완료':r.live_status;
 stateSelect.onchange=async()=>{const previous=r.live_status;stateSelect.disabled=true;try{
  const value=await rpc('festa_live_set_status',{p_id:r.id,p_status:stateSelect.value,p_token:token});
  r.live_status=value;c.querySelector('.live-tag').textContent=value+' · '+r.place;msg('현장 상태를 변경했어요.');
  if(filters.status&&filters.status!==value)await load();
 }catch(e){stateSelect.value=previous;msg(error(e))}finally{stateSelect.disabled=false}};
 stateLabel.append(stateSelect);c.append(stateLabel);
 const actions=node('div',null,'live-actions'),like=btn((r.liked?'♥':'♡')+' '+r.likes,async()=>{like.disabled=true;try{await rpc('festa_live_like',{p_id:r.id,p_token:token,p_like:!r.liked});r.liked=!r.liked;r.likes+=r.liked?1:-1;like.textContent=(r.liked?'♥':'♡')+' '+r.likes;like.setAttribute('aria-pressed',String(r.liked))}catch(e){msg(error(e))}finally{like.disabled=false}});like.setAttribute('aria-pressed',String(r.liked));
 const details=node('details'),summary=node('summary','댓글 '+r.comments+'개'),list=node('div'),form=commentForm(r.id,null,async()=>{await comments(r.id,null,list);r.comments++;summary.textContent='댓글 '+r.comments+'개'});details.append(summary,list,form);let loaded=false;details.addEventListener('toggle',()=>{if(details.open&&!loaded){loaded=true;comments(r.id,null,list)}});
 actions.append(like,btn('신고',async()=>{if(confirm('이 글을 신고할까요?'))try{await rpc('festa_community_report',{p_id:r.id});msg('신고를 전달했어요.')}catch(e){msg(error(e))}}));c.append(actions,details);return entry
}
async function load(){
 const v=++version;try{
 const rows=await rpc('festa_live_list',{p_page:page,p_place:filters.place,p_status:filters.status,p_search:filters.search,p_token:token})||[];
 if(v!==version)return;
 $('liveList').replaceChildren(...(rows.length?rows.slice(0,10).map(card):[node('p','조건에 맞는 현장 글이 없어요.','live-empty')]));
 const p=$('livePager');p.replaceChildren();if(page>0)p.append(btn('이전',()=>{page--;load()}));p.append(node('span',(page+1)+'페이지'));if(rows.length>10)p.append(btn('다음',()=>{page++;load()}));
 }catch(e){if(v===version)$('liveList').replaceChildren(node('p',error(e),'live-empty'))}
}
$('boardFilters').onsubmit=e=>{e.preventDefault();filters={place:$('boardPlace').value,status:$('boardState').value,search:$('boardSearch').value.trim()};page=0;load()};
$('boardPlace').onchange=$('boardState').onchange=()=>$('boardFilters').requestSubmit();
$('openLive').onclick=()=>{$('boardForm').reset();$('boardFormStatus').textContent='';$('boardDialog').showModal()};
$('closeBoard').onclick=()=>$('boardDialog').close();
async function image(file){
 if(!file.type.startsWith('image/'))throw Error('이미지 파일만 첨부할 수 있어요.');
 if(file.size>20*1024*1024)throw Error('사진은 장당 20MB 이하로 선택해 주세요.');
 const url=URL.createObjectURL(file);try{
 const im=new Image();im.src=url;await im.decode();const scale=Math.min(1,900/im.width,900/im.height),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 let result=c.toDataURL('image/jpeg',.7);if(result.length>400000)result=c.toDataURL('image/jpeg',.4);if(result.length>400000)throw Error('사진 크기를 줄여 주세요.');return result;
 }finally{URL.revokeObjectURL(url)}
}
$('boardForm').onsubmit=async e=>{
 e.preventDefault();const b=e.currentTarget.querySelector('[type=submit]'),top=document.querySelector('[form=boardForm]');b.disabled=true;top.disabled=true;try{
 const files=[...$('writePhotos').files];if(files.length>2)throw Error('사진은 최대 2장까지 첨부할 수 있어요.');
 const photos=await Promise.all(files.map(image));
 await rpc('festa_live_create',{p_title:$('writeTitle').value.trim(),p_nickname:$('writeNickname').value.trim(),p_description:$('writeBody').value.trim(),p_place:$('writePlace').value,p_status:$('writeState').value,p_photos:photos,p_consent:$('boardRights').checked});
 $('boardDialog').close();page=0;filters={place:'',status:'',search:''};$('boardFilters').reset();msg('현장 글을 공개했어요.');await load();
 }catch(ex){$('boardFormStatus').textContent=error(ex)}finally{b.disabled=false;top.disabled=false}
};
load();
})();
