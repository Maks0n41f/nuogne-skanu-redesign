/* Shared behaviour for the inner pages: header, menu, reveals, cart, filters, gallery, forms. */
(function(){
'use strict';
const root=document.documentElement, BASE=root.dataset.base||'';
try{sessionStorage.setItem('ns-seen','1')}catch(e){}
const $=(s,c)=>(c||document).querySelector(s), $$=(s,c)=>[...(c||document).querySelectorAll(s)];
const motionOK=()=>!root.classList.contains('rm');
const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
const hasGsap=typeof gsap!=='undefined';
if(hasGsap) gsap.registerPlugin(ScrollTrigger);
const eur=n=>n.toLocaleString('lt-LT',{style:'currency',currency:'EUR'});
const num=n=>n.toLocaleString('lt-LT',{maximumFractionDigits:2});
const escH=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---- cart (stored only in this browser) ---- */
const KEY='nuogne-concept-cart-v1';
const Cart={
  get(){try{const l=JSON.parse(localStorage.getItem(KEY));return Array.isArray(l)?l:[]}catch(e){return[]}},
  set(l){try{localStorage.setItem(KEY,JSON.stringify(l))}catch(e){}badge();dispatchEvent(new Event('cart:change'))},
  add(item,qty){const l=Cart.get(),f=l.find(x=>x.id===item.id);if(f)f.qty=+(f.qty+qty).toFixed(2);else l.push(Object.assign({},item,{qty}));Cart.set(l)},
  qty(id,q){const l=Cart.get().map(x=>x.id===id?Object.assign(x,{qty:q}):x).filter(x=>x.qty>0);Cart.set(l)},
  clear(){Cart.set([])}
};
function badge(){const n=Cart.get().length;$$('.cart-l').forEach(a=>{a.classList.toggle('has',n>0);const b=$('b',a);if(b)b.textContent=n;a.setAttribute('aria-label','Krepšelis'+(n?` (${n})`:''))})}
badge();
addEventListener('storage',e=>{if(e.key===KEY){badge();dispatchEvent(new Event('cart:change'))}});

/* ---- toast ---- */
let toastT;
function toast(msg,link){let t=$('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.append(t)}
  t.innerHTML=`<span>${escH(msg)}</span>`+(link?`<a href="${BASE}krepselis/">Krepšelis →</a>`:'');
  requestAnimationFrame(()=>t.classList.add('on'));clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),3200)}

/* ---- header ---- */
const hdr=$('.hdr'), prog=$('.progress'); let lastY=scrollY, raf=0;
function onScroll(){raf=0;const y=scrollY;
  hdr.classList.toggle('scrolled',y>40);
  if(Math.abs(y-lastY)>6){hdr.classList.toggle('hide',y>lastY&&y>innerHeight*.8&&!root.classList.contains('menu-open'));lastY=y}
  if(prog)prog.style.setProperty('--p',(y/Math.max(1,document.documentElement.scrollHeight-innerHeight)).toFixed(4));}
addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(onScroll)},{passive:true});onScroll();
const burger=$('.burger');
if(burger){burger.addEventListener('click',()=>{const o=root.classList.toggle('menu-open');burger.setAttribute('aria-expanded',o)});
  $$('.mnav a').forEach(a=>a.addEventListener('click',()=>root.classList.remove('menu-open')));
  addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('menu-open')){root.classList.remove('menu-open');burger.setAttribute('aria-expanded',false);burger.focus()}});}

/* ---- split headings + reveals ---- */
$$('.split').forEach(h=>{
  const walk=n=>{[...n.childNodes].forEach(c=>{
    if(c.nodeType===3){const f=document.createDocumentFragment();
      c.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.append(' ');return}
        const w=document.createElement('span');w.className='w';const i=document.createElement('span');i.textContent=t;w.append(i);f.append(w)});
      c.replaceWith(f);
    } else if(c.nodeType===1) walk(c);
  })};
  h.setAttribute('aria-label',h.textContent.trim().replace(/\s+/g,' '));walk(h);
});
if(hasGsap&&motionOK()){
  $$('.split').forEach(h=>gsap.from($$('.w>span',h),{yPercent:115,rotate:4,duration:1.2,ease:'expo.out',stagger:.06,scrollTrigger:{trigger:h,start:'top 90%'},onComplete:()=>h.classList.add('shown')}));
  $$('[data-rv]').forEach(el=>{const sib=[...el.parentElement.children].filter(c=>c.hasAttribute('data-rv'));
    gsap.from(el,{y:40,opacity:0,duration:1.1,ease:'expo.out',delay:(sib.indexOf(el)%4)*.07,scrollTrigger:{trigger:el,start:'top 92%'}})});
  addEventListener('load',()=>ScrollTrigger.refresh());
} else $$('.split').forEach(h=>h.classList.add('shown'));

