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
const cssLink=el('link');cssLink.rel='stylesheet';cssLink.href='./campus-game.css?v=5';document.head.append(cssLink);
const game=el('section','break-game');game.id='campus-game';game.setAttribute('aria-labelledby','game-title');game.setAttribute('data-i18n-skip','');
const gameTitle=el('h2','','쉬어가는 코너 · 학교 부수기');gameTitle.id='game-title';
const card=el('div','game-card'),top=el('div','game-top'),stats=el('div','game-stats'),active=el('span'),hitsLabel=el('span');stats.append(active,hitsLabel);
const sound=el('button','game-sound');sound.type='button';top.append(stats,sound);
const testLabel=el('p','game-test-label');testLabel.hidden=true;
const overall=el('div','game-overall game-overall-top'),overallSummary=el('strong'),overallTotal=el('span'),overallProgress=el('progress','game-progress');overall.append(overallSummary,overallTotal,overallProgress);
const chooseRow=el('div','game-choose-row'),chooseTitle=el('h3','game-choose-title'),finaleButton=el('button','game-finale-button');finaleButton.type='button';finaleButton.hidden=true;chooseRow.append(chooseTitle,finaleButton);
const selector=el('div','game-selector');selector.setAttribute('role','group');
const level=el('div','game-level'),stageNumber=el('span','game-number'),stageName=el('span');level.append(stageNumber,stageName);
const target=el('button','game-target');target.type='button';target.disabled=true;
const scene=el('span','game-scene'),building=el('img','game-building-art');building.alt='';building.draggable=false;scene.append(building);
const cr=document.createElementNS('http://www.w3.org/2000/svg','svg');cr.setAttribute('class','game-cracks');cr.setAttribute('viewBox','0 0 480 319');cr.setAttribute('preserveAspectRatio','xMidYMid meet');cr.setAttribute('aria-hidden','true');
// Decorative, cartoon-only visual marks.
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
const paths=crackPaths.map(([d,start,end],i)=>{const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',d);p.setAttribute('pathLength','100');if(i>4)p.setAttribute('class','minor');cr.append(p);return {p,start,end};});scene.append(cr);
const flash=el('span','game-click-flash'),dust=el('img','game-dust'),collapseCallout=el('span','game-collapse-callout'),fist=el('img','game-fist');dust.alt='';dust.src='./campus-comic-dust.webp';fist.src='./campus-comic-fist.webp';fist.alt='';fist.draggable=false;flash.setAttribute('aria-hidden','true');collapseCallout.setAttribute('aria-hidden','true');fist.setAttribute('aria-hidden','true');target.append(scene,dust,fist,flash,collapseCallout);
const stageUI=el('div','game-stage-ui'),progress=el('progress','game-progress');progress.max=1;progress.value=0;
const progressLabel=el('div','game-progress-label'),counter=el('span'),damageLabel=el('span','game-damage-label');progressLabel.append(counter,damageLabel);
const punch=el('button','game-punch-control');punch.type='button';punch.disabled=true;const punchIcon=el('img');punchIcon.src='./campus-comic-fist.webp';punchIcon.alt='';const punchText=el('span');punch.append(punchIcon,punchText);stageUI.append(progress,progressLabel,punch);
const clear=el('div','game-clear');clear.hidden=true;const celebration=el('div','game-celebration'),clearedTitle=el('span','game-cleared-title','CLEAR!'),speech=el('div','game-speech'),mascot=el('img','game-mascot');mascot.src='./campus-hwaryeong-heart.webp';mascot.alt='화령이';mascot.draggable=false;
const magicButton=el('button','game-magic-button'),magicStars=el('span','game-magic-stars');
magicButton.type='button';magicStars.setAttribute('aria-hidden','true');
for(let i=0;i<12;i++){const star=el('span','game-magic-star',i%3===0?'✦':i%3===1?'✧':'✶');star.style.setProperty('--angle',i*30+'deg');star.style.setProperty('--distance',(i%3===0?105:75)+'px');star.style.setProperty('--delay',(i%4)*45+'ms');magicStars.append(star);}
magicButton.append(mascot,magicStars);celebration.append(clearedTitle,speech,magicButton);clear.append(celebration);
const instruction=el('p','game-instruction'),status=el('p','game-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
card.append(top,testLabel,overall,chooseRow,selector,level,target,stageUI,clear,instruction,status);game.append(gameTitle,card);contact.before(game);
// Names remain aligned to server building IDs 1–14; goals now come exclusively from the server.
const buildings=[
 ['대강당','Welch-Ryang Auditorium','大讲堂','大講堂'],
 ['ECC','ECC','ECC','ECC'],
 ['학생문화관','Student Union','学生文化馆','学生文化館'],
 ['학관','Hakgwan','学馆','学館'],
 ['약학관 A동','Pharmacy A','药学馆 A栋','薬学館 A棟'],
 ['이화·포스코관','Ewha-POSCO Hall','梨花·浦项馆','梨花・ポスコ館'],
 ['종합과학관 A동','Science Building A','综合科学馆 A栋','総合科学館 A棟'],
 ['산학협력관','Research & Industry Hall','产学合作馆','産学協力館'],
 ['법학관','Law Hall','法学馆','法学館'],
 ['중앙도서관','Central Library','中央图书馆','中央図書館'],
 ['헬렌관','Helen Hall','海伦馆','ヘレン館'],
 ['조형예술관 A동','Fine Arts A','造型艺术馆 A栋','造形芸術館 A棟'],
 ['체육관 A동','Gymnasium A','体育馆 A栋','体育館 A棟'],
 ['의과대학','College of Medicine','医学院','医科大学']
];
const N=buildings.length,locales=['ko','en','zh-CN','ja'];
const L={
 title:['쉬어가는 코너 · 학교 부수기','Break time · Campus click game','休息时间 · 校园点击游戏','ひと休み · キャンパスクリックゲーム'],
 loading:['건물 정보를 불러오고 있어요.','Loading building information…','正在加载建筑信息…','建物情報を読み込み中です。'],
 active:['참여 중','Active now','当前参与','参加中'],hits:['공동 클릭','Shared clicks','共同点击','共同クリック'],
 soundOn:['🔊 소리 켜짐','🔊 Sound on','🔊 声音开启','🔊 音あり'],soundOff:['🔇 소리 꺼짐','🔇 Sound off','🔇 声音关闭','🔇 消音'],
 instruction:['원하는 건물을 골라 주먹으로 쳐 보세요! 모든 참여자의 클릭은 건물별로 합산됩니다.','Choose a comic building and punch it! Everyone’s clicks are shared per building.','选择漫画建筑并点击！每栋建筑的点击数共同累计。','好きな漫画の建物を選んでパンチ！クリック数は建物ごとに共有されます。'],
 complete:['완료','Cleared','已完成','クリア'],overall:['전체 진행률','Overall progress','总进度','全体進捗'],
 choose:['건물 선택','Choose a building','选择建筑','建物を選択'],punch:['주먹으로 치기','Punch!','挥拳点击','パンチ！'],
 progress:['건물 진행률','Building progress','建筑进度','建物進捗'],
 dmg:['균열 진행','Damage','裂纹进度','ひび割れ進捗'],
 hit:['퍽!','POW!','砰！','ドン！'],collapse:['와르르!','CRUMBLE!','哗啦！','ガラガラ！'],
 clear:['종강이다!!!!!!','Semester is over!!!!!!','结课啦!!!!!!','学期終了だ!!!!!!'],
 freedom:['종강이다!!!!!!','Semester is over!!!!!!','结课啦!!!!!!','学期終了だ!!!!!!'],
 cleared:['모든 건물을 완료했어요!','All buildings cleared!','所有建筑已完成！','すべての建物をクリア！'],
 next:['CLEAR! 다음 건물을 선택해 보세요.','CLEAR! Choose another building.','CLEAR！选择另一栋建筑吧。','CLEAR！次の建物を選ぼう。'],
 finale:['종강 축하 화면','Semester-end celebration','结课庆祝画面','学期終了のお祝い'],
 test:['테스트 모드 · 건물당 10번','Test mode · 10 clicks per building','测试模式 · 每栋点击10次','テストモード・各10クリック'],
 slow:['잠시 천천히 눌러 주세요.','Please tap a little more slowly.','请稍慢一点。','少しゆっくりタップしてください。'],
 queue:['저장 중입니다. 잠시 기다려 주세요.','Saving your clicks…','正在保存点击…','クリックを保存中です。'],
 offline:['연결을 확인하고 있어요. 다시 시도해 주세요.','Checking the connection. Please try again.','请检查网络连接后重试。','接続を確認しています。再試行してください。'],
 failed:['클릭을 저장하지 못했습니다. 다시 시도해 주세요.','Could not save the click. Please try again.','点击保存失败，请重试。','クリックを保存できませんでした。再試行してください。'],
 magic:['화령이를 눌러 마법 효과를 만나 보세요','Tap Hwaryeong for a magical sparkle','点击花灵触发魔法闪光','ファリョンに触れて魔法をかけよう'],
 mascot:['공부에서 해방된 화령이','Hwaryeong celebrating semester freedom','庆祝结课的花灵','勉強から解放されたファリョン']
};
function langIndex(){return Math.max(0,locales.indexOf(document.documentElement.lang));}
function tr(k){return L[k][langIndex()];}
function fmt(n){return n.toLocaleString(locales[langIndex()]);}
function label(i){return buildings[i][langIndex()];}
function src(i){return './campus-comic-'+String(i+1).padStart(2,'0')+'.webp';}
const choices=buildings.map((_,i)=>{const button=el('button','game-choice'),name=el('span','game-choice-name'),meta=el('span','game-choice-meta');button.type='button';button.disabled=true;button.setAttribute('aria-pressed','false');button.append(name,meta);selector.append(button);button.addEventListener('click',()=>selectBuilding(i));return {button,name,meta};});
let session;try{session=sessionStorage.getItem('ewha-game-session');if(!session){session=crypto.randomUUID();sessionStorage.setItem('ewha-game-session',session);}}catch{session=crypto.randomUUID();}
let selected=0,states=null,version=-1,testMode=false,activeCount=0,pending=[],pumping=false,inView=false,transition=null,transitionTimer=0,finale=false,audio,soundOn=true,statusKey='',tapTimer=0,connectionFailed=false;
try{soundOn=localStorage.getItem('ewha-game-sound')!=='off';}catch{}
function isClear(i){return !!states&&states[i].hits>=states[i].goal;}
function allClear(){return !!states&&states.every(s=>s.hits>=s.goal);}
function statusText(k=''){statusKey=k;status.textContent=k?tr(k):'';}
function soundLabel(){sound.textContent=tr(soundOn?'soundOn':'soundOff');sound.setAttribute('aria-pressed',String(soundOn));}
sound.onclick=()=>{soundOn=!soundOn;try{localStorage.setItem('ewha-game-sound',soundOn?'on':'off');}catch{}soundLabel();};
function popSound(){if(!soundOn)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain();osc.type='triangle';osc.frequency.setValueAtTime(240,t);osc.frequency.exponentialRampToValueAtTime(95,t+.09);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.04,t+.009);gain.gain.exponentialRampToValueAtTime(.0001,t+.13);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.14);osc.onended=()=>{osc.disconnect();gain.disconnect();};}catch{}}
// Glassy, short, original sparkle cue using the game's existing Web Audio context.
let magicTimer=0,magicUntil=0;
function magicSound(){
 if(!soundOn)return;
 try{
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  audio=audio||new AC();if(audio.state==='suspended')audio.resume().catch(()=>{});
  const t=audio.currentTime;if(t<magicUntil)return;magicUntil=t+.9;
  const master=audio.createGain();master.gain.value=.23;master.connect(audio.destination);
  const pitches=[1046.5,1318.51,1567.98,2093,2637.02,3135.96,4186];
  pitches.forEach((hz,i)=>{
   const at=t+i*.06,end=at+.42+i*.021,g=audio.createGain();
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.11/(1+i*.24),at+.014);
   g.gain.exponentialRampToValueAtTime(.0001,end);g.connect(master);
   for(const [ratio,volume] of [[1,1],[2.47,.19]]){
    const o=audio.createOscillator(),part=audio.createGain();o.type='sine';o.frequency.value=hz*ratio;part.gain.value=volume;o.connect(part);part.connect(g);o.start(at);o.stop(end+.01);o.onended=()=>{o.disconnect();part.disconnect();if(ratio===1){g.disconnect();if(i===pitches.length-1)master.disconnect();}};
   }
  });
 }catch{}
}
magicButton.onclick=()=>{magicSound();clearTimeout(magicTimer);magicButton.classList.remove('is-magical');void magicButton.offsetWidth;magicButton.classList.add('is-magical');magicTimer=setTimeout(()=>magicButton.classList.remove('is-magical'),1100);};
function staticLabels(){gameTitle.textContent=tr('title');instruction.textContent=tr('instruction');chooseTitle.textContent=tr('choose');selector.setAttribute('aria-label',tr('choose'));punchText.textContent=tr('punch');punch.setAttribute('aria-label',tr('punch'));finaleButton.textContent=tr('finale');progress.setAttribute('aria-label',tr('progress'));overallProgress.setAttribute('aria-label',tr('overall'));flash.textContent=tr('hit');collapseCallout.textContent=tr('collapse');mascot.alt=tr('mascot');magicButton.setAttribute('aria-label',tr('magic'));magicButton.title=tr('magic');testLabel.textContent=tr('test');soundLabel();statusText(statusKey);}
function damageArt(ratio){for(const {p,start,end} of paths){const v=Math.max(0,Math.min(1,(ratio-start)/(end-start)));p.style.strokeDashoffset=100*(1-v);p.style.opacity=v>0?'1':'0';}
 target.dataset.damage=ratio>=.86?'4':ratio>=.62?'3':ratio>=.35?'2':ratio>=.035?'1':'0';}
