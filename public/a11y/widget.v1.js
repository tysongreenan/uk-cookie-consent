/* cookie-banner.ca Accessibility Menu v1 — https://www.cookie-banner.ca */
"use strict";(()=>{var d=":not(#cb-a11y-host)",q=':not(i):not([class*="icon"]):not([class*="fa-"]):not(.material-icons):not(.material-symbols-outlined)',vn=`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 24 24'><path d='M5 3l14 8.5-6.2 1.6L9.3 20z' fill='%23000' stroke='%23fff' stroke-width='1.5' stroke-linejoin='round'/></svg>") 6 4, auto`,xn=`url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 24 24'><path d='M9 3.5a1.5 1.5 0 013 0V10h1V5.5a1.5 1.5 0 013 0V11h1V7.5a1.5 1.5 0 013 0V15c0 3.5-2.5 6-6 6h-1.5c-2 0-3.4-.8-4.4-2.2L4.6 14a1.4 1.4 0 012.2-1.7L9 14.5z' fill='%23000' stroke='%23fff' stroke-width='1.5' stroke-linejoin='round'/></svg>") 10 4, pointer`;function ge(t){let e=t.replace(/\/$/,"")+"/fonts",n=!1;try{n=typeof CSS!="undefined"&&CSS.supports("selector(:has(h1))")}catch(i){n=!1}let o=n?`html.cb-a11y-highlightLinks body a[href]:not(:has(h1,h2,h3,h4,h5,h6,p,ul,ol,img,picture,video,figure))${d},
html.cb-a11y-highlightLinks body a[href]:not(:has(h1,h2,h3,h4,h5,h6,p,ul,ol,img,picture,video,figure))${d} *{background:#fff176!important;color:#000!important}`:"";return`
@font-face{font-family:'CB OpenDyslexic';font-style:normal;font-weight:400;font-display:swap;src:url('${e}/OpenDyslexic-Regular.woff2') format('woff2')}
@font-face{font-family:'CB OpenDyslexic';font-style:normal;font-weight:700;font-display:swap;src:url('${e}/OpenDyslexic-Bold.woff2') format('woff2')}

/* Font weight */
html.cb-a11y-fw-1 body *${d}${q}{font-weight:600!important}
html.cb-a11y-fw-2 body *${d}${q}{font-weight:700!important}
html.cb-a11y-fw-3 body *${d}${q}{font-weight:800!important}

/* Line height */
/* Most sites already ship 1.5, so level 1 must be a visible step up from that */
html.cb-a11y-lh-1 body *${d}:not(img):not(svg):not(video):not(canvas):not(br):not(hr){line-height:1.8!important}
html.cb-a11y-lh-2 body *${d}:not(img):not(svg):not(video):not(canvas):not(br):not(hr){line-height:2.2!important}
html.cb-a11y-lh-3 body *${d}:not(img):not(svg):not(video):not(canvas):not(br):not(hr){line-height:2.6!important}

/* Letter spacing \u2014 skip icon fonts (they become unreadable) and code blocks */
html.cb-a11y-ls-1 body *${d}${q}:not(code):not(pre):not(kbd):not(samp){letter-spacing:.08em!important}
html.cb-a11y-ls-2 body *${d}${q}:not(code):not(pre):not(kbd):not(samp){letter-spacing:.16em!important}
html.cb-a11y-ls-3 body *${d}${q}:not(code):not(pre):not(kbd):not(samp){letter-spacing:.24em!important}

/* Dyslexia font */
html.cb-a11y-dyslexiaFont body *${d}${q}{font-family:'CB OpenDyslexic',Verdana,Arial,sans-serif!important}

/* Highlight links / titles.
   Card-sized links (an <a> wrapping a heading + image) only get an outline \u2014 painting
   the whole card yellow hides the content low-vision users are trying to read.
   Inline/text links get the high-visibility yellow strip when :has() is supported. */
html.cb-a11y-highlightLinks body a[href]${d}{text-decoration:underline!important;text-decoration-thickness:3px!important;text-underline-offset:3px!important;outline:2px solid #111!important;outline-offset:2px!important}
${o}
html.cb-a11y-highlightTitles body :is(h1,h2,h3,h4,h5,h6,[role="heading"])${d}{outline:3px solid #4a4fd1!important;outline-offset:3px!important;background-image:none!important;text-decoration:underline!important;text-decoration-thickness:3px!important;text-underline-offset:4px!important}

/* Focus ring (motor + low vision) */
html.cb-a11y-focusRing body *${d}:focus{outline:3px solid #ffbf00!important;outline-offset:3px!important;box-shadow:0 0 0 6px rgba(0,0,0,.65)!important}
html.cb-a11y-focusRing body :is(button,[role="button"],input,select,textarea,summary)${d},
html.cb-a11y-bigCursor body :is(button,[role="button"],input:not([type="hidden"]),select,textarea,summary)${d}{min-height:44px!important}
html.cb-a11y-focusRing body a${d}:not(p a):not(li a):not(td a):not(dd a),
html.cb-a11y-bigCursor body a${d}:not(p a):not(li a):not(td a):not(dd a){min-height:44px!important;min-width:44px!important}

/* Enlarged type: keep words on screen instead of overflowing the viewport */
html.cb-a11y-enlarge body *${d}{overflow-wrap:break-word!important}

/* What is currently being read aloud \u2014 must be visible, not only audible */
html.cb-a11y-readAloud [data-cb-a11y-speaking]{outline:4px solid #4a4fd1!important;outline-offset:4px!important;box-shadow:0 0 0 8px rgba(255,235,59,.5)!important}
html.cb-a11y-darkContrast [data-cb-a11y-speaking]{outline-color:#ffe600!important;box-shadow:0 0 0 8px rgba(255,230,0,.28)!important}

/* Big cursor */
html.cb-a11y-bigCursor, html.cb-a11y-bigCursor body *${d}{cursor:${vn}!important}
html.cb-a11y-bigCursor body :is(a,button,[role="button"],input[type="submit"],input[type="button"],label,select,summary)${d}, html.cb-a11y-bigCursor body :is(a,button,[role="button"])${d} *{cursor:${xn}!important}

/* Stop animations.
   The widget settles motion in JS (media.ts): finite animations and
   transitions jump to their end state, loops pause. A blanket CSS pause would
   freeze fade-ins on their first frame and leave content invisible, so the
   play-state rule is only a fallback for browsers without getAnimations().
   Do NOT zero animation-duration/transition-duration on every node \u2014 sites
   that wait for animationend/transitionend can hang. ::before/::after still
   need a match because their animations live on the pseudo, not the host. */
html.cb-a11y-stopAnimations{scroll-behavior:auto!important}
html.cb-a11y-stopAnimationsCss body *${d}, html.cb-a11y-stopAnimationsCss body *${d}::before, html.cb-a11y-stopAnimationsCss body *${d}::after{animation-play-state:paused!important}

/* Hide images (alt text is surfaced by the widget's tooltip feature).
   Icon SVGs inside links/buttons stay: hiding them removes the only visible
   affordance of icon-only controls (nav toggles, search, close buttons). */
html.cb-a11y-hideImages body :is(img,picture,video,canvas,[role="img"])${d}{visibility:hidden!important}
html.cb-a11y-hideImages body svg:not(a svg):not(button svg):not([role="button"] svg)${d}{visibility:hidden!important}
html.cb-a11y-hideImages body *${d}{background-image:none!important}

/* Light / dark contrast: forced colours, not filters, so they survive the filter escape hatch.
   :where() keeps the broad rule at low specificity so the link rules below can win.
   -webkit-text-fill-color beats gradient/clipped headings that otherwise stay invisible. */
html.cb-a11y-lightContrast body, html.cb-a11y-lightContrast body :where(*${d}:not(img):not(video):not(svg):not(svg *):not(picture):not(iframe):not(canvas)){background-color:#fff!important;background-image:none!important;color:#000!important;-webkit-text-fill-color:#000!important;border-color:#333!important;text-shadow:none!important;box-shadow:none!important;mix-blend-mode:normal!important}
html.cb-a11y-lightContrast body a${d}, html.cb-a11y-lightContrast body a${d} *{color:#0000cc!important;-webkit-text-fill-color:#0000cc!important;text-decoration:underline!important}
html.cb-a11y-lightContrast body a:visited${d}, html.cb-a11y-lightContrast body a:visited${d} *{color:#5b21b6!important;-webkit-text-fill-color:#5b21b6!important}
html.cb-a11y-darkContrast body, html.cb-a11y-darkContrast body :where(*${d}:not(img):not(video):not(svg):not(svg *):not(picture):not(iframe):not(canvas)){background-color:#0d0d0d!important;background-image:none!important;color:#fff!important;-webkit-text-fill-color:#fff!important;border-color:#8a8a8a!important;text-shadow:none!important;box-shadow:none!important;mix-blend-mode:normal!important}
html.cb-a11y-darkContrast body a${d}, html.cb-a11y-darkContrast body a${d} *{color:#ffe600!important;-webkit-text-fill-color:#ffe600!important;text-decoration:underline!important}
html.cb-a11y-darkContrast body a:visited${d}, html.cb-a11y-darkContrast body a:visited${d} *{color:#ffd54f!important;-webkit-text-fill-color:#ffd54f!important}
html.cb-a11y-lightContrast ::selection, html.cb-a11y-darkContrast ::selection{background:#ffe600!important;color:#000!important;-webkit-text-fill-color:#000!important}
/* Forced colours erase borderless buttons/fields into plain text; draw an inset ring so controls stay controls */
html.cb-a11y-lightContrast body :is(button,[role="button"],input:not([type="hidden"]),select,textarea)${d},
html.cb-a11y-darkContrast body :is(button,[role="button"],input:not([type="hidden"]),select,textarea)${d}{box-shadow:inset 0 0 0 2px currentColor!important}
html.cb-a11y-lightContrast body :is(input,textarea,select)${d}{background-color:#fff!important;color:#000!important;-webkit-text-fill-color:#000!important;caret-color:#000!important}
html.cb-a11y-darkContrast body :is(input,textarea,select)${d}{background-color:#0d0d0d!important;color:#fff!important;-webkit-text-fill-color:#fff!important;caret-color:#fff!important}
html.cb-a11y-lightContrast body ::placeholder{color:#444!important;opacity:1!important;-webkit-text-fill-color:#444!important}
html.cb-a11y-darkContrast body ::placeholder{color:#bbb!important;opacity:1!important;-webkit-text-fill-color:#bbb!important}
html.cb-a11y-lightContrast body :is(img,video,picture)${d},
html.cb-a11y-darkContrast body :is(img,video,picture)${d},
html.cb-a11y-highContrast body :is(img,video,picture)${d}{outline:2px solid currentColor!important;outline-offset:2px!important}
html.cb-a11y-lightContrast body :is([disabled],:disabled)${d}{opacity:.7!important;color:#222!important}

/* Filter fallback when backdrop-filter is unsupported: applied below <html> so fixed
   elements keep their viewport containing block for the common body>* case */
html.cb-a11y-nobf.cb-a11y-monochrome body>*${d}{filter:grayscale(1)!important}
html.cb-a11y-nobf.cb-a11y-lowSaturation body>*${d}{filter:saturate(.5)!important}
html.cb-a11y-nobf.cb-a11y-highSaturation body>*${d}{filter:saturate(2)!important}
html.cb-a11y-nobf.cb-a11y-highContrast body>*${d}{filter:contrast(1.7)!important}
`}var v="cb-a11y-host",zt="cb-a11y-adjust";function l(t,e={},n=[]){let o=document.createElement(t);for(let[i,r]of Object.entries(e))r==null||r===!1||(i==="class"?o.className=String(r):i==="text"?o.textContent=String(r):i==="html"?o.innerHTML=String(r):o.setAttribute(i,r===!0?"":String(r)));for(let i of n)i!=null&&o.appendChild(typeof i=="string"?document.createTextNode(i):i);return o}function L(t,e=24){let n=document.createElementNS("http://www.w3.org/2000/svg","svg");return n.setAttribute("viewBox","0 0 24 24"),n.setAttribute("width",String(e)),n.setAttribute("height",String(e)),n.setAttribute("fill","none"),n.setAttribute("stroke","currentColor"),n.setAttribute("stroke-width","1.9"),n.setAttribute("stroke-linecap","round"),n.setAttribute("stroke-linejoin","round"),n.setAttribute("aria-hidden","true"),n.setAttribute("focusable","false"),n.innerHTML=t,n}function _(t,e){return t.replace(/\{(\w+)\}/g,(n,o)=>o in e?String(e[o]):`{${o}}`)}function Rt(t){let e=Pt(t);if(!e)return"#ffffff";let[n,o,i]=e.map(s=>{let c=s/255;return c<=.03928?c/12.92:Math.pow((c+.055)/1.055,2.4)});return .2126*n+.7152*o+.0722*i>.45?"#111111":"#ffffff"}function Ht([t,e,n]){let o=i=>{let r=i/255;return r<=.03928?r/12.92:Math.pow((r+.055)/1.055,2.4)};return .2126*o(t)+.7152*o(e)+.0722*o(n)}function wn(t,e){let n=Ht(t),o=Ht(e);return(Math.max(n,o)+.05)/(Math.min(n,o)+.05)}function Pt(t){let e=/^#([0-9a-f]{3,8})$/i.exec(t.trim());if(e){let o=e[1];return(o.length===3||o.length===4)&&(o=o.split("").map(i=>i+i).join("")),[parseInt(o.slice(0,2),16),parseInt(o.slice(2,4),16),parseInt(o.slice(4,6),16)]}let n=/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(t);return n?[Number(n[1]),Number(n[2]),Number(n[3])]:null}function he(t,e){let n=Pt(t),o=Pt(e);if(!n||!o)return t;let i=Ht(o)>.4?[0,0,0]:[255,255,255];for(let r=0;r<=1.0001;r+=.05){let s=n.map((c,u)=>Math.round(c+(i[u]-c)*r));if(wn(s,o)>=4.5)return`rgb(${s.join(",")})`}return i[0]===0?"#111111":"#ffffff"}function be(){try{return window.matchMedia("(max-width: 767px)").matches}catch(t){return!1}}function ye(){try{return window.matchMedia("(prefers-color-scheme: dark)").matches}catch(t){return!1}}function F(t){var o;let e=typeof t.composedPath=="function"?t.composedPath():[],n=e.length?e:[t.target];for(let i of n)if(i instanceof Element)return i.id===v||(o=i.closest)!=null&&o.call(i,`#${v}`)?null:i;return null}function ve(t){return Array.from(t.querySelectorAll('button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter(e=>e.offsetParent!==null||e.getClientRects().length>0)}var xe={monochrome:"grayscale(1)",lowSaturation:"saturate(0.5)",highSaturation:"saturate(2)",highContrast:"contrast(1.7)"},_t=Object.keys(xe),I=null;function En(){try{return typeof CSS!="undefined"&&(CSS.supports("backdrop-filter","grayscale(1)")||CSS.supports("-webkit-backdrop-filter","grayscale(1)"))}catch(t){return!1}}function we(t,e){let n=_t.filter(i=>e[i]).map(i=>xe[i]).join(" "),o=document.documentElement;if(!En()){o.classList.add("cb-a11y-nobf");return}if(o.classList.remove("cb-a11y-nobf"),!n){I==null||I.remove(),I=null;return}I||(I=l("div",{class:"cb-a11y-overlay","aria-hidden":"true"}),t.insertBefore(I,t.firstChild)),I.style.setProperty("backdrop-filter",n),I.style.setProperty("-webkit-backdrop-filter",n)}var N="data-cb-a11y-fs",Bt="data-cb-a11y-fs-inline",Ft=6e3,Sn=new Set(["SCRIPT","STYLE","NOSCRIPT","TEMPLATE","SVG","PATH","IFRAME","CANVAS","VIDEO","AUDIO"]),xt=1,W=null;function kn(t){for(let e of Array.from(t.childNodes))if(e.nodeType===3&&(e.textContent||"").trim())return!0;return!1}function Nt(t){return Sn.has(t.tagName.toUpperCase())||t.id===v||t.closest(`#${v}`)?!1:kn(t)||t.matches("input,textarea,select,button")}function Se(t){let e=t.getAttribute(Bt);if(e){let n=e.endsWith("!");t.style.setProperty("font-size",n?e.slice(0,-1):e,n?"important":"")}else t.style.removeProperty("font-size")}function Ee(t,e){return`${Math.round(Mn(parseFloat(t.getAttribute(N)||""),e)*100)/100}px`}function ke(t,e){let n=t.filter(o=>!o.hasAttribute(N));if(n.length){let o=new Set;for(let r of n)for(let s=r.parentElement;s&&!o.has(s);s=s.parentElement)s.hasAttribute(N)&&o.add(s);let i=new Map;o.forEach(r=>{i.set(r,[r.style.getPropertyValue("transition"),r.style.getPropertyPriority("transition")]),r.style.setProperty("transition","none","important"),Se(r)});for(let r of n){let s=parseFloat(getComputedStyle(r).fontSize);if(!Number.isFinite(s)||s<=0)continue;r.setAttribute(N,String(s));let c=r.style.getPropertyValue("font-size");c&&r.setAttribute(Bt,`${c}${r.style.getPropertyPriority("font-size")==="important"?"!":""}`)}o.forEach(r=>r.style.setProperty("font-size",Ee(r,e),"important")),o.size&&getComputedStyle(o.values().next().value).fontSize,o.forEach(r=>{let[s,c]=i.get(r)||["",""];s?r.style.setProperty("transition",s,c):r.style.removeProperty("transition")})}for(let o of t)o.hasAttribute(N)&&o.style.setProperty("font-size",Ee(o,e),"important")}function Mn(t,e){let n=t*e;return e>=1.4?Math.max(n,18):e>1?Math.max(n,15):n}function Me(t,e){if(e.length>=Ft)return;Nt(t)&&e.push(t);let n=t.querySelectorAll("*");for(let o=0;o<n.length&&e.length<Ft;o++)Nt(n[o])&&e.push(n[o])}function An(t){let e=[];document.body&&Me(document.body,e),ke(e,t)}function Ln(){document.querySelectorAll(`[${N}]`).forEach(t=>{Se(t),t.removeAttribute(N),t.removeAttribute(Bt)})}function Ae(t){let e=t/100;if(e===1){xt=1,Ln(),On();return}xt=e,An(e),Cn()}function Tn(t){if(xt===1)return;let e=[],n=new Set;for(let o of t)if(o.type==="childList"&&(o.target instanceof Element&&!n.has(o.target)&&o.target!==document.documentElement&&(n.add(o.target),!o.target.hasAttribute(N)&&o.target.closest("body")&&Nt(o.target)&&e.push(o.target)),o.addedNodes.forEach(i=>{i instanceof Element&&!n.has(i)&&i.closest("body")&&(n.add(i),Me(i,e))}),e.length>=Ft))break;e.length&&ke(e,xt)}function Cn(){W||typeof MutationObserver=="undefined"||(W=new MutationObserver(t=>{try{Tn(t)}catch(e){}}),W.observe(document.documentElement,{childList:!0,subtree:!0}))}function On(){W==null||W.disconnect(),W=null}function $n(t){var o;let e=(o=t.effect)==null?void 0:o.target,n=e==null?void 0:e.getRootNode();return!!(n&&n.host&&n.host.id===v)}var Vt=new WeakSet,Kt=new WeakSet,G=null,Y=null,Dt=!1;function Et(){return Array.from(document.querySelectorAll("audio,video"))}function Ut(t,e){if(e.id)return;let n=typeof requestAnimationFrame=="function"?requestAnimationFrame:o=>setTimeout(o,16);e.id=n(()=>{e.id=0,t()})}function Le(t){t.id&&(typeof cancelAnimationFrame=="function"?cancelAnimationFrame(t.id):clearTimeout(t.id),t.id=0)}var In={id:0},Te={id:0},Pe={id:0};function ze(t){if(t){let e=()=>Et().forEach(n=>{n.muted||(n.muted=!0,Vt.add(n))});e(),!G&&typeof MutationObserver!="undefined"&&(G=new MutationObserver(()=>Ut(e,In)),G.observe(document.documentElement,{childList:!0,subtree:!0}))}else G==null||G.disconnect(),G=null,Et().forEach(e=>{Vt.has(e)&&(e.muted=!1,Vt.delete(e))})}var at=new Set;function Hn(t){var e;try{let n=(e=t.effect)==null?void 0:e.getComputedTiming();return!n||n.endTime===1/0||n.iterations===1/0}catch(n){return!0}}var jt=new WeakMap,Ce=3,rt=null;function Pn(t){var o;if(!t)return!1;if(rt){if(rt.has(t))return(((o=jt.get(t))==null?void 0:o.n)||0)>Ce;rt.add(t)}let e=Date.now(),n=jt.get(t);return!n||e-n.since>1e3?(jt.set(t,{n:1,since:e}),!1):(n.n+=1,n.n>Ce)}function Oe(t){t.pause(),at.add(t)}function zn(t){var e;if(!(t.playState!=="running"||$n(t))){try{if(t.timeline&&typeof document!="undefined"&&t.timeline!==document.timeline)return}catch(n){}try{let n=(e=t.effect)==null?void 0:e.target;Hn(t)||Pn(n)?Oe(t):t.finish()}catch(n){try{Oe(t)}catch(o){}}}}function qt(){var t;if(at.forEach(e=>{var o;let n=(o=e.effect)==null?void 0:o.target;(e.playState==="idle"||e.playState==="finished"||n&&!n.isConnected)&&at.delete(e)}),!(typeof document.hidden=="boolean"&&document.hidden)){rt=new Set;try{(t=document.getAnimations)==null||t.call(document).forEach(zn)}catch(e){}finally{rt=null}}}function Re(t){try{let e=window.gsap,n=e==null?void 0:e.globalTimeline;if(!n||typeof n.paused!="function")return;t&&!n.paused()?(n.paused(!0),Dt=!0):!t&&Dt&&(n.paused(!1),Dt=!1)}catch(e){}}var wt=!1;function _e(t){var e;try{let n=window,o=n.lottie||n.bodymovin;if(!o||typeof o.freeze!="function")return;t&&!wt?(o.freeze(),wt=!0):!t&&wt&&((e=o.unfreeze)==null||e.call(o),wt=!1)}catch(n){}}function Rn(){document.querySelectorAll("lottie-player, dotlottie-player").forEach(t=>{var n;let e=t;try{(n=e.pause)==null||n.call(e)}catch(o){}})}function $e(){Et().forEach(t=>{t.paused||(t.pause(),Kt.add(t)),t.removeAttribute("autoplay")}),qt(),Re(!0),Rn(),_e(!0)}var _n=250,it=null,Ie=()=>Ut(qt,Pe),He=["animationstart","transitionrun","transitionstart"];function Fe(t){let e=document.documentElement,n=typeof document.getAnimations=="function";if(e.classList.toggle("cb-a11y-stopAnimationsCss",t&&!n),t){if($e(),!Y&&typeof MutationObserver!="undefined"&&(Y=new MutationObserver(o=>{o.some(i=>Array.from(i.addedNodes).some(r=>r.nodeType===1))&&Ut($e,Te)}),Y.observe(document.documentElement,{childList:!0,subtree:!0})),n&&!it){for(let o of He)document.addEventListener(o,Ie,!0);it=setInterval(qt,_n)}}else{if(Y==null||Y.disconnect(),Y=null,Le(Te),Le(Pe),it){clearInterval(it),it=null;for(let o of He)document.removeEventListener(o,Ie,!0)}Re(!1),_e(!1),at.forEach(o=>{try{o.playState==="paused"&&o.play()}catch(i){}}),at.clear(),Et().forEach(o=>{Kt.has(o)&&(o.play().catch(()=>{}),Kt.delete(o))})}}var H=null,X=null;function Ne(t,e){e&&!H?(H=l("div",{class:"cb-a11y-guide","aria-hidden":"true"}),H.style.transform=`translateY(${Math.round(window.innerHeight*.4)}px)`,t.root.appendChild(H),X=n=>{H&&(H.style.transform=`translateY(${n.clientY-6}px)`)},document.addEventListener("pointermove",X,{passive:!0}),document.addEventListener("pointerdown",X,{passive:!0})):!e&&H&&(H.remove(),H=null,X&&(document.removeEventListener("pointermove",X),document.removeEventListener("pointerdown",X)),X=null)}var Fn="p,li,h1,h2,h3,h4,h5,h6,blockquote,figure,td,th,dt,dd,pre,label,button,a,summary,article,section,aside,nav,header,footer,form,img,video",$=null,P=null,Wt=0,lt=null;function Nn(t,e){let n=document.elementFromPoint(t,e);if(!n||n.id===v||n.closest(`#${v}`))return null;let o=n.closest(Fn);return!o||o===document.body||o===document.documentElement?null:o}function Bn(){if(Wt=0,!$||!lt)return;let t=Nn(lt.x,lt.y);if(!t)return;let e=t.getBoundingClientRect(),n=8;$.style.opacity="1",$.style.transform=`translate(${e.left-n}px, ${e.top-n}px)`,$.style.width=`${e.width+n*2}px`,$.style.height=`${e.height+n*2}px`}function Be(t,e){e&&!$?($=l("div",{class:"cb-a11y-focus-hole","aria-hidden":"true"}),t.root.appendChild($),P=n=>{typeof n.clientX=="number"&&(lt={x:n.clientX,y:n.clientY}),Wt||(Wt=requestAnimationFrame(Bn))},document.addEventListener("pointermove",P,{passive:!0}),document.addEventListener("pointerdown",P,{passive:!0}),document.addEventListener("scroll",P,{passive:!0,capture:!0})):!e&&$&&($.remove(),$=null,P&&(document.removeEventListener("pointermove",P),document.removeEventListener("pointerdown",P),document.removeEventListener("scroll",P,{capture:!0})),P=null,lt=null)}var E=null,z=null,st=null;function Vn(t,e){var s,c,u;let n=t.closest('img,[role="img"],svg,picture,figure');if(!n)return{text:"",missing:!1};if(n.getAttribute("aria-hidden")==="true"||/^(presentation|none)$/.test(n.getAttribute("role")||""))return{text:"",missing:!1};let o=n.getAttribute("alt");if(o!==null&&o.trim()==="")return{text:"",missing:!1};let r=(n.getAttribute("aria-labelledby")||"").trim().split(/\s+/).filter(Boolean).map(g=>{var b;return((b=document.getElementById(g))==null?void 0:b.textContent)||""}).join(" ").trim()||o||n.getAttribute("aria-label")||n.getAttribute("title")||((s=n.querySelector("title"))==null?void 0:s.textContent)||((c=n.querySelector("figcaption"))==null?void 0:c.textContent)||(n.tagName==="PICTURE"?(u=n.querySelector("img"))==null?void 0:u.getAttribute("alt"):null)||null;return r===null?{text:e,missing:!0}:String(r).trim()===""?{text:"",missing:!1}:{text:String(r).trim(),missing:!1}}function Dn(t,e,n){let o=Math.min(e+14,window.innerWidth-t.offsetWidth-8),i=Math.min(n+18,window.innerHeight-t.offsetHeight-8);t.style.transform=`translate(${Math.max(8,o)}px, ${Math.max(8,i)}px)`}function Ve(t,e){if(e&&!E){E=l("div",{class:"cb-a11y-tip",role:"tooltip",hidden:!0}),t.root.appendChild(E);let n=(o,i,r)=>{if(!E||!o){E&&(E.hidden=!0);return}let s=Vn(o,t.strings.missingAlt);if(!s.text){E.hidden=!0;return}E.textContent=s.text,E.classList.toggle("is-missing",s.missing),E.hidden=!1,Dn(E,i,r)};z=o=>{let i=F(o);if(!i){E&&(E.hidden=!0);return}let r=o;n(i,"clientX"in r?r.clientX:0,"clientY"in r?r.clientY:0)},st=o=>{var c,u,g;let i=o.relatedTarget;if(i instanceof Node&&((u=(c=o.currentTarget)==null?void 0:c.contains)!=null&&u.call(c,i)))return;let r=i instanceof Element?i.closest('img,[role="img"],svg,picture,figure'):null,s=(g=F(o))==null?void 0:g.closest('img,[role="img"],svg,picture,figure');r&&r===s||E&&(E.hidden=!0)},document.addEventListener("pointerover",z,{passive:!0}),document.addEventListener("pointermove",z,{passive:!0}),document.addEventListener("pointerdown",z,{passive:!0}),document.addEventListener("pointerout",st,{passive:!0})}else!e&&E&&(E.remove(),E=null,z&&(document.removeEventListener("pointerover",z),document.removeEventListener("pointermove",z),document.removeEventListener("pointerdown",z)),st&&document.removeEventListener("pointerout",st),z=st=null)}var Gt="data-cb-a11y-speaking",Yt=800,jn=380,Kn=900,Un=80,qn=9e3,Wn='p,li,h1,h2,h3,h4,h5,h6,blockquote,td,th,dt,dd,label,button,summary,figcaption,caption,legend,pre,option,abbr,area,[role="button"],[role="img"],img,input,textarea,select,a[href],[contenteditable="true"],[contenteditable=""]',De="h1,h2,h3,h4,h5,h6,p,li,figcaption,img,blockquote,td,th",B=null,dt=null,ut=null,pt=null,ft=null,mt=null,gt=null,ht=null,Mt=0,Zt=0,Qt=0,bt=0,J=null,St=null,je=0,Xt=!1,T=null;function V(){return typeof window!="undefined"&&"speechSynthesis"in window&&typeof SpeechSynthesisUtterance!="undefined"}function kt(t){if(!t||!(t instanceof Element)||t.closest(`#${v}`)||t.closest('[hidden],[aria-hidden="true"],[inert]'))return!0;let e=t.getAttribute("role")||"";if(e==="presentation"||e==="none")return!0;try{let n=getComputedStyle(t);if(n.display==="none"||n.visibility==="hidden")return!0}catch(n){}return!1}function ct(t){var n,o;if(!(t instanceof Element)||t.closest(`#${v}`))return null;let e=t;for(;e&&e!==document.documentElement&&e!==document.body;){if(e.id===v||e.tagName==="IFRAME")return null;if((n=e.matches)!=null&&n.call(e,'input:not([type="hidden"]),textarea,select')&&!kt(e)||e instanceof HTMLElement&&e.isContentEditable&&!kt(e))return e;if((o=e.matches)!=null&&o.call(e,Wn)&&!kt(e)){if(e.tagName==="A"&&e.querySelector(De)){let i=t.closest(De);if(i&&e.contains(i)&&!kt(i))return i}return e}e=e.parentElement}return null}function Gn(t){let e=(t.getAttribute("aria-labelledby")||"").trim();return e?e.split(/\s+/).map(n=>{var o;return((o=document.getElementById(n))==null?void 0:o.textContent)||""}).join(" ").replace(/\s+/g," ").trim():""}function Yn(t){let e=(t.getAttribute("aria-describedby")||"").trim();return e?e.split(/\s+/).map(n=>{var o;return((o=document.getElementById(n))==null?void 0:o.textContent)||""}).join(" ").replace(/\s+/g," ").trim():""}function Xn(t){if(!(t instanceof HTMLInputElement||t instanceof HTMLTextAreaElement||t instanceof HTMLSelectElement))return"";if(t.id){let n=typeof CSS!="undefined"&&CSS.escape?CSS.escape(t.id):t.id.replace(/"/g,""),o=document.querySelector(`label[for="${n}"]`);if(o)return(o.textContent||"").replace(/\s+/g," ").trim()}let e=t.closest("label");return e?(e.textContent||"").replace(/\s+/g," ").trim():""}function Jn(t){if(t instanceof HTMLImageElement)return(t.alt||"").trim();let e=[],n=(o,i)=>{if(o.nodeType===3){let r=(o.textContent||"").replace(/\s+/g," ");r.trim()&&e.push(r);return}if(o instanceof Element&&!o.closest(`#${v}`)&&!(o.getAttribute("aria-hidden")==="true"||o.hasAttribute("hidden"))&&!o.matches("script,style,noscript,template,svg")&&!(i.tagName==="LI"&&o!==i&&o.matches("ul,ol")))for(let r of Array.from(o.childNodes))n(r,i)};return n(t,t),e.join(" ").replace(/\s+/g," ").trim()}function Zn(t){var e;return t.tagName!=="SVG"&&t.getAttribute("role")!=="img"?"":(t.getAttribute("aria-label")||"").trim()||(((e=t.querySelector("title"))==null?void 0:e.textContent)||"").replace(/\s+/g," ").trim()}function qe(t){let e=t.closest("figure"),n=e==null?void 0:e.querySelector("figcaption");return n?(n.textContent||"").replace(/\s+/g," ").trim():""}function Qn(t){if(t.tagName!=="TD")return"";let e=t.closest("tr"),n=t.closest("table");if(!e||!n)return"";let o=Array.from(e.children).indexOf(t);if(o<0)return"";let i=n.querySelector(`thead tr th:nth-child(${o+1})`)||e.querySelector("th")||n.querySelector(`tr:first-child th:nth-child(${o+1})`);return i?(i.textContent||"").replace(/\s+/g," ").trim():""}function to(t){let e=Gn(t);if(e)return e;let n=(t.getAttribute("aria-label")||"").trim();if(n)return n;if(t instanceof HTMLImageElement){let u=(t.alt||"").trim();return u||qe(t)}if(t.tagName==="AREA")return(t.getAttribute("alt")||"").trim();let o=Zn(t);if(o)return o;let i=Xn(t);if(i)return i;let r=Jn(t),s=(t.getAttribute("title")||"").trim(),c=t.tagName==="ABBR"?s:"";return r||s||c}function eo(t,e){let n=t.tagName;return/^H[1-6]$/.test(n)?_(e.speakHeading,{n:n.slice(1)}):n==="A"||t.getAttribute("role")==="link"?e.speakLink:n==="BUTTON"||t.getAttribute("role")==="button"?e.speakButton:n==="IMG"||t.getAttribute("role")==="img"||n==="AREA"?e.speakImage:""}function no(t,e){var n;return t instanceof HTMLInputElement?t.type==="password"?"":t.type==="checkbox"||t.type==="radio"?t.checked?e.speakChecked:e.speakNotChecked:t.value.trim():t instanceof HTMLTextAreaElement?t.value.trim():t instanceof HTMLSelectElement?(((n=t.selectedOptions[0])==null?void 0:n.text)||t.value||"").trim():""}function We(t){if(t.length<=Yt)return t;let e=t.slice(0,Yt),n=Math.max(e.lastIndexOf(". "),e.lastIndexOf("? "),e.lastIndexOf("! "));return(n>Yt*.5?e.slice(0,n+1):e).trim()}function oo(t,e){if(t instanceof HTMLImageElement){if(t.getAttribute("aria-hidden")==="true"||/^(presentation|none)$/.test(t.getAttribute("role")||"")||t.getAttribute("alt")==="")return"";if(t.getAttribute("alt")===null&&!t.getAttribute("aria-label")&&!qe(t))return`${e.speakImage}. ${e.speakImageMissing}`}let n=to(t),o=eo(t,e),i=[],r=Qn(t);r&&r!==n&&i.push(r);let s=no(t,e);s&&s!==n&&i.push(s),t instanceof HTMLElement&&t.hasAttribute("required")&&i.push(e.speakRequired),t.getAttribute("aria-invalid")==="true"&&i.push(e.speakInvalid);let c=Yn(t);if(c&&c!==n&&i.push(c),!n&&!o&&i.length===0)return"";let u=[o,n,...i].filter(Boolean);return We(u.join(". ").replace(/\s+/g," ").trim())}function Ke(){try{let t=window.getSelection();if(!t||t.isCollapsed)return"";let e=t.toString().replace(/\s+/g," ").trim();return e.length>=2?We(e):""}catch(t){return""}}function yt(t){document.querySelectorAll(`[${Gt}]`).forEach(e=>e.removeAttribute(Gt)),t instanceof HTMLElement&&t.setAttribute(Gt,"")}function io(t){try{let e=speechSynthesis.getVoices();if(!e.length)return null;let n=(t||"en").slice(0,2).toLowerCase();return e.find(o=>o.lang.toLowerCase().startsWith(n)&&o.localService)||e.find(o=>o.lang.toLowerCase().startsWith(n))||null}catch(e){return null}}function Ge(){if(!(Xt||!V()))try{speechSynthesis.getVoices().length?Xt=!0:speechSynthesis.addEventListener("voiceschanged",()=>{Xt=!0},{once:!0})}catch(t){}}function ro(){bt||!V()||(bt=window.setInterval(()=>{try{speechSynthesis.speaking&&!speechSynthesis.paused&&(speechSynthesis.pause(),speechSynthesis.resume())}catch(t){}},qn))}function ao(){bt&&(clearInterval(bt),bt=0)}function tt(){clearTimeout(Zt);try{speechSynthesis.cancel()}catch(t){}J=null,yt(null)}function te(t,e,n=!1){if(!V())return;let o=(t||"").replace(/\s+/g," ").trim();o&&(Ge(),J=null,yt(null),ee(o,e,null,n))}function so(t,e){var n;return(((n=t==null?void 0:t.closest("[lang]"))==null?void 0:n.getAttribute("lang"))||document.documentElement.lang||e||"en").slice(0,8)}function ee(t,e,n,o=!1){if(!t)return;try{speechSynthesis.paused&&speechSynthesis.resume(),(speechSynthesis.speaking||speechSynthesis.pending)&&speechSynthesis.cancel()}catch(r){}clearTimeout(Zt);let i=()=>{try{let r=new SpeechSynthesisUtterance(t);r.lang=so(n,e),r.rate=.92;let s=io(r.lang);s&&(r.voice=s),r.onend=r.onerror=()=>{J===n&&(J=null),yt(null)},ro(),speechSynthesis.speak(r)}catch(r){}};o?i():Zt=window.setTimeout(i,Un)}function Jt(t,e,n,o=!1){if(t===J)return;let i=oo(t,n);if(i){if(J=t,yt(t),t instanceof HTMLElement)try{let r=t.getBoundingClientRect(),s=document.documentElement.clientHeight||window.innerHeight;(r.bottom<0||r.top>s)&&t.scrollIntoView({block:"nearest",inline:"nearest"})}catch(r){}ee(i,e,t,o)}}function Ue(){B&&document.removeEventListener("mouseover",B),dt&&document.removeEventListener("mouseout",dt),ut&&document.removeEventListener("focusin",ut),ft&&document.removeEventListener("pointerdown",ft),mt&&document.removeEventListener("selectionchange",mt),pt&&document.removeEventListener("keydown",pt),gt&&document.removeEventListener("visibilitychange",gt),ht&&window.removeEventListener("pagehide",ht),B=dt=ut=pt=ft=mt=gt=ht=T=null,clearTimeout(Mt),clearTimeout(Qt),ao(),tt()}function Ye(t,e){if(!e){B&&Ue();return}if(!V()){B&&Ue(),t.announce(t.strings.ttsUnavailable);return}T={lang:t.lang==="auto"?navigator.language:t.lang,strings:t.strings},!B&&(Ge(),B=n=>{if(!T||Date.now()-je<Kn||Ke())return;let o=ct(F(n));clearTimeout(Mt),St=o,o&&(Mt=window.setTimeout(()=>{St===o&&T&&Jt(o,T.lang,T.strings)},jn))},dt=n=>{let o=ct(F(n)),i=ct(n.relatedTarget);o&&i!==o&&(clearTimeout(Mt),St===o&&(St=null))},ut=n=>{if(!T)return;let o=ct(F(n));o&&Jt(o,T.lang,T.strings)},ft=n=>{if(n.pointerType==="mouse")return;je=Date.now();let o=ct(F(n));!o||!T||Jt(o,T.lang,T.strings,!0)},mt=()=>{clearTimeout(Qt),Qt=window.setTimeout(()=>{let n=Ke();!n||!T||(J=null,yt(null),ee(n,T.lang,null))},400)},pt=n=>{n.key==="Escape"&&(tt(),n.stopPropagation())},gt=()=>{document.hidden&&tt()},ht=()=>tt(),document.addEventListener("mouseover",B,{passive:!0}),document.addEventListener("mouseout",dt,{passive:!0}),document.addEventListener("focusin",ut),document.addEventListener("pointerdown",ft,{passive:!0}),document.addEventListener("selectionchange",mt),document.addEventListener("keydown",pt),document.addEventListener("visibilitychange",gt),window.addEventListener("pagehide",ht))}var lo=["dyslexiaFont","highlightLinks","highlightTitles","focusRing","bigCursor","stopAnimations","hideImages","lightContrast","darkContrast","readAloud","monochrome","lowSaturation","highSaturation","highContrast"];function co(t){if(document.getElementById(zt))return;let e=document.createElement("style");e.id=zt,e.textContent=ge(t),document.head.appendChild(e)}function ne(t,e){let n=document.documentElement;for(let o=1;o<=3;o++)n.classList.toggle(`${t}-${o}`,e===o)}function At(t,e){let n=document.documentElement,o=t.toggles;(t.fontSize!==100||t.fontWeight||t.lineHeight||t.letterSpacing||Object.keys(o).some(r=>o[r]))&&co(e);for(let r of lo)n.classList.toggle(`cb-a11y-${r}`,!!o[r]);ne("cb-a11y-fw",t.fontWeight),ne("cb-a11y-lh",t.lineHeight),ne("cb-a11y-ls",t.letterSpacing),n.classList.toggle("cb-a11y-enlarge",t.fontSize>100)}function Lt(t){let{prefs:e}=t,n=e.toggles;At(e,t.cfg.assetsBase),D(()=>Ae(e.fontSize)),D(()=>we(t.root,Object.fromEntries(_t.map(o=>[o,n[o]])))),D(()=>Fe(!!n.stopAnimations)),D(()=>ze(!!n.muteSounds)),D(()=>Ne(t,!!n.readingGuide)),D(()=>Be(t,!!n.superFocus)),D(()=>Ve(t,!!n.imageTooltips)),D(()=>Ye(t,!!n.readAloud))}function D(t){try{t()}catch(e){try{console.warn("[Accessibility Menu] adjustment failed:",e)}catch(n){}}}var Xe="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";function uo(t){if(typeof t!="string")return"";let e=t.trim().slice(0,80);return!e||!/^[A-Za-z][A-Za-z0-9 \-]*$/.test(e)?"":e}function Je(t){return/\s/.test(t)?`"${t}"`:t}function Ze(t,e){let n=uo(t),o=e.trim();return o&&(!n||o.toLowerCase().includes(n.toLowerCase()))?o:n&&o?`${Je(n)}, ${o}`:n?`${Je(n)}, ${Xe}`:o||Xe}function Qe(){try{return document.body&&getComputedStyle(document.body).fontFamily||getComputedStyle(document.documentElement).fontFamily||""}catch(t){return""}}var tn=`:host {
  all: initial;
  display: block;
  position: fixed;
  inset: auto;
  width: 0;
  height: 0;
  z-index: 2147483001;
  font-family: var(--font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif);
  font-size: 15px;
  line-height: 1.4;
  color: var(--text);
  direction: ltr;
  --bg: #eef0f6;
  --card: #ffffff;
  --card-2: #f7f8fb;
  --text: #17181c;
  --muted: #4a5568;
  --border: #5c6578;
  --control: #5c6578;
  --tint: rgba(74, 79, 209, 0.1);
  --shadow: 0 12px 40px rgba(20, 24, 40, 0.28);
}
:host([data-theme='dark']) {
  --bg: #15171d;
  --card: #1f222b;
  --card-2: #262a35;
  --text: #f3f4f8;
  --muted: #c5cad8;
  --border: #8b93a8;
  --control: #8b93a8;
  --tint: rgba(255, 255, 255, 0.08);
}
:host([dir='rtl']) .cb-a11y-panel { direction: rtl; }

*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
button { font: inherit; color: inherit; }
button:focus-visible, a:focus-visible, select:focus-visible {
  outline: 3px solid var(--accent);
  outline-offset: 2px;
}
:host([data-theme='dark']) button:focus-visible,
:host([data-theme='dark']) a:focus-visible,
:host([data-theme='dark']) select:focus-visible { outline-color: #ffd54f; }

/* \u2500\u2500 Trigger \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.cb-a11y-trigger {
  position: fixed;
  z-index: 10;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  --size: var(--size-cfg, 48px);
  min-width: var(--size);
  height: var(--size);
  padding: 0 calc(var(--size) * 0.18);
  border: 2px solid var(--trigger-border);
  border-radius: 999px;
  background: var(--trigger-bg);
  color: var(--trigger-fg);
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
  transition: transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 160ms;
}
.cb-a11y-trigger[data-shape='square'] { border-radius: 12px; }
.cb-a11y-trigger:focus-visible { outline: 3px solid #fff; outline-offset: 0; box-shadow: 0 0 0 6px #111, 0 4px 16px rgba(0, 0, 0, 0.22); }
.cb-a11y-trigger:hover { transform: translateY(-1px); box-shadow: 0 8px 22px rgba(0, 0, 0, 0.26); }
.cb-a11y-trigger:active { transform: translateY(0); }
.cb-a11y-trigger svg { width: calc(var(--size) * 0.56); height: calc(var(--size) * 0.56); flex: none; }
.cb-a11y-trigger[hidden] { display: none; }

/* \u2500\u2500 Scrim + panel \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 */
.cb-a11y-scrim {
  position: fixed;
  inset: 0;
  z-index: 9;
  background: rgba(10, 12, 20, 0.35);
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
  opacity: 0;
  pointer-events: none;
  transition: opacity 200ms;
}
.cb-a11y-scrim.is-open { opacity: 1; pointer-events: auto; }

.cb-a11y-panel {
  position: fixed;
  top: 0;
  bottom: 0;
  z-index: 10;
  width: min(440px, 100%);
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--text);
  box-shadow: var(--shadow);
  transform: translateX(var(--offscreen));
  visibility: hidden;
  transition: transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0s linear 260ms;
}
.cb-a11y-panel[data-side='left'] { left: 0; --offscreen: -105%; }
.cb-a11y-panel[data-side='right'] { right: 0; --offscreen: 105%; }
.cb-a11y-panel.is-open { transform: none; visibility: visible; transition: transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1); }

.cb-a11y-header {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(14px + env(safe-area-inset-top, 0px)) 16px 14px;
  background: var(--header-bg, var(--accent));
  color: var(--header-fg, var(--accent-text));
  box-shadow: 0 1px 0 rgba(0, 0, 0, 0.08);
}
.cb-a11y-header h2 { flex: 1; margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -0.01em; color: var(--header-fg, var(--accent-text)); }
.cb-a11y-iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border: 2px solid currentColor;
  border-radius: 999px;
  background: transparent;
  cursor: pointer;
}
.cb-a11y-iconbtn:hover { background: color-mix(in srgb, currentColor 16%, transparent); }
.cb-a11y-iconbtn svg { width: 20px; height: 20px; }
.cb-a11y-voicebtn.is-on {
  background: var(--accent-text);
  color: var(--accent);
  border-color: var(--accent-text);
}

