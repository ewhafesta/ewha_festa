(function(){
"use strict";
const css="\n.faq-section,.break-game{max-width:1100px;margin:0 auto;padding:52px 24px;color:#173d30;scroll-margin-top:80px}\n.faq-section h2,.break-game h2{margin:0 0 14px}.faq-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}\n.faq-refresh,.game-sound{font:inherit;font-size:.9rem;border:1px solid #85a99a;border-radius:999px;background:#f5fff7;color:#174f40;padding:7px 13px;cursor:pointer}\n.faq-list{display:grid;gap:10px}.faq-item{border:1px solid #b5d5c3;border-radius:16px;background:#fbfffb;overflow:hidden}.faq-item summary{display:flex;align-items:center;gap:12px;cursor:pointer;padding:16px 18px;list-style:none;font-weight:650}.faq-item summary::-webkit-details-marker{display:none}.faq-item summary::after{content:'+';margin-left:auto;font-size:1.35rem}.faq-item[open] summary::after{content:'−'}\n.faq-q{display:grid;place-items:center;flex:none;background:#247657;color:white;border-radius:50%;width:30px;height:30px;font-weight:800}.faq-answer{padding:8px 20px 20px;overflow-wrap:anywhere}.faq-answer img,.faq-answer video{max-width:100%;height:auto;border-radius:10px}.faq-answer .rich-body{white-space:pre-wrap}.faq-status,.game-status{font-size:.88rem;color:#52695d}.faq-links{display:flex;gap:12px;flex-wrap:wrap;margin-top:10px}\n";

const URL='https://rmjwvfbhtesmhgmsgzeg.supabase.co';
const KEY='sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9';
const news=document.getElementById('news'),board=document.getElementById('faq-board'),preview=!board;if(!news&&!board)return;
const style=document.createElement('style');style.textContent=css+'.board-controls{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.board-more{display:inline-flex;align-items:center;min-height:36px;padding:7px 13px;border:1px solid #a9c4be;border-radius:6px;background:white;color:#174f40;font-size:13px;font-weight:650;text-decoration:none}.board-more:hover{background:#e5f4f0}';document.head.append(style);
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
const faq=el('section','faq-section');faq.id='faq';faq.setAttribute('aria-labelledby','faq-title');
const heading=el('div','faq-heading'),h=el('h2','section-title','FAQ');h.id='faq-title';
const refresh=el('button','faq-refresh','↻ FAQ 새로고침');refresh.type='button';const controls=el('div','board-controls');controls.append(refresh);if(preview){const more=el('a','board-more','더보기');more.href='./faq.html';controls.append(more);}heading.append(h,controls);
const faqStatus=el('p','faq-status','질문을 불러오고 있어요.');faqStatus.setAttribute('role','status');
const list=el('div','faq-list');faq.append(heading,faqStatus,list);if(board)board.append(faq);else (document.getElementById('live-hub')||document.getElementById('committee-calendar')||news).after(faq);
let lastFaq='',faqBusy=false,mediaClient,faqPage=0,faqRows=[];
function makePager(host,render){const nav=el('nav','list-pager');nav.setAttribute('aria-label','페이지 선택');host.append(nav);return function update(page,total){nav.replaceChildren();nav.hidden=total<=1;if(total<=1)return;for(let i=0;i<total;i++){const b=el('button','',''+(i+1));b.type='button';b.setAttribute('aria-label',(i+1)+'페이지');if(i===page)b.setAttribute('aria-current','page');b.onclick=()=>render(i);nav.append(b);}};}
const updateFaqPager=preview?()=>{}:makePager(faq,i=>{faqPage=i;renderFaq(faqRows);faq.scrollIntoView({block:'start'});});
const pagerStyle=document.createElement('style');pagerStyle.textContent='.list-pager{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}.list-pager[hidden]{display:none}.list-pager button{font:inherit;border:1px solid #85a99a;background:#f5fff7;color:#174f40;border-radius:20px;padding:6px 13px;cursor:pointer}.list-pager button[aria-current=page]{background:#247657;color:white}';document.head.append(pagerStyle);
function media(){if(!mediaClient&&window.supabase)mediaClient=window.supabase.createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});return mediaClient;}
async function sign(path){const db=media();if(!db)throw Error('Media unavailable');const {data,error}=await db.storage.from(EwhaRichText.MEDIA_BUCKET).createSignedUrl(path,900);if(error)throw error;return data.signedUrl;}
function renderFaq(all){faqRows=all;const pinned=all.filter(r=>r.is_pinned),regular=all.filter(r=>!r.is_pinned),pages=Math.max(1,Math.ceil(regular.length/5));faqPage=Math.min(faqPage,pages-1);const rows=preview?[...pinned,...regular].slice(0,3):[...pinned,...regular.slice(faqPage*5,faqPage*5+5)];updateFaqPager(faqPage,pages);const open=new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.id));list.replaceChildren();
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
 try{const q=new URLSearchParams({select:'id,title,body,link,link_label,extra_links,is_pinned',published:'eq.true',order:'is_pinned.desc,created_at.desc,id.desc'});
  if(preview)q.set('limit','3');
  const r=await fetch(URL+'/rest/v1/festival_faqs?'+q,{headers:{apikey:KEY},cache:'no-store'});if(!r.ok)throw Error('FAQ unavailable');const rows=await r.json(),stamp=JSON.stringify(rows);
  if(stamp!==lastFaq){lastFaq=stamp;renderFaq(rows);}faqStatus.textContent=rows.length?(manual?'최신 FAQ를 확인했습니다.':''):'아직 등록된 질문이 없습니다.';
 }catch{faqStatus.textContent='FAQ를 불러오지 못했습니다. 다시 시도해 주세요.';}finally{faqBusy=false;refresh.disabled=false;}}
refresh.onclick=()=>loadFaq(true);loadFaq();
})();
