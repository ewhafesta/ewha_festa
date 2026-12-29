(function(){
'use strict';
const API='https://rmjwvfbhtesmhgmsgzeg.supabase.co/rest/v1/rpc/';
const KEY='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
const labels={ko:['오늘 방문자','조회수','명','브라우저 기준, 한국 시간 자정에 초기화됩니다.'],en:['Visitors today','Views','','Unique browsers per day, reset at midnight Korea time.'],'zh-CN':['今日访客','浏览量','人','按浏览器统计，韩国时间午夜重置。'],ja:['本日の訪問者','閲覧数','人','ブラウザー単位で集計し、韓国時間の午前0時に更新します。']};
function locale(){const l=document.documentElement.lang;return labels[l]?l:'ko';}
function fmt(n){return new Intl.NumberFormat(locale()).format(n);}
function day(){return new Date(Date.now()+9*3600000).toISOString().slice(0,10);}
let memory;
function visitor(){const d=day();if(memory&&memory.day===d)return memory.id;
 try{const saved=JSON.parse(localStorage.getItem('ewha-festa-daily-visitor')||'null');if(saved?.day===d&&/^[0-9a-f-]{36}$/.test(saved.id)){memory=saved;return saved.id;}}catch{}
 memory={day:d,id:crypto.randomUUID()};try{localStorage.setItem('ewha-festa-daily-visitor',JSON.stringify(memory));}catch{}return memory.id;
}
function make(cls){const e=document.createElement('span');e.className=cls;e.dataset.i18nSkip='';return e;}
const style=document.createElement('style');style.textContent='.site-visitor-badge{display:inline-flex;align-items:center;gap:5px;border:1px solid #a3cbb1;background:#f0fbf2;color:#17573a;border-radius:999px;padding:5px 11px;font-size:.82rem;font-weight:650;white-space:nowrap}.site-view-count{display:block;font-size:.78rem;font-weight:500;color:#537363;white-space:nowrap}.notice-detail-views{margin:5px 0 14px}.notice-list-date .site-view-count{text-align:inherit}';document.head.append(style);
const home=document.querySelector('.header-inner'),badge=home?make('site-visitor-badge'):null;
if(badge){const nav=home.querySelector('.hero-nav');home.insertBefore(badge,nav||null);}
const detail=location.pathname.endsWith('/notice.html'),post=detail?new URLSearchParams(location.search).get('id'):null;
const postId=post&&/^[1-9][0-9]{0,18}$/.test(post)?post:null;
let visitors=null,detailViews=null,counts={},lastDay='',signature='',busy=false,recordBusy=false;
function viewText(n){return labels[locale()][1]+' '+(n===null?'…':fmt(n));}
function paint(){const l=labels[locale()];if(badge){const value=visitors===null?'…':fmt(visitors)+l[2];const text=l[0]+' '+value;if(badge.textContent!==text)badge.textContent=text;badge.title=l[3];}
 if(postId){const title=document.getElementById('notice-title');if(title){let b=document.querySelector('.notice-detail-views');if(!b){b=make('site-view-count notice-detail-views');title.insertAdjacentElement('afterend',b);}const text=viewText(detailViews);if(b.textContent!==text)b.textContent=text;}}
 document.querySelectorAll('.notice-list-link').forEach(a=>{let id;try{id=new URL(a.href).searchParams.get('id');}catch{}if(!id||!/^\d+$/.test(id))return;const date=a.querySelector('.notice-list-date');if(!date)return;let b=date.querySelector('.site-view-count');if(!b){b=make('site-view-count');date.append(b);}const text=viewText(Object.prototype.hasOwnProperty.call(counts,id)?counts[id]:null);if(b.textContent!==text)b.textContent=text;});
}
async function rpc(name,data){const r=await fetch(API+name,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'});if(!r.ok)throw Error();return r.json();}
async function record(){if(recordBusy)return;recordBusy=true;try{const r=await rpc('festival_record_visit',{p_visitor:visitor(),p_post:postId});visitors=Number(r.visitors);if(postId&&r.views!==null)detailViews=Number(r.views);lastDay=day();paint();}catch{if(badge&&visitors===null){badge.textContent=labels[locale()][0]+' —';}}finally{recordBusy=false;}}
function ids(){return [...new Set([...document.querySelectorAll('.notice-list-link')].map(a=>{try{return new URL(a.href).searchParams.get('id');}catch{return null;}}).filter(x=>x&&/^[1-9][0-9]{0,18}$/.test(x)))].slice(0,100);}
async function loadCounts(force=false){const list=ids(),key=list.join(',');if(!list.length||busy||(!force&&key===signature))return;busy=true;try{counts=await rpc('festival_post_view_counts',{p_ids:list});signature=key;paint();}catch{}finally{busy=false;if(ids().join(',')!==key)loadCounts();}}
let queued=false;const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;paint();loadCounts();});});observer.observe(document.body,{childList:true,subtree:true});
new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
paint();record();loadCounts();setInterval(()=>{if(!document.hidden){if(lastDay!==day()||visitors===null)record();loadCounts(true);}},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(lastDay!==day()||visitors===null)record();loadCounts(true);}});
})();