/* ---- magnetic buttons ---- */
if(fine) $$('.magnetic').forEach(b=>{const inner=b.firstElementChild;
  b.addEventListener('pointermove',e=>{if(!motionOK())return;const r=b.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
    b.style.transition='transform .15s linear';b.style.transform=`translate(${dx*.2}px,${dy*.25}px)`;if(inner){inner.style.transition='transform .15s linear';inner.style.transform=`translate(${dx*.1}px,${dy*.1}px)`}});
  b.addEventListener('pointerleave',()=>{b.style.transition='transform .8s cubic-bezier(.3,1.55,.5,1)';b.style.transform='';if(inner){inner.style.transition='transform .8s cubic-bezier(.3,1.55,.5,1)';inner.style.transform=''}})});

/* ---- footer name fills the width ---- */
{const fb=$('.foot-big');
  const fit=()=>{if(!fb)return;const box=fb.parentElement,cs=getComputedStyle(box),w=box.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight);
    fb.style.fontSize='100px';fb.style.fontSize=(100*w/fb.getBoundingClientRect().width).toFixed(2)+'px'};
  fit();addEventListener('resize',fit);document.fonts&&document.fonts.ready.then(fit);}

/* ---- quantity steppers ---- */
function initQty(q,onChange){const step=+q.dataset.step||1,min=+q.dataset.min||1,unit=q.dataset.unit||'',out=$('output',q);
  q.value=+q.dataset.v||min;const show=()=>{out.textContent=num(q.value)+(unit?' '+unit:'')};show();
  $$('button',q).forEach(b=>b.addEventListener('click',()=>{const d=+b.dataset.d;const v=+(q.value+d*step).toFixed(2);
    if(v<min&&!onChange)return;q.value=v;show();onChange&&onChange(v)}));}
$$('.pp-buy .qty').forEach(q=>initQty(q));

/* ---- add to cart ---- */
$$('[data-add]').forEach(b=>b.addEventListener('click',()=>{
  let item;try{item=JSON.parse(b.dataset.add)}catch(e){return}
  const q=b.hasAttribute('data-withqty')?$('.qty',b.closest('.pp-buy')):null;
  const qty=q?q.value:(item.unit==='kg'?1:1);
  Cart.add(item,qty);
  b.classList.add('ok');setTimeout(()=>b.classList.remove('ok'),1400);
  $$('.cart-l').forEach(a=>{a.classList.remove('bump');void a.offsetWidth;a.classList.add('bump')});
  toast(`${item.name} — įdėta į krepšelį`,true);
}));

/* ---- category filter chips ---- */
$$('[data-chips]').forEach(group=>{const grid=group.parentElement.querySelector('.pgrid');if(!grid)return;
  const cards=$$('.pcard',grid);
  group.addEventListener('click',e=>{const b=e.target.closest('.chip-f');if(!b)return;
    $$('.chip-f',group).forEach(x=>x.setAttribute('aria-pressed',x===b));
    const v=b.dataset.v, shown=[];
    cards.forEach(c=>{const on=v==='*'||(c.dataset.f||'').split(' ').includes(v);c.hidden=!on;if(on)shown.push(c)});
    if(hasGsap&&motionOK())gsap.fromTo(shown,{y:24,opacity:0},{y:0,opacity:1,duration:.7,ease:'expo.out',stagger:.035,overwrite:true});
    if(hasGsap)ScrollTrigger.refresh();
  });});

/* ---- product gallery thumbs ---- */
{const main=$('#ppimg');$$('.pp-thumbs button').forEach(b=>b.addEventListener('click',()=>{
  if(!main)return;$$('.pp-thumbs button').forEach(x=>x.setAttribute('aria-current',x===b));
  main.style.opacity=0;setTimeout(()=>{main.src=b.dataset.src;main.onload=()=>main.style.opacity=1;},180);}));}

