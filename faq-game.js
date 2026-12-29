(function(){
"use strict";
const css="\n.faq-section,.break-game{max-width:1100px;margin:0 auto;padding:52px 24px;color:#173d30;scroll-margin-top:80px}\n.faq-section h2,.break-game h2{margin:0 0 14px}.faq-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.faq-refresh,.game-sound{font:inherit;font-size:.9rem;border:1px solid #85a99a;border-radius:999px;background:#f5fff7;color:#174f40;padding:7px 13px;cursor:pointer}\n.faq-list{display:grid;gap:10px}.faq-item{border:1px solid #b5d5c3;border-radius:16px;background:#fbfffb;overflow:hidden}.faq-item summary{display:flex;align-items:center;gap:12px;cursor:pointer;padding:16px 18px;list-style:none;font-weight:650}.faq-item summary::-webkit-details-marker{display:none}.faq-item summary::after{content:'+';margin-left:auto;font-size:1.35rem}.faq-item[open] summary::after{content:'−'}\n.faq-q{display:grid;place-items:center;flex:none;background:#247657;color:white;border-radius:50%;width:30px;height:30px;font-weight:800}.faq-answer{padding:8px 20px 20px;overflow-wrap:anywhere}.faq-answer img,.faq-answer video{max-width:100%;height:auto;border-radius:10px}.faq-answer .rich-body{white-space:pre-wrap}.faq-status,.game-status{font-size:.88rem;color:#52695d}.faq-links{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}\n";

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
const cssLink=el('link');cssLink.rel='stylesheet';cssLink.href='./campus-game.css?v=1';document.head.append(cssLink);
const game=el('section','break-game');game.id='campus-game';game.setAttribute('aria-labelledby','game-title');game.setAttribute('data-i18n-skip','');
const gameTitle=el('h2','','쉬어가는 코너 · 학교 부수기');gameTitle.id='game-title';
const card=el('div','game-card'),top=el('div','game-top'),stats=el('div','game-stats'),active=el('span'),hitsLabel=el('span');stats.append(active,hitsLabel);
const sound=el('button','game-sound');sound.type='button';top.append(stats,sound);
const level=el('div','game-level'),stageNumber=el('span','game-number'),stageName=el('span');level.append(stageNumber,stageName);
const target=el('button','game-target');target.type='button';target.disabled=true;
const scene=el('span','game-scene'),building=el('img','game-building-art');building.alt='';building.draggable=false;scene.append(building);
const cr=document.createElementNS('http://www.w3.org/2000/svg','svg');cr.setAttribute('class','game-cracks');cr.setAttribute('viewBox','0 0 480 300');cr.setAttribute('preserveAspectRatio','xMidYMid meet');cr.setAttribute('aria-hidden','true');
// Pure comic-style decorative marks, progressively revealed over every illustration.
const crackPaths=[
 ['M172 103l12 13-6 11 14 15-5 15 16 15',.035,.36],
 ['M310 112l-15 10 6 15-18 17 10 12-11 18',.14,.53],
 ['M245 79l-8 16 13 12-7 19 12 17-10 18',.23,.69],
 ['M118 155l19-6 15 12-4 14 18 12-3 24',.34,.8],
 ['M330 154l-16 14 8 11-16 7-7 22 5 13',.42,.88],
 ['M210 192l11-16-18-11-11-23',.47,.92],
 ['M259 150l18-6 6-17 18-5',.54,.96],
 ['M183 211l11-14 18 8 10-9 21 8 9-12',.65,.99],
 ['M288 207l-14-10-10 9-13-7-12 14',.74,1]
];
const paths=crackPaths.map(([d,start,end],i)=>{const p=document.createElementNS(cr.namespaceURI,'path');p.setAttribute('d',d);p.setAttribute('pathLength','100');if(i>4)p.setAttribute('class','minor');cr.append(p);return {p,start,end};});scene.append(cr);
const flash=el('span','game-click-flash'),dust=el('img','game-dust'),collapseCallout=el('span','game-collapse-callout');dust.alt='';dust.src='./campus-comic-dust.webp';flash.setAttribute('aria-hidden','true');collapseCallout.setAttribute('aria-hidden','true');target.append(scene,dust,flash,collapseCallout);
const stageUI=el('div','game-stage-ui'),progress=el('progress','game-progress');progress.max=1;progress.value=0;
const progressLabel=el('div','game-progress-label'),counter=el('span'),damageLabel=el('span','game-damage-label');progressLabel.append(counter,damageLabel);stageUI.append(progress,progressLabel);
const clear=el('div','game-clear');clear.hidden=true;const celebration=el('div','game-celebration'),clearedTitle=el('span','game-cleared-title','ALL CLEAR!'),speech=el('div','game-speech'),mascot=el('img','game-mascot');mascot.src='./hwaryeong.webp';mascot.alt='화령이';celebration.append(clearedTitle,speech,mascot);clear.append(celebration);
const instruction=el('p','game-instruction'),status=el('p','game-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
const overall=el('div','game-overall'),overallSummary=el('strong'),overallTotal=el('span'),overallProgress=el('progress','game-progress'),route=el('div','game-route');overall.append(overallSummary,overallTotal,overallProgress,route);
const roster=el('details','game-roster'),rosterTitle=el('summary'),rosterList=el('ul');roster.append(rosterTitle,rosterList);
card.append(top,level,target,stageUI,clear,instruction,status,overall,roster);game.append(gameTitle,card);contact.before(game);
// [Korean, English, Chinese, Japanese], game-only targets; not actual engineering characteristics.
const buildings=[
 {names:['대강당','Welch-Ryang Auditorium','大讲堂','大講堂'],hp:10000},
 {names:['ECC','ECC','ECC','ECC'],hp:15000},
 {names:['학생문화관','Student Union','学生文化馆','学生文化館'],hp:8500},
 {names:['학관','Hakgwan','学馆','学館'],hp:11000},
 {names:['약학관 A동','Pharmacy A','药学馆 A栋','薬学館 A棟'],hp:8000},
 {names:['이화·포스코관','Ewha-POSCO Hall','梨花·浦项馆','梨花・ポスコ館'],hp:11000},
 {names:['종합과학관 A동','Science Building A','综合科学馆 A栋','総合科学館 A棟'],hp:12000},
 {names:['산학협력관','Research & Industry Hall','产学合作馆','産学協力館'],hp:10500},
 {names:['법학관','Law Hall','法学馆','法学館'],hp:8500},
 {names:['중앙도서관','Central Library','中央图书馆','中央図書館'],hp:12000},
 {names:['헬렌관','Helen Hall','海伦馆','ヘレン館'],hp:7500},
 {names:['조형예술관 A동','Fine Arts A','造型艺术馆 A栋','造形芸術館 A棟'],hp:8500},
 {names:['체육관 A동','Gymnasium A','体育馆 A栋','体育館 A棟'],hp:6500}
];
const goal=buildings.reduce((n,b)=>n+b.hp,0);overallProgress.max=goal;overallProgress.value=0;
const locales=['ko','en','zh-CN','ja'];
const L={
 title:['쉬어가는 코너 · 학교 부수기','Break time · Campus click game','休息时间 · 校园点击游戏','ひと休み · キャンパスクリックゲーム'],
 loading:['건물 정보를 불러오고 있어요.','Loading building information…','正在加载建筑信息…','建物情報を読み込み中です。'],
 active:['참여 중','Active now','当前参与','参加中'],hits:['공동 클릭','Shared clicks','共同点击','共同クリック'],
 soundOn:['🔊 소리 켜짐','🔊 Sound on','🔊 声音开启','🔊 音あり'],soundOff:['🔇 소리 꺼짐','🔇 Sound off','🔇 声音关闭','🔇 消音'],
 instruction:['건물을 터치해 함께 클릭 수를 모아요! 모든 참여자의 클릭이 합산됩니다.','Tap the comic building! Everyone’s clicks count toward the shared goal.','点击漫画建筑！所有人的点击数将一起累计。','漫画の建物をタップ！みんなのクリック数が合算されます。'],
 complete:['완료','Cleared','已完成','クリア'],overall:['전체 진행률','Overall progress','总进度','全体進捗'],
 roster:['건물 목록 · 목표 클릭 수','Buildings · click goals','建筑列表 · 目标点击数','建物一覧・目標クリック数'],
 target:['누르기','Tap building','点击建筑','建物をタップ'],
 progress:['건물 진행률','Building progress','建筑进度','建物進捗'],
 dmg:['균열 진행','Damage','裂纹进度','ひび割れ進捗'],
 hit:['콕!','TAP!','点！','ポン！'],collapse:['와르르!','CRUMBLE!','哗啦！','ガラガラ！'],
 clear:['축하해, 종강이야!','Congrats, the semester is over!','恭喜，结课啦！','おめでとう、学期終了だよ！'],
 cleared:['모든 건물을 완료했어요!','All buildings cleared!','所有建筑已完成！','すべての建物をクリア！'],
 next:['건물 완료! 다음 건물로 이동해요.','Building cleared! Moving to the next one.','建筑完成！进入下一栋。','建物クリア！次の建物へ。'],
 slow:['잠시 천천히 눌러 주세요.','Please tap a little more slowly.','请稍慢一点。','少しゆっくりタップしてください。'],
 queue:['저장 중입니다. 잠시 기다려 주세요.','Saving your clicks…','正在保存点击…','クリックを保存中です。'],
 offline:['연결을 확인하고 있어요. 다시 시도해 주세요.','Checking the connection. Please try again.','请检查网络连接后重试。','接続を確認しています。再試行してください。'],
 failed:['클릭을 저장하지 못했습니다. 다시 시도해 주세요.','Could not save the click. Please try again.','点击保存失败，请重试。','クリックを保存できませんでした。再試行してください。'],
 intact:['아직 멀쩡해요','Intact','完好','無傷'],
 mascot:['화령이','Hwaryeong','花灵','ファリョン']
};
function langIndex(){return Math.max(0,locales.indexOf(document.documentElement.lang));}
function tr(k){return L[k][langIndex()];}
function fmt(n){return n.toLocaleString(locales[langIndex()]);}
function label(i){return buildings[i].names[langIndex()];}
function locate(hits){let offset=Math.max(0,hits);for(let i=0;i<buildings.length;i++){if(offset<buildings[i].hp)return {index:i,damage:offset};offset-=buildings[i].hp;}return {index:buildings.length,damage:0};}
const routeMarks=buildings.map((b,i)=>{const mark=el('i','',String(i+1));route.append(mark);return mark;});
const rosterRows=buildings.map((b,i)=>{const li=el('li'),n=el('span'),hp=el('span');li.append(n,hp);rosterList.append(li);return {li,n,hp};});
let session;try{session=sessionStorage.getItem('ewha-game-session');if(!session){session=crypto.randomUUID();sessionStorage.setItem('ewha-game-session',session);}}catch{session=crypto.randomUUID();}
let total=null,activeCount=0,pending=0,pumping=false,inView=false,shown=-1,transition=false,audio,soundOn=true,statusKey='',tapTimer=0,connectionFailed=false;
try{soundOn=localStorage.getItem('ewha-game-sound')!=='off';}catch{}
function statusText(k=''){statusKey=k;status.textContent=k?tr(k):'';}
function soundLabel(){sound.textContent=tr(soundOn?'soundOn':'soundOff');sound.setAttribute('aria-pressed',String(soundOn));}
sound.onclick=()=>{soundOn=!soundOn;try{localStorage.setItem('ewha-game-sound',soundOn?'on':'off');}catch{}soundLabel();};
function bubble(){if(!soundOn)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.setValueAtTime(420,t);osc.frequency.exponentialRampToValueAtTime(720,t+.04);osc.frequency.exponentialRampToValueAtTime(230,t+.11);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.025,t+.012);gain.gain.exponentialRampToValueAtTime(.0001,t+.12);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.13);osc.onended=()=>{osc.disconnect();gain.disconnect();};}catch{}}
function staticLabels(){gameTitle.textContent=tr('title');instruction.textContent=tr('instruction');rosterTitle.textContent=tr('roster');progress.setAttribute('aria-label',tr('progress'));overallProgress.setAttribute('aria-label',tr('overall'));flash.textContent=tr('hit');collapseCallout.textContent=tr('collapse');speech.textContent=tr('clear');mascot.alt=tr('mascot');soundLabel();statusText(statusKey);}
function damageArt(ratio){for(const {p,start,end} of paths){const v=Math.max(0,Math.min(1,(ratio-start)/(end-start)));p.style.strokeDashoffset=100*(1-v);p.style.opacity=v>0?'1':'0';}
 target.dataset.damage=ratio>=.86?'4':ratio>=.62?'3':ratio>=.35?'2':ratio>=.035?'1':'0';}
