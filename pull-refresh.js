/* Installed EWHA FESTA web app: pull down at the top, release to refresh.
   Regular browser tabs and administrator pages retain original behavior. */
(() => {
  "use strict";
  if (!window.matchMedia("(display-mode: standalone)").matches && navigator.standalone !== true) return;
  const root = document.documentElement;
  root.classList.add("ewha-installed-app");
  const badge = document.createElement("div");
  badge.className = "ewha-pull-refresh";
  badge.setAttribute("role", "status");
  badge.setAttribute("aria-live", "polite");
  badge.setAttribute("data-i18n-skip", "");
  badge.hidden = true;
  const icon = document.createElement("span");
  icon.className = "ewha-pull-icon";
  icon.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  badge.append(icon, label);
  document.body.append(badge);

  const MESSAGES = {
    ko:["당겨서 새로고침","손을 놓으면 새로고침","새로고침 중…"],
    en:["Pull to refresh","Release to refresh","Refreshing…"],
    "zh-CN":["下拉刷新","松开刷新","正在刷新…"],
    ja:["引っ張って更新","指を離して更新","更新中…"]
  };
  const TRIGGER = 106;
  let gesture = null, refreshing = false, timer = null;
  const atTop = () => Math.max(window.scrollY || 0, document.scrollingElement?.scrollTop || 0) <= 1;
  const zoomed = () => (window.visualViewport?.scale || 1) > 1.01;
  const find = (touches,id) => Array.from(touches).find(t => t.identifier === id);
  const editing = "input, textarea, select, [contenteditable=true], video, audio, dialog, [role=dialog]";
  function ignoreTarget(target) {
    const el = target instanceof Element ? target : target?.parentElement;
    if (!el || el.closest(editing) || document.activeElement?.matches(editing)) return true;
    if (document.querySelector('dialog[open], [role=dialog][aria-modal=true]:not([hidden]):not([aria-hidden=true])')) return true;
    for (let parent = el; parent && parent !== document.body && parent !== root; parent = parent.parentElement) {
      if (/(auto|scroll|overlay)/.test(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight + 1) return true;
    }
    return false;
  }
  function show(phase,distance) {
    badge.hidden = false;
    badge.dataset.phase = phase;
    badge.style.setProperty("--pull-offset", Math.min(12,Math.max(-44,distance*.55-48))+"px");
    badge.style.setProperty("--pull-alpha", String(Math.min(1,Math.max(.18,(distance-4)/35))));
    const msg = (MESSAGES[root.lang] || MESSAGES.ko)[phase === "ready" ? 1 : phase === "loading" ? 2 : 0];
    if (label.textContent !== msg) label.textContent = msg;
  }
  function cancel() {
    gesture = null;
    if (!refreshing) badge.hidden = true;
  }
  function start(e) {
    if (refreshing) return;
    cancel();
    const selection = window.getSelection();
    if (e.touches.length !== 1 || !atTop() || zoomed() || ignoreTarget(e.target) || (selection && !selection.isCollapsed)) return;
    const t = e.touches[0];
    gesture = {id:t.identifier,x:t.clientX,y:t.clientY,claimed:false,distance:0};
  }
  function move(e) {
    if (refreshing || !gesture) return;
    if (e.touches.length !== 1 || !atTop() || zoomed()) { cancel(); return; }
    const t = find(e.touches,gesture.id);
    if (!t) { cancel(); return; }
    const dx = Math.abs(t.clientX-gesture.x), dy = t.clientY-gesture.y;
    if (!gesture.claimed) {
      // Claim the first primarily vertical downward movement; don't interfere
      // with normal upward scrolling or horizontal/zoom gestures.
      if (dy <= 0 || dx > dy) {
        if (dy < -3 || dx > 3) cancel();
        return;
      }
      if (!e.cancelable) { cancel(); return; }
      gesture.claimed = true;
    }
    if (!e.cancelable) { cancel(); return; }
    e.preventDefault();
    gesture.distance = Math.max(0,dy);
    if (gesture.distance < 5) { badge.hidden = true; return; }
    show(gesture.distance >= TRIGGER ? "ready" : "pulling",gesture.distance);
  }
  function end(e) {
    if (!gesture) return;
    const t = find(e.changedTouches,gesture.id);
    const go = !!t && !e.touches.length && gesture.claimed && gesture.distance >= TRIGGER &&
      t.clientY-gesture.y >= TRIGGER && atTop() && !zoomed();
    if (!go) { cancel(); return; }
    if (e.cancelable) e.preventDefault();
    gesture = null;
    refreshing = true;
    show("loading",TRIGGER+4);
    timer = window.setTimeout(() => window.location.reload(),160);
  }
  function resetPage() {
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    refreshing = false;
    cancel();
  }
  window.addEventListener("touchstart",start,{passive:true});
  window.addEventListener("touchmove",move,{passive:false});
  window.addEventListener("touchend",end,{passive:false});
  window.addEventListener("touchcancel",cancel,{passive:true});
  window.addEventListener("pagehide",resetPage);
  window.addEventListener("pageshow",resetPage);
})();