/* ---- lightbox ---- */
$$('[data-lightbox]').forEach(g=>{const imgs=$$('img',g).map(i=>i.src);let i=0;
  const lb=document.createElement('div');lb.className='lb';lb.setAttribute('role','dialog');lb.setAttribute('aria-modal','true');lb.setAttribute('aria-label','Nuotrauka');
  const arr='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 8h14M9 2l6 6-6 6"/></svg>';
  lb.innerHTML=`<img alt=""><button class="lb-x" type="button" aria-label="Uždaryti"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 2l12 12M14 2L2 14"/></svg></button><button class="lb-p" type="button" aria-label="Ankstesnė" style="rotate:180deg">${arr}</button><button class="lb-n" type="button" aria-label="Kita">${arr}</button><small></small>`;
  document.body.append(lb);const im=$('img',lb),cap=$('small',lb);let opener=null;
  const show=n=>{i=(n+imgs.length)%imgs.length;im.src=imgs[i];cap.textContent=`${i+1} / ${imgs.length}`};
  const close=()=>{lb.classList.remove('on');opener&&opener.focus()};
  $$('button',g).forEach((b,n)=>b.addEventListener('click',()=>{opener=b;show(n);lb.classList.add('on');$('.lb-x',lb).focus()}));
  $('.lb-x',lb).onclick=close;$('.lb-p',lb).onclick=()=>show(i-1);$('.lb-n',lb).onclick=()=>show(i+1);
  lb.addEventListener('click',e=>{if(e.target===lb)close()});
  addEventListener('keydown',e=>{if(!lb.classList.contains('on'))return;if(e.key==='Escape')close();if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)});});

/* ---- šventės: highlight the occasion in view ---- */
{const links=$$('.occ-nav a');if(links.length&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){links.forEach(a=>a.classList.toggle('on',a.getAttribute('href')==='#'+e.target.id))}}),{rootMargin:'-40% 0px -55% 0px'});
  links.forEach(a=>{const t=document.getElementById(a.getAttribute('href').slice(1));if(t)io.observe(t)});}}

/* ---- vestuvės: dessert calculator ---- */
$$('[data-calc]').forEach(c=>{const r=$('input[type=range]',c),more=$('[data-o=more]',c),o=k=>$(`[data-o=${k}]`,c);
  const upd=()=>{const g=+r.value;const kg=Math.max(1,Math.round(g*.15*2)/2);
    o('g').textContent=g;o('kg').textContent=num(kg)+' kg';o('tiers').textContent=kg<4?1:kg<6?2:3;o('tiers').parentElement.lastChild.textContent=kg<4?'aukštas':'aukštai';
    o('eur').textContent='nuo '+eur(Math.round(kg*30)).replace(/,00/,'');
    o('kg').parentElement.lastChild.textContent=more.checked?' torto (galima mažiau)':'torto svoris';};
  r.addEventListener('input',upd);more.addEventListener('change',upd);upd();});

/* ---- kontaktai: open now ---- */
{const box=$('[data-open]');if(box){
  let d,h;try{const p=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Vilnius',weekday:'short',hour:'numeric',minute:'numeric',hour12:false}).formatToParts(new Date());
    const wd=p.find(x=>x.type==='weekday').value;d=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(wd);h=+p.find(x=>x.type==='hour').value+(+p.find(x=>x.type==='minute').value)/60;}catch(e){const n=new Date();d=n.getDay();h=n.getHours()+n.getMinutes()/60}
  const [a,z]=d===0?[10,17]:[8,19];const on=h>=a&&h<z;
  box.classList.toggle('on',on);$('span',box).textContent=on?`Dabar atidaryta — iki ${z}:00`:`Dabar uždaryta — atidarome ${h<a?'šiandien':'rytoj'} ${h<a?a:(d===6?10:8)}:00`;
  $$('[data-hours] span').forEach(s=>s.classList.toggle('today',d===0?s.dataset.d==='0':s.dataset.d==='1-6'));}}

