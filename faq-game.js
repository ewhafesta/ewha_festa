(function(){
"use strict";
const css="\n.faq-section,.break-game{max-width:1100px;margin:0 auto;padding:52px 24px;color:#173d30;scroll-margin-top:80px}\n.faq-section h2,.break-game h2{margin:0 0 14px}.faq-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.faq-refresh,.game-sound{font:inherit;font-size:.9rem;border:1px solid #85a99a;border-radius:999px;background:#f5fff7;color:#174f40;padding:7px 13px;cursor:pointer}\n.faq-list{display:grid;gap:10px}.faq-item{border:1px solid #b5d5c3;border-radius:16px;background:#fbfffb;overflow:hidden}.faq-item summary{display:flex;align-items:center;gap:12px;cursor:pointer;padding:16px 18px;list-style:none;font-weight:650}.faq-item summary::-webkit-details-marker{display:none}.faq-item summary::after{content:'+';margin-left:auto;font-size:1.35rem}.faq-item[open] summary::after{content:'−'}\n.faq-q{display:grid;place-items:center;flex:none;background:#247657;color:white;border-radius:50%;width:30px;height:30px;font-weight:800}.faq-answer{padding:8px 20px 20px;overflow-wrap:anywhere}.faq-answer img,.faq-answer video{max-width:100%;height:auto;border-radius:10px}.faq-answer .rich-body{white-space:pre-wrap}.faq-status,.game-status{font-size:.88rem;color:#52695d}.faq-links{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}\n.game-card{border:1px solid #b9d9c6;border-radius:24px;background:linear-gradient(150deg,#effcf3,#f3f4ff);padding:clamp(16px,4vw,30px)}.game-top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.game-stats{display:flex;flex-wrap:wrap;gap:8px 18px;font-weight:650}.game-stats span{background:#fff9;padding:6px 12px;border-radius:20px}.game-level{margin:18px 0 8px;font-size:1.15rem;font-weight:750}.game-target{display:block;position:relative;overflow:hidden;width:100%;border:1px solid #b7d4cb;border-radius:18px;background:linear-gradient(#dbf4ff 0%,#f3fcff 78%,#d5ebd9 78%);cursor:pointer;padding:0;touch-action:manipulation;user-select:none}.game-target:disabled{cursor:wait}.game-target svg{display:block;width:100%;height:auto;max-height:360px}.game-target:focus-visible,.faq-item summary:focus-visible{outline:3px solid #398c6b;outline-offset:3px}.game-building{transform-origin:50% 90%;transition:opacity .18s}.game-target.is-hit .game-building{animation:building-bump .18s ease-out}.game-target.is-hit::after{content:'◌  ○  ◦';position:absolute;left:50%;top:25%;color:#46a7c8;font-size:clamp(20px,5vw,42px);text-shadow:0 0 8px white;pointer-events:none;animation:bubble-pop .28s ease-out both}\n@keyframes building-bump{35%{transform:scale(.97,1.02) rotate(-1deg)}70%{transform:rotate(1deg)}}@keyframes bubble-pop{from{opacity:1;transform:translate(-50%,0) scale(.7)}to{opacity:0;transform:translate(-50%,-45px) scale(1.3)}}\n.game-progress{width:100%;height:14px;accent-color:#31845e;margin-top:12px}.game-progress-label{display:flex;justify-content:space-between;font-size:.88rem;color:#395b4b}.game-instruction{margin:9px 0 0;text-align:center;font-size:.9rem}.game-sound[aria-pressed=false]{background:#fff;color:#52695d}.game-status{min-height:1.4em;margin:8px 0 0}\n@media(prefers-reduced-motion:reduce){.game-target.is-hit .game-building,.game-target.is-hit::after{animation:none}}\n";

const URL='https://rmjwvfbhtesmhgmsgzeg.supabase.co';
const KEY='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
const news=document.getElementById('news'),contact=document.getElementById('contact');if(!news||!contact)return;
const style=document.createElement('style');style.textContent=css;document.head.append(style);
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
const faq=el('section','faq-section');faq.id='faq';faq.setAttribute('aria-labelledby','faq-title');
const heading=el('div','faq-heading'),h=el('h2','','FAQ');h.id='faq-title';
const refresh=el('button','faq-refresh','↻ FAQ 새로고침');refresh.type='button';heading.append(h,refresh);
const faqStatus=el('p','faq-status','질문을 불러오고 있어요.');faqStatus.setAttribute('role','status');
const list=el('div','faq-list');faq.append(heading,faqStatus,list);news.after(faq);
let lastFaq='',faqBusy=false,mediaClient,faqPage=0,faqRows=[];
function makePager(host,render){const nav=el('nav','list-pager');nav.setAttribute('aria-label','페이지 선택');host.append(nav);return function update(page,total){nav.replaceChildren();nav.hidden=total<=1;if(total<=1)return;for(let i=0;i<total;i++){const b=el('button','',''+(i+1));b.type='button';b.setAttribute('aria-label',(i+1)+'페이지');if(i===page)b.setAttribute('aria-current','page');b.onclick=()=>render(i);nav.append(b);}};}
const updateFaqPager=makePager(faq,i=>{faqPage=i;renderFaq(faqRows);faq.scrollIntoView({block:'start'});});
const pagerStyle=document.createElement('style');pagerStyle.textContent='.list-pager{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.list-pager[hidden]{display:none}.list-pager button{font:inherit;border:1px solid #85a99a;background:#f5fff7;color:#174f40;border-radius:20px;padding:6px 13px;cursor:pointer}.list-pager button[aria-current=page]{background:#247657;color:white}';document.head.append(pagerStyle);
function media(){if(!mediaClient&&window.supabase)mediaClient=window.supabase.createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});return mediaClient;}
async function sign(path){const db=media();if(!db)throw Error('Media unavailable');const {data,error}=await db.storage.from(EwhaRichText.MEDIA_BUCKET).createSignedUrl(path,900);if(error)throw error;return data.signedUrl;}
function renderFaq(all){faqRows=all;const pinned=all.filter(r=>r.is_pinned),regular=all.filter(r=>!r.is_pinned),pages=Math.max(1,Math.ceil(regular.length/5));faqPage=Math.min(faqPage,pages-1);const rows=[...pinned,...regular.slice(faqPage*5,faqPage*5+5)];updateFaqPager(faqPage,pages);const open=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.id));list.replaceChildren();
 for(const row of rows){const item=el('details','faq-item');item.dataset.id=String(row.id);item.open=open.has(item.dataset.id);
  const summary=el('summary');summary.append(el('span','faq-q','Q'),el('span','faq-question-text',row.title));
  const answer=el('div','faq-answer');const rich=el('div','rich-body');answer.append(rich);
  if(window.EwhaRichText)EwhaRichText.render(rich,row.body);else rich.textContent=row.body||'';
  const links=el('div','faq-links');for(const x of [ ...(row.link?[{url:row.link,label:row.link_label}]:[]), ...(Array.isArray(row.extra_links)?row.extra_links:[]) ]){try{const u=new window.URL(x.url);if(!['https:','http:'].includes(u.protocol))continue;const a=el('a','',x.label||u.hostname);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';links.append(a);}catch{}}
  if(links.children.length)answer.append(links);item.append(summary,answer);let hydrated=false;
  const hydrate=()=>{if(item.open&&!hydrated&&window.EwhaRichText){hydrated=true;EwhaRichText.hydrateMedia(rich,sign,URL);}};
  item.addEventListener('toggle',hydrate);list.append(item);hydrate();
 }
}
async function loadFaq(manual=false){if(faqBusy)return;faqBusy=true;refresh.disabled=true;
 try{const q=new URLSearchParams({select:'id,title,body,link,link_label,extra_links,is_pinned',published:'eq.true',order:'is_pinned.desc,id.desc'});
  const r=await fetch(URL+'/rest/v1/festival_faqs?'+q,{headers:{apikey:KEY},cache:'no-store'});if(!r.ok)throw Error('FAQ unavailable');const rows=await r.json(),stamp=JSON.stringify(rows);
  if(stamp!==lastFaq){lastFaq=stamp;renderFaq(rows);}faqStatus.textContent=rows.length?(manual?'최신 FAQ를 확인했습니다.':''):'아직 등록된 질문이 없습니다.';
 }catch{faqStatus.textContent='FAQ를 불러오지 못했습니다. 다시 시도해 주세요.';}finally{faqBusy=false;refresh.disabled=false;}}
refresh.onclick=()=>loadFaq(true);loadFaq();setInterval(()=>{if(!document.hidden)loadFaq();},45000);
const game=el('section','break-game');game.id='campus-game';game.setAttribute('aria-labelledby','game-title');
const gameTitle=el('h2','','쉬어가는 코너 · 학교 부수기');gameTitle.id='game-title';
const card=el('div','game-card'),top=el('div','game-top'),stats=el('div','game-stats'),active=el('span','','참여 중 · …'),hitsLabel=el('span','','총 클릭 · …');stats.append(active,hitsLabel);
const sound=el('button','game-sound');sound.type='button';top.append(stats,sound);
const level=el('p','game-level','건물 정보를 불러오고 있어요.');
const target=el('button','game-target');target.type='button';target.disabled=true;
const progress=el('progress','game-progress');progress.max=50;progress.value=0;progress.setAttribute('aria-label','건물 진행률');
const progressLabel=el('div','game-progress-label'),counter=el('span','','0 / 50'),roundLabel=el('span','','1라운드');progressLabel.append(counter,roundLabel);
const instruction=el('p','game-instruction','건물을 눌러 비눗방울을 터뜨려요! 50번마다 다음 건물로 이동합니다.');
const status=el('p','game-status');status.setAttribute('role','status');card.append(top,level,target,progress,progressLabel,instruction,status);game.append(gameTitle,card);contact.before(game);
const buildings=['대강당','ECC','학생문화관','학관','약학관','포스코관','종합과학관','산학협력관','법학관','중앙도서관','헬렌관','조형예술대학','체육관'];
const colors=['#d7ac86','#91b5bd','#d4a9a1','#c5ad8f','#9fb7a5','#9baebf','#a9b6c8','#b6b1cf','#c3a993','#d7bd92','#c6a3b2','#c4afce','#91b5a6'];
function art(i,damage){const color=colors[i],low=80+Math.floor(damage/10)*9;let windows='';const floors=i===0?2:3+(i%3),cols=i===1?8:5+(i%3);
 const left=75+(i%2)*10,width=450-(i%2)*20,base=264,top=base-floors*29-26;
 for(let r=0;r<floors;r++)for(let c=0;c<cols;c++){const x=left+16+c*(width-32)/cols,y=top+15+r*29;windows+='<rect x="'+x+'" y="'+y+'" width="'+((width-32)/cols-9)+'" height="17" rx="3" fill="#658b99" opacity=".82"/><path d="M'+(x+4)+' '+(y+4)+'h9" stroke="#d9f5ff" stroke-width="2"/>';}
 const roof=i%3===0?'<path d="M'+(left-12)+' '+top+' L'+(left+width/2)+' '+(top-30)+' L'+(left+width+12)+' '+top+'Z" fill="#658478"/>':i%3===1?'<path d="M'+(left-12)+' '+top+' Q'+(left+width/2)+' '+(top-35)+' '+(left+width+12)+' '+top+'Z" fill="#7097a1"/>':'<rect x="'+(left-8)+'" y="'+(top-12)+'" width="'+(width+16)+'" height="14" rx="3" fill="#728d83"/>';
 let cracks='';if(damage>=10)cracks='<path d="M'+(left+width*.7)+' '+top+' l-12 20 13 10 -18 24 9 13" fill="none" stroke="#69574e" stroke-width="4" stroke-linecap="round"/>';
 if(damage>=25)cracks+='<path d="M'+(left+width*.25)+' '+(top+12)+' l15 21 -11 16 17 23 -8 18" fill="none" stroke="#69574e" stroke-width="4"/>';
 if(damage>=40)cracks+='<path d="M'+(left+width*.5)+' '+top+' l9 18 -13 18 15 20" fill="none" stroke="#69574e" stroke-width="5"/>';
 let rubble='';for(let j=0;j<Math.floor(damage/5);j++){const x=65+(j*67+i*19)%470,y=271+(j*13)%15;rubble+='<rect x="'+x+'" y="'+y+'" width="14" height="8" rx="2" fill="'+color+'" transform="rotate('+(j%2?18:-15)+' '+x+' '+y+')"/>';}
 const cut=top-35+(damage/50)*(base-top+35)*.94;
 return '<svg viewBox="0 0 600 300" aria-hidden="true"><circle cx="510" cy="46" r="22" fill="#fff3bd"/><g fill="#fff" opacity=".9"><ellipse cx="75" cy="52" rx="34" ry="10"/><circle cx="70" cy="44" r="13"/><ellipse cx="375" cy="38" rx="28" ry="8"/></g><path d="M0 265 Q140 250 300 265 T600 263 V300 H0Z" fill="#a5cfad"/><defs><clipPath id="game-building-cut"><path d="M0 '+cut+' L150 '+(cut+5)+' L230 '+(cut-5)+' L340 '+(cut+7)+' L440 '+(cut-4)+' L600 '+cut+' V300 H0Z"/></clipPath></defs><g class="game-building" clip-path="url(#game-building-cut)"><rect x="'+left+'" y="'+top+'" width="'+width+'" height="'+(base-top)+'" rx="5" fill="'+color+'" stroke="#6f8179" stroke-width="2"/>'+roof+windows+'<rect x="282" y="239" width="36" height="25" rx="3" fill="#688477"/>'+cracks+'</g>'+rubble+'</svg>';
}
let session;try{session=sessionStorage.getItem('ewha-game-session');if(!session){session=crypto.randomUUID();sessionStorage.setItem('ewha-game-session',session);}}catch{session=crypto.randomUUID();}
let total=null,activeCount=0,pending=0,pumping=false,inView=false,previousLevel=-1,audio,soundOn=true;
try{soundOn=localStorage.getItem('ewha-game-sound')!=='off';}catch{}
function soundLabel(){sound.textContent=soundOn?'🔊 소리 켜짐':'🔇 소리 꺼짐';sound.setAttribute('aria-pressed',String(soundOn));}
sound.onclick=()=>{soundOn=!soundOn;try{localStorage.setItem('ewha-game-sound',soundOn?'on':'off');}catch{}soundLabel();};soundLabel();
function bubble(){if(!soundOn)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(520,t);osc.frequency.exponentialRampToValueAtTime(1150,t+.07);osc.frequency.exponentialRampToValueAtTime(420,t+.13);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.075,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.15);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.16);osc.onended=()=>{osc.disconnect();gain.disconnect();};}catch{}}
function draw(){if(total===null)return;const stage=Math.floor(total/50)%buildings.length,damage=total%50;
 active.textContent='참여 중 · '+activeCount.toLocaleString('ko-KR');hitsLabel.textContent='총 클릭 · '+total.toLocaleString('ko-KR');
 levelText();target.innerHTML=art(stage,damage);target.setAttribute('aria-label',buildings[stage]+' 누르기');target.disabled=false;
 progress.value=damage;counter.textContent=damage+' / 50';roundLabel.textContent=(Math.floor(total/(50*buildings.length))+1)+'라운드';
 if(previousLevel>=0&&previousLevel!==stage)status.textContent=buildings[previousLevel]+' 완료! 다음 건물로 이동했어요.';previousLevel=stage;
 function levelText(){level.textContent='레벨 '+(stage+1)+' / '+buildings.length+' · '+buildings[stage];}
}
async function tick(hit){const r=await fetch(URL+'/rest/v1/rpc/festival_game_tick',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_session:session,p_hit:hit}),cache:'no-store'});if(!r.ok)throw Error('Game unavailable');const data=await r.json();if(!Number.isSafeInteger(data.hits))throw Error('Invalid game state');total=total===null?data.hits:Math.max(total,data.hits);activeCount=data.active;draw();return data;}
let polling=false,connectionFailed=false;
async function poll(){if(polling||document.hidden)return;polling=true;try{await tick(false);if(connectionFailed){status.textContent='';connectionFailed=false;}}catch{connectionFailed=true;status.textContent='연결을 확인하고 있어요. 다시 시도해 주세요.';}finally{polling=false;}}
async function pump(){if(pumping)return;pumping=true;try{while(pending>0){pending--;try{const r=await tick(true);if(!r.accepted)status.textContent='잠시 천천히 눌러 주세요.';}catch{pending=0;status.textContent='클릭을 저장하지 못했습니다. 다시 시도해 주세요.';}if(pending)await new Promise(resolve=>setTimeout(resolve,150));}}finally{pumping=false;}}
target.addEventListener('click',()=>{if(total===null)return;bubble();target.classList.remove('is-hit');void target.offsetWidth;target.classList.add('is-hit');if(pending<8)pending++;pump();});
target.addEventListener('animationend',()=>target.classList.remove('is-hit'));
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)poll();},{rootMargin:'100px'});observer.observe(game);}else{inView=true;poll();}
setInterval(()=>{if(inView&&!document.hidden)poll();},15000);document.addEventListener('visibilitychange',()=>{if(inView&&!document.hidden)poll();});window.addEventListener('online',()=>{if(inView)poll();});
})();
