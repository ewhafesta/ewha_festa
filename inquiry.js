(function(){
'use strict';
const API='https://rmjwvfbhtesmhgmsgzeg.supabase.co/rest/v1/rpc/';
const KEY='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
const faq=document.getElementById('faq'),formPage=document.getElementById('inquiry-form-mount');if(!faq&&!formPage)return;
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
const style=el('style');style.textContent='.inquiry-section{max-width:1100px;margin:auto;padding:52px 24px;color:#173d30;scroll-margin-top:80px}.inquiry-section h2,.inquiry-section h3{margin:0 0 12px}.inquiry-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:18px}.inquiry-box{border:1px solid #b5d5c3;border-radius:18px;background:#fbfffb;padding:20px}.inquiry-section form{display:grid;gap:10px}.inquiry-section label{font-weight:650}.inquiry-section input:not([type=checkbox]),.inquiry-section textarea{box-sizing:border-box;width:100%;font:inherit;border:1px solid #8eae9c;border-radius:10px;padding:10px;background:white;color:#173d30}.inquiry-section textarea{resize:vertical;min-height:125px}.inquiry-section button,.inquiry-admin button{font:inherit;border:1px solid #438269;border-radius:999px;background:#247657;color:white;padding:8px 15px;cursor:pointer}.inquiry-section button:disabled{opacity:.6;cursor:wait}.inquiry-consent{display:flex;align-items:flex-start;gap:8px;font-size:.9rem}.inquiry-consent input{margin-top:4px;flex:none}.inquiry-help,.inquiry-message{font-size:.88rem;color:#4b6557}.inquiry-message{min-height:1.3em}.inquiry-result,.inquiry-code{overflow-wrap:anywhere;white-space:pre-wrap}.inquiry-code{font-family:monospace}.inquiry-heading{display:flex;align-items:center;justify-content:space-between;gap:8px 14px;flex-wrap:wrap;margin-bottom:12px}.inquiry-heading h2{margin:0}.inquiry-heading button{font-size:.88rem;padding:6px 12px}.inquiry-public{margin:0 0 24px}.inquiry-public>.inquiry-message:empty{min-height:0;margin:0}.inquiry-section>.inquiry-help{margin:0 0 12px}.inquiry-public-list{display:grid;gap:10px}.inquiry-public-list details{border:1px solid #b5d5c3;border-radius:14px;background:#fbfffb;padding:14px 18px}.inquiry-public-list summary{cursor:pointer;font-weight:700}.inquiry-public-list p{white-space:pre-wrap;overflow-wrap:anywhere}.inquiry-section [hidden]{display:none!important}';style.textContent+='.inquiry-email:not([hidden]){display:grid;gap:8px;padding:12px;border:1px solid #b5d5c3;border-radius:12px}';style.textContent+='.inquiry-answer-photos{display:grid;gap:8px}.inquiry-answer-photos img{max-width:100%;height:auto;border-radius:10px}.inquiry-page-nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.inquiry-page-nav [aria-current=page]{background:#174c36}';style.textContent+='.inquiry-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:14px}.inquiry-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:8px 17px;border:1px solid #438269;border-radius:8px;color:#174f40;background:#f5fff7;text-decoration:none;font-weight:650}.inquiry-actions .inquiry-primary{background:#174f40;color:white}.inquiry-actions a:focus-visible{outline:2px solid #174f40;outline-offset:3px}.inquiry-actions a:hover{text-decoration:underline}@media(max-width:520px){.inquiry-actions a{flex:1}}';document.head.append(style);
const section=el('section','inquiry-section');section.id='inquiries';section.setAttribute('aria-labelledby','inquiry-title');
const title=el(formPage?'h1':'h2','section-title','1:1 문의');title.id='inquiry-title';
async function rpc(name,body={}){const r=await fetch(API+name,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});if(!r.ok)throw Error('Request failed');return r.json();}
let mediaDb;
async function answerView(container,row,privateCode){
 container.replaceChildren(el('strong','','Q. '+row.title),el('p','',row.question),el('strong','','A.'),el('p','',row.answer||'아직 답변이 등록되지 않았습니다.'));
 if(!Array.isArray(row.answer_media)||!row.answer_media.length)return;
 const area=el('div','inquiry-answer-photos');container.append(area);
 try{
  let urls=[];
  if(privateCode){const r=await fetch('https://rmjwvfbhtesmhgmsgzeg.supabase.co/functions/v1/inquiry-notify',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({action:'private-media',code:privateCode}),cache:'no-store'});if(!r.ok)throw Error();urls=(await r.json()).urls||[];}
  else{if(!mediaDb&&window.supabase)mediaDb=window.supabase.createClient('https://rmjwvfbhtesmhgmsgzeg.supabase.co',KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});if(!mediaDb)throw Error();for(const path of row.answer_media.slice(0,4)){const {data,error}=await mediaDb.storage.from('notice-media').createSignedUrl(path,900);if(!error&&data)urls.push(data.signedUrl);}}
  for(const raw of urls){const u=new URL(raw);if(u.origin!=='https://rmjwvfbhtesmhgmsgzeg.supabase.co'||!u.pathname.startsWith('/storage/v1/object/sign/notice-media/notices/'))continue;const img=el('img');img.alt='답변 첨부 사진';img.loading='lazy';img.src=u.href;area.append(img);}
 }catch{area.textContent='첨부 사진을 불러오지 못했습니다.';}
}
if(formPage){
const intro=el('p','inquiry-help','로그인 없이 문의하고, 발급받은 문의 코드로 답변을 확인할 수 있어요. 개인정보는 적지 말아 주세요.');
const grid=el('div','inquiry-grid'),write=el('div','inquiry-box'),lookup=el('div','inquiry-box');
write.append(el('h3','','문의 등록'));const form=el('form');
const titleLabel=el('label','','문의 제목'),subject=el('input');subject.id='inquiry-subject';titleLabel.htmlFor=subject.id;subject.required=true;subject.maxLength=160;
const qLabel=el('label','','문의 내용'),question=el('textarea');question.id='inquiry-question';qLabel.htmlFor=question.id;question.required=true;question.maxLength=4000;
const consentLabel=el('label','inquiry-consent'),consent=el('input');consent.type='checkbox';consent.required=true;consentLabel.append(consent,el('span','','질문 내용과 관리자의 답변이 전체 공개될 수 있음에 동의합니다.'));
const submit=el('button','','문의 등록하기');submit.type='submit';const message=el('p','inquiry-message');message.setAttribute('role','status');
const codeBox=el('div','inquiry-code');codeBox.hidden=true;const codeText=el('p');codeText.dataset.i18nSkip='';const copy=el('button','','문의 코드 복사');copy.type='button';codeBox.append(el('p','','답변 확인용 문의 코드입니다. 안전한 곳에 저장해 주세요. 코드를 아는 사람은 답변을 볼 수 있어요.'),codeText,copy);
form.append(titleLabel,subject,qLabel,question,consentLabel,submit,message);write.append(form,codeBox);
lookup.id='lookup';lookup.tabIndex=-1;lookup.append(el('h3','','내 문의 확인'));const lookupForm=el('form'),codeLabel=el('label','','문의 코드'),code=el('input');code.id='inquiry-code-input';codeLabel.htmlFor=code.id;code.required=true;code.minLength=64;code.maxLength=64;code.autocomplete='off';code.spellcheck=false;code.setAttribute('autocapitalize','off');
const find=el('button','','답변 확인하기');find.type='submit';const lookupStatus=el('p','inquiry-message');lookupStatus.setAttribute('role','status');const result=el('div','inquiry-result');result.dataset.i18nSkip='';result.hidden=true;lookupForm.append(codeLabel,code,find,lookupStatus);lookup.append(lookupForm,result);

grid.append(write,lookup);section.append(title,intro,grid);formPage.append(section);
if(location.hash==='#lookup')requestAnimationFrame(()=>lookup.scrollIntoView({block:'start'}));
const mailEndpoint='https://rmjwvfbhtesmhgmsgzeg.supabase.co/functions/v1/inquiry-notify';
async function mailApi(body){const r=await fetch(mailEndpoint,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});if(!r.ok)throw Error('Mail request failed');return r.json();}
const emailArea=el('div','inquiry-email');emailArea.hidden=true;
const emailLabel=el('label','','답변 알림 이메일 (선택)'),email=el('input');email.type='email';email.id='inquiry-notify-email';emailLabel.htmlFor=email.id;email.maxLength=254;email.autocomplete='email';
const emailConsentLabel=el('label','inquiry-consent'),emailConsent=el('input');emailConsent.type='checkbox';emailConsentLabel.append(emailConsent,el('span','','답변 알림을 위해 이메일 주소를 저장하고 Google 메일 발송 서비스에 전달하는 데 동의합니다.'));
emailArea.append(emailLabel,email,emailConsentLabel,el('p','inquiry-help','이메일은 답변 알림에만 사용됩니다. 알림을 받지 않아도 문의 코드를 통해 답변을 확인할 수 있어요.'));form.insertBefore(emailArea,consentLabel);
const mailRetry=el('button','','이메일 알림 다시 연결');mailRetry.type='button';mailRetry.hidden=true;codeBox.append(mailRetry);let pendingMail=null;
mailApi({action:'status'}).then(x=>{emailArea.hidden=!x.ready;}).catch(()=>{});
async function registerMail(){if(!pendingMail)return;try{const registration=await mailApi({action:'register',code:pendingMail.code,email:pendingMail.email,consent:true});if(!registration.ready||!registration.registered)throw Error('Not registered');pendingMail=null;mailRetry.hidden=true;message.textContent='문의가 등록되었고 답변 이메일 알림이 연결되었습니다. 문의 코드를 저장해 주세요.';}catch{mailRetry.hidden=false;message.textContent='문의는 등록되었습니다. 이메일 알림 연결에 실패했습니다. 다시 연결하거나 문의 코드로 확인해 주세요.';}}
mailRetry.onclick=registerMail;
form.addEventListener('submit',async e=>{e.preventDefault();if(!consent.checked)return;const address=emailArea.hidden?'':email.value.trim();if(address&&!emailConsent.checked){message.textContent='이메일 알림 이용에 동의해 주세요.';emailConsent.focus();return;}submit.disabled=true;message.textContent='등록 중…';try{const token=await rpc('festival_inquiry_submit',{p_title:subject.value.trim(),p_question:question.value.trim(),p_consent:consent.checked});if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))throw Error();codeText.textContent=token;codeBox.hidden=false;form.reset();pendingMail=null;mailRetry.hidden=true;message.textContent='문의가 등록되었습니다. 아래 문의 코드를 저장해 주세요.';if(address){pendingMail={code:token,email:address};await registerMail();}}catch{message.textContent='등록하지 못했습니다. 잠시 후 다시 시도해 주세요.';}finally{submit.disabled=false;}});
copy.onclick=async()=>{try{await navigator.clipboard.writeText(codeText.textContent);message.textContent='문의 코드를 복사했습니다.';}catch{message.textContent='문의 코드를 직접 복사해 주세요.';}};
lookupForm.addEventListener('submit',async e=>{e.preventDefault();result.hidden=true;result.replaceChildren();find.disabled=true;lookupStatus.textContent='확인 중…';try{const row=await rpc('festival_inquiry_lookup',{p_code:code.value.trim().toLowerCase()});if(!row){lookupStatus.textContent='문의 코드를 확인해 주세요.';return;}answerView(result,row,code.value.trim().toLowerCase());result.hidden=false;lookupStatus.textContent=row.answer?'답변을 확인했습니다.':'답변 대기 중입니다.';}catch{lookupStatus.textContent='확인하지 못했습니다. 다시 시도해 주세요.';}finally{find.disabled=false;}});
}else{
const publicArea=el('div','inquiry-public'),publicRefresh=el('button','','↻ 공개 문의 새로고침');publicArea.setAttribute('role','region');publicArea.setAttribute('aria-label','공개 문의');publicRefresh.type='button';const publicStatus=el('p','inquiry-message');publicStatus.setAttribute('role','status');const publicList=el('div','inquiry-public-list');publicList.dataset.i18nSkip='';const publicPager=el('nav','inquiry-page-nav');publicPager.setAttribute('aria-label','공개 문의 페이지 선택');publicArea.append(publicStatus,publicList,publicPager);
const heading=el('div','inquiry-heading');heading.append(title,publicRefresh);
const actions=el('div','inquiry-actions');const lookupLink=el('a','','내 문의 확인');lookupLink.href='./inquiry.html#lookup';const writeLink=el('a','inquiry-primary','문의하기');writeLink.href='./inquiry.html';actions.append(lookupLink,writeLink);
section.append(heading,publicArea,actions);faq.after(section);
let stamp='',busy=false,publicPage=0,publicRows=[];
function renderPublic(){
 const open=new Set([...publicList.querySelectorAll('details[open]')].map(d=>d.dataset.id));publicList.replaceChildren();publicPager.replaceChildren();
 const pinned=publicRows.filter(r=>r.is_pinned),regular=publicRows.filter(r=>!r.is_pinned),pages=Math.max(1,Math.ceil(regular.length/5));publicPage=Math.min(publicPage,pages-1);
 for(const row of [...pinned,...regular.slice(publicPage*5,publicPage*5+5)]){const item=el('details');item.dataset.id=row.id;item.open=open.has(row.id);item.append(el('summary','','Q. '+row.title+(row.is_pinned?' · 상단 고정':'')));const content=el('div');answerView(content,row);item.append(content);publicList.append(item);}
 publicPager.hidden=pages<=1;for(let i=0;pages>1&&i<pages;i++){const b=el('button','',String(i+1));b.type='button';b.setAttribute('aria-label',(i+1)+'페이지');if(i===publicPage)b.setAttribute('aria-current','page');b.onclick=()=>{publicPage=i;renderPublic();publicArea.scrollIntoView({block:'start'});};publicPager.append(b);}
}
async function loadPublic(manual=false){if(busy)return;busy=true;publicRefresh.disabled=true;try{const rows=await rpc('festival_inquiry_public');const next=JSON.stringify(rows);if(next!==stamp){publicRows=rows;stamp=next;renderPublic();}publicStatus.textContent=rows.length?(manual?'최신 공개 문의를 확인했습니다.':''):'아직 공개된 문의가 없습니다.';}catch{publicStatus.textContent='공개 문의를 불러오지 못했습니다.';}finally{busy=false;publicRefresh.disabled=false;}}
publicRefresh.onclick=()=>loadPublic(true);loadPublic();
const nav=document.querySelector('.hero-nav');if(nav){const a=el('a','','1:1 문의');a.href='#inquiries';const contact=nav.querySelector('a[href="#contact"]');if(contact)nav.insertBefore(a,contact);else nav.append(a);}
}
})();
