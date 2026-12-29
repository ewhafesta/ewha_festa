/* Public notice board: only published rows; title, registration date and individual detail. */
(function(){
  "use strict";
  const SUPABASE_URL = "https://rmjwvfbhtesmhgmsgzeg.supabase.co";
  const SUPABASE_KEY = "sb_publishable_WlwaAq0GdR9GWz21lwTMJw_2u8bWki9";
  const $ = id=>document.getElementById(id);
  const categories = ["전체",...EwhaCategories.values];
  const NEW_WINDOW_MS=7*24*60*60*1000;
  const PAGE_SIZE=10;
  const METADATA_BATCH=250;
  const koreanDate = new Intl.DateTimeFormat("en-CA",{
    timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"
  });
  function registeredTime(post){
    return typeof post.created_at==="string"&&post.created_at ? Date.parse(post.created_at) : NaN;
  }
  function isRecent(post,now=Date.now()){
    const stamp=registeredTime(post),age=now-stamp;
    return Number.isFinite(stamp)&&age>=0&&age<NEW_WINDOW_MS;
  }
  function displayedDate(post){
    const stamp=registeredTime(post);
    if(Number.isFinite(stamp)){
      const parts=Object.fromEntries(koreanDate.formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));
      return {text:[parts.year,parts.month,parts.day].join("."),dateTime:post.created_at,label:"등록일",legacy:false};
    }
    // Existing notices predate created_at. Never invent a historical creation timestamp.
    if(/^\d{4}-\d{2}-\d{2}$/.test(String(post.date??""))){
      return {text:post.date.replace(/-/g,"."),dateTime:post.date,label:"입력일",legacy:true};
    }
    return {text:"미기록",dateTime:null,label:"등록일",legacy:true};
  }
  const validCategory = category=>categories.includes(category)?category:"전체";
  const currentCategory = ()=>validCategory(new URLSearchParams(location.search).get("category"));
  const validPage = value=>{
    const n=Number(value);
    return Number.isSafeInteger(n)&&n>0?n:1;
  };
  const currentPage=()=>validPage(new URLSearchParams(location.search).get("page"));
  const validPostId = value=>/^[1-9][0-9]{0,18}$/.test(String(value??""));
  function listHref(category,page=1){
    const query=new URLSearchParams();
    if(validCategory(category)!=="전체")query.set("category",category);
    if(validPage(page)>1)query.set("page",String(validPage(page)));
    return "./"+(query.size?"?"+query.toString():"")+"#news";
  }
  function detailHref(id,category,page=1){
    const query=new URLSearchParams({id:String(id)});
    if(validCategory(category)!=="전체")query.set("category",category);
    if(validPage(page)>1)query.set("page",String(validPage(page)));
    return "./notice.html?"+query.toString();
  }
  function el(tag,text,parent,className){
    const n=document.createElement(tag);
    if(className)n.className=className;
    if(text!==null)n.textContent=text;
    parent.append(n);
    return n;
  }
  async function queryPosts(options){
    const query=new URLSearchParams({published:"eq.true",...options});
    const response=await fetch(SUPABASE_URL+"/rest/v1/posts?"+query.toString(),{
      // Anonymous by construction: even a logged-in administrator only sees published posts here.
      headers:{apikey:SUPABASE_KEY},cache:"no-store"
    });
    if(!response.ok)throw new Error("HTTP "+response.status);
    const data=await response.json();
    if(!Array.isArray(data))throw new Error("Invalid response");
    return data;
  }
  async function startList(){
    // Fetch title/date/category metadata only, in bounded batches. The local
    // category mapping also handles legacy notices whose type predates 2027.
    let posts=[],current=currentCategory(),page=currentPage(),state="loading";
    const box=$("posts"),filters=$("filters"),pagination=$("news-pagination");
    function syncUrl(push=false){
      const url=new URL(location.href);
      if(current==="전체")url.searchParams.delete("category");else url.searchParams.set("category",current);
      if(page===1)url.searchParams.delete("page");else url.searchParams.set("page",String(page));
      url.hash="news";
      history[push?"pushState":"replaceState"](null,"",url);
    }
    function updateFilters(){
      [...filters.children].forEach(item=>item.setAttribute("aria-pressed",String(item.textContent===current)));
    }
    function showPage(n,focusPage=false){
      if(n===page)return;
      page=n;syncUrl(true);render();
      if(focusPage)pagination.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
      $("news")?.scrollIntoView({block:"start",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
    function renderPages(total){
      pagination.hidden=false;
      const all=el("div",null,pagination,"pagination-controls");
      function control(text,n,label,disabled=false){
        const b=el("button",text,all,"page-button");b.type="button";
        b.disabled=disabled;b.setAttribute("aria-label",label);
        b.onclick=()=>showPage(n,true);return b;
      }
      control("‹ 이전",page-1,"이전 페이지",page===1);
      const display=new Set([1,total]);
      for(let n=Math.max(1,page-1);n<=Math.min(total,page+1);n++)display.add(n);
      if(total<=5)for(let n=1;n<=total;n++)display.add(n);
      let prev=0;
      [...display].sort((a,b)=>a-b).forEach(n=>{
        if(prev&&n>prev+1)el("span","…",all,"pagination-ellipsis").setAttribute("aria-hidden","true");
        const b=control(String(n),n,n+" 페이지");
        if(n===page)b.setAttribute("aria-current","page");
        prev=n;
      });
      control("다음 ›",page+1,"다음 페이지",page===total);
    }
    function render(){
      box.replaceChildren();pagination.replaceChildren();pagination.hidden=true;
      box.setAttribute("aria-busy",String(state==="loading"));
      if(state==="loading"){el("p","소식을 불러오고 있어요.",box);return;}
      if(state==="error"){el("p","소식을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.",box);return;}
      const matching=posts.filter(post=>current==="전체"||EwhaCategories.forPost(post)===current);
      // Stable partition: pinned items first; preserve newest-ID order within each group.
      const list=[...matching.filter(post=>post.is_pinned),...matching.filter(post=>!post.is_pinned)];
      const firstOrdinary=list.findIndex(post=>!post.is_pinned);
      const total=Math.max(1,Math.ceil(list.length/PAGE_SIZE)),clamped=Math.min(page,total);
      if(clamped!==page){page=clamped;syncUrl();}
      if(!list.length){el("p","아직 올라온 소식이 없어요.",box);return;}
      const items=el("ul",null,box,"notice-list");
      list.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).forEach((post,index)=>{
        const li=el("li",null,items);
        const link=el("a",null,li,"notice-list-link"+(post.is_pinned?" notice-list-pinned":""));
        link.href=detailHref(post.id,current,page);
        const marker=el("span",null,link,"notice-list-marker");
        if(post.is_pinned){
          el("span","공지",marker,"notice-new-badge notice-pinned-badge");
        }else if(isRecent(post)){
          const badge=el("span","NEW",marker,"notice-new-badge");
          badge.setAttribute("aria-label","최근 7일 이내 등록");
        }else if((page-1)*PAGE_SIZE+index===firstOrdinary){
          el("span","최신",marker,"notice-new-badge notice-latest-badge");
        }else{
          const dot=el("span",null,marker,"notice-old-dot");
          dot.setAttribute("aria-hidden","true");
        }
        el("span",post.title,link,"notice-list-title");
        const date=displayedDate(post);
        const dateBox=el("span",null,link,"notice-list-date"+(date.legacy?" notice-date-legacy":""));
        if(date.legacy)el("span",date.label,dateBox,"notice-date-label");
        const dateValue=el(date.dateTime?"time":"span",date.text,dateBox);
        if(date.dateTime)dateValue.dateTime=date.dateTime;
        dateBox.title=date.legacy?"기존 글은 실제 등록일이 기록되지 않아 입력 날짜를 표시합니다.":"등록일 (한국 표준시)";
        dateBox.setAttribute("aria-label",date.label+" "+date.text);
        const arrow=el("span",null,link,"notice-list-arrow");
        arrow.setAttribute("aria-hidden","true");
      });
      renderPages(total);
    }
    categories.forEach(category=>{
      const button=el("button",category,filters);
      button.type="button";
      button.setAttribute("aria-pressed",String(category===current));
      button.onclick=()=>{
        if(current===category&&page===1)return;
        current=category;page=1;
        updateFilters();syncUrl(true);render();
      };
    });
    window.addEventListener("popstate",()=>{
      current=currentCategory();page=currentPage();updateFilters();render();
    });
    render();
    try{
      // The database sorts by its increasing identity, not the editable
      // event date. Keyset pagination prevents the default 1000-row cap.
      let lastId=null;
      const seen=new Set();
      for(;;){
        const options={select:"id,type,title,date,created_at,is_pinned",order:"id.desc",limit:String(METADATA_BATCH)};
        if(lastId!==null)options.id="lt."+lastId;
        const rows=await queryPosts(options);
        for(const post of rows){
          const id=String(post.id);
          if(!validPostId(id)||seen.has(id))continue;
          seen.add(id);
          posts.push({id,type:String(post.type??""),title:String(post.title??"제목 없음"),date:post.date,created_at:post.created_at,is_pinned:post.is_pinned===true});
        }
        if(rows.length<METADATA_BATCH)break;
        const next=String(rows[rows.length-1]?.id??"");
        if(!validPostId(next)||next===lastId)break;
        lastId=next;
      }
      state="ready";
    }catch(error){console.warn("Unable to load public notices",error);state="error";}
    render();
  }
  function safeLink(value){
    try{const url=new URL(String(value));return ["https:","http:"].includes(url.protocol)?url.href:"";}catch{return "";}
  }
  function safeLinkLabel(value){
    return ["자세히 보기","바로가기","신청하기","구매하기"].includes(value)?value:"자세히 보기";
  }
  function relatedLinks(post){
    return [{url:post.link,label:post.link_label},...(Array.isArray(post.extra_links)?post.extra_links:[])]
      .filter(item=>item&&typeof item.url==="string")
      .map(item=>({url:safeLink(item.url),label:safeLinkLabel(item.label)}))
      .filter(item=>item.url);
  }
  async function startDetail(){
    const category=currentCategory(), requested=new URLSearchParams(location.search).get("id");
    $("back-to-notices").href=listHref(category,currentPage());
    const status=$("notice-status"),article=$("notice-article");
    function unavailable(message){
      status.textContent=message;
      status.hidden=false;
      article.hidden=true;
    }
    if(!validPostId(requested)){unavailable("해당 소식을 찾을 수 없습니다.");return;}
    try{
      const rows=await queryPosts({select:"id,type,date,title,body,link,link_label,extra_links,is_pinned",id:"eq."+requested,limit:"1"});
      if(!rows.length){unavailable("삭제되었거나 공개되지 않은 소식입니다.");return;}
      const p=rows[0],title=String(p.title??"제목 없음");
      document.title=title+" | 해방이화 축제준비위원회";
      $("notice-title").textContent=title;
      $("notice-category").textContent=EwhaCategories.forPost(p);
      $("notice-pinned").hidden=p.is_pinned!==true;
      const date=$("notice-date");
      if(p.date){date.textContent=String(p.date);date.dateTime=String(p.date);date.hidden=false;}
      const body=$("notice-body");
      // Use the same sanitized rich-text renderer & private-storage signing path
      // as the old public notice cards, but only after the user opens a post.
      if(window.EwhaRichText){
        EwhaRichText.render(body,String(p.body??""));
        const publicMedia=window.supabase?.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
        async function signPublicMedia(path){
          if(!publicMedia)throw Error("Storage unavailable");
          const {data,error}=await publicMedia.storage.from(EwhaRichText.MEDIA_BUCKET).createSignedUrl(path,900);
          if(error)throw error;return data.signedUrl;
        }
        EwhaRichText.hydrateMedia(body,signPublicMedia,SUPABASE_URL);
      }else{body.textContent=String(p.body??"");}
      const links=relatedLinks(p),group=$("notice-links");
      for(const item of links){const link=el("a",item.label,group);link.href=item.url;}
      group.hidden=!links.length;
      status.hidden=true;
      article.hidden=false;
    }catch(error){console.warn("Unable to open public notice",error);unavailable("소식을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");}
  }
  window.EwhaPublicNotices=Object.freeze({startList,startDetail});
})();
