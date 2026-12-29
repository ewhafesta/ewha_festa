(() => {
'use strict';
const panel=document.getElementById('panel-support');if(!panel)return;
const style=document.createElement('style');style.textContent=`
.hwaryeong-toggle{display:flex;align-items:center;gap:9px;background:#eff8f1;color:#23533c;border:1px solid #95b7a0;border-radius:12px;padding:10px 15px;cursor:pointer;font:inherit;font-weight:700;margin:16px 0}.hwaryeong-toggle .dress-star{font-size:1.45rem;color:#bd944a;line-height:1}
.hwaryeong-card{color:#243e31;background:#f9fcf9;border:1px solid #b7ccbd;border-radius:18px;padding:20px;margin:14px 0;max-width:100%;box-sizing:border-box}
.hwaryeong-card[hidden],.hwaryeong-card [hidden]{display:none!important}
.hwaryeong-layout{display:grid;grid-template-columns:minmax(180px,1fr) minmax(235px,1fr);gap:24px;align-items:center}
.dress-scene{min-width:0;display:grid;justify-items:center;gap:9px}
.hwaryeong-doll{position:relative;width:100%;max-width:430px;aspect-ratio:400/465;overflow:hidden;border:1px solid #ccdcd1;border-radius:16px;background:radial-gradient(ellipse at 52% 45%,#fff 20%,#edf8ef 74%,#dceee1);isolation:isolate}
.hwaryeong-doll:before{content:"";position:absolute;inset:0;background-image:radial-gradient(#a3c5af 1px,transparent 1px);background-size:18px 18px;opacity:.28;pointer-events:none}
.hwaryeong-doll .dress-base{position:absolute;left:13%;top:8%;width:74%;height:auto;display:block;z-index:2;user-select:none;-webkit-user-drag:none}
.dress-piece{position:absolute;pointer-events:none;user-select:none}
.dress-crop{background-image:url('./festival-md-reference.webp');background-repeat:no-repeat;display:block}
.dress-band{left:29%;top:65%;width:19%;z-index:8;transform:rotate(-14deg);filter:drop-shadow(0 2px 1px #27382c44)}
.dress-fan{left:75%;top:38%;width:22%;aspect-ratio:1/1.65;z-index:9;transform:rotate(12deg);filter:drop-shadow(1px 2px 1px #203f2d30)}
.dress-fan:before{content:"";position:absolute;left:43%;top:48%;height:51%;width:13%;border-radius:3px;background:#f2f7ee;border:1px solid #42634d;box-sizing:border-box}
.dress-fan .dress-crop{position:absolute;left:0;top:0;width:100%;border-radius:50%;box-shadow:0 0 0 1px #688e7166}
.dress-tattoo{left:27%;top:43.7%;width:14%;z-index:6;transform:rotate(-7deg);mix-blend-mode:multiply}
.dress-bandana{left:26%;top:20%;width:49%;z-index:5;filter:drop-shadow(0 2px 1px #21472c80);transform:rotate(-6deg);height:17%}
.dress-slogan{left:12.5%;top:78%;width:75%;z-index:10;transform:rotate(-4deg);filter:drop-shadow(0 2px 2px #21472c55)}
.dress-jersey{left:24%;top:51%;width:53%;height:33%;z-index:4;filter:drop-shadow(1px 2px 1px #163a2870)}
.dress-glasses{left:37%;top:39%;width:31%;height:8.5%;z-index:8;display:flex;align-items:center;justify-content:center;gap:9%;transform:rotate(-3deg)}
.dress-glasses:before{content:"";position:absolute;left:8%;right:8%;top:33%;border-top:4px solid #182b26;border-radius:8px}
.dress-glasses i{position:relative;display:block;width:45%;height:88%;border:3px solid #26352e;border-radius:36% 36% 48% 48%;background:linear-gradient(125deg,#283b37 25%,#45695a 48%,#172d28 51%);box-sizing:border-box;box-shadow:0 1px 0 #ffffffaa}
.dress-glasses i:after{content:"";position:absolute;width:20%;height:38%;top:17%;left:21%;background:#c1e9d5;border-radius:7px;transform:rotate(32deg);opacity:.8}
.dress-bear{left:1.5%;top:65%;width:30%;height:32%;z-index:11;object-fit:contain;filter:drop-shadow(0 3px 2px #284d3529)}
.dress-camera{left:72%;top:72%;width:27%;z-index:12;transform:rotate(8deg);filter:drop-shadow(0 2px 1px #24453470)}
.dress-crown{left:24%;top:8%;width:28%;height:15%;z-index:12;transform:rotate(-13deg);filter:drop-shadow(0 2px 0 #a56e35)}
.dress-crown:before{content:"";position:absolute;inset:0;background:linear-gradient(110deg,#ffeb99,#ffd75c 60%,#f6b849);clip-path:polygon(3% 23%,27% 45%,49% 0,68% 45%,97% 20%,84% 100%,16% 100%);border-bottom:4px solid #cf9743}
.dress-crown:after{content:"◆";position:absolute;left:0;right:0;bottom:8%;font-size:clamp(11px,3vw,25px);line-height:1;text-align:center;color:#f29ba9;text-shadow:1px 1px #a46a47}
.dress-confetti{position:absolute;inset:0;z-index:13;pointer-events:none;overflow:hidden}
.dress-confetti span{position:absolute;left:var(--x);top:var(--y);font:bold clamp(12px,2.8vw,23px)/1 Arial,sans-serif;color:var(--color);text-shadow:0 1px #fff;transform:rotate(var(--turn));animation:dress-celebrate 1.15s cubic-bezier(.18,.75,.23,1) var(--delay) both}
@keyframes dress-celebrate{from{opacity:0;transform:translate(0,65px) rotate(0deg) scale(.2)}to{opacity:1;transform:translate(0,0) rotate(var(--turn)) scale(1)}}
.dress-heading{font-size:1.18rem;margin:0 0 3px;color:#234832}.dress-count{font-weight:750;font-size:.92rem;color:#386b4a;margin:4px 0 9px}.dress-progress{font-size:.83rem;line-height:1.5;color:#526b59;margin:6px 0 13px;overflow-wrap:anywhere}
.hwaryeong-card progress{width:100%;height:9px;accent-color:#39774f;display:block;border-radius:20px}
.hwaryeong-card progress::-webkit-progress-bar{background:#e4eee5;border-radius:20px}.hwaryeong-card progress::-webkit-progress-value{background:#39774f;border-radius:20px}
.hwaryeong-card ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr;gap:4px}
.hwaryeong-card li{min-width:0;padding:6px 8px;display:grid;grid-template-columns:45px minmax(0,1fr) auto;gap:6px;align-items:center;border-radius:7px;background:#eff3ef;font-size:.85rem;color:#536158;line-height:1.25}
.hwaryeong-card .dress-pct{font-size:.78rem;font-weight:700;color:#627366;font-variant-numeric:tabular-nums}
.hwaryeong-card .dress-state{font-size:.72rem;white-space:nowrap}.hwaryeong-card li[data-unlocked="true"]{background:#e0f0e3;color:#245639;font-weight:700}
.hwaryeong-card li[data-unlocked="true"] .dress-state{color:#245639}
.hwaryeong-card li[data-unlocked="false"] .dress-state{color:#637068}
.hwaryeong-card .dress-preview,.hwaryeong-refresh{font:inherit;font-size:.82rem;border:1px solid #a5bcaa;border-radius:999px;padding:7px 13px;background:#fff;color:#285740;cursor:pointer;min-height:36px}
.hwaryeong-card .dress-preview[aria-pressed="true"]{background:#e3f1e6;border-color:#48875d;color:#1c5030}
.hwaryeong-refresh{display:block;margin:0 0 12px auto}.hwaryeong-refresh:disabled{opacity:.6;cursor:wait}
.dress-preview-note{margin:0;text-align:center;color:#577060;font-size:.77rem;line-height:1.4}
@media(max-width:680px){.hwaryeong-card{padding:14px}.hwaryeong-layout{grid-template-columns:minmax(0,1fr);gap:16px}.hwaryeong-doll{max-width:340px}.hwaryeong-card ul{grid-template-columns:repeat(2,minmax(0,1fr))}.hwaryeong-card li{grid-template-columns:auto 1fr;gap:3px 6px}.dress-state{grid-column:2}.hwaryeong-card li{padding:6px}}
@media(max-width:365px){.hwaryeong-card ul{grid-template-columns:1fr}.hwaryeong-card li{grid-template-columns:45px minmax(0,1fr) auto}.dress-state{grid-column:auto}}
@media(prefers-reduced-motion:reduce){.dress-confetti span{animation:none}}
`;document.head.append(style);
const locales=['ko','en','zh-CN','ja'];
const labels={
 title:['화령이 꾸미기','Dress up Hwaryeong','装扮花灵','ファリョンの着せ替え'],
 loading:['후원 정보를 불러오는 중입니다.','Loading support progress…','正在加载赞助进度…','協賛情報を読み込み中です。'],
 noGoal:['후원 목표를 준비 중입니다.','The support goal is being prepared.','赞助目标正在准备中。','協賛目標を準備中です。'],
 failed:['후원 정보를 불러오지 못했습니다.','Could not load support progress.','无法加载赞助进度。','協賛情報を読み込めませんでした。'],
 refresh:['↻ 후원 정보 새로고침','↻ Refresh progress','↻ 刷新赞助进度','↻ 協賛情報を更新'],
 retry:['↻ 다시 시도','↻ Retry','↻ 重试','↻ 再試行'],
 progress:['후원 달성률','Support progress','赞助达成率','協賛達成率'],
 unlocked:['획득','Unlocked','已获得','獲得'],locked:['잠김','Locked','未解锁','未獲得'],
 preview:['전체 아이템 미리보기','Preview all items','预览全部道具','全アイテムを見る'],
 previewClose:['미리보기 닫기','Close preview','关闭预览','プレビュー終了'],
 previewNote:['미리보기 · 실제 후원 달성률은 변경되지 않아요.','Preview only · actual progress is unchanged.','仅预览，不改变实际赞助进度。','プレビューのみ・実際の達成率は変わりません。'],
 collection:['아이템','Items','道具','アイテム'],
 mascot:['화령이 앞모습','Hwaryeong','花灵','ファリョン'],
 done:['모두 모았어요!','All items collected!','已集齐全部道具！','全アイテム獲得！']
};
const items=[
 ['응원밴드','Cheering band','应援手环','応援バンド'],
 ['응원부채','Cheering fan','应援扇','応援うちわ'],
 ['타투스티커','Tattoo stickers','纹身贴纸','タトゥーシール'],
 ['반다나','Bandana','方巾','バンダナ'],
 ['슬로건','Slogan banner','应援手幅','スローガン'],
 ['야구복','Baseball jersey','棒球服','野球ユニフォーム'],
 ['선글라스','Sunglasses','太阳镜','サングラス'],
 ['학잠을 입은 이화곰돌이 인형','Ewha varsity-jacket teddy','梨花校服泰迪熊','梨花スタジャンのくま'],
 ['이화 필름 카메라','Ewha film camera','梨花胶片相机','梨花フィルムカメラ'],
 ['왕관과 빵빠레 효과','Crown & confetti','皇冠与彩纸庆祝','王冠と紙吹雪']
];
function lang(){return Math.max(0,locales.indexOf(document.documentElement.lang));}
const tr=k=>labels[k][lang()];
const button=document.createElement('button');button.type='button';button.className='hwaryeong-toggle';button.setAttribute('data-i18n-skip','');button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls','hwaryeong-dress');button.innerHTML='<span class="dress-star" aria-hidden="true">✦</span><span class="dress-toggle-label"></span>';
const card=document.createElement('div');card.id='hwaryeong-dress';card.className='hwaryeong-card';card.dataset.level='0';card.hidden=true;card.setAttribute('data-i18n-skip','');
card.innerHTML=`<button type="button" class="hwaryeong-refresh"></button><div class="hwaryeong-layout">
<div class="dress-scene"><div class="hwaryeong-doll"><img class="dress-base" src="./0-1.%20%E1%84%8B%E1%85%A1%E1%87%81%E1%84%86%E1%85%A7%E1%86%AB.png" alt="" draggable="false"></div>
<button type="button" class="dress-preview" aria-pressed="false"></button><p class="dress-preview-note" hidden></p></div>
<div><h3 class="dress-heading"></h3><p class="dress-count"></p><progress max="100" value="0"></progress><p class="dress-progress" role="status" aria-live="polite"></p><ul class="dress-list"></ul></div></div>`;
panel.append(button,card);
const doll=card.querySelector('.hwaryeong-doll'),list=card.querySelector('.dress-list'),refresh=card.querySelector('.hwaryeong-refresh'),previewButton=card.querySelector('.dress-preview'),previewNote=card.querySelector('.dress-preview-note'),pieces=[];
const W=1206,H=859;
// Clip only the product regions at display time; the original supplied photograph remains unchanged.
function crop(x,y,w,h,clip){
 const e=document.createElement('span');e.className='dress-crop';
 e.style.aspectRatio=w+'/'+h;e.style.backgroundSize=(W/w*100)+'% '+(H/h*100)+'%';
 e.style.backgroundPosition=(x/(W-w)*100)+'% '+(y/(H-h)*100)+'%';
 if(clip)e.style.clipPath=clip;return e;
}
function addPiece(level,klass,element){
 const e=element||document.createElement('div');e.classList.add('dress-piece',klass);e.dataset.unlock=String(level);e.hidden=true;e.setAttribute('aria-hidden','true');doll.append(e);pieces.push(e);return e;
}
addPiece(1,'dress-band',crop(804,574,306,44,'polygon(1% 25%,40% 19%,40% 7%,60% 7%,60% 19%,99% 20%,100% 79%,62% 78%,61% 94%,39% 94%,39% 79%,1% 80%)'));
const fan=addPiece(2,'dress-fan');fan.append(crop(641,73,139,139,'circle(49% at 50% 50%)'));
addPiece(3,'dress-tattoo',crop(630,520,95,35));
addPiece(4,'dress-bandana',crop(814,96,251,251,'polygon(0 1%,100% 1%,92% 58%,51% 98%,8% 58%)'));
addPiece(5,'dress-slogan',crop(140,390,457,93));
addPiece(6,'dress-jersey',crop(103,74,282,300,'polygon(0 12%,27% 0,41% 0,50% 2%,57% 0,73% 1%,100% 11%,94% 35%,83% 34%,82% 92%,67% 97%,49% 100%,27% 97%,18% 92%,18% 35%,6% 35%)'));
const glasses=addPiece(7,'dress-glasses');glasses.innerHTML='<i></i><i></i>';
const bear=document.createElement('img');bear.src='./festival-dress-bear.webp';bear.alt='';bear.draggable=false;addPiece(8,'dress-bear',bear);
addPiece(9,'dress-camera',crop(797,389,296,148,'polygon(3% 1%,91% 5%,95% 11%,99% 97%,0 96%)'));
addPiece(10,'dress-crown');
const confetti=addPiece(10,'dress-confetti');
const confettiPoints=[[9,10],[81,8],[8,26],[87,24],[5,48],[94,53],[12,61],[88,60],[16,5],[68,8],[91,83],[7,86],[35,5],[65,97],[43,94],[92,35]];
const colors=['#e1aa42','#e99aba','#429b68','#649dbd'];
confettiPoints.forEach(([x,y],i)=>{const p=document.createElement('span');p.textContent=['✦','✧','▰','✶'][i%4];p.style.setProperty('--x',x+'%');p.style.setProperty('--y',y+'%');p.style.setProperty('--color',colors[i%4]);p.style.setProperty('--turn',((i*53)%90-45)+'deg');p.style.setProperty('--delay',(i%6)*50+'ms');confetti.append(p);});
const rows=items.map((_,i)=>{const li=document.createElement('li');li.dataset.unlocked='false';li.innerHTML='<span class="dress-pct"></span><span class="dress-name"></span><span class="dress-state"></span>';list.append(li);return li;});
let busy=false,checked=false,failed=false,preview=false,level=0,pct=0,raised=0,goal=0;
function render(){
 const i=lang(),fmt=n=>Number(n).toLocaleString(locales[i]);card.dataset.level=String(level);card.dataset.preview=String(preview);
 button.querySelector('.dress-toggle-label').textContent=tr('title');card.querySelector('.dress-heading').textContent=tr('title');
 card.querySelector('.dress-base').alt=tr('mascot');
 card.querySelector('progress').setAttribute('aria-label',tr('progress'));
 card.querySelector('progress').value=Math.min(100,pct);
 card.querySelector('.dress-count').textContent=tr('collection')+' '+level+' / 10'+(level===10?' · '+tr('done'):'');
 card.querySelector('.dress-progress').textContent=checked?(goal?tr('progress')+' '+pct.toFixed(1)+'% · '+fmt(raised)+' / '+fmt(goal)+' KRW':tr('noGoal')):tr(failed?'failed':'loading');
 if(i===0&&checked&&goal)card.querySelector('.dress-progress').textContent=tr('progress')+' '+pct.toFixed(1)+'% · '+fmt(raised)+'원 / '+fmt(goal)+'원';
 refresh.textContent=tr(failed?'retry':'refresh');
 previewButton.textContent=tr(preview?'previewClose':'preview');previewButton.setAttribute('aria-pressed',String(preview));previewNote.hidden=!preview;previewNote.textContent=tr('previewNote');
 pieces.forEach(e=>{e.hidden=Number(e.dataset.unlock)>(preview?10:level);});
 rows.forEach((li,j)=>{const unlocked=j<level;li.dataset.unlocked=String(unlocked);li.querySelector('.dress-pct').textContent=(j+1)*10+'%';li.querySelector('.dress-name').textContent=items[j][i];li.querySelector('.dress-state').textContent=(unlocked?'✓ ':'')+tr(unlocked?'unlocked':'locked');});
}
previewButton.onclick=()=>{preview=!preview;render();};
const url='https://rmjwvfbhtesmhgmsgzeg.supabase.co',key='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
async function refreshSupport(){
 if(busy)return;busy=true;refresh.disabled=true;
 try{
  const r=await fetch(url+'/rest/v1/festival_support_progress?id=eq.1&select=raised,goal',{headers:{apikey:key},cache:'no-store'});
  if(!r.ok)throw Error('Support progress unavailable');
  const data=await r.json(),p=data[0];
  raised=Math.max(0,Number(p?.raised)||0);goal=Math.max(0,Number(p?.goal)||0);pct=goal?raised/goal*100:0;
  // Compare ratios directly to avoid rounding an item unlocked before its threshold.
  level=goal?items.filter((_,i)=>raised*10>=goal*(i+1)).length:0;
  checked=true;failed=false;
 }catch{failed=true;}
 finally{busy=false;refresh.disabled=false;render();}
}
refresh.onclick=refreshSupport;
const auto=()=>{if(!document.hidden&&!card.hidden)refreshSupport();};
setInterval(auto,30000);document.addEventListener('visibilitychange',auto);window.addEventListener('online',auto);
button.onclick=()=>{card.hidden=!card.hidden;button.setAttribute('aria-expanded',String(!card.hidden));if(!card.hidden)refreshSupport();};
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
render();refreshSupport();
})();
