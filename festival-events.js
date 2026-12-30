(() => {
'use strict';
const $=id=>document.getElementById(id);
if(!$('events')||!$('committee-calendar'))return;
const SUPABASE_URL='https://rmjwvfbhtesmhgmsgzeg.supabase.co',KEY='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
const client=window.supabase?.createClient(SUPABASE_URL,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const types={festival:{label:'축제',color:'#23765a'},event:{label:'이벤트',color:'#c65383'},committee:{label:'축준위',color:'#487eb1'}};
const safeColor=(c,kind)=>/^#[0-9a-f]{6}$/i.test(c||'')?c:types[kind]?.color||'#23765a';
const node=(tag,txt,cls)=>{let n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
function button(txt,fn,cls='festa-button'){const n=node('button',txt,cls);n.type='button';n.onclick=fn;return n}
function dateText(start,end){return !start?'':start.replaceAll('-','.')+(end&&end!==start?' ~ '+end.replaceAll('-','.'): '')}
function iso(y,m,d){return String(y).padStart(4,'0')+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0')}
function today(){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
function safeLink(value){try{let u=new URL(value);return ['https:','http:'].includes(u.protocol)?u.href:null}catch{return null}}
async function coverUrl(path){if(!/^events\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/.test(path||''))throw Error();const {data,error}=await client.storage.from('festival-event-images').createSignedUrl(path,900);if(error)throw error;return data.signedUrl}
const coverCache=new Map();
async function picture(target,p,cls=''){try{let hit=coverCache.get(p.cover_path);if(!hit||Date.now()-hit.at>800000){hit={url:await coverUrl(p.cover_path),at:Date.now()};coverCache.set(p.cover_path,hit)}if(!target.isConnected)return;let img=node('img',null,cls);img.alt=p.title+' 포스터';img.loading='lazy';img.decoding='async';img.src=hit.url;img.onerror=()=>{if(target.contains(img))target.replaceChildren(node('span','이미지를 불러오지 못했어요.'))};target.replaceChildren(img)}catch{if(target.isConnected)target.replaceChildren(node('span','이미지를 불러오지 못했어요.'))}}
let page=0,total=0,eventVersion=0;
function showEvent(p){const dialog=$('eventDialog'),content=$('eventDialogContent');content.replaceChildren(node('span',p.event_type,'event-kind'),node('h3',p.title));const meta=[dateText(p.start_date,p.end_date),p.location].filter(Boolean).join(' · ');if(meta)content.append(node('p',meta,'event-meta'));const photo=node('div');content.append(photo);picture(photo,p,'event-dialog-photo');if(p.description)content.append(node('p',p.description,'event-dialog-desc'));const link=safeLink(p.link);if(link){const a=node('a','자세히 보기 ↗','event-dialog-link');a.href=link;a.target='_blank';a.rel='noopener noreferrer';content.append(a)}if(!dialog.open)dialog.showModal();}
$('eventDialogClose').onclick=()=>$('eventDialog').close();
$('eventDialog').addEventListener('click',e=>{if(e.target===$('eventDialog'))$('eventDialog').close()});
function renderEvents(rows){const gallery=$('eventGallery');gallery.replaceChildren();if(!rows.length){gallery.append(node('p','등록된 이벤트가 없어요. 새로운 소식을 기다려 주세요!','festa-empty'));return}
 for(const p of rows){const card=button('',()=>showEvent(p),'event-card');card.setAttribute('aria-label',p.title+' 이벤트 상세 보기');const photo=node('div',null,'event-cover'),copy=node('div',null,'event-card-body');photo.append(node('span','이미지 불러오는 중…'));copy.append(node('span',p.event_type,'event-kind'),node('span',p.title,'event-card-title'));const meta=[dateText(p.start_date,p.end_date),p.location].filter(Boolean).join(' · ');if(meta)copy.append(node('span',meta,'event-meta'));card.append(photo,copy);gallery.append(card);picture(photo,p)}
}
function eventPager(){const pages=Math.max(1,Math.ceil(total/3)),nav=$('eventPager');nav.replaceChildren();if(!total)return;const prev=button('‹ 이전',()=>loadEvents(page-1)),next=button('다음 ›',()=>loadEvents(page+1));prev.disabled=page<=0;next.disabled=page>=pages-1;nav.append(prev,node('span',(page+1)+' / '+pages,'page-current'),next)}
async function loadEvents(request=page){const v=++eventVersion;request=Math.max(0,request);$('eventRefresh').disabled=true;$('eventGallery').setAttribute('aria-busy','true');$('eventGallery').replaceChildren(node('p','이벤트를 불러오고 있어요.','festa-empty'));$('eventPager').replaceChildren();
try{if(!client)throw Error();const {data,error,count}=await client.from('festival_events').select('id,title,event_type,description,cover_path,start_date,end_date,location,link',{count:'exact'}).eq('published',true).order('created_at',{ascending:false}).order('id',{ascending:false}).range(request*3,request*3+2);if(v!==eventVersion)return;if(error)throw error;total=count??data.length;const last=Math.max(0,Math.ceil(total/3)-1);if(request>last)return loadEvents(last);page=request;renderEvents(data||[]);eventPager()}catch{if(v===eventVersion)$('eventGallery').replaceChildren(node('p','이벤트를 불러오지 못했어요. 새로고침해 주세요.','festa-empty'))}finally{if(v===eventVersion){$('eventRefresh').disabled=false;$('eventGallery').removeAttribute('aria-busy')}}}
$('eventRefresh').onclick=()=>{coverCache.clear();loadEvents()};
let [year,month]=today().split('-').map(Number);month--;let selected=today(),filter='all',entries=[],calendarVersion=0,calendarReady=false;
function monthBounds(){return [iso(year,month,1),iso(year,month,new Date(Date.UTC(year,month+1,0)).getUTCDate())]}
function setMonth(delta){const d=new Date(Date.UTC(year,month+delta,1));year=d.getUTCFullYear();month=d.getUTCMonth();selected=iso(year,month,1);loadCalendar()}
function activeEntries(){return entries.filter(e=>filter==='all'||e.category===filter)}
function itemsFor(day){return activeEntries().filter(e=>e.start_date<=day&&e.end_date>=day)}
function renderDay(){const box=$('calendarDayDetails');box.replaceChildren(node('h3',selected.replaceAll('-','.')+' 일정','calendar-day-heading'));if(!calendarReady){box.append(node('p','일정을 확인하고 있어요.','calendar-empty'));return}const items=itemsFor(selected);if(!items.length){box.append(node('p','등록된 일정이 없어요.','calendar-empty'));return}for(const e of items){const item=node('div',null,'calendar-item');item.style.setProperty('--entry-color',safeColor(e.color,e.category));const label=node('div',null,'calendar-label'),dot=node('span',null,'calendar-type-dot');dot.style.setProperty('--type-color',types[e.category].color);label.append(dot,node('span',types[e.category].label));item.append(label,node('h4',e.title),node('p',dateText(e.start_date,e.end_date)+(e.location?' · '+e.location:''),'event-meta'));if(e.description)item.append(node('p',e.description));const link=safeLink(e.link);if(link){const a=node('a','자세히 보기 ↗');a.href=link;a.target='_blank';a.rel='noopener noreferrer';item.append(a)}box.append(item)}}
// Draw one uninterrupted event bar across the days it occupies in each week.
// Assign overlapping date ranges separate lanes. At week/month edges, clip only the visible segment.
function renderCalendar(){
 const grid=$('calendarGrid');grid.replaceChildren();$('calendarMonth').textContent=year+'년 '+(month+1)+'월';
 for(const d of ['일','월','화','수','목','금','토'])grid.append(node('div',d,'calendar-weekday'));
 const first=new Date(Date.UTC(year,month,1)).getUTCDay(),last=new Date(Date.UTC(year,month+1,0)).getUTCDate(),current=today();
 const selectDate=date=>{selected=date;renderCalendar();grid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})};
 const active=activeEntries();
 for(let offset=0;offset<first+last;offset+=7){
  const dates=Array.from({length:7},(_,col)=>{const d=offset+col-first+1;return d>=1&&d<=last?iso(year,month,d):null});
  const weekStart=dates.find(Boolean),weekEnd=[...dates].reverse().find(Boolean);
  const segments=active.filter(e=>e.start_date<=weekEnd&&e.end_date>=weekStart).map(e=>{
   const start=dates.findIndex(day=>day&&day>=e.start_date&&day<=e.end_date);
   let end=start;while(end<6&&dates[end+1]&&dates[end+1]<=e.end_date)end++;
   return {e,start,end};
  }).filter(s=>s.start>=0).sort((a,b)=>a.start-b.start||b.end-a.end||String(a.e.id).localeCompare(String(b.e.id)));
  const lanes=[];
  for(const segment of segments){let lane=lanes.findIndex(end=>end<segment.start);if(lane<0)lane=lanes.length;lanes[lane]=segment.end;segment.lane=lane;}
  const week=node('div',null,'calendar-week');
  week.style.gridTemplateRows=['var(--calendar-heading-height)',...lanes.map(()=> 'var(--calendar-lane-height)'),'minmax(8px,1fr)'].join(' ');
  for(let col=0;col<7;col++){
   const date=dates[col];let cell;
   if(!date)cell=node('div',null,'calendar-blank');
   else{
    cell=button('',()=>selectDate(date),'calendar-day');
    cell.setAttribute('aria-label',date+' 일정 '+itemsFor(date).length+'개');cell.setAttribute('aria-pressed',String(selected===date));
    if(current===date)cell.classList.add('is-today');cell.append(node('span',String(Number(date.slice(-2))),'day-number'));
   }
   cell.style.gridColumn=String(col+1);cell.style.gridRow='1 / -1';
   if(col===6)cell.classList.add('week-last-day');
   week.append(cell);
  }
  for(const {e,start,end,lane} of segments){
   const label=types[e.category].label+' · '+e.title;
   const bar=button(label,()=>selectDate(selected>=dates[start]&&selected<=dates[end]?selected:dates[start]),'calendar-span');
   bar.title=label+' ('+dateText(e.start_date,e.end_date)+')';
   bar.setAttribute('aria-label',bar.title);bar.dataset.short=types[e.category].label;
   bar.dataset.days=String(end-start+1);bar.style.gridColumn=(start+1)+' / '+(end+2);bar.style.gridRow=String(lane+2);
   bar.style.setProperty('--entry-color',safeColor(e.color,e.category));
   if(e.start_date<dates[start])bar.classList.add('continues-before');
   if(e.end_date>dates[end])bar.classList.add('continues-after');
   week.append(bar);
  }
  grid.append(week);
 }
 renderDay();
}
async function allRows(build){let out=[];for(let i=0;;i+=250){const {data,error}=await build().range(i,i+249);if(error)throw error;out.push(...data);if(data.length<250)return out}}
async function loadCalendar(){const v=++calendarVersion,[first,last]=monthBounds();entries=[];calendarReady=false;$('calendarStatus').textContent='일정을 불러오고 있어요.';$('calendarRefresh').disabled=true;renderCalendar();
try{if(!client)throw Error();const [schedules,events]=await Promise.all([allRows(()=>client.from('festival_calendar').select('id,title,category,start_date,end_date,color,location,description').eq('published',true).lte('start_date',last).gte('end_date',first).order('start_date').order('id')),allRows(()=>client.from('festival_events').select('id,title,start_date,end_date,color,location,description,link').eq('published',true).eq('calendar_visible',true).lte('start_date',last).or('end_date.gte.'+first+',and(end_date.is.null,start_date.gte.'+first+')').order('start_date').order('id'))]);if(v!==calendarVersion)return;entries=[...schedules,...events.map(e=>({...e,category:'event',end_date:e.end_date||e.start_date}))].sort((a,b)=>a.start_date.localeCompare(b.start_date)||a.title.localeCompare(b.title));calendarReady=true;$('calendarStatus').textContent='';renderCalendar()}catch{if(v===calendarVersion){$('calendarStatus').textContent='일정을 불러오지 못했어요. 새로고침해 주세요.';$('calendarDayDetails').replaceChildren()}}finally{if(v===calendarVersion)$('calendarRefresh').disabled=false}}
$('calendarPrev').onclick=()=>setMonth(-1);$('calendarNext').onclick=()=>setMonth(1);$('calendarToday').onclick=()=>{selected=today();[year,month]=selected.split('-').map(Number);month--;loadCalendar()};$('calendarRefresh').onclick=loadCalendar;
for(const kind of ['all','festival','event','committee']){const b=button(kind==='all'?'전체':types[kind].label,()=>{filter=kind;for(const x of $('calendarFilter').children)x.setAttribute('aria-pressed',String(x.dataset.kind===kind));renderCalendar()},'');b.dataset.kind=kind;b.setAttribute('aria-pressed',String(kind===filter));if(kind!=='all'){const dot=node('span',null,'calendar-type-dot');dot.style.setProperty('--type-color',types[kind].color);b.prepend(dot)}$('calendarFilter').append(b)}
loadEvents(0);loadCalendar();
})();
