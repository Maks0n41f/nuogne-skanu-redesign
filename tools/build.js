/* Builds every inner page of the concept site from data/*.json.
   Run from the project root:  node tools/build.js
   All links are relative, so the site works from any folder (localhost or GitHub Pages). */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const readJSON = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, ''));
const arr = x => Array.isArray(x) ? x : (x == null || x === '' ? [] : [x]);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UP = 'https://nuogneskanu.lt/wp-content/uploads/';

/* ---------------- data ---------------- */
const products = readJSON('data/products.json').map(p => {
  const label = String(p.priceLabel || '').trim();
  const unit = /kg/i.test(label) ? 'kg' : 'vnt';
  const lines = String(p.desc || '').split('\n').map(s => s.trim()).filter(Boolean);
  let comp = '', keep = '', about = [];
  lines.forEach(l => {
    if (/^Sudedamosios dalys/i.test(l)) comp = l.replace(/^Sudedamosios dalys:\s*/i, '');
    else if (/^Laikymo s/i.test(l)) keep = l.replace(/^Laikymo sąlygos:\s*/i, '').replace(/\s{2,}/g, ' ');
    else if (!String(p.short || '').startsWith(l.slice(0, 30))) about.push(l);
  });
  return {
    id: p.id, slug: String(p.slug), name: String(p.name).trim(), label, unit,
    price: Number(p.price) || 0, from: /nuo/i.test(label),
    cats: arr(p.cats), img: p.img, thumb: p.thumb || p.img, imgs: arr(p.imgs).length ? arr(p.imgs) : [p.img],
    short: String(p.short || ''), comp, keep, about: about.join('\n')
  };
});
const pages = readJSON('data/pages.json');

/* sanity checks: slugs become folder names */
{
  const seen = new Set();
  products.forEach(p => {
    if (!/^[a-z0-9-]+$/.test(p.slug)) throw new Error('bad slug ' + p.slug);
    if (seen.has(p.slug)) throw new Error('duplicate slug ' + p.slug);
    seen.add(p.slug);
    if (!p.cats.length) throw new Error('no category ' + p.slug);
  });
}

const CATS = {
  desertai: { t: 'Desertai', h: 'Visi <em>desertai</em>', lead: 'Visi desertai gaminami tik iš aukščiausios kokybės natūralių ingredientų. Nuolat kuriame ir sekame pasaulines konditerijos tendencijas.', img: UP + '2024/03/IMG_20231115_115923.jpg' },
  tortai: { t: 'Tortai', h: 'Proginiai <em>tortai</em>', lead: 'Individualaus dizaino ir skonio proginiai tortai. Kaina skaičiuojama pagal torto svorį.', img: UP + '2024/03/IMG_20230722_105428.jpg', parent: 'desertai' },
  macarons: { t: 'Macarons', h: '<em>Macarons</em>', lead: 'Mažiau cukraus, belgiškas šokoladas, prancūziškos vaisių tyrės.', img: UP + '2024/03/received_10790935432960101000.jpg', parent: 'desertai' },
  'individualus-desertai': { t: 'Individualūs desertai', h: 'Individualūs <em>desertai</em>', lead: 'Prancūziški putėsiniai pyragaičiai — lyg maži tortai.', img: UP + '2024/03/IMG_20231115_115923.jpg', parent: 'desertai' },
  keksiukai: { t: 'Keksiukai', h: '<em>Keksiukai</em>', lead: 'Žaismingi ir beprotiškai skanūs — bet kuriai progai.', img: UP + '2025/06/IMG-37d50ec9fe0509cff2072f156020f24c-V-768x1024-1.jpg', parent: 'desertai' },
  sausainiai: { t: 'Sausainiai', h: '<em>Sausainiai</em>', lead: 'Traškūs sausainiai, tarp jų — keto sausainiai be kvietinių miltų ir be cukraus.', img: UP + '2024/03/signal-2024-01-23-20-28-27-5211000.jpg', parent: 'desertai' },
  'graikiski-desertai': { t: 'Graikiški desertai', h: 'Graikiški <em>desertai</em>', lead: 'Tradiciniai receptai, kuriuos išpildo ilgus metus Graikijoje dirbusi mūsų konditerė.', img: UP + '2024/03/IMG_20231216_145734.jpg', parent: 'desertai' },
  'cake-pops': { t: 'Cake pops', h: 'Cake <em>pops</em>', lead: 'Skanėstai ant pagaliukų — šventės stalo puošmena.', img: UP + '2024/03/IMG_20231028_080825.jpg', parent: 'desertai' },
  'specializuoti-desertai': { t: 'Specializuoti desertai', h: 'Specializuoti <em>desertai</em>', lead: 'Pagal Jūsų asmeninius poreikius ir mitybos ypatumus.', img: UP + '2024/03/signal-2024-01-23-20-28-27-521-2.jpg', parent: 'desertai' },
  kaledos: { t: 'Kalėdos', h: 'Šventinis <em>asortimentas</em>', lead: 'Kalėdiniai desertai, tortai ir valgomos dovanos artimiesiems. Visada rekomenduojame užsisakyti iš anksto ir ramiai laukti švenčių.', img: UP + '2024/03/IMG_20231118_093334.jpg' }
};
const SUBS = Object.keys(CATS).filter(k => CATS[k].parent === 'desertai');
const inCat = k => k === 'desertai' ? products.filter(p => p.cats.some(c => SUBS.includes(c) || c === 'desertai')) : products.filter(p => p.cats.includes(k));
const XMAS_GROUP = p => /^(Tortas|Biskvitiniai)/.test(p.name) ? 'tortai' : /^Pyragaitis/.test(p.name) ? 'pyragaiciai' : /(puodelis|kava|Maišelis|dulksna|kuponas)/i.test(p.name) ? 'dovanos' : 'kepiniai';
const XMAS_LABELS = { tortai: 'Tortai', pyragaiciai: 'Pyragaičiai', kepiniai: 'Kepiniai ir saldumynai', dovanos: 'Dovanos' };