function stageDisplay(index,damage){shown=index;const cleared=index>=buildings.length;clear.hidden=!cleared;target.hidden=cleared;target.disabled=cleared||transition||total===null;stageUI.hidden=cleared;
 if(cleared){stageNumber.textContent='13 / 13';stageName.textContent=tr('cleared');return;}
 if(building.dataset.index!==String(index)){building.dataset.index=String(index);building.src='./campus-comic-'+String(index+1).padStart(2,'0')+'.webp';let next=buildings[index+1];if(next){const preload=new Image();preload.src='./campus-comic-'+String(index+2).padStart(2,'0')+'.webp';}}
 const b=buildings[index],ratio=damage/b.hp;stageNumber.textContent=String(index+1).padStart(2,'0')+' / '+buildings.length;stageName.textContent=label(index);target.setAttribute('aria-label',label(index)+' · '+tr('target'));progress.max=b.hp;progress.value=damage;counter.textContent=fmt(damage)+' / '+fmt(b.hp);damageLabel.textContent=tr('dmg')+' '+(ratio*100).toFixed(2)+'%';damageArt(ratio);
}
function draw(){active.textContent=tr('active')+' · '+(total===null?'…':fmt(activeCount));hitsLabel.textContent=tr('hits')+' · '+(total===null?'…':fmt(total));
 if(total===null){stageName.textContent=tr('loading');overallSummary.textContent=tr('overall');overallTotal.textContent='— / '+fmt(goal);return;}
 const state=locate(total);overallSummary.textContent=tr('complete')+' '+Math.min(state.index,buildings.length)+' / '+buildings.length;overallTotal.textContent=fmt(Math.min(total,goal))+' / '+fmt(goal)+' · '+(Math.min(total,goal)/goal*100).toFixed(1)+'%';overallProgress.value=Math.min(total,goal);
 for(let i=0;i<buildings.length;i++){const cls=i<state.index?'done':i===state.index?'current':'';routeMarks[i].className=cls;routeMarks[i].textContent=i<state.index?'✓':String(i+1);routeMarks[i].title=label(i)+' · '+fmt(buildings[i].hp);rosterRows[i].li.className=cls;rosterRows[i].n.textContent=(i<state.index?'✓ ':i===state.index?'▸ ':'')+label(i);rosterRows[i].hp.textContent=fmt(buildings[i].hp);}
 if(transition)return;
 if(shown>=0&&shown<buildings.length&&state.index>shown){transition=true;pending=0;target.disabled=true;clearTimeout(tapTimer);target.classList.remove('is-hit');progress.value=buildings[shown].hp;counter.textContent=fmt(buildings[shown].hp)+' / '+fmt(buildings[shown].hp);damageLabel.textContent=tr('dmg')+' 100%';damageArt(1);target.classList.add('is-collapsing');statusText('next');setTimeout(()=>{target.classList.remove('is-collapsing');transition=false;shown=-1;statusText(locate(total).index>=buildings.length?'cleared':'');draw();},1500);return;}
 stageDisplay(state.index,state.damage);
}
staticLabels();draw();new MutationObserver(()=>{staticLabels();draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
async function tick(hit){const r=await fetch(URL+'/rest/v1/rpc/festival_game_tick',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_session:session,p_hit:hit}),cache:'no-store'});if(!r.ok)throw Error('Game unavailable');const data=await r.json();if(!Number.isSafeInteger(data.hits)||data.hits<0)throw Error('Invalid game state');total=total===null?data.hits:Math.max(total,data.hits);activeCount=Number(data.active)||0;draw();return data;}
let polling=false;
async function poll(){if(polling||document.hidden)return;polling=true;try{await tick(false);if(connectionFailed){if(statusKey==='offline')statusText();connectionFailed=false;}}catch{connectionFailed=true;statusText('offline');}finally{polling=false;}}
async function pump(){if(pumping)return;pumping=true;try{while(pending>0&&!transition&&total!==null&&total<goal){pending--;try{const r=await tick(true);if(!r.accepted&&total<goal&&!transition)statusText('slow');else if(statusKey==='slow'||statusKey==='queue'||statusKey==='failed')statusText();}catch{pending=0;statusText('failed');}if(pending)await new Promise(resolve=>setTimeout(resolve,150));}}finally{pumping=false;}}
target.addEventListener('click',()=>{if(total===null||transition||total>=goal)return;if(pending>=8){statusText('queue');return;}bubble();target.classList.remove('is-hit');void target.offsetWidth;target.classList.add('is-hit');clearTimeout(tapTimer);tapTimer=setTimeout(()=>target.classList.remove('is-hit'),310);pending++;pump();});
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)poll();},{rootMargin:'100px'});observer.observe(game);}else{inView=true;poll();}
setInterval(()=>{if(inView&&!document.hidden)poll();},15000);document.addEventListener('visibilitychange',()=>{if(inView&&!document.hidden)poll();});window.addEventListener('online',()=>{if(inView)poll();});
})();