.cb-a11y-body { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 14px 14px 24px; -webkit-overflow-scrolling: touch; }
.cb-a11y-profile, .cb-a11y-tile, .cb-a11y-stepper, .cb-a11y-select {
  scroll-margin-bottom: 96px;
  scroll-margin-top: 12px;
}
.cb-a11y-card {
  background: var(--card-2);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 14px;
  margin-bottom: 14px;
}
.cb-a11y-card h3 {
  margin: 0 0 12px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent-ink, var(--text));
}

.cb-a11y-select {
  display: block;
  width: 100%;
  height: 46px;
  margin-bottom: 14px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--card);
  color: var(--text);
  font: inherit;
  cursor: pointer;
}

/* Profiles */
.cb-a11y-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
  text-align: start;
  cursor: pointer;
}
.cb-a11y-profile:last-child { margin-bottom: 0; }
.cb-a11y-profile .ic {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: var(--tint);
}
.cb-a11y-profile .ic svg { width: 26px; height: 26px; }
.cb-a11y-profile .tx { flex: 1; min-width: 0; }
.cb-a11y-profile .tx b { display: block; font-size: 15px; font-weight: 700; }
.cb-a11y-profile .tx span { display: block; font-size: 13px; color: var(--muted); margin-top: 2px; }
.cb-a11y-switch {
  flex: none;
  position: relative;
  width: 44px;
  height: 26px;
  border-radius: 999px;
  background: var(--control);
  transition: background 160ms;
}
.cb-a11y-switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
  transition: transform 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.cb-a11y-profile[aria-checked='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.cb-a11y-profile[aria-checked='true'] .cb-a11y-switch { background: var(--accent); }
.cb-a11y-profile[aria-checked='true'] .cb-a11y-switch::after { transform: translateX(18px); }

/* Font size stepper */
.cb-a11y-stepper {
  display: grid;
  grid-template-columns: 44px 1fr 44px;
  align-items: center;
  gap: 8px;
  padding: 12px;
  margin-bottom: 10px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
}
.cb-a11y-stepper .lb { grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; font-weight: 600; }
.cb-a11y-stepper .lb svg { width: 22px; height: 22px; }
.cb-a11y-stepper .val { text-align: center; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.cb-a11y-stepbtn {
  width: 44px;
  height: 44px;
  border: 1px solid var(--border);
  border-radius: 50%;
  background: var(--card-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.cb-a11y-stepbtn:disabled { opacity: 0.4; cursor: default; }
.cb-a11y-stepbtn svg { width: 20px; height: 20px; }

/* Tile grid */
.cb-a11y-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.cb-a11y-tile {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 108px;
  padding: 14px 8px 12px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--card);
  cursor: pointer;
  text-align: center;
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.25;
  transition: border-color 120ms, background 120ms;
}
.cb-a11y-tile svg { width: 28px; height: 28px; }
.cb-a11y-tile .tx { display: flex; flex-direction: column; align-items: center; min-width: 0; }
.cb-a11y-tile.is-read-aloud {
  grid-column: 1 / -1;
  flex-direction: row;
  justify-content: flex-start;
  gap: 14px;
  min-height: 72px;
  padding: 12px 16px;
  text-align: start;
}
.cb-a11y-tile.is-read-aloud svg { width: 40px; height: 40px; flex: none; }
.cb-a11y-tile.is-read-aloud .tx { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.cb-a11y-tile.is-read-aloud .tx b { font-size: 16px; }
.cb-a11y-tile.is-read-aloud .tx span { font-size: 13px; font-weight: 500; color: var(--muted); }
.cb-a11y-tile:hover { border-color: var(--accent); background: var(--card); }
.cb-a11y-tile:active { transform: scale(0.98); }
.cb-a11y-tile[aria-checked='true'] { border-color: var(--accent); background: var(--tint); box-shadow: inset 0 0 0 1px var(--accent); }
.cb-a11y-tile[aria-checked='true']::after,
.cb-a11y-tile[aria-checked='true']::before {
  content: '';
  position: absolute;
  top: 7px;
  right: 7px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
}
.cb-a11y-tile[aria-checked='true']::after { background: var(--accent); }
.cb-a11y-tile[aria-checked='true']::before {
  z-index: 1;
  background: var(--accent-text);
  -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center / 12px 12px no-repeat;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center / 12px 12px no-repeat;
}
.cb-a11y-tile:disabled { opacity: 0.45; cursor: not-allowed; }
.cb-a11y-tile .tx .lv-cap {
  display: block;
  margin-top: 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--text);
  font-variant-numeric: tabular-nums;
}
.cb-a11y-tile .lv {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3px;
  height: 14px;
}
.cb-a11y-tile .lv i {
  width: 7px;
  box-sizing: border-box;
  border: 2px solid var(--text);
  border-radius: 2px;
  background: transparent;
}
.cb-a11y-tile .lv i:nth-child(1) { height: 6px; }
.cb-a11y-tile .lv i:nth-child(2) { height: 10px; }
.cb-a11y-tile .lv i:nth-child(3) { height: 14px; }
.cb-a11y-tile .lv i.on {
  background: var(--text);
  border-color: var(--text);
}

/* Footer */
.cb-a11y-footer { flex: none; padding: 12px 14px calc(14px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--border); background: var(--bg); }
.cb-a11y-reset {
  width: 100%;
  height: 50px;
  border: 0;
  border-radius: 12px;
  background: var(--accent);
  color: var(--accent-text);
  font-size: 16px;
  font-weight: 700;
  cursor: pointer;
}
.cb-a11y-reset:hover { filter: brightness(1.08); }
.cb-a11y-links { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; font-size: 13px; }
.cb-a11y-links a { display: inline-flex; align-items: center; gap: 5px; color: var(--text); text-decoration: underline; }
.cb-a11y-links a svg { width: 14px; height: 14px; }
.cb-a11y-fine { margin: 10px 0 0; font-size: 12px; line-height: 1.45; color: var(--muted); }
.cb-a11y-fine a { color: inherit; }

/* Page structure view */
.cb-a11y-struct-section h3 { margin: 12px 0 8px; font-size: 13px; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
.cb-a11y-struct-list { list-style: none; margin: 0; padding: 0; }
.cb-a11y-struct-item {
  display: flex;
  align-items: baseline;
  gap: 8px;
  width: 100%;
  padding: 9px 10px;
  margin-bottom: 4px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--card);
  text-align: start;
  cursor: pointer;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.cb-a11y-struct-item:hover { border-color: var(--accent); }
.cb-a11y-struct-meta { flex: none; font-size: 11px; font-weight: 700; color: var(--accent-ink, var(--text)); }
.cb-a11y-struct-empty { padding: 8px 10px; color: var(--muted); font-size: 14px; }

/* \u2500\u2500 Page-level aids (inside our shadow, above the page) \u2500\u2500\u2500 */
.cb-a11y-overlay { position: fixed; inset: 0; z-index: 1; pointer-events: none; }
.cb-a11y-guide {
  position: fixed;
  top: 0; left: 0; right: 0;
  height: 18px;
  z-index: 3;
  pointer-events: none;
  background: rgba(255, 235, 59, 0.62);
  border-top: 3px solid #111;
  border-bottom: 3px solid #111;
  will-change: transform;
}
.cb-a11y-focus-hole {
  position: fixed;
  top: 0; left: 0;
  z-index: 3;
  pointer-events: none;
  border-radius: 8px;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.62);
  opacity: 0;
  will-change: transform, width, height;
}
.cb-a11y-tip {
  position: fixed;
  top: 0; left: 0;
  z-index: 5;
  max-width: min(360px, calc(100vw - 16px));
  padding: 10px 14px;
  border-radius: 8px;
  background: #111;
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.4;
  pointer-events: none;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.4);
}
.cb-a11y-tip.is-missing { background: #8a0f22; }
.cb-a11y-tip.is-missing::before { content: '! '; font-weight: 700; }
.cb-a11y-tip[hidden] { display: none; }

.cb-a11y-sr {
  position: absolute;
  width: 1px; height: 1px;
  margin: -1px; padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}

@media (prefers-reduced-motion: reduce) {
  .cb-a11y-panel, .cb-a11y-scrim, .cb-a11y-trigger, .cb-a11y-switch, .cb-a11y-switch::after, .cb-a11y-tile { transition: none !important; }
}
@media (forced-colors: active) {
  .cb-a11y-panel, .cb-a11y-card, .cb-a11y-profile, .cb-a11y-tile, .cb-a11y-select, .cb-a11y-stepper {
    border: 1px solid ButtonText;
  }
  .cb-a11y-trigger, .cb-a11y-iconbtn, .cb-a11y-stepbtn, .cb-a11y-reset {
    border: 2px solid ButtonText;
    forced-color-adjust: none;
  }
  .cb-a11y-switch { background: GrayText; }
  .cb-a11y-profile[aria-checked='true'] .cb-a11y-switch,
  .cb-a11y-tile[aria-checked='true']::after { background: Highlight; }
  .cb-a11y-tile .lv i { border-color: ButtonText; background: Canvas; }
  .cb-a11y-tile .lv i.on { background: ButtonText; border-color: ButtonText; }
}
@media (max-width: 480px) {
  /* Phones: the trigger sits over content people are reading \u2014 icon only, never larger than 48px */
  .cb-a11y-trigger { --size: min(var(--size-cfg, 48px), 48px); padding: 0; }
  .cb-a11y-trigger span { display: none; }
  .cb-a11y-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cb-a11y-tile:last-child:nth-child(odd) { grid-column: 1 / -1; }
  /* Full-bleed sheet \u2014 100vw includes the scrollbar and overflows iOS by ~15px */
  .cb-a11y-panel { inset: 0; width: auto; }
  /* Compact footer so the menu itself keeps the room */
  .cb-a11y-footer { padding-top: 10px; }
  .cb-a11y-reset { height: 46px; font-size: 15px; }
  .cb-a11y-links { margin-top: 8px; gap: 4px 12px; }
  .cb-a11y-fine { margin-top: 8px; font-size: 11.5px; }
}
`;var ie="cb-a11y-prefs";var fo=[["monochrome","lowSaturation","highSaturation"],["highContrast","lightContrast","darkContrast"]];function et(){return{v:1,fontSize:100,fontWeight:0,lineHeight:0,letterSpacing:0,toggles:{},profile:null,lang:null,menuVoice:!1}}function en(){try{let t=localStorage.getItem(ie);if(!t)return et();let e=JSON.parse(t);if(!e||e.v!==1)return et();let n=et();return n.fontSize=nn(Number(e.fontSize)),n.fontWeight=oe(e.fontWeight),n.lineHeight=oe(e.lineHeight),n.letterSpacing=oe(e.letterSpacing),n.toggles=e.toggles&&typeof e.toggles=="object"?{...e.toggles}:{},n.profile=typeof e.profile=="string"?e.profile:null,n.lang=typeof e.lang=="string"?e.lang:null,n.menuVoice=e.menuVoice===!0,n}catch(t){return et()}}function re(t){try{mo(t)?localStorage.removeItem(ie):localStorage.setItem(ie,JSON.stringify(t))}catch(e){}}function mo(t){return t.fontSize===100&&t.fontWeight===0&&t.lineHeight===0&&t.letterSpacing===0&&t.profile===null&&t.lang===null&&!t.menuVoice&&!Object.keys(t.toggles).some(e=>t.toggles[e])}function nn(t){if(!Number.isFinite(t))return 100;let e=Math.round(t/10)*10;return Math.min(200,Math.max(80,e))}function oe(t){let e=typeof t=="number"?Math.round(t):0;return Math.min(3,Math.max(0,Number.isFinite(e)?e:0))}function on(t,e,n){if(n){for(let o of fo)if(o.includes(e))for(let i of o)i!==e&&delete t.toggles[i];t.toggles[e]=!0}else delete t.toggles[e];t.profile=null}function rn(t,e){return t[e]=(t[e]+1)%4,t.profile=null,t[e]}function an(t,e){return t.fontSize=nn(t.fontSize+e*10),t.profile=null,t.fontSize}var go={seizureSafe:{toggles:{stopAnimations:!0,lowSaturation:!0,muteSounds:!0}},readAloud:{toggles:{readAloud:!0}},visuallyImpaired:{fontSize:150,fontWeight:1,lineHeight:1,letterSpacing:1,toggles:{lightContrast:!0,highlightLinks:!0,highlightTitles:!0,bigCursor:!0,focusRing:!0,imageTooltips:!0,readingGuide:!0}},adhd:{toggles:{superFocus:!0,stopAnimations:!0,muteSounds:!0}},cognitive:{toggles:{readingGuide:!0,highlightTitles:!0,highlightLinks:!0,dyslexiaFont:!0},lineHeight:1},motorImpaired:{fontSize:110,toggles:{bigCursor:!0,focusRing:!0,highlightLinks:!0}}};function sn(t,e){let n=t.lang,o=t.menuVoice,i=et();if(i.lang=n,i.menuVoice=o,e){let r=go[e];Object.assign(i,r,{toggles:{...r.toggles||{}},profile:e,lang:n,menuVoice:o})}Object.assign(t,i)}function ln(t){let e=t.lang;Object.assign(t,et()),t.lang=e}var ho=["bg","card","card-2","text","muted","border","control","tint"];function ae(t,e,n){let o=e.surface,i=(o==null?void 0:o.theme)||n;if(t.setAttribute("data-theme",i),t.style.setProperty("--accent",e.accent),t.style.setProperty("--accent-text",e.accentText||Rt(e.accent)),t.style.setProperty("--header-bg",e.headerBg||e.accent),t.style.setProperty("--header-fg",e.headerFg||e.accentText||Rt(e.accent)),o)t.style.setProperty("--bg",o.bg),t.style.setProperty("--card",o.card),t.style.setProperty("--card-2",o.card2),t.style.setProperty("--text",o.text),t.style.setProperty("--muted",o.muted),t.style.setProperty("--border",o.border),t.style.setProperty("--control",o.control),t.style.setProperty("--tint",o.tint);else for(let s of ho)t.style.removeProperty(`--${s}`);let r=(o==null?void 0:o.card2)||(i==="dark"?"#262a35":"#f7f8fb");t.style.setProperty("--accent-ink",he(e.accent,r))}var bo=[['header,[role="banner"]',"header"],['nav,[role="navigation"]',"nav"],['main,[role="main"]',"main"],['aside,[role="complementary"]',"aside"],['form,[role="form"],[role="search"]',"form"],['footer,[role="contentinfo"]',"footer"]];function se(t){if(t.closest(`#${v},[hidden],[aria-hidden="true"]`))return!1;let e=t.getBoundingClientRect();return e.width>0||e.height>0?!0:getComputedStyle(t).display!=="none"}function cn(t){return t.getAttribute("aria-label")||(t.innerText||t.textContent||"").replace(/\s+/g," ").trim().slice(0,120)}function yo(){let t=[];document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]').forEach(i=>{if(!se(i))return;let r=i.getAttribute("aria-level")||i.tagName.replace(/\D/g,"")||"2",s=cn(i);s&&t.push({label:s,meta:`H${r}`,el:i})});let e=[],n=new Set;for(let[i,r]of bo)document.querySelectorAll(i).forEach(s=>{n.has(s)||!se(s)||(n.add(s),e.push({label:s.getAttribute("aria-label")||r,meta:r,el:s}))});let o=[];return document.querySelectorAll("a[href]").forEach(i=>{var s;if(o.length>=200||!se(i))return;let r=cn(i)||((s=i.querySelector("img"))==null?void 0:s.alt)||"";r&&o.push({label:r,meta:"",el:i})}),{headings:t,landmarks:e,links:o}}function dn(t){let e=t,n=e.hasAttribute("tabindex");n||e.setAttribute("tabindex","-1"),e.scrollIntoView({block:"center"}),e.focus({preventScroll:!0}),n||e.addEventListener("blur",()=>e.removeAttribute("tabindex"),{once:!0})}function un(t,e){let n=yo(),o=(i,r,s=!1)=>{let c=l("ul",{class:"cb-a11y-struct-list"});r.length||c.appendChild(l("li",{class:"cb-a11y-struct-empty",text:t.structureEmpty}));for(let u of r){let g=l("button",{type:"button",class:"cb-a11y-struct-item"},[u.meta?l("span",{class:"cb-a11y-struct-meta",text:u.meta}):null,l("span",{text:u.label})]);s&&u.meta&&(g.style.paddingLeft=`${8+(Number(u.meta.slice(1))-1)*12}px`),g.addEventListener("click",()=>e(u.el)),c.appendChild(l("li",{},[g]))}return l("section",{class:"cb-a11y-struct-section"},[l("h3",{text:i}),c])};return l("div",{class:"cb-a11y-struct"},[o(t.structureHeadings,n.headings,!0),o(t.structureLandmarks,n.landmarks),o(t.structureLinks,n.links)])}var M={"universal-access":'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="7" r="1.2" fill="currentColor" stroke="none"/><path d="M6.5 10.5c3.7 1 7.3 1 11 0"/><path d="M12 11v3.5l-2 4.5"/><path d="M12 14.5l2 4.5"/>',wheelchair:'<circle cx="14" cy="4" r="1.5"/><path d="M13 7v5h5l2 5"/><path d="M13 10h4"/><circle cx="10" cy="17" r="4.5"/><path d="M9.5 12.6a4.5 4.5 0 100 8.9"/>',eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',close:'<path d="M6 6l12 12M18 6L6 18"/>',reset:'<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>',menuVoice:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M7 11a5 5 0 0010 0"/><path d="M12 16v4M9 20h6"/>',menuVoiceOff:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M7 11a5 5 0 0010 0"/><path d="M12 16v4M9 20h6"/><path d="M4 4l16 16"/>',chevron:'<path d="M6 9l6 6 6-6"/>',back:'<path d="M15 6l-6 6 6 6"/>',minus:'<path d="M5 12h14"/>',plus:'<path d="M12 5v14M5 12h14"/>',seizureSafe:'<path d="M4 12h3l2-6 3 12 2-6h6"/><path d="M3 3l18 18"/>',readAloudProfile:'<path d="M4 9v6h3l4 4V5L7 9z"/><path d="M15 9a4 4 0 010 6"/><path d="M17.5 6.5a8 8 0 010 11"/>',visuallyImpaired:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',adhd:'<circle cx="12" cy="12" r="9"/><path d="M12 8v4l2 2"/>',cognitive:'<path d="M12 5.5C10 4 5 4 3 5.5v13c2-1.5 7-1.5 9 0 2-1.5 7-1.5 9 0v-13c-2-1.5-7-1.5-9 0z"/><path d="M12 5.5v13"/>',motorImpaired:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/>',fontSize:'<path d="M4 18L9 6l5 12"/><path d="M6 14h6"/><path d="M15 18l2.5-6 2.5 6"/><path d="M16 16h3"/>',fontWeight:'<path d="M7 5h6a3.5 3.5 0 010 7H7z"/><path d="M7 12h7a3.5 3.5 0 010 7H7z"/>',lineHeight:'<path d="M4 5h16M4 19h16"/><path d="M12 8v8"/><path d="M9.5 10.5L12 8l2.5 2.5M9.5 13.5L12 16l2.5-2.5"/>',letterSpacing:'<path d="M4 4v16M20 4v16"/><path d="M8 16l4-8 4 8"/><path d="M9.5 13h5"/>',dyslexiaFont:'<path d="M5 18L9.5 6l4.5 12"/><path d="M6.7 14h5.6"/><path d="M16 12a3 3 0 106 0 3 3 0 10-6 0"/>',highlightLinks:'<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',highlightTitles:'<path d="M5 5h14"/><path d="M12 5v14"/><path d="M8 19h8"/>',superFocus:'<path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3"/><circle cx="12" cy="12" r="3.5"/>',readAloud:'<path d="M4 9v6h3l4 4V5L7 9z"/><path d="M15 9a4 4 0 010 6"/><path d="M17.5 6.5a8 8 0 010 11"/>',readingGuide:'<path d="M12 5.5C10 4 5 4 3 5.5v13c2-1.5 7-1.5 9 0 2-1.5 7-1.5 9 0v-13c-2-1.5-7-1.5-9 0z"/><path d="M6 10h4M14 10h4M6 13h4M14 13h4"/>',bigCursor:'<path d="M5 3l14 8.5-6.2 1.6L9.3 20z"/>',pageStructure:'<path d="M4 6l8-3 8 3-8 3z"/><path d="M4 12l8 3 8-3"/><path d="M4 18l8 3 8-3"/>',monochrome:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 20L20 4"/><path d="M12 4v16" stroke-dasharray="2 2"/>',lowSaturation:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v16M12 4v16M16 4v16M4 8h16M4 12h16M4 16h16"/>',highSaturation:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2"/>',highContrast:'<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M12 3a9 9 0 010 18z" fill="currentColor" stroke="none"/>',lightContrast:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',darkContrast:'<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>',stopAnimations:'<circle cx="12" cy="12" r="9"/><path d="M10 9v6M14 9v6"/>',hideImages:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><path d="M3 3l18 18"/>',imageTooltips:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M7 9h10M7 12h6"/>',muteSounds:'<path d="M4 9v6h3l4 4V5L7 9z"/><path d="M16 9l5 6M21 9l-5 6"/>',external:'<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M19 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h5"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'};var pn=["cookie-consent-banner","cookie-settings-float"];function fn(){return document.documentElement.clientHeight||window.innerHeight}function vo(t){if(!t)return null;let e=getComputedStyle(t);if(e.display==="none"||e.visibility==="hidden"||e.opacity==="0")return null;let n=t.getBoundingClientRect();return n.width<=0||n.height<=0||n.bottom<0||n.top>fn()||n.right<0||n.left>(document.documentElement.clientWidth||window.innerWidth)?null:n}function xo(t,e){return t.left<e.right+6&&t.right>e.left-6&&t.top<e.bottom+6&&t.bottom>e.top-6}function le(t,e){let n=t.style;n.left=n.right=n.top=n.bottom="auto",n.transform="";let o=e.position.endsWith("right")?"right":"left";n[o]=`calc(${e.offsetX}px + env(safe-area-inset-${o}, 0px))`,e.position.startsWith("top")?n.top=`calc(${e.offsetY}px + env(safe-area-inset-top, 0px))`:e.position.startsWith("middle")?(n.top="50%",n.transform="translateY(-50%)"):n.bottom=`calc(${e.offsetY}px + env(safe-area-inset-bottom, 0px))`}function wo(t,e){le(t,e);let n=e.position.startsWith("top")?"top":e.position.startsWith("middle")?"middle":"bottom",o=!1;for(let i=0;i<3;i++){let r=t.getBoundingClientRect();if(r.width===0)return o;let s=pn.map(c=>vo(document.getElementById(c))).find(c=>c&&xo(r,c));if(!s)return o;o=!0,n==="bottom"?t.style.bottom=`${Math.max(0,fn()-s.top+12)}px`:n==="top"?t.style.top=`${s.bottom+12}px`:(t.style.transform="",t.style.top=`${Math.max(12,s.top-r.height-12)}px`)}return o}function mn(t,e){let n=0,o=[],i=()=>{n||(n=requestAnimationFrame(()=>{n=0;try{wo(t,e)}catch(k){}}))},r=()=>{i(),o.forEach(clearTimeout),o.length=0;for(let k of[120,400,900,1800])o.push(window.setTimeout(i,k))},s=new WeakSet,c=typeof MutationObserver!="undefined"?new MutationObserver(r):null,u=typeof ResizeObserver!="undefined"?new ResizeObserver(i):null,g=()=>{for(let k of pn){let x=document.getElementById(k);!x||s.has(x)||(s.add(x),c==null||c.observe(x,{attributes:!0,attributeFilter:["style","class","hidden","aria-hidden"]}),u==null||u.observe(x),x.addEventListener("transitionend",i),x.addEventListener("animationend",i))}};g(),r();let b=typeof MutationObserver!="undefined"?new MutationObserver(()=>{g(),r()}):null;return b==null||b.observe(document.body,{childList:!0}),window.addEventListener("resize",i,{passive:!0}),window.addEventListener("orientationchange",r),()=>{b==null||b.disconnect(),c==null||c.disconnect(),u==null||u.disconnect(),window.removeEventListener("resize",i),window.removeEventListener("orientationchange",r),o.forEach(clearTimeout),n&&cancelAnimationFrame(n)}}var Mo=t=>{try{return/(^|\.)cookie-banner\.ca$/i.test(new URL(t,"https://customer.invalid").hostname)}catch(e){return!1}},Ao=["seizureSafe","readAloud","visuallyImpaired","adhd","cognitive","motorImpaired"],Lo={seizureSafe:"seizureSafe",readAloud:"readAloudProfile",visuallyImpaired:"visuallyImpaired",adhd:"adhd",cognitive:"cognitive",motorImpaired:"motorImpaired"},To=[{title:"sectionContent",keys:["fontWeight","lineHeight","letterSpacing","dyslexiaFont","highlightLinks","highlightTitles"]},{title:"sectionVisual",keys:["readAloud","superFocus","readingGuide","bigCursor","pageStructure"]},{title:"sectionColor",keys:["monochrome","lowSaturation","highSaturation","highContrast","lightContrast","darkContrast"]},{title:"sectionTools",keys:["stopAnimations","hideImages","imageTooltips","muteSounds"]}],Co=["fontWeight","lineHeight","letterSpacing"],Oo={small:40,medium:48,large:56};function gn(t){let{cfg:e,root:n}=t,o=new Set(e.features),i=e.trigger.position.endsWith("right")?"right":"left",r=!1,s="menu",c=null,u=l("button",{type:"button",class:"cb-a11y-trigger","aria-label":t.strings.openMenu,"aria-haspopup":"dialog","aria-expanded":"false","aria-controls":"cb-a11y-panel","data-shape":e.trigger.shape,title:t.strings.openMenu});if(u.style.setProperty("--size-cfg",`${Oo[e.trigger.size]}px`),u.appendChild(L(M[e.trigger.icon]||M["universal-access"])),e.trigger.label&&e.trigger.shape!=="circle"&&u.appendChild(l("span",{text:e.trigger.label})),le(u,e.trigger),e.trigger.hideOnMobile){let a=()=>{u.hidden=be()};a();try{window.matchMedia("(max-width: 767px)").addEventListener("change",a)}catch(p){}}let g=l("div",{class:"cb-a11y-scrim"}),b=l("h2",{id:"cb-a11y-title",text:t.strings.menuTitle}),k=l("button",{type:"button",class:"cb-a11y-iconbtn","aria-label":t.strings.closeMenu,hidden:!0},[L(M.back)]),x=l("button",{type:"button",class:"cb-a11y-iconbtn","aria-label":t.strings.resetSettings,title:t.strings.resetSettings},[L(M.reset)]),O=l("button",{type:"button",class:"cb-a11y-iconbtn cb-a11y-voicebtn","aria-label":t.strings.menuVoiceOn,title:t.strings.menuVoiceOn,"aria-pressed":"false"},[L(M.menuVoiceOff)]),R=l("button",{type:"button",class:"cb-a11y-iconbtn","aria-label":t.strings.closeMenu,title:t.strings.closeMenu},[L(M.close)]),hn=l("div",{class:"cb-a11y-header"},[k,b,O,x,R]),Z=l("div",{class:"cb-a11y-body"}),nt=l("div",{class:"cb-a11y-footer"}),j=l("div",{id:"cb-a11y-panel",class:"cb-a11y-panel",role:"dialog","aria-modal":"true","aria-labelledby":"cb-a11y-title","data-side":i,tabindex:"-1"},[hn,Z,nt]),Tt=l("div",{class:"cb-a11y-sr",role:"status","aria-live":"polite","aria-atomic":"true"});n.append(g,j,u,Tt),t.announce=a=>{Tt.textContent="",requestAnimationFrame(()=>Tt.textContent=a)};function de(){return t.lang==="auto"?navigator.language:t.lang}function vt(a,p=!1){t.prefs.menuVoice&&te(a,de(),p)}let Ct=0;function ue(){let a=t.prefs.menuVoice,p=t.strings;O.hidden=!V(),O.classList.toggle("is-on",a),O.setAttribute("aria-pressed",String(a)),O.setAttribute("aria-label",a?p.menuVoiceOff:p.menuVoiceOn),O.title=a?p.menuVoiceOff:p.menuVoiceOn,O.replaceChildren(L(M[a?"menuVoice":"menuVoiceOff"]))}function Ot(a,p){a.addEventListener("pointerenter",h=>{t.prefs.menuVoice&&(Date.now()<Ct||h.pointerType!=="touch"&&vt(p(),!1))}),a.addEventListener("focus",()=>{t.prefs.menuVoice&&(Date.now()<Ct||vt(p(),!1))})}function K(){let a=t.strings;if(b.textContent=s==="menu"?a.menuTitle:a.structureTitle,k.hidden=s==="menu",k.setAttribute("aria-label",a.menuTitle),x.hidden=s!=="menu",u.setAttribute("aria-label",a.openMenu),u.title=a.openMenu,R.setAttribute("aria-label",a.closeMenu),R.title=a.closeMenu,ue(),t.host.setAttribute("dir",t.lang==="ar"||t.lang==="he"?"rtl":"ltr"),Z.replaceChildren(),nt.replaceChildren(),s==="structure"){Z.appendChild(un(a,m=>{Q(),dn(m)}));return}let p=Object.keys(e.strings);if(p.length>1){let m=l("select",{class:"cb-a11y-select","aria-label":a.language});for(let f of p){let S=l("option",{value:f,text:e.languageNames[f]||f});f===t.lang&&(S.selected=!0),m.appendChild(S)}m.addEventListener("change",()=>{var f;t.prefs.lang=m.value,ce(t,m.value),t.save(),K(),(f=n.querySelector(".cb-a11y-select"))==null||f.focus(),t.announce(t.strings.menuTitle)}),Z.appendChild(m)}if(o.has("profiles")){let m=l("div",{class:"cb-a11y-card"},[l("h3",{text:a.sectionProfiles})]);for(let f of Ao){if(f==="readAloud"&&(!o.has("readAloud")||!V()))continue;let S=t.prefs.profile===f,C=l("button",{type:"button",class:"cb-a11y-profile",role:"switch","aria-checked":String(S),"aria-label":`${a.profiles[f].name}, ${S?a.speakOn:a.speakOff}`,"data-profile":f},[l("span",{class:"ic","aria-hidden":"true"},[L(M[Lo[f]])]),l("span",{class:"tx"},[l("b",{text:a.profiles[f].name}),l("span",{text:a.profiles[f].description})]),l("span",{class:"cb-a11y-switch","aria-hidden":"true"})]);C.addEventListener("click",()=>{var me;let y=!S;sn(t.prefs,S?null:f);let U=f==="readAloud"?y?a.readAloudOnSpeak:a.readAloudOffSpeak:y?_(a.profileApplied,{name:a.profiles[f].name}):_(a.turnedOff,{name:a.profiles[f].name});ot(U),vt(U,!0),t.track("a11y_profile",{profile:f,on:y}),(me=n.querySelector(`[data-profile="${f}"]`))==null||me.focus()}),Ot(C,()=>f==="readAloud"?t.prefs.toggles.readAloud?a.readAloudPreviewOn:a.readAloudPreviewOff:_(a.profilePreview,{name:a.profiles[f].name,state:t.prefs.profile===f?a.speakOn:a.speakOff})),m.appendChild(C)}Z.appendChild(m)}for(let m of To){let f=m.keys.filter(y=>o.has(y)),S=m.title==="sectionContent";if(!f.length&&!(S&&o.has("fontSize")))continue;let C=l("div",{class:"cb-a11y-card"},[l("h3",{text:a[m.title]})]);if(S&&o.has("fontSize")&&C.appendChild(bn()),f.length){let y=l("div",{class:"cb-a11y-grid"});for(let U of f)y.appendChild(yn(U));C.appendChild(y)}Z.appendChild(C)}let h=l("button",{type:"button",class:"cb-a11y-reset",text:a.resetSettings});h.addEventListener("click",()=>{var m;pe(),(m=n.querySelector(".cb-a11y-reset"))==null||m.focus()}),nt.appendChild(h);let w=l("div",{class:"cb-a11y-links"});e.statementUrl&&w.appendChild(l("a",{href:e.statementUrl,target:"_blank",rel:Mo(e.statementUrl)?"nofollow noopener":"noopener"},[L(M.external),a.statementLink])),e.feedbackEmail&&w.appendChild(l("a",{href:`mailto:${e.feedbackEmail}?subject=${encodeURIComponent(a.feedbackLink)}`},[L(M.mail),a.feedbackLink])),w.childNodes.length&&nt.appendChild(w);let A=l("p",{class:"cb-a11y-fine",text:a.disclaimer});e.poweredBy&&(A.appendChild(document.createTextNode(" ")),A.appendChild(l("a",{href:"https://www.cookie-banner.ca/?ref=a11y",target:"_blank",rel:"nofollow noopener",text:a.poweredBy}))),nt.appendChild(A)}function bn(){let a=t.strings,p=l("span",{class:"val","aria-live":"off",text:`${t.prefs.fontSize}%`}),h=l("button",{type:"button",class:"cb-a11y-stepbtn","aria-label":a.fontSizeDecrease},[L(M.minus)]),w=l("button",{type:"button",class:"cb-a11y-stepbtn","aria-label":a.fontSizeIncrease},[L(M.plus)]);h.disabled=t.prefs.fontSize<=80,w.disabled=t.prefs.fontSize>=200;let A=m=>{var S;let f=an(t.prefs,m);ot(_(a.fontSizeAnnounce,{value:f})),t.track("a11y_toggle",{feature:"fontSize",value:f}),(S=n.querySelector(m===1?".cb-a11y-stepbtn:last-of-type":".cb-a11y-stepbtn"))==null||S.focus()};return h.addEventListener("click",()=>A(-1)),w.addEventListener("click",()=>A(1)),l("div",{class:"cb-a11y-stepper",role:"group","aria-label":`${a.fontSize}, ${t.prefs.fontSize}%`},[l("div",{class:"lb"},[L(M.fontSize),a.fontSize]),h,p,w])}function yn(a){var S;let p=t.strings,h=p[a],w=Co.includes(a),A=w?t.prefs[a]:0,m=w?A>0:a==="pageStructure"?!1:!!t.prefs.toggles[a],f=l("button",{type:"button",class:a==="readAloud"?"cb-a11y-tile is-read-aloud":"cb-a11y-tile",role:a==="pageStructure"?null:"switch","aria-checked":a==="pageStructure"?null:String(m),"data-key":a,"aria-label":w?`${h}: ${p.levelLabels[A]||p.levelOff}`:a==="pageStructure"?h:`${h}, ${m?p.speakOn:p.speakOff}`},[L(M[a]),l("span",{class:"tx"},[l("b",{text:h}),w?l("span",{class:"lv-cap",text:p.levelLabels[A]||p.levelOff}):null])]);if(a==="readAloud"&&((S=f.querySelector(".tx"))==null||S.appendChild(l("span",{text:p.readAloudShort}))),w){let C=l("span",{class:"lv","aria-hidden":"true"});for(let y=1;y<=3;y++)C.appendChild(l("i",{class:y<=A?"on":""}));f.appendChild(C)}return a==="readAloud"&&(V()?f.title=t.strings.readAloudHint:(f.disabled=!0,f.title=t.strings.ttsUnavailable),Ot(f,()=>m?p.readAloudPreviewOn:p.readAloudPreviewOff)),f.addEventListener("click",()=>{var C;if(a==="pageStructure"){s="structure",K(),k.focus(),t.track("a11y_open",{view:"structure"});return}if(w){let y=rn(t.prefs,a);ot(`${h}: ${p.levelLabels[y]||p.levelOff}`),t.track("a11y_toggle",{feature:a,value:y})}else{let y=!m;on(t.prefs,a,y);let U=a==="readAloud"?y?p.readAloudOnSpeak:p.readAloudOffSpeak:_(y?p.turnedOn:p.turnedOff,{name:h});ot(U),a==="readAloud"&&vt(U,!0),t.track("a11y_toggle",{feature:a,on:y})}(C=n.querySelector(`[data-key="${a}"]`))==null||C.focus()}),f}function ot(a){Ct=Date.now()+600,t.save(),t.render(),K(),t.announce(a)}function pe(){ln(t.prefs),ot(t.strings.resetDone),t.track("a11y_reset")}function $t(){if(r)return;r=!0,s="menu";let a=document.activeElement;c=a===t.host?n.activeElement:a,(!c||c===document.body||j.contains(c))&&(c=u),K(),g.classList.add("is-open"),j.classList.add("is-open"),u.setAttribute("aria-expanded","true"),u.style.visibility="hidden",R.focus(),document.addEventListener("keydown",fe,!0),t.track("a11y_open")}function Q(){r&&(r=!1,g.classList.remove("is-open"),j.classList.remove("is-open"),u.setAttribute("aria-expanded","false"),u.style.visibility="",document.removeEventListener("keydown",fe,!0),(c&&c.isConnected?c:u).focus())}function It(){r?Q():$t()}function fe(a){if(a.key==="Escape"){a.preventDefault(),s==="structure"?(s="menu",K(),R.focus()):Q();return}if(a.key!=="Tab")return;let p=ve(j);if(!p.length)return;let h=n.activeElement,w=p[0],A=p[p.length-1];a.shiftKey&&(h===w||!h||!j.contains(h))?(a.preventDefault(),A.focus()):!a.shiftKey&&(h===A||!h||!j.contains(h))&&(a.preventDefault(),w.focus())}return u.addEventListener("click",It),Ot(u,()=>t.strings.openMenu),O.addEventListener("click",()=>{let a=!t.prefs.menuVoice;if(t.prefs.menuVoice=a,t.save(),ue(),t.track("a11y_toggle",{feature:"menuVoice",on:a}),!a){tt(),t.announce(t.strings.menuVoiceOff);return}te(t.strings.menuVoiceOnSpeak,de(),!0)}),R.addEventListener("click",Q),k.addEventListener("click",()=>{s="menu",K(),R.focus()}),x.addEventListener("click",pe),g.addEventListener("click",Q),e.shortcut!=="none"&&document.addEventListener("keydown",a=>{(e.shortcut==="alt-shift-a"?a.altKey&&a.shiftKey&&(a.key==="A"||a.key==="a"):(a.ctrlKey||a.metaKey)&&!a.shiftKey&&(a.key==="u"||a.key==="U"))&&(a.preventDefault(),It())}),e.trigger.customSelector&&document.addEventListener("click",a=>{let p=a.target;p&&p.closest(e.trigger.customSelector)&&(a.preventDefault(),$t())}),mn(u,e.trigger),{open:$t,close:Q,toggle:It,render:K}}function ce(t,e){let n=t.cfg.strings[e]||t.cfg.strings.en||Object.values(t.cfg.strings)[0];t.strings=n,t.lang=e}function Io(){if(window.__cbA11yConfig&&typeof window.__cbA11yConfig=="object")return window.__cbA11yConfig;let t=document.currentScript||document.getElementById("cb-a11y-script"),e=t==null?void 0:t.getAttribute("data-cb-a11y");if(!e)return null;try{return JSON.parse(e)}catch(n){return null}}function Ho(t,e){let n=Object.keys(t.strings);if(e&&n.includes(e))return e;if(t.lang==="auto"){let o=(navigator.language||"en").slice(0,2).toLowerCase();return n.includes(o)?o:n[0]||"en"}return n.includes(t.lang)?t.lang:n[0]||"en"}function Po(){if(window.__cbA11yBooted||document.getElementById(v))return;let t=Io();if(!t||!t.strings||!t.trigger)return;window.__cbA11yBooted=!0;let e=en();try{At(e,t.assetsBase)}catch(o){}let n=()=>{if(!document.body){setTimeout(n,50);return}let o=Ze(t.fontFamily||"",Qe()),i=document.createElement("div");i.id=v,i.style.cssText=`all:initial;display:block;position:fixed;inset:auto;width:0;height:0;z-index:${2147483001};font-family:${o};font-size:15px;line-height:1.4;font-weight:400;letter-spacing:normal;text-transform:none;color:var(--text)`;let r=i.attachShadow({mode:"open"}),s=document.createElement("style");s.textContent=tn,r.appendChild(s);let c=t.panel.theme==="auto"?ye()?"dark":"light":t.panel.theme;ae(i,t.panel,c),i.style.setProperty("--trigger-bg",t.trigger.colors.background),i.style.setProperty("--trigger-fg",t.trigger.colors.icon),i.style.setProperty("--trigger-border",t.trigger.colors.border),i.style.setProperty("--font",o);let u={cfg:t,prefs:e,strings:t.strings.en||Object.values(t.strings)[0],lang:"en",root:r,host:i,announce:()=>{},save:()=>re(e),render:()=>Lt(u),track:(b,k)=>{var x;try{(x=window.__cbA11yTrack)==null||x.call(window,b,k)}catch(O){}}};ce(u,Ho(t,e.lang)),document.body.appendChild(i);let g=gn(u);if(g.render(),Lt(u),typeof MutationObserver!="undefined"){let b=0,k=0,x=new MutationObserver(()=>{let O=Date.now();if(O-k>1e3&&(k=O,b=0),!(++b>10))try{!i.isConnected&&document.body&&document.body.appendChild(i),At(e,t.assetsBase),document.head&&x.observe(document.head,{childList:!0})}catch(R){}});x.observe(document.documentElement,{childList:!0,attributes:!0,attributeFilter:["class"]}),document.head&&x.observe(document.head,{childList:!0})}if(t.panel.theme==="auto"&&!t.panel.surface)try{window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",b=>{ae(i,t.panel,b.matches?"dark":"light")})}catch(b){}window.cbAccessibility={open:g.open,close:g.close,toggle:g.toggle,reset:()=>{e.fontSize=100,e.fontWeight=e.lineHeight=e.letterSpacing=0,e.toggles={},e.profile=null,e.menuVoice=!1,re(e),Lt(u),g.render()},version:1}};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",n):n()}try{Po()}catch(t){try{console.warn("[Accessibility Menu] failed to start:",t)}catch(e){}}})();
//# sourceMappingURL=widget.v1.js.map