const plural = (n, one, few, many) => { const t = n % 10, h = n % 100; return n + ' ' + (t === 1 && h !== 11 ? one : t >= 2 && t <= 9 && (h < 10 || h >= 20) ? few : many); };

/* ---------------- shared pieces ---------------- */
const I = {
  arrow: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 8h14M9 2l6 6-6 6"/></svg>',
  plus: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 2v12M2 8h12"/></svg>',
  bag: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 6h12l-1 11H5L4 6z"/><path d="M7 6V5a3 3 0 0 1 6 0v1"/></svg>',
  pin: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M10 18s6-5.3 6-10a6 6 0 0 0-12 0c0 4.7 6 10 6 10z"/><circle cx="10" cy="8" r="2"/></svg>',
  clock: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="7.5"/><path d="M10 6v4l3 2"/></svg>'
};
const NAV = [
  ['Pradžia', ''], ['Tortai', 'kategorija/tortai/'], ['Desertai', 'kategorija/desertai/'], ['Kalėdos', 'kategorija/kaledos/'],
  ['Šventės', 'sventes/'], ['Vestuvės', 'vestuves/'], ['Verslui', 'verslui/'], ['Kontaktai', 'kontaktai/']
];

function page({ route, title, desc, body, current, band = true }) {
  const depth = route.split('/').filter(Boolean).length;
  const B = '../'.repeat(depth);
  const L = to => to === '' ? (B || './') : B + to;
  const nav = NAV.map(([t, h]) => `<a href="${L(h)}"${current === h ? ' aria-current="page"' : ''}>${t}</a>`).join('\n      ');
  const html = `<!DOCTYPE html>
<html lang="lt" data-base="${B}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} – Nuognē skanu</title>
<meta name="description" content="${esc(desc)}">
<meta name="theme-color" content="#0e3a3f">
<link rel="icon" href="https://nuogneskanu.lt/wp-content/uploads/2024/02/nuogne-logo.svg">
<script>(function(){var d=document.documentElement;d.classList.add('js','go');try{if(localStorage.getItem('site-motion')==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches)d.classList.add('rm')}catch(e){}})();</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght,SOFT@0,9..144,300..700,0..100;1,9..144,300..700,0..100&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${B}css/site.css">
<link rel="stylesheet" href="${B}css/pages.css">
</head>
<body class="sub">
<div class="grain" aria-hidden="true"></div>
<div class="glow" aria-hidden="true"></div>

<header class="hdr">
  <div class="hdr-in">
    <a class="logo" href="${L('')}" aria-label="Nuognē skanu – pradinis"><img src="https://nuogneskanu.lt/wp-content/uploads/2024/02/nuogne-logo.svg" alt="Nuognē skanu"></a>
    <nav class="nav" aria-label="Pagrindinė navigacija">
      ${nav}
    </nav>
    <a class="cart-l" href="${L('krepselis/')}" aria-label="Krepšelis">${I.bag}<b>0</b></a>
    <a class="btn btn-fill btn-sm magnetic" href="${L('uzsakymas/')}"><span>Užsakymas</span></a>
    <button class="burger" aria-label="Meniu" aria-expanded="false"><i></i><i></i></button>
  </div>
  <div class="progress"></div>
</header>
<nav class="mnav" aria-label="Mobili navigacija">
  ${NAV.map(([t, h]) => `<a href="${L(h)}">${t}</a>`).join('\n  ')}
  <a href="${L('krepselis/')}">Krepšelis</a>
  <a href="${L('uzsakymas/')}"><em>Užsakymas →</em></a>
</nav>

<main>
${body(L)}
</main>
${band ? bandHTML(L) : ''}
${footer(L)}

<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/ScrollTrigger.min.js"></script>
<script src="${B}js/site.js"></script>
</body>
</html>
`;
  const out = path.join(ROOT, route, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  built.push(route);
}
const built = [];

const bandHTML = L => `<section class="band" aria-label="Individualus užsakymas">
  <div class="wrap">
    <h2 class="split">Sukurkime <em>Jūsų tortą</em></h2>
    <div>
      <p data-rv>Esame labai lankstūs gamyboje — galime pasiūlyti visiškai individualaus torto gamybą su Jūsų mėgstamu skoniu ir Jums patinkančiu dizainu.</p>
      <div class="band-acts" data-rv><a class="btn btn-fill magnetic" href="${L('uzsakymas/')}"><span>Pateikti užklausą ${I.arrow}</span></a><a class="btn btn-line" href="tel:+37060058363"><span>+370 600 58 363</span></a></div>
    </div>
  </div>
</section>`;

const footer = L => `<footer class="foot">
  <div class="wrap">
    <div class="foot-grid">
      <div>
        <img src="https://nuogneskanu.lt/wp-content/uploads/2024/02/nuogne-logo-baltas.svg" alt="Nuognē skanu">
        <p style="max-width:22rem;margin-top:1.4rem">Šeimos desertinė su žemaitišku ir graikišku akcentu. Tavo saldi tradicija — Kretingoje.</p>
      </div>
      <div><h4>Naršyti</h4><ul>
        <li><a href="${L('kategorija/tortai/')}">Tortai</a></li>
        <li><a href="${L('kategorija/desertai/')}">Desertai</a></li>
        <li><a href="${L('sventes/')}">Šventės</a></li>
        <li><a href="${L('vestuves/')}">Vestuvės</a></li>
        <li><a href="${L('verslui/')}">Verslui</a></li>
        <li><a href="${L('kontaktai/')}">Kontaktai</a></li>
      </ul></div>
      <div><h4>Draugaukime</h4><ul>
        <li><a href="https://www.facebook.com/nuogneskanu/" target="_blank" rel="noopener">Facebook</a></li>
        <li><a href="https://www.instagram.com/nuogne.skanu/" target="_blank" rel="noopener">Instagram</a></li>
        <li><a href="https://maps.google.com/?cid=9034733087186745459" target="_blank" rel="noopener">Atsiliepimai</a></li>
        <li><a href="${L('krepselis/')}">Krepšelis</a></li>
      </ul></div>
    </div>
    <div class="foot-big" aria-hidden="true">Nuogn<span class="mac">e</span> skanu</div>
    <div class="foot-bot"><span>Visos teisės saugomos © 2026</span><a href="${L('privatumas/')}">Privatumo politika</a></div>
    <p class="concept">Dizaino koncepcija — ne oficiali Nuognē skanu svetainė. Užsakymai čia nepriimami.</p>
  </div>
</footer>`;

const crumbs = (L, items) => `<nav class="crumbs" aria-label="Kelias">${items.map(([t, h], i) => (i ? '<span aria-hidden="true">/</span>' : '') + (h ? `<a href="${L(h)}">${esc(t)}</a>` : `<span aria-current="page">${esc(t)}</span>`)).join('')}</nav>`;

const itemData = p => esc(JSON.stringify({ id: p.id, name: p.name, price: p.price, unit: p.unit, from: p.from, label: p.label, img: p.thumb, url: 'produktas/' + p.slug + '/' }));
const catName = p => { const k = p.cats.find(c => CATS[c] && c !== 'desertai'); return k ? CATS[k].t : 'Desertai'; };
const card = (L, p, filterKeys) => `<article class="pcard" data-rv${filterKeys ? ` data-f="${esc(filterKeys)}"` : ''}>
  <a class="pcard-ph" href="${L('produktas/' + p.slug + '/')}" tabindex="-1" aria-hidden="true"><img src="${esc(p.thumb)}" alt="" loading="lazy" width="420" height="420"><span class="pcard-tag">${esc(catName(p))}</span></a>
  <div class="pcard-b">
    <div><h3><a href="${L('produktas/' + p.slug + '/')}">${esc(p.name)}</a></h3><span class="pr">${esc(p.label || 'Kaina pagal užklausą')}</span></div>
    ${p.price ? `<button class="add-mini" type="button" data-add="${itemData(p)}" aria-label="Į krepšelį: ${esc(p.name)}">${I.plus}</button>` : ''}
  </div>
</article>`;

const hero = (L, { crumb, eyebrow, h1, lead, img, badge, acts }) => `<section class="wrap ph">
  <div>
    ${crumbs(L, crumb)}
    <span class="eyebrow">${eyebrow}</span>
    <h1 class="split">${h1}</h1>
    <p class="ph-lead" data-rv>${lead}</p>
    ${acts ? `<div class="ph-acts" data-rv>${acts}</div>` : ''}
  </div>
  ${img ? `<div class="ph-wrap" data-rv><div class="ph-art"><img src="${esc(img)}" alt="" fetchpriority="high"></div>${badge ? `<div class="ph-badge">${badge}</div>` : ''}</div>` : ''}
</section>`;

/* ---------------- category pages ---------------- */
for (const [key, c] of Object.entries(CATS)) {
  const list = inCat(key);
  const route = 'kategorija/' + key + '/';
  const crumb = [['Pradžia', ''], ...(c.parent ? [[CATS[c.parent].t, 'kategorija/' + c.parent + '/']] : []), [c.t]];
  page({
    route, title: c.t, desc: c.lead, current: key === 'tortai' ? 'kategorija/tortai/' : key === 'kaledos' ? 'kategorija/kaledos/' : 'kategorija/desertai/',
    body: L => {
      let chips = '', grid = '', tiles = '', extra = '';
      if (key === 'desertai') {
        tiles = `<section class="wrap"><div class="tiles">${SUBS.map(s => `<a class="tile" href="${L('kategorija/' + s + '/')}" data-rv><img src="${esc(CATS[s].img)}" alt="" loading="lazy"><div><h3>${esc(CATS[s].t)}</h3><small>${inCat(s).length ? plural(inCat(s).length, 'produktas', 'produktai', 'produktų') : 'Pagal užsakymą'}</small></div></a>`).join('')}</div></section>`;
        const used = SUBS.filter(s => inCat(s).length);
        chips = `<div class="chips" role="group" aria-label="Filtruoti" data-chips><button class="chip-f" type="button" aria-pressed="true" data-v="*">Visi <small>${list.length}</small></button>${used.map(s => `<button class="chip-f" type="button" aria-pressed="false" data-v="${s}">${esc(CATS[s].t)} <small>${inCat(s).length}</small></button>`).join('')}</div>`;
        grid = list.map(p => card(L, p, p.cats.join(' '))).join('\n');
      } else if (key === 'kaledos') {
        const groups = Object.keys(XMAS_LABELS).filter(g => list.some(p => XMAS_GROUP(p) === g));
        chips = `<div class="chips" role="group" aria-label="Filtruoti" data-chips><button class="chip-f" type="button" aria-pressed="true" data-v="*">Visi <small>${list.length}</small></button>${groups.map(g => `<button class="chip-f" type="button" aria-pressed="false" data-v="${g}">${XMAS_LABELS[g]} <small>${list.filter(p => XMAS_GROUP(p) === g).length}</small></button>`).join('')}</div>`;
        grid = list.map(p => card(L, p, XMAS_GROUP(p))).join('\n');
      } else {
        grid = list.map(p => card(L, p)).join('\n');
      }
      if (!list.length) {
        extra = `<section class="wrap split2">
  <img src="${esc(c.img)}" alt="" loading="lazy" data-rv>
  <div>
    <span class="eyebrow">Pagal užsakymą</span>
    <h2 class="split">Kepame <em>Jūsų šventei</em></h2>
    <p data-rv>${esc(c.t)} gaminami pagal užsakymą — skonius, spalvas ir dekorą priderinsime prie Jūsų šventės temos.</p>
    ${key === 'keksiukai' ? '<p data-rv>Orientacinė kaina — 3 €/vnt.</p>' : ''}
    <div class="ph-acts" data-rv><a class="btn btn-fill magnetic" href="${L('uzsakymas/')}?desertas=${encodeURIComponent(c.t)}"><span>Užsakyti ${I.arrow}</span></a><a class="btn btn-line" href="${L('kategorija/desertai/')}"><span>Visi desertai</span></a></div>
  </div>
</section>`;
      }
      return hero(L, {
        crumb, eyebrow: key === 'kaledos' ? 'Kalėdos ir Naujieji metai' : 'Asortimentas', h1: c.h, lead: esc(c.lead), img: c.img,
        badge: list.length ? `<b>${list.length}</b> ${plural(list.length, 'produktas', 'produktai', 'produktų').replace(/^\d+ /, '')}` : '',
        acts: `<a class="btn btn-fill magnetic" href="${L('uzsakymas/')}?desertas=${encodeURIComponent(c.t)}"><span>Individualus užsakymas ${I.arrow}</span></a>`
      }) + tiles + (list.length ? `<section class="wrap" aria-label="Produktai">${key === 'desertai' ? '<span class="eyebrow">Visi desertai</span><h2 class="split" style="font-size:clamp(2.4rem,4.6vw,4.4rem);margin:1rem 0 2rem">Ką <em>paragausite?</em></h2>' : ''}${chips}<div class="pgrid">${grid}</div></section>` : '') + extra;
    }
  });
}

/* ---------------- product pages ---------------- */
const nf = n => String(n).replace('.', ',');
for (const p of products) {
  const mainCat = p.cats.find(c => CATS[c] && c !== 'desertai') || 'desertai';
  const parent = CATS[mainCat].parent;
  const related = products.filter(x => x !== p && x.cats.some(c => p.cats.includes(c))).slice(0, 4);
  const step = p.unit === 'kg' ? 0.5 : 1, min = 1;
  page({
    route: 'produktas/' + p.slug + '/', title: p.name, desc: p.short || p.name,
    current: mainCat === 'tortai' ? 'kategorija/tortai/' : mainCat === 'kaledos' ? 'kategorija/kaledos/' : 'kategorija/desertai/',
    body: L => `<section class="wrap pp">
  <div class="pp-gal">
    <div class="pp-main"><img id="ppimg" src="${esc(p.imgs[0])}" alt="${esc(p.name)}" fetchpriority="high"></div>
    ${p.imgs.length > 1 ? `<div class="pp-thumbs" role="group" aria-label="Nuotraukos">${p.imgs.map((s, i) => `<button type="button" data-src="${esc(s)}" aria-label="Nuotrauka ${i + 1}" aria-current="${i === 0}"><img src="${esc(s)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
  </div>
  <div class="pp-info">
    ${crumbs(L, [['Pradžia', ''], ...(parent ? [[CATS[parent].t, 'kategorija/' + parent + '/']] : []), [CATS[mainCat].t, 'kategorija/' + mainCat + '/'], [p.name]])}
    <span class="eyebrow">${esc(CATS[mainCat].t)}</span>
    <h1 class="split">${esc(p.name)}</h1>
    <div class="pp-price">${esc(p.label || 'Kaina pagal pasirinkimą')}</div>
    ${p.short ? `<p class="pp-short">${esc(p.short).replace(/\n/g, '<br>')}</p>` : ''}
    <div class="pp-buy">
      ${p.price ? `<div class="qty" data-step="${step}" data-min="${min}" data-unit="${p.unit}"><button type="button" data-d="-1" aria-label="Mažiau">−</button><output>${nf(min)} ${p.unit}</output><button type="button" data-d="1" aria-label="Daugiau">+</button></div>
      <button class="btn btn-fill magnetic" type="button" data-add="${itemData(p)}" data-withqty style="border:0;cursor:pointer;font:inherit;font-weight:700"><span>Į krepšelį ${I.plus}</span></button>`
        : `<a class="btn btn-fill magnetic" href="${L('uzsakymas/')}?desertas=${encodeURIComponent(p.name)}"><span>Pateikti užklausą ${I.arrow}</span></a>`}
    </div>
    <p class="pp-note">${I.pin}<span>Atsiėmimas desertinėje — Rotušės a. 16, Kretinga. I–VI 8–19, VII 10–17. Galimas pristatymas.</span></p>
    ${p.unit === 'kg' ? `<p class="pp-note">${I.clock}<span>Tortų kaina skaičiuojama pagal svorį. Dekorą ir užrašą galite aptarti užklausoje.</span></p>` : ''}
    <div class="acc">
      ${p.about ? `<details open><summary>Aprašymas <i></i></summary><div class="acc-b">${esc(p.about)}</div></details>` : ''}
      ${p.comp ? `<details${p.about ? '' : ' open'}><summary>Sudėtis ir alergenai <i></i></summary><div class="acc-b">${esc(p.comp)}</div></details>` : ''}
      ${p.keep ? `<details><summary>Laikymo sąlygos <i></i></summary><div class="acc-b">${esc(p.keep)}</div></details>` : ''}
    </div>
  </div>
</section>
${related.length ? `<section class="wrap rel"><span class="eyebrow">Taip pat rekomenduojame</span><h2 class="split">Gali <em>patikti</em></h2><div class="pgrid" style="padding-bottom:0">${related.map(r => card(L, r)).join('\n')}</div></section>` : ''}`
  });
}

/* ---------------- Šventės ---------------- */
{
  const HEADS = ['Gimtadieniai', 'Vaikų gimtadieniai', 'Vestuvės', 'Krikštynos', 'Baby shower ir lyties atskleidimo šventė', 'Kalėdos ir Naujieji metai', 'Velykos', 'Valentino diena', 'Mamos diena', 'Tėvo diena', 'Helovynas', 'Užsisakyk dabar'];
  const IDS = ['gimtadieniai', 'vaiku-gimtadieniai', 'vestuves', 'krikstynos', 'baby-shower', 'kaledos', 'velykos', 'valentino-diena', 'mamos-diena', 'tevo-diena', 'helovynas', 'uzsakymas'];
  const lines = pages.sventes.text.split('\n');
  const secs = []; let cur = null; const intro = [];
  for (const l of lines.slice(1)) {
    const im = l.match(/^\[IMG (.+)\]$/);
    if (HEADS.includes(l)) { cur = { h: l, id: IDS[HEADS.indexOf(l)], p: [], img: [] }; secs.push(cur); continue; }
    if (im) { if (cur && !/\.png$/i.test(im[1])) cur.img.push(im[1]); continue; }
    if (l === 'Pateikti užsakymą') continue;
    (cur ? cur.p : intro).push(l);
  }
  const body = secs.filter(s => s.id !== 'uzsakymas');
  // pair each section that has photos with the one after it, like the original page
  const rows = []; for (let i = 0; i < body.length; i++) { const a = body[i]; if (a.img.length && body[i + 1] && !body[i + 1].img.length) { rows.push([a, body[i + 1]]); i++; } else rows.push([a]); }
  const extraLink = (L, s) => s.id === 'vestuves' ? `<a class="btn btn-line" href="${L('vestuves/')}"><span>Vestuvių desertai ${I.arrow}</span></a>` : s.id === 'kaledos' ? `<a class="btn btn-line" href="${L('kategorija/kaledos/')}"><span>Kalėdinis asortimentas ${I.arrow}</span></a>` : '';
  let n = 0;
  page({
    route: 'sventes/', title: 'Šventės', desc: intro[0], current: 'sventes/',
    body: L => hero(L, {
      crumb: [['Pradžia', ''], ['Šventės']], eyebrow: 'Desertai visoms progoms', h1: 'Desertai <em>Jūsų šventei</em>', lead: esc(intro.join(' ')),
      img: UP + '2024/03/IMG_20231209_072320.jpg',
      acts: `<a class="btn btn-fill magnetic" href="${L('uzsakymas/')}"><span>Pateikti užsakymą ${I.arrow}</span></a>`
    }) + `<nav class="occ-nav" aria-label="Progos"><div class="wrap">${body.map(s => `<a href="#${s.id}">${esc(s.h)}</a>`).join('')}</div></nav>
<section class="wrap">${rows.map(r => {
      const imgs = r.flatMap(s => s.img).slice(0, 2);
      return `<div class="orow">
  ${imgs.length ? `<div class="orow-ph" data-rv>${imgs.map(s => `<img src="${esc(s)}" alt="" loading="lazy">`).join('')}</div>` : ''}
  <div>${r.map(s => `<div id="${s.id}" style="scroll-margin-top:120px${r.length > 1 && s !== r[0] ? ';margin-top:3rem' : ''}"><span class="orow-n">${String(++n).padStart(2, '0')}</span><h2 class="split">${esc(s.h)}</h2>${s.p.map(t => `<p data-rv>${esc(t)}</p>`).join('')}${extraLink(L, s) ? `<div data-rv>${extraLink(L, s)}</div>` : ''}</div>`).join('')}</div>
</div>`;
    }).join('\n')}</section>`
  });
}

/* ---------------- Vestuvės ---------------- */
{
  const gal = pages.vestuves.text.split('\n').map(l => (l.match(/^\[IMG (.+)\]$/) || [])[1]).filter(s => s && /2026\/04\/IMG[_-]2/.test(s) && !/IMG_2023\.webp|IMG_202306\.webp/.test(s));
  const row = (a, b, sub) => `<tr><td>${a}${sub ? `<small>${sub}</small>` : ''}</td><td>${b}</td></tr>`;
  page({
    route: 'vestuves/', title: 'Vestuvės', desc: 'Vestuviniai tortai ir saldaus stalo desertai Kretingoje.', current: 'vestuves/',
    body: L => hero(L, {
      crumb: [['Pradžia', ''], ['Vestuvės']], eyebrow: 'Vestuvių desertai', h1: 'Meilė, įgavusi <em>skonį</em>',
      lead: 'Vestuvės – tai akimirka, kai meilė įgauna formą, skonį ir prisiminimus, kurie išlieka visam gyvenimui. Kiekviena detalė šią dieną yra svarbi, todėl kuriame desertus, kurie ne tik puošia šventę, bet ir tampa jos dalimi.',
      img: UP + '2026/04/IMG_20250627_101117.jpg', badge: '<b>' + gal.length + '</b> vestuvių akimirkos',
      acts: `<a class="btn btn-fill magnetic" href="${L('uzsakymas/')}?desertas=Tortai"><span>Pateikti užsakymą ${I.arrow}</span></a><a class="btn btn-line" href="#kainos"><span>Kainos</span></a>`
    }) + `<section class="wrap prose">
  <p class="big" data-rv>Mūsų gaminiuose dera estetika, skonis ir individualumas. Tikime, kad vestuvių desertai turi ne tik papildyti šventę, bet ir papasakoti <em>jūsų istoriją.</em></p>
  <div>
    <p data-rv>Kiekvienos vestuvės yra unikalios, todėl ir desertų sprendimai kuriami individualiai. Nuo pirmo susitikimo ir pirmos idėjos iki pat galutinio pateikimo – pasirūpiname, kad saldi jūsų šventės dalis būtų nepriekaištinga ir būtent tokia, apie kokią svajojate!</p>
    <p data-rv>Saldumynai vestuvėse – tai daugiau nei desertas. Tai detalė, kurią svečiai fotografuoja, ragauja ir prisimena. Siūlome kruopščiai apgalvotus desertų sprendimus, kuriuose susilieja aukščiausios kokybės ingredientai, estetika ir meistriškumas. Kiekvienas užsakymas – tai individualus kūrinys.</p>
  </div>
</section>
<section class="wrap duo"><img src="${UP}2026/04/IMG_2023.webp" alt="" loading="lazy" data-rv><img src="${UP}2026/04/IMG_202306.webp" alt="" loading="lazy" data-rv></section>
<section class="wrap"><div class="calc" data-calc>
  <div>
    <span class="eyebrow" style="color:var(--blush)">Skaičiuoklė</span>
    <h2 class="split" style="margin-top:1rem">Kiek desertų <em>jums reikia?</em></h2>
    <p>Klasikinė formulė — ~150 g torto vienam žmogui. Jei šventėje bus ir kitų desertų, torto gali būti mažiau. Paprastai be pagrindinio torto rekomenduojame dar 1–2 desertus.</p>
  </div>
  <div>
    <div class="calc-big"><span data-o="g">80</span><small>svečių</small></div>
    <label for="cg">Svečių skaičius</label>
    <input id="cg" type="range" min="10" max="250" step="5" value="80">
    <div class="calc-out">
      <div><b data-o="kg">12 kg</b>torto svoris</div>
      <div><b data-o="tiers">3</b>aukštai</div>
      <div><b data-o="eur">nuo 360 €</b>orientacinė kaina*</div>
    </div>
    <label class="calc-tog"><input type="checkbox" data-o="more"> Bus ir kitų desertų (putėsiniai pyragaičiai, macarons, panakotos)</label>
    <p style="font-size:.78rem;opacity:.7">* Pagal pigiausią daugiaaukščio torto skonį (30 €/kg), be dekoro ir pristatymo. Galutinė kaina priklauso nuo dydžio ir dekoro sudėtingumo.</p>
  </div>
</div></section>
<section class="wrap" id="kainos" style="scroll-margin-top:110px">
  <span class="eyebrow">Informacija</span>
  <h2 class="split" style="font-size:clamp(2.4rem,4.6vw,4.4rem);margin:1rem 0 2.2rem">Skoniai ir <em>kainos</em></h2>
</section>
<section class="wrap info">
  <div class="icard" data-rv><h3>Daugiaaukščiai tortai</h3><table class="tbl">${row('Gaivus', '30 €/kg')}${row('Pistacija avietė', '35 €/kg')}${row('Medaus su pasiflorais', '30 €/kg')}${row('Snickers su cheesecake', '31 €/kg')}${row('Šokoladinis su vyšniomis', '32 €/kg')}</table>
    <h4>Torto svoris pagal dydį</h4><table class="tbl">${row('Vieno aukšto', 'iki 4 kg')}${row('Dviejų aukštų', 'nuo 4 kg')}${row('Trijų aukštų', 'nuo 6 kg')}</table></div>
  <div class="icard" data-rv><h3>Apvalūs, pailgi ir kitų formų</h3><table class="tbl">${row('Gaivus', '30 €/kg')}${row('Šokoladinis su vyšniomis', '32 €/kg')}</table>
    <h4>Žemas, platus tortas</h4><table class="tbl">${row('60 cm skersmens padėklas', '4–8 kg')}${row('80 cm skersmens padėklas', '9–15 kg')}</table>
    <h4>Tiramisu</h4><table class="tbl">${row('Tiramisu', '30 €/kg', 'Gali būti stikliniame arba metaliniame inde')}</table></div>
  <div class="icard" data-rv><h3>Papildomi desertai</h3><table class="tbl">${row('Putėsiniai pyragaičiai', '4,90 €/vnt', 'Skonis keičiasi pagal sezoną, spalvas galima derinti prie šventės')}${row('Macarons', '2,30 €/vnt', 'Skonis keičiasi pagal sezoną, spalvas galima derinti prie šventės')}${row('Panakotos', 'pagal užklausą', 'Vanilinė su uogomis arba pieniško šokolado')}${row('Cake pops', '2,20 €/vnt')}${row('Keksiukai', '3 €/vnt')}</table></div>
  <div class="icard" data-rv><h3>Dekoracijos</h3><table class="tbl">${row('Šviežios uogos', '10–30 €')}${row('Gyvos gėlės', '10–30 €', 'Derinama prie nuotakos puokštės ar bendros tematikos')}${row('Vaflinio popieriaus dekoracijos', '10–30 €')}${row('Individualūs užrašai, smeigtukai', '7–20 €')}</table></div>
  <div class="icard" data-rv style="grid-column:1/-1"><h3>Pristatymas</h3><p style="margin:0 0 1rem">Pristatome specialiu transportu su šaldytuvo įranga, kad desertai keliautų tinkamomis sąlygomis. Pristatymo mokestis skaičiuojamas pagal atstumą. Orientacinės kainos:</p>
    <table class="tbl">${row('Į Palangą', '5 €')}${row('Į Klaipėdą', '7 €')}${row('Į Plungę', '30 €')}${row('Į Nidą', '50 €', '+ keltas ir mokesčiai')}</table></div>
</section>
<section class="wrap">
  <div class="gal-head"><div><span class="eyebrow">Galerija</span><h2 class="split">Mūsų <em>vestuvės</em></h2></div><p>Paspauskite nuotrauką, kad padidintumėte.</p></div>
  <div class="masonry" data-lightbox>${gal.map((s, i) => `<button type="button" aria-label="Nuotrauka ${i + 1}"><img src="${esc(s)}" alt="" loading="lazy"></button>`).join('')}</div>
</section>`
  });
}

/* ---------------- Verslui ---------------- */
page({
  route: 'verslui/', title: 'Verslui', desc: 'Tortų prenumerata įmonėms Kretingoje.', current: 'verslui/',
  body: L => hero(L, {
    crumb: [['Pradžia', ''], ['Verslui']], eyebrow: 'Jūsų verslui', h1: 'Tortų <em>prenumerata</em> įmonėms',
    lead: 'Daugiau jokių pamirštų gimtadienių ar kitų svarbių progų. Paslauga įmonėms, kad darbuotojų, partnerių ar kitų progų sveikinimai būtų be rūpesčių.',
    img: UP + '2025/06/IMG_20231222_074149-1.jpg',
    acts: `<a class="btn btn-fill magnetic" href="${L('uzsakymas/')}"><span>Gauti pasiūlymą ${I.arrow}</span></a><a class="btn btn-line" href="${L('kontaktai/')}"><span>Kontaktai</span></a>`
  }) + `<section class="wrap"><span class="eyebrow">Kaip tai veikia</span><h2 class="split" style="font-size:clamp(2.4rem,4.6vw,4.4rem);margin:1rem 0 2.2rem">Trys <em>paprasti žingsniai</em></h2></section>
<section class="wrap steps3">
  <div class="st3" data-rv><div><h3>Pateikiate sąrašą</h3><p>Atsiunčiate mums mėnesio sąrašą — darbuotojų gimtadieniai, partnerių ar kitos progos.</p></div></div>
  <div class="st3" data-rv><div><h3>Paruošiame ir pristatome</h3><p>Paruošiame ir pristatome tortus reikalingoms progoms — laiku, be Jūsų rūpesčio.</p></div></div>
  <div class="st3" data-rv><div><h3>Viena sąskaita</h3><p>Apmokate tik vieną sąskaitą už viso mėnesio desertus.</p></div></div>
</section>
<section class="wrap split2">
  <img src="${UP}2024/03/IMG_20231118_093334.jpg" alt="" loading="lazy" data-rv>
  <div>
    <span class="eyebrow">Su Jūsų ženklu</span>
    <h2 class="split">Desertai su <em>logotipu</em></h2>
    <p data-rv>Tortai ar kiti desertai gali būti dekoruoti įmonės logotipu — puikus sveikinimas darbuotojams, partneriams ir klientams.</p>
    <ul class="ticks" data-rv><li>Sveikinimai be rūpesčių kiekvieną mėnesį</li><li>Tortai ir desertai didesniais kiekiais renginiams</li><li>Individualūs pasiūlymai įmonėms</li></ul>
    <div data-rv><a class="btn btn-fill magnetic" href="${L('uzsakymas/')}"><span>Kreipkitės ${I.arrow}</span></a></div>
  </div>
</section>`
});

/* ---------------- Kontaktai ---------------- */
page({
  route: 'kontaktai/', title: 'Kontaktai', desc: 'Nuognē skanu desertinė — Rotušės a. 16, Kretinga.', current: 'kontaktai/',
  body: L => hero(L, {
    crumb: [['Pradžia', ''], ['Kontaktai']], eyebrow: 'Kretingoje', h1: 'Užsukite į <em>desertinę</em>',
    lead: 'Šeimos desertinė su žemaitišku ir graikišku akcentu — kava, desertai ir užsakymai vienoje vietoje.'
  }) + `<section class="wrap cgrid">
  <div class="cmap" data-rv><img src="${UP}2024/03/1-62.jpg" alt="" loading="lazy"><span class="eyebrow" style="color:var(--blush)">Desertinė</span><h2>Rotušės a. 16</h2><p>Kretinga, Lietuva</p><a class="btn btn-fill" href="https://maps.google.com/?cid=9034733087186745459" target="_blank" rel="noopener"><span>Atidaryti žemėlapyje ${I.arrow}</span></a></div>
  <div class="clist">
    <div class="cbox" data-rv><small>Darbo laikas</small><div class="hours" data-hours><span data-d="1-6">I–VI</span><span data-d="1-6">8–19 val.</span><span data-d="0">VII</span><span data-d="0">10–17 val.</span></div><div class="open-now" data-open><i></i><span>—</span></div></div>
    <a class="cbox" href="tel:+37060058363" data-rv><small>Telefonas</small><b>+370 600 58 363</b></a>
    <a class="cbox" href="mailto:info@nuogneskanu.lt" data-rv><small>El. paštas</small><b>info@nuogneskanu.lt</b></a>
    <div class="cbox" data-rv><small>Sekite mus</small><b><a href="https://www.facebook.com/nuogneskanu/" target="_blank" rel="noopener">Facebook</a> · <a href="https://www.instagram.com/nuogne.skanu/" target="_blank" rel="noopener">Instagram</a></b></div>
  </div>
</section>`
});

/* ---------------- Užsakymas ---------------- */
page({
  route: 'uzsakymas/', title: 'Užsakymas', desc: 'Užpildykite užklausą ir gaukite pasiūlymą.', band: false,
  body: L => `<section class="wrap ph" style="grid-template-columns:1fr;padding-bottom:2.4rem">
  <div>${crumbs(L, [['Pradžia', ''], ['Užsakymas']])}<span class="eyebrow">Užklausos forma</span><h1 class="split">Papasakokite apie <em>savo šventę</em></h1><p class="ph-lead" data-rv>Užpildykite užklausą ir gaukite pasiūlymą. Atsakysime kuo greičiau.</p></div>
</section>
<section class="wrap form-grid">
  <aside class="form-aside" data-rv>
    <div class="clist">
      <a class="cbox" href="tel:+37060058363"><small>Skubiai? Skambinkite</small><b>+370 600 58 363</b></a>
      <div class="cbox"><small>Desertinė</small><b>Rotušės a. 16, Kretinga</b></div>
    </div>
    <img src="${UP}2024/03/IMG_20230722_105428.jpg" alt="" loading="lazy">
  </aside>
  <div>
    <form class="oform" id="oform" novalidate>
      <div><label class="fl" for="f-name">Vardas *</label><input id="f-name" name="vardas" autocomplete="given-name" required><span class="err">Įveskite vardą</span></div>
      <div><label class="fl" for="f-sur">Pavardė</label><input id="f-sur" name="pavarde" autocomplete="family-name"></div>
      <div><label class="fl" for="f-mail">El. paštas *</label><input id="f-mail" name="el_pastas" type="email" autocomplete="email" required><span class="err">Įveskite teisingą el. paštą</span></div>
      <div><label class="fl" for="f-tel">Tel. numeris *</label><input id="f-tel" name="telefonas" type="tel" autocomplete="tel" required><span class="err">Įveskite telefono numerį</span></div>
      <div><label class="fl" for="f-date">Šventės data *</label><input id="f-date" name="data" type="date" required><span class="err">Pasirinkite datą</span></div>
      <div><label class="fl" for="f-time">Laikas</label><input id="f-time" name="laikas" type="time"></div>
      <fieldset class="full"><legend>Pageidaujami desertai</legend><div class="pills">${['Tortai', 'Macarons', 'Individualūs desertai', 'Keksiukai', 'Sausainiai', 'Graikiški desertai', 'Cake pops', 'Kalėdiniai desertai'].map(t => `<label><input type="checkbox" name="desertai" value="${t}"><span>${t}</span></label>`).join('')}</div></fieldset>
      <div><label class="fl" for="f-taste">Skonis (tortui)</label><input id="f-taste" name="skonis" list="tastes"><datalist id="tastes"><option value="Gaivus su raudonų uogų įdaru"><option value="Pistacija avietė"><option value="Medaus su pasiflorų džemu"><option value="Snickers"><option value="Šokoladinis su vyšniomis"><option value="Napoleonas"></datalist></div>
      <div><label class="fl" for="f-guests">Svečių sk. (tortui)</label><input id="f-guests" name="svečiai" type="number" min="1" inputmode="numeric"></div>
      <div><label class="fl" for="f-kg">Torto svoris (tortui)</label><input id="f-kg" name="svoris" placeholder="pvz. 3 kg"></div>
      <fieldset><legend>Ar reikalingas pristatymas?</legend><div class="pills"><label><input type="radio" name="pristatymas" value="Taip"><span>Taip</span></label><label><input type="radio" name="pristatymas" value="Ne" checked><span>Ne</span></label></div></fieldset>
      <div class="full"><label class="fl" for="f-info">Papildoma informacija</label><textarea id="f-info" name="info" placeholder="Dekoras, spalvos, užrašas, alergijos…"></textarea></div>
      <div class="full"><label class="fl" for="f-file">Prisegti paveikslėlį</label><input id="f-file" name="paveikslelis" type="file" accept="image/*" style="padding-top:.9rem"></div>
      <div class="cart-sum" data-cartsum hidden></div>
      <button class="btn btn-fill magnetic" type="submit"><span>Pateikti užklausą ${I.arrow}</span></button>
      <p class="demo-note">Tai dizaino koncepcija: užklausa niekur nesiunčiama. Norėdami užsisakyti, skambinkite +370 600 58 363.</p>
    </form>
    <div class="done" id="odone" role="status" aria-live="polite"><svg viewBox="0 0 72 72" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="36" cy="36" r="33" stroke-opacity=".25"/><path d="M22 37l10 10 19-21"/></svg><h2>Ačiū, <em data-o="name">!</em></h2><p>Jūsų užklausa paruošta. Kadangi tai dizaino koncepcija, ji niekur neišsiųsta — tikrame puslapyje konditerės susisiektų su Jumis ir pateiktų pasiūlymą.</p><a class="btn btn-line" href="${L('')}"><span>Grįžti į pradžią</span></a></div>
  </div>
</section>`
});

/* ---------------- Krepšelis ---------------- */
page({
  route: 'krepselis/', title: 'Krepšelis', desc: 'Jūsų krepšelis.', band: false,
  body: L => `<section class="wrap ph" style="grid-template-columns:1fr;padding-bottom:2rem">
  <div>${crumbs(L, [['Pradžia', ''], ['Krepšelis']])}<span class="eyebrow">Jūsų pasirinkimas</span><h1 class="split">Krepšelis</h1></div>
</section>
<section class="wrap cart" id="cart" data-empty-href="${L('kategorija/desertai/')}" data-order-href="${L('uzsakymas/')}"></section>`
});

/* ---------------- Privatumas ---------------- */
page({
  route: 'privatumas/', title: 'Privatumo politika', desc: 'Kaip ši koncepcinė svetainė elgiasi su duomenimis.', band: false,
  body: L => `<section class="wrap ph" style="grid-template-columns:1fr;padding-bottom:1rem"><div>${crumbs(L, [['Pradžia', ''], ['Privatumo politika']])}<span class="eyebrow">Privatumas</span><h1 class="split">Privatumo <em>politika</em></h1></div></section>
<section class="wrap plain">
  <p>Ši svetainė yra dizaino koncepcija, o ne oficiali Nuognē skanu svetainė. Ji nerenka, nesaugo ir niekam neperduoda Jūsų asmens duomenų.</p>
  <h2>Krepšelis</h2><p>Į krepšelį įdėti produktai saugomi tik Jūsų naršyklėje (localStorage) ir niekur nesiunčiami. Juos galite ištrinti išvalę krepšelį arba naršyklės duomenis.</p>
  <h2>Užklausos forma</h2><p>Formoje įvesti duomenys niekur neišsiunčiami — po pateikimo tik parodomas patvirtinimas šiame puslapyje.</p>
  <h2>Trečiosios šalys</h2><p>Šriftai įkeliami iš Google Fonts, animacijų biblioteka — iš jsDelivr, o nuotraukos — iš nuogneskanu.lt. Šios paslaugos gali matyti Jūsų IP adresą, kaip ir lankantis bet kurioje svetainėje.</p>
  <p>Oficiali Nuognē skanu privatumo politika pateikta jų svetainėje.</p>
</section>`
});

console.log('built ' + built.length + ' pages');
