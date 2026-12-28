/* Shared rich-text format for the festival notice editor and public notice list.
   The existing posts.body text column stores legacy plain text or versioned, sanitized HTML. */
(function () {
  'use strict';
  const PREFIX = '<!--ewha-rich-text:v1-->';
  const TAGS = new Set(['DIV','P','SPAN','BR','B','STRONG','I','EM','U','UL','OL','LI','BLOCKQUOTE','FONT']);
  const DROP = new Set(['SCRIPT','STYLE','IFRAME','FRAME','OBJECT','EMBED','SVG','MATH','IMG','LINK','META','BASE','FORM','INPUT','TEXTAREA','BUTTON','VIDEO','AUDIO','SOURCE','PICTURE','CANVAS','NOSCRIPT','TEMPLATE']);
  const FONTS = new Map([['pretendard','Pretendard'],['ehwa','EHWA'],['sans-serif','sans-serif'],['serif','serif'],['monospace','monospace']]);
  const BLOCKS = 'p,div,li,blockquote';
  const ZW = '\u200B';
  const px = (value, min, max) => {
    const m = String(value).trim().match(/^(-?\d+(?:\.\d+)?)px$/i);
    if (!m) return '';
    const n = Number(m[1]);
    return n >= min && n <= max ? n + 'px' : '';
  };
  function fontName(value) {
    return FONTS.get(String(value).trim().replace(/^['"]|['"]$/g,'').toLowerCase()) || '';
  }
  function color(value) {
    const s = String(value).trim().toLowerCase();
    return /^(?:#[0-9a-f]{3,8}|rgba?\([\d.,%\s+-]+\)|transparent|black|white|red|green|blue|yellow|gray|grey)$/.test(s) ? s : '';
  }
  function cleanLineHeight(value) {
    const s = String(value).trim();
    const n = Number(s);
    return /^\d+(?:\.\d+)?$/.test(s) && n >= 1 && n <= 3 ? String(n) : '';
  }
  function copySafeStyle(source, target) {
    const st = source.style;
    if (!st) return;
    const face = fontName(st.fontFamily || (source.tagName === 'FONT' ? source.getAttribute('face') : ''));
    const size = px(st.fontSize, 10, 48);
    const fg = color(st.color || (source.tagName === 'FONT' ? source.getAttribute('color') : ''));
    const bg = color(st.backgroundColor);
    const ls = px(st.letterSpacing, -2, 6);
    const lh = cleanLineHeight(st.lineHeight);
    const fw = /^(?:normal|bold|[1-9]00)$/.test(st.fontWeight) ? st.fontWeight : '';
    const fi = /^(?:normal|italic)$/.test(st.fontStyle) ? st.fontStyle : '';
    const decoration = st.textDecorationLine || st.textDecoration;
    const td = decoration === 'none' ? 'none' : /(?:^|\s)underline(?:\s|$)/.test(decoration) ? 'underline' : '';
    const props = {fontFamily:face,fontSize:size,color:fg,backgroundColor:bg,letterSpacing:ls,lineHeight:lh,fontWeight:fw,fontStyle:fi,textDecorationLine:td};
    Object.entries(props).forEach(([k,v]) => {if(v) target.style[k] = v;});
    if (!size && source.tagName === 'FONT') {
      const sizes = {1:12,2:14,3:16,4:18,5:24,6:32,7:36};
      const legacy = sizes[source.getAttribute('size')];
      if (legacy) target.style.fontSize = legacy+'px';
    }
  }
  function sanitize(html) {
    const template = document.createElement('template');
    template.innerHTML = String(html ?? '');
    const result = document.createDocumentFragment();
    function walk(node, destination, depth) {
      if (node.nodeType === Node.TEXT_NODE) {
        const value = (node.nodeValue || '').replace(/\u200B/g,'');
        if (value) destination.append(document.createTextNode(value));
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const tag = node.tagName.toUpperCase();
      if (DROP.has(tag)) return;
      if (depth > 80) {destination.append(document.createTextNode(node.textContent || ''));return;}
      if (!TAGS.has(tag)) {
        Array.from(node.childNodes).forEach(child => walk(child,destination,depth+1));
        return;
      }
      const output = document.createElement(tag === 'FONT' ? 'span' : tag.toLowerCase());
      copySafeStyle(node,output);
      Array.from(node.childNodes).forEach(child => walk(child,output,depth+1));
      if (tag === 'SPAN' || tag === 'FONT') {
        if (!output.getAttribute('style')) {
          destination.append(...Array.from(output.childNodes));
          return;
        }
      }
      destination.append(output);
    }
    Array.from(template.content.childNodes).forEach(child => walk(child,result,0));
    return result;
  }
  function render(target, value) {
    const raw = String(value ?? '');
    target.replaceChildren();
    if (raw.startsWith(PREFIX)) target.append(sanitize(raw.slice(PREFIX.length)));
    else target.textContent = raw;
  }
  function serialize(editable) {
    const result = document.createElement('div');
    result.append(sanitize(editable.innerHTML));
    const text = result.textContent || '';
    if (!text.trim()) return '';
    if (!result.children.length && !text.startsWith(PREFIX)) return text;
    return PREFIX + result.innerHTML;
  }
  function editor(editable, toolbar) {
    let saved = null;
    const sel = () => window.getSelection();
    function inside(node) {return node === editable || !!node && editable.contains(node);}
    function valid(range) {
      return !!range && inside(range.startContainer) && inside(range.endContainer);
    }
    function saveSelection() {
      const s = sel();
      if (s && s.rangeCount && valid(s.getRangeAt(0))) {
        saved = s.getRangeAt(0).cloneRange();
        toolbar.querySelectorAll('button[data-command]').forEach(button => {
          try {button.setAttribute('aria-pressed',String(document.queryCommandState(button.dataset.command)));}
          catch (_) {}
        });
      }
    }
    function restore() {
      const s = sel();
      let range = valid(saved) ? saved.cloneRange() : document.createRange();
      if (!valid(saved)) {range.selectNodeContents(editable);range.collapse(false);}
      editable.focus({preventScroll:true});
      s.removeAllRanges();s.addRange(range);
      return range;
    }
    function setRange(range) {
      const s = sel();s.removeAllRanges();s.addRange(range);saved=range.cloneRange();
      saveSelection();
    }
    function applyInline(styles) {
      const range = restore();
      if (range.collapsed) {
        const span = document.createElement('span');
        Object.assign(span.style,styles);
        const node = document.createTextNode(ZW);span.append(node);range.insertNode(span);
        range.setStart(node,1);range.collapse(true);setRange(range);
      } else {
        const fragment = range.extractContents();
        const walker = document.createTreeWalker(fragment,NodeFilter.SHOW_TEXT);
        const texts = [];
        while (walker.nextNode()) if (walker.currentNode.nodeValue) texts.push(walker.currentNode);
        for (const node of texts) {
          const span = document.createElement('span');Object.assign(span.style,styles);
          node.parentNode.insertBefore(span,node);span.append(node);
        }
        const first = fragment.firstChild,last = fragment.lastChild;
        if (!first || !last) return;
        range.insertNode(fragment);range.setStartBefore(first);range.setEndAfter(last);setRange(range);
      }
      editable.dispatchEvent(new Event('input',{bubbles:true}));
    }
    function command(name, value, fallback) {
      restore();
      let ok = false;
      try {document.execCommand('styleWithCSS',false,true);ok=document.execCommand(name,false,value ?? null);}
      catch (_) {}
      if (!ok && fallback) applyInline(fallback);
      saveSelection();
    }
    function applyLineHeight(value) {
      const lh=cleanLineHeight(value);
      if (!lh) return;
      restore();
      // Convert direct text into editable paragraphs so line spacing actually changes the line boxes.
      try {document.execCommand('formatBlock',false,'p');} catch (_) {}
      saveSelection();
      const s=sel();
      const range=s && s.rangeCount ? s.getRangeAt(0) : null;
      if (!valid(range)) {applyInline({lineHeight:lh});return;}
      let blocks;
      if (range.collapsed) {
        const node=range.startContainer.nodeType === Node.ELEMENT_NODE ? range.startContainer : range.startContainer.parentElement;
        const block=node.closest(BLOCKS);
        blocks=block && block !== editable && editable.contains(block) ? [block] : [];
      } else {
        blocks=Array.from(editable.querySelectorAll(BLOCKS)).filter(block => {
          try {return range.intersectsNode(block) && !block.querySelector(BLOCKS);}
          catch (_) {return false;}
        });
      }
      if (!blocks.length) {applyInline({lineHeight:lh});return;}
      blocks.forEach(block => {block.style.lineHeight=lh;});
      editable.dispatchEvent(new Event('input',{bubbles:true}));saveSelection();
    }
    document.addEventListener('selectionchange',saveSelection);
    editable.addEventListener('focus',saveSelection);
    editable.addEventListener('input',saveSelection);
    editable.addEventListener('mouseup',saveSelection);
    editable.addEventListener('keyup',saveSelection);
    // Preserve a selected range when clicking toolbar buttons.
    toolbar.querySelectorAll('button').forEach(button => button.addEventListener('mousedown',e=>e.preventDefault()));
    toolbar.querySelectorAll('button[data-command]').forEach(button => button.addEventListener('click',()=>{
      command(button.dataset.command);
    }));
    toolbar.querySelectorAll('select[data-format]').forEach(select => select.addEventListener('change',()=>{
      const value=select.value;
      if (!value) return;
      switch(select.dataset.format) {
        case 'font': {
          const face=fontName(value);
          if(face) command('fontName',face,{fontFamily:face});
          break;
        }
        case 'size': {
          const size=px(value,10,48);if(size) applyInline({fontSize:size});break;
        }
        case 'spacing': {
          const spacing=px(value,-2,6);if(spacing) applyInline({letterSpacing:spacing});break;
        }
        case 'line':applyLineHeight(value);break;
      }
      select.value='';
    }));
    function applyColor(input) {
      const value=color(input.value);
      if (!value) return;
      if(input.dataset.format === 'text-color') command('foreColor',value,{color:value});
      else command('hiliteColor',value,{backgroundColor:value});
    }
    toolbar.querySelectorAll('input[type=color]').forEach(input=>input.addEventListener('change',()=>applyColor(input)));
    toolbar.querySelectorAll('button[data-apply-color]').forEach(button=>button.addEventListener('click',()=>{
      const input=document.getElementById(button.dataset.applyColor);if(input) applyColor(input);
    }));
    toolbar.querySelector('[data-clear-background]')?.addEventListener('click',()=>command('hiliteColor','transparent',{backgroundColor:'transparent'}));
    // Paste text only (drop active tags, images and external HTML before they enter the editor).
    editable.addEventListener('paste',event=>{
      event.preventDefault();
      const text=event.clipboardData?.getData('text/plain') || '';
      if(!text) return;
      restore();
      if (!document.execCommand('insertText',false,text)) {
        const range=restore();range.deleteContents();const node=document.createTextNode(text);range.insertNode(node);
        range.setStartAfter(node);range.collapse(true);setRange(range);
      }
      saveSelection();
    });
    editable.addEventListener('drop',event=>event.preventDefault());
    return {
      setValue(value) {saved=null;render(editable,value);toolbar.querySelectorAll('button[data-command]').forEach(b=>b.setAttribute('aria-pressed','false'));},
      getValue() {return serialize(editable);}
    };
  }
  window.EwhaRichText = Object.freeze({render,serialize,editor});
})();