function cancelTransition(){clearTimeout(transitionTimer);transition=null;target.classList.remove('is-collapsing');}
function cancelTap(){clearTimeout(tapTimer);target.classList.remove('is-hit');}
function selectBuilding(i){if(!states||i<0||i>=N)return;cancelTransition();cancelTap();selected=i;finale=false;statusText();draw();}
finaleButton.onclick=()=>{if(!allClear())return;cancelTransition();cancelTap();finale=true;statusText('cleared');draw();};
function startCollapse(i){if(transition!==null||selected!==i||finale)return;transition=i;pending=pending.filter(entry=>entry.index!==i);cancelTap();target.classList.add('is-collapsing');target.disabled=true;punch.disabled=true;statusText('next');transitionTimer=setTimeout(()=>{if(transition!==i)return;cancelTransition();if(allClear()){finale=true;statusText('cleared');}else statusText('next');draw();},1500);}
function draw(){
 active.textContent=tr('active')+' · '+(states?fmt(activeCount):'…');const total=states?states.reduce((n,s)=>n+s.hits,0):0,goal=states?states.reduce((n,s)=>n+s.goal,0):1;
 hitsLabel.textContent=tr('hits')+' · '+(states?fmt(total):'…');testLabel.hidden=!states||!testMode;
 overallSummary.textContent=tr('complete')+' '+(states?states.filter(s=>s.hits>=s.goal).length:0)+' / '+N;overallTotal.textContent=states?fmt(total)+' / '+fmt(goal)+' · '+(total/goal*100).toFixed(1)+'%':'—';
 overallProgress.max=goal;overallProgress.value=total;
 finaleButton.hidden=!allClear()||finale;
 choices.forEach(({button,name,meta},i)=>{const done=isClear(i),current=i===selected&&!finale;button.disabled=!states;button.className='game-choice'+(done?' done':'')+(current?' current':'');button.setAttribute('aria-pressed',String(current));name.textContent=label(i);meta.textContent=done?'✓ CLEAR':states?fmt(states[i].hits)+' / '+fmt(states[i].goal):'…';button.setAttribute('aria-label',label(i)+' · '+meta.textContent);});
 if(!states){stageName.textContent=tr('loading');target.hidden=false;target.disabled=true;punch.disabled=true;return;}
 const s=states[selected],ratio=s.hits/s.goal,stageClear=isClear(selected)&&transition!==selected;
 const showingClear=finale||stageClear;
 clear.hidden=!showingClear;clear.classList.toggle('all-clear',finale);target.hidden=showingClear;stageUI.hidden=showingClear;
 target.disabled=showingClear||transition!==null;punch.disabled=target.disabled;
 stageNumber.textContent=finale?'ALL CLEAR':String(selected+1).padStart(2,'0')+' / '+N;
 stageName.textContent=finale?tr('cleared'):label(selected)+(stageClear?' · CLEAR':'');
 if(showingClear){clearedTitle.textContent=finale?'ALL CLEAR!':'CLEAR!';speech.textContent=finale?tr('clear'):tr('freedom');return;}
 if(building.dataset.index!==String(selected)){building.dataset.index=String(selected);building.src=src(selected);}
 target.setAttribute('aria-label',label(selected)+' · '+tr('punch'));progress.max=s.goal;progress.value=s.hits;counter.textContent=fmt(s.hits)+' / '+fmt(s.goal);damageLabel.textContent=tr('dmg')+' '+(ratio*100).toFixed(2)+'%';damageArt(ratio);
}
function applyState(data){
 if(!Number.isSafeInteger(data.version)||data.version<1||!Array.isArray(data.buildings)||data.buildings.length!==N)throw Error('Invalid game state');
 const incoming=Array(N).fill(null);for(const s of data.buildings){if(!Number.isSafeInteger(s.id)||s.id<1||s.id>N||incoming[s.id-1]||!Number.isSafeInteger(s.hits)||!Number.isSafeInteger(s.goal)||s.goal<1||s.hits<0||s.hits>s.goal)throw Error('Invalid state');incoming[s.id-1]={hits:s.hits,goal:s.goal};}
 if(data.version<version)return;
 const reset=version!==data.version,wasClear=!reset&&isClear(selected),wasAll=!reset&&allClear();
 if(reset){cancelTransition();cancelTap();pending=[];states=incoming;version=data.version;finale=allClear();statusText();}
 else{states=incoming.map((s,i)=>({goal:s.goal,hits:Math.min(s.goal,Math.max(s.hits,states[i].hits))}));}
 testMode=!!data.test_mode;activeCount=Number(data.active)||0;
 if(!reset&&!wasClear&&isClear(selected)&&!finale)startCollapse(selected);
 if(!reset&&!wasAll&&allClear()&&transition===null){finale=true;statusText('cleared');}
 draw();
}
staticLabels();draw();new MutationObserver(()=>{staticLabels();draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
async function tick(hit,index=null){const r=await fetch(URL+'/rest/v1/rpc/festival_game_building_tick',{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({p_session:session,p_building:index===null?null:index+1,p_hit:hit}),cache:'no-store'});if(!r.ok)throw Error('Game unavailable');const data=await r.json();applyState(data);return data;}
let polling=false;
async function poll(){if(polling||document.hidden||pumping)return;polling=true;try{await tick(false);if(connectionFailed){if(statusKey==='offline')statusText();connectionFailed=false;}}catch{connectionFailed=true;statusText('offline');}finally{polling=false;}}
async function pump(){if(pumping)return;pumping=true;try{while(pending.length&&states){const entry=pending.shift();if(entry.version!==version||isClear(entry.index))continue;try{const r=await tick(true,entry.index);if(!r.accepted&&!isClear(entry.index))statusText('slow');else if(statusKey==='slow'||statusKey==='queue'||statusKey==='failed')statusText();}catch{pending=[];statusText('failed');}if(pending.length)await new Promise(resolve=>setTimeout(resolve,150));}}finally{pumping=false;}}
function punchSelected(event){if(!states||transition!==null||finale||isClear(selected))return;if(pending.length>=12){statusText('queue');return;}popSound();cancelTap();
 const rect=target.getBoundingClientRect(),point=event?.currentTarget===target&&event.detail>0&&rect.width&&rect.height;
 const x=point?Math.max(15,Math.min(85,100*(event.clientX-rect.left)/rect.width)):50;
 const y=point?Math.max(20,Math.min(79,100*(event.clientY-rect.top)/rect.height)):53;
 target.style.setProperty('--punch-x',x+'%');target.style.setProperty('--punch-y',y+'%');void target.offsetWidth;target.classList.add('is-hit');tapTimer=setTimeout(()=>target.classList.remove('is-hit'),350);
 pending.push({index:selected,version});pump();
}
target.addEventListener('click',punchSelected);punch.addEventListener('click',punchSelected);
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView)poll();},{rootMargin:'100px'});observer.observe(game);}else{inView=true;poll();}
setInterval(()=>{if(inView&&!document.hidden)poll();},5000);document.addEventListener('visibilitychange',()=>{if(inView&&!document.hidden)poll();});window.addEventListener('online',()=>{if(inView)poll();});
})();