/* ---- cart page ---- */
{const el=$('#cart');if(el){
  const render=()=>{const l=Cart.get();
    if(!l.length){el.innerHTML=`<div class="cart-empty"><h2>Krepšelis <em>tuščias</em></h2><p>Išsirinkite desertų — jie lauks čia.</p><a class="btn btn-fill" href="${el.dataset.emptyHref}"><span>Žiūrėti desertus</span></a></div>`;return}
    let sum=0,from=false;
    const rows=l.map(x=>{const t=x.price*x.qty;sum+=t;from=from||x.from;
      return `<div class="cline"><a href="${BASE+x.url}"><img src="${escH(x.img)}" alt=""></a><div><h3><a href="${BASE+x.url}">${escH(x.name)}</a></h3><span class="pr">${escH(x.label)}</span><div><div class="qty" data-id="${x.id}" data-step="${x.unit==='kg'?.5:1}" data-min="0" data-unit="${x.unit}" data-v="${x.qty}"><button type="button" data-d="-1" aria-label="Mažiau">−</button><output></output><button type="button" data-d="1" aria-label="Daugiau">+</button></div></div></div><div class="cline-r"><b>${x.from?'nuo ':''}${eur(t)}</b><button class="rm-l" type="button" data-rm="${x.id}">Pašalinti</button></div></div>`}).join('');
    el.innerHTML=`<div>${rows}</div><aside class="cbox-sum"><h2>Suvestinė</h2><div class="sumrow"><span>Prekių</span><span>${l.length}</span></div><div class="sumrow"><span>Atsiėmimas</span><span>Rotušės a. 16</span></div><div class="sumrow tot"><span>Iš viso${from?' (nuo)':''}</span><b>${eur(sum)}</b></div><a class="btn btn-fill" href="${el.dataset.orderHref}?is=krepselio"><span>Tęsti užsakymą</span></a><p>Tai dizaino koncepcija — apmokėjimas nevyksta. Krepšelis saugomas tik Jūsų naršyklėje.</p><button class="rm-l" type="button" data-clear style="margin:1rem 0 0">Išvalyti krepšelį</button></aside>`;
    $$('.qty',el).forEach(q=>initQty(q,v=>Cart.qty(+q.dataset.id,v)));
    $$('[data-rm]',el).forEach(b=>b.onclick=()=>Cart.qty(+b.dataset.rm,0));
    const c=$('[data-clear]',el);if(c)c.onclick=()=>Cart.clear();
  };
  addEventListener('cart:change',render);render();}}

/* ---- order form (demo: nothing is sent) ---- */
{const f=$('#oform');if(f){
  const want=new URLSearchParams(location.search).get('desertas');
  if(want){const box=$$('input[name=desertai]',f).find(i=>want.toLowerCase().includes(i.value.toLowerCase().slice(0,6)));if(box)box.checked=true;else{const t=$('#f-info',f);t.value='Domina: '+want+'\n'}}
  const date=$('#f-date',f);if(date)date.min=new Date().toISOString().slice(0,10);
  const sum=$('[data-cartsum]',f),l=Cart.get();
  if(sum&&l.length){sum.hidden=false;sum.innerHTML=`<b>Iš krepšelio (${l.length})</b><ul>${l.map(x=>`<li>${escH(x.name)} — ${num(x.qty)} ${x.unit}</li>`).join('')}</ul>`}
  const check=el=>{const w=el.closest('div');const ok=el.type==='email'?/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()):el.type==='tel'?el.value.replace(/\D/g,'').length>=8:!!el.value.trim();if(w)w.classList.toggle('bad',!ok);return ok};
  $$('[required]',f).forEach(el=>el.addEventListener('blur',()=>{if(el.value)check(el)}));
  f.addEventListener('submit',e=>{e.preventDefault();
    const bad=$$('[required]',f).filter(el=>!check(el));
    if(bad.length){bad[0].focus();if(hasGsap&&motionOK())gsap.fromTo(f,{x:-8},{x:0,duration:.6,ease:'elastic.out(1,.3)'});return}
    const done=$('#odone');$('[data-o=name]',done).textContent=$('#f-name',f).value.trim()+'!';
    f.hidden=true;done.classList.add('on');scrollTo({top:done.getBoundingClientRect().top+scrollY-120,behavior:motionOK()?'smooth':'auto'});
  });}}
})();
