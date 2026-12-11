// Realistic entremet cake model, shared by the lab page and (after approval) the site's cake3d.js.
// Contract kept from cake3d.js: LAYERS[i] {name, spec, h, base, side, cut, top}, GLAZE, body/slice {g, layers, glaze},
// glazeMat, BOARD_H, TOP, R, T, WEDGE.
import * as THREE from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

export function createCake(renderer) {
  /* ---------- utilities ---------- */
  const NZ = new ImprovedNoise();
  const fbm = (x, y, z = 0, o = 4) => { let a = .5, s = 0, f = 1; for (let i = 0; i < o; i++) { s += a * NZ.noise(x * f, y * f, z * f); f *= 2.03; a *= .5; } return s; };
  let seed = 20240503;
  const rng = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const rnd = (a, b) => a + rng() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const V2 = (x, y) => new THREE.Vector2(x, y);
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(4, Math.round(w)); c.height = Math.max(4, Math.round(h)); return c; };
  const ANISO = renderer.capabilities.getMaxAnisotropy();
  const tex = (c, rx = 1, ry = 1, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = ANISO; return t; };
  const lathe = (pts, ps = 0, pl = Math.PI * 2, seg = 220) => new THREE.LatheGeometry(pts, Math.max(10, Math.round(seg * pl / (Math.PI * 2))), ps, pl);
  const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const faceAt = (geo, phi, mat) => { const m = sh(new THREE.Mesh(geo, mat)); m.rotation.y = phi - Math.PI / 2; return m; };
  const capAt = (rIn, rOut, y, ps, pl, mat) => { const g = new THREE.RingGeometry(Math.max(rIn, 1e-4), rOut, Math.max(12, Math.round(160 * pl / 6.283)), 2, ps - Math.PI / 2, pl); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    // planar UVs in world units so every cap shares one texel scale
    const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * .5 + .5, p.getZ(i) * .5 + .5); return sh(new THREE.Mesh(g, mat)); };

  // per-pixel pass over a canvas: fn(x, y, [r,g,b]) -> mutates rgb
  function pixels(c, fn) { const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data, px = [0, 0, 0];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; px[0] = a[i]; px[1] = a[i + 1]; px[2] = a[i + 2]; fn(x, y, px); a[i] = px[0]; a[i + 1] = px[1]; a[i + 2] = px[2]; }
    g.putImageData(d, 0, 0); }
  const mul = (px, k) => { px[0] *= k; px[1] *= k; px[2] *= k; };
  // low-frequency tone variation: noise evaluated on a 1/6-size canvas, upscaled smoothly and blended with "overlay" (16-36x cheaper than per pixel)
  function tone(c, fn, amp) {
    const d = 6, s = cvs(Math.ceil(c.width / d) + 1, Math.ceil(c.height / d) + 1), g = s.getContext('2d'), im = g.createImageData(s.width, s.height);
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) { const v = clamp(128 + fn(x * d, y * d) * 255 * amp, 0, 255), i = (y * s.width + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    const cg = c.getContext('2d'); cg.save(); cg.globalCompositeOperation = 'overlay'; cg.imageSmoothingQuality = 'high'; cg.drawImage(s, 0, 0, s.width * d, s.height * d); cg.restore();
  }

  /* ---------- dimensions ---------- */
  const R = 1.0, T = .028, BOARD_H = .012, WEDGE = .85;
  const INS_R = .8;                  // the berry insert sits inside the mousse, like a real entremet
  const PX = 900;                    // texels per world unit for cut faces

  /* ---------- painters (all sizes in world units, u = texels per unit) ---------- */
  // sponge (biskvitas): open crumb, crust skin at the bottom, slightly denser top
  function paintSponge(c, u, crustBottom = true) {
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#e9c58e'; g.fillRect(0, 0, w, h);
    tone(c, (x, y) => fbm(x / u * 9, y / u * 9, 1.3, 3), .32);
    // crumb pores: dark cavity + lit upper rim
    const n = w * h / (u * u) * 2600;
    for (let i = 0; i < n; i++) {
      const x = rnd(0, w), y = rnd(0, h), r = u * rnd(.0018, .0075) * (rng() < .08 ? 2.2 : 1), e = rnd(.55, 1);
      g.fillStyle = `rgba(122,74,30,${rnd(.28, .6)})`; g.beginPath(); g.ellipse(x, y, r, r * e, rnd(-.4, .4), 0, 7); g.fill();
      g.fillStyle = `rgba(255,236,196,${rnd(.18, .4)})`; g.beginPath(); g.ellipse(x, y - r * e * .55, r * .8, r * e * .35, 0, 0, 7); g.fill();
    }
    // crust skin
    if (crustBottom) { const gr = g.createLinearGradient(0, h, 0, h - u * .03); gr.addColorStop(0, 'rgba(120,64,24,.95)'); gr.addColorStop(.35, 'rgba(150,86,36,.6)'); gr.addColorStop(1, 'rgba(150,86,36,0)'); g.fillStyle = gr; g.fillRect(0, h - u * .03, w, u * .03); }
    const tg = g.createLinearGradient(0, 0, 0, u * .012); tg.addColorStop(0, 'rgba(160,104,52,.45)'); tg.addColorStop(1, 'rgba(160,104,52,0)'); g.fillStyle = tg; g.fillRect(0, 0, w, u * .012);
  }
  // crunchy layer: chocolate-praline binder packed with feuilletine flakes
  function paintCrunch(c, u) {
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#4b2814'; g.fillRect(0, 0, w, h);
    tone(c, (x, y) => fbm(x / u * 14, y / u * 14, 4.1, 3), .6);
    const cols = ['#a8703c', '#c99357', '#e2b57a', '#7a4824', '#2c160a', '#b98149'];
    const n = w * h / (u * u) * 5200;
    for (let i = 0; i < n; i++) {
      const x = rnd(0, w), y = rnd(0, h), s = u * rnd(.002, .009), k = 3 + (rng() * 4 | 0), ang = rnd(-.5, .5);
      g.fillStyle = cols[(rng() * cols.length) | 0]; g.globalAlpha = rnd(.6, 1);
      g.beginPath(); for (let j = 0; j < k; j++) { const a = j / k * 6.283 + rnd(-.35, .35), r = s * rnd(.45, 1.2); const X = x + Math.cos(a + ang) * r * 1.6, Y = y + Math.sin(a + ang) * r * .55; j ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.fill();
    }
    g.globalAlpha = 1;
  }
  // berry gel (confit): deep translucent red, seeds, a few fruit pieces
  function paintGel(g, x0, y0, w, h, u) {
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, '#9c1535'); gr.addColorStop(.5, '#8a0f2d'); gr.addColorStop(1, '#6f0b23');
    g.fillStyle = gr; g.fillRect(x0, y0, w, h);
    g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
    for (let i = 0; i < w * h / (u * u) * 60; i++) { const x = rnd(x0, x0 + w), y = rnd(y0, y0 + h), r = u * rnd(.012, .03);
      const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(190,40,75,${rnd(.25, .5)})`); rg.addColorStop(1, 'rgba(190,40,75,0)'); g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < w * h / (u * u) * 900; i++) { const x = rnd(x0, x0 + w), y = rnd(y0, y0 + h), r = u * rnd(.0022, .0036);
      g.fillStyle = 'rgba(45,6,12,.9)'; g.beginPath(); g.ellipse(x, y, r, r * .62, rnd(0, 3), 0, 7); g.fill();
      g.fillStyle = 'rgba(255,170,180,.45)'; g.fillRect(x - r * .4, y - r * .5, r * .5, r * .35); }
    g.restore();
  }
  // mousse: velvety, faint mottling and fine air pores
  function paintMousse(c, u, x0 = 0) {
    const g = c.getContext('2d'), w = c.width, h = c.height;
    g.fillStyle = '#f2d2c3'; g.fillRect(0, 0, w, h);
    tone(c, (x, y) => fbm(x / u * 5 + x0, y / u * 5, 7.7, 3) * .1 + fbm(x / u * 1.2, y / u * 30, 2.2, 2) * .036, 1);
    const n = w * h / (u * u) * 1500;
    for (let i = 0; i < n; i++) {
      const x = rnd(0, w), y = rnd(0, h), r = u * (rng() < .9 ? rnd(.0012, .0035) : rnd(.004, .008));
      g.fillStyle = `rgba(176,122,108,${rnd(.18, .38)})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      g.fillStyle = `rgba(255,250,246,${rnd(.4, .75)})`; g.beginPath(); g.arc(x - r * .15, y - r * .2, r * .62, 0, 7); g.fill();
    }
  }

  // cut the top `m` texels of a cut-face canvas along a ragged line (alpha), so layers interlock instead of meeting on a ruler-straight seam
  function raggedTop(c, mPx, s, amp = .5) {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), a = d.data;
    for (let x = 0; x < c.width; x++) {
      const v = .5 + fbm(x / c.width * 9 + s, s, 0, 4) * 1.4 * amp + (fbm(x / c.width * 60 + s, s * 2, 0, 2)) * .25;
      const edge = Math.round(mPx * (1 - clamp(v, 0, 1)));
      for (let y = 0; y < edge; y++) a[(y * c.width + x) * 4 + 3] = 0;
    }
    g.putImageData(d, 0, 0);
  }
  // darken towards the bottom (contact shading) and the outer rim (where the glaze wraps)
  function contact(c, bottomPx, rimPx, k = .1) {
    const g = c.getContext('2d');
    if (bottomPx) { const gr = g.createLinearGradient(0, c.height, 0, c.height - bottomPx); gr.addColorStop(0, `rgba(60,30,20,${k})`); gr.addColorStop(1, 'rgba(60,30,20,0)'); g.fillStyle = gr; g.fillRect(0, c.height - bottomPx, c.width, bottomPx); }
    if (rimPx) { const gr = g.createLinearGradient(c.width, 0, c.width - rimPx, 0); gr.addColorStop(0, `rgba(60,30,20,${k})`); gr.addColorStop(1, 'rgba(60,30,20,0)'); g.fillStyle = gr; g.fillRect(c.width - rimPx, 0, rimPx, c.height); }
  }
  const LIP = .012; // how far sponge/crunch cut faces reach into the layer above

  /* ---------- layer table (heights match the site's story) ---------- */
  const LAYERS = [
    { name: 'Biskvitas', spec: 'Purus, kepamas atskirai', h: .24 },
    { name: 'Traškus sluoksnis', spec: 'Tekstūros kontrastas', h: .08 },
    { name: 'Uogų įdaras', spec: 'Vaisių ar uogų įdaras', h: .13 },
    { name: 'Putėsiai', spec: 'Lengvi, užšaldomi atskirai', h: .44 },
  ];
  const GLAZE = { name: 'Glazūra ir puošyba', spec: 'Blizgi glazūra arba veliūras' };
  let acc = BOARD_H; LAYERS.forEach(L => { L.base = acc; acc += L.h; });
  const TOP = acc;
  const INS = LAYERS[2], MOU = LAYERS[3], ISP = .032; // insert sponge thickness inside the insert layer

  /* ---------- materials ---------- */
  const physical = (o) => { const m = new THREE.MeshPhysicalMaterial(Object.assign({ transparent: true, emissive: new THREE.Color(0xffc9a8), emissiveIntensity: 0 }, o)); return m; };
  const bumpOf = (c, rx, ry) => tex(c, rx, ry, false);

  // 0 sponge
  { const L = LAYERS[0], cut = cvs(R * PX, (L.h + LIP) * PX); paintSponge(cut, PX); raggedTop(cut, LIP * PX * 1.9, 3.1); contact(cut, 0, 30, .12);
    const side = cvs(600, L.h * 600); paintSponge(side, 600); { const sg = side.getContext('2d'); sg.fillStyle = 'rgba(150,88,36,.55)'; sg.fillRect(0, 0, side.width, side.height); }
    const top = cvs(400, 400); paintSponge(top, 400, false);
    L.cut = physical({ map: tex(cut), bumpMap: bumpOf(cut), bumpScale: 2.2, roughness: .92, side: THREE.DoubleSide, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    L.side = physical({ map: tex(side, 6, 1), bumpMap: bumpOf(side, 6, 1), bumpScale: 2.2, roughness: .92 });
    L.top = physical({ map: tex(top, 2, 2), bumpMap: bumpOf(top, 2, 2), bumpScale: 2.2, roughness: .92 }); }
  // 1 crunch
  { const L = LAYERS[1], cut = cvs(R * PX, (L.h + LIP) * PX); paintCrunch(cut, PX); raggedTop(cut, LIP * PX * 1.9, 8.7, .8);
    const side = cvs(600, L.h * 600); paintCrunch(side, 600);
    const top = cvs(400, 400); paintCrunch(top, 400);
    L.cut = physical({ map: tex(cut), bumpMap: bumpOf(cut), bumpScale: 3, roughness: .62, side: THREE.DoubleSide, alphaTest: .5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    L.side = physical({ map: tex(side, 6, 1), bumpMap: bumpOf(side, 6, 1), bumpScale: 3, roughness: .62 });
    L.top = physical({ map: tex(top, 2, 2), bumpMap: bumpOf(top, 2, 2), bumpScale: 3, roughness: .62 }); }
  // 2 insert: thin sponge disc + berry gel, radius INS_R
  { const L = INS, cw = INS_R * PX, ch = L.h * PX, cut = cvs(cw, ch), g = cut.getContext('2d');
    const sp = cvs(cw, ISP * PX); paintSponge(sp, PX, false); g.drawImage(sp, 0, ch - sp.height);
    paintGel(g, 0, 0, cw, ch - sp.height + 1, PX);
    // soft seam where the gel meets the sponge (gel soaks in a little)
    const sg = g.createLinearGradient(0, ch - sp.height - 3, 0, ch - sp.height + 8); sg.addColorStop(0, 'rgba(120,14,40,0)'); sg.addColorStop(.4, 'rgba(120,14,40,.55)'); sg.addColorStop(1, 'rgba(120,14,40,0)'); g.fillStyle = sg; g.fillRect(0, ch - sp.height - 3, cw, 11);
    const side = cvs(600, L.h * 600), sgc = side.getContext('2d'); const sp2 = cvs(600, ISP * 600); paintSponge(sp2, 600, false); sgc.drawImage(sp2, 0, side.height - sp2.height); paintGel(sgc, 0, 0, 600, side.height - sp2.height + 1, 600);
    const top = cvs(512, 512); paintGel(top.getContext('2d'), 0, 0, 512, 512, 256);
    L.cut = physical({ map: tex(cut), bumpMap: bumpOf(cut), bumpScale: .5, roughness: .24, clearcoat: .6, clearcoatRoughness: .2, side: THREE.DoubleSide });
    L.side = physical({ map: tex(side, 5, 1), roughness: .2, clearcoat: .7, clearcoatRoughness: .15 });
    L.top = physical({ map: tex(top, 2, 2), bumpMap: bumpOf(top, 2, 2), bumpScale: .6, roughness: .34, clearcoat: .5, clearcoatRoughness: .38 }); }
  // 3 mousse (its skirt wraps the insert)
  { const L = MOU, H = L.h + INS.h, cut = cvs(R * PX, H * PX); paintMousse(cut, PX); contact(cut, 40, 26, .1);
    const side = cvs(600, H * 600); paintMousse(side, 600);
    const top = cvs(400, 400); paintMousse(top, 400);
    const sheen = { sheen: .35, sheenColor: new THREE.Color(0xffffff), sheenRoughness: .5 };
    L.cut = physical(Object.assign({ map: tex(cut), bumpMap: bumpOf(cut), bumpScale: .9, roughness: .62, side: THREE.DoubleSide }, sheen));
    L.side = physical(Object.assign({ map: tex(side, 6, 1), roughness: .4 }, sheen));
    L.top = physical(Object.assign({ map: tex(top, 2, 2), roughness: .4 }, sheen)); }

  // mirror glaze: very dark chocolate, gentle large-scale ripples
  const rip = cvs(256, 256); { pixels(rip, (x, y, px) => { const v = 128 + fbm(Math.cos(x / 256 * 6.283) * 1.2, Math.sin(x / 256 * 6.283) * 1.2 + y / 256 * 2.5, 3.3, 3) * 120; px[0] = px[1] = px[2] = v; }); }
  const glazeMat = new THREE.MeshPhysicalMaterial({ color: 0x1f0b05, roughness: .07, clearcoat: 1, clearcoatRoughness: .03, specularIntensity: 1, bumpMap: tex(rip, 3, 1, false), bumpScale: .25, transparent: true, side: THREE.DoubleSide });
  const glazeCut = new THREE.MeshPhysicalMaterial({ color: 0x1d0a05, roughness: .3, clearcoat: .5, transparent: true, side: THREE.DoubleSide });

  const porcelain = new THREE.MeshPhysicalMaterial({ color: 0xf5f1ea, roughness: .22, clearcoat: .7, clearcoatRoughness: .1 });
  const goldBoard = new THREE.MeshStandardMaterial({ color: 0xd4a85c, metalness: 1, roughness: .26 });

  /* ---------- geometry ---------- */
  // straight-wall slab: outer wall (and optional inner wall), soft bevels; returns side profile, cut profile
  function wallProfile(r, y0, y1, b) {
    const p = [];
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI / 2; p.push(V2(r - b + Math.cos(a) * b, y0 + b + Math.sin(a) * b)); }
    for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(V2(r - b + Math.cos(a) * b, y1 - b + Math.sin(a) * b)); }
    return p;
  }
  function cutShape(rIn, rOut, y0, y1) { const s = new THREE.Shape(); s.moveTo(rIn, y0); s.lineTo(rOut, y0); s.lineTo(rOut, y1); s.lineTo(rIn, y1); s.closePath(); return s; }
  function uvByPos(g, x0, x1, y0, y1) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / (x1 - x0), (p.getY(i) - y0) / (y1 - y0)); return g; }

  const lips = [];
  // lathe UVs follow point index; remap v to height so side textures keep their real proportions
  const vByY = (geo, y0, y1) => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - y0) / (y1 - y0)); return geo; };
  function buildPiece(ps, pl) {
    const g = new THREE.Group(), layers = [];
    const RL = R - .003;
    LAYERS.forEach((L, i) => {
      const lg = new THREE.Group(); lg.position.y = L.base; g.add(lg); layers.push(lg);
      if (i < 2) { // full discs
        lg.add(sh(new THREE.Mesh(vByY(lathe(wallProfile(RL, 0, L.h, .006), ps, pl), 0, L.h), L.side)));
        lg.add(capAt(0, RL - .006, L.h, ps, pl, L.top));
        // main face uses the lower part of the texture; the ragged lip (upper part) is a separate strip hidden when layers separate
        const cg = uvByPos(new THREE.ShapeGeometry(cutShape(0, RL, 0, L.h)), 0, RL, 0, L.h + LIP);
        lg.add(faceAt(cg, ps, L.cut)); lg.add(faceAt(cg, ps + pl, L.cut));
        const lgeo = uvByPos(new THREE.ShapeGeometry(cutShape(0, RL, L.h - .001, L.h + LIP)), 0, RL, 0, L.h + LIP);
        [ps, ps + pl].forEach(phi => { const m = faceAt(lgeo, phi, L.cut); m.castShadow = false; lg.add(m); lips.push(m); });
      } else if (i === 2) { // insert: smaller disc with rounded gel shoulder
        const prof = [V2(INS_R, 0), V2(INS_R, ISP)]; const rr = .035;
        for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI / 2; prof.push(V2(INS_R - rr + Math.cos(a) * rr, L.h - rr + Math.sin(a) * rr)); }
        lg.add(sh(new THREE.Mesh(vByY(lathe(prof, ps, pl), 0, L.h), L.side)));
        lg.add(capAt(0, INS_R - rr, L.h, ps, pl, L.top));
        const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(INS_R, 0); prof.slice(1).forEach(v => s.lineTo(v.x, v.y)); s.lineTo(0, L.h); s.closePath();
        const cg = uvByPos(new THREE.ShapeGeometry(s, 8), 0, INS_R, 0, L.h);
        lg.add(faceAt(cg, ps, L.cut)); lg.add(faceAt(cg, ps + pl, L.cut));
      } else { // mousse: slab + skirt hanging down around the insert
        const H0 = -INS.h, gapR = INS_R + .004;
        const outer = wallProfile(RL, H0, L.h, .006);
        lg.add(sh(new THREE.Mesh(vByY(lathe(outer, ps, pl), H0, L.h), L.side)));
        // inner wall of the skirt (faces the insert) + underside of skirt
        const inner = [V2(gapR, 0), V2(gapR, H0 + .002), V2(RL - .01, H0)];
        lg.add(sh(new THREE.Mesh(vByY(lathe(inner, ps, pl), H0, L.h), L.side)));
        lg.add(capAt(0, RL - .006, L.h, ps, pl, L.top));
        const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(gapR, 0); s.lineTo(gapR, H0); s.lineTo(RL, H0); s.lineTo(RL, L.h); s.lineTo(0, L.h); s.closePath();
        const cg = uvByPos(new THREE.ShapeGeometry(s), 0, RL, H0, L.h);
        lg.add(faceAt(cg, ps, L.cut)); lg.add(faceAt(cg, ps + pl, L.cut));
      }
    });
    // glaze shell with a small pooled foot and a soft rounded top edge
    const H = TOP - BOARD_H, rr = .05, FOOT = .016;
    const pts = [V2(0, H), V2(R, H), V2(R, 0), V2(R + T + FOOT, 0), V2(R + T + FOOT * .55, .004), V2(R + T + FOOT * .18, .012), V2(R + T + .002, .026)];
    for (let y = .05; y < H + T - rr; y += .035) pts.push(V2(R + T, y));
    for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push(V2(R + T - rr + Math.cos(a) * rr, H + T - rr + Math.sin(a) * rr)); }
    for (let r = R + T - rr - .08; r > .05; r -= .08) pts.push(V2(r, H + T));
    pts.push(V2(0, H + T));
    const glaze = new THREE.Group(); glaze.position.y = BOARD_H;
    const shellGeo = lathe(pts, ps, pl, 320);
    { // hand-poured imperfection: tiny waviness on the wall and a slight dome on top, fading out at the cut
      const p = shellGeo.attributes.position, ad = (a, b) => { let d = Math.abs(a - b) % 6.283; return d > Math.PI ? 6.283 - d : d; };
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < R + .001) continue;
        const ang = Math.atan2(x, z), fade = pl > 6 ? 1 : smooth(0, .18, Math.min(ad(ang, ps), ad(ang, ps + pl)));
        const k = 1 + fbm(Math.cos(ang) * 2.4, y * 4, Math.sin(ang) * 2.4, 3) * .006 * fade / r; p.setX(i, x * k); p.setZ(i, z * k); }
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > H + T - .001) { const r = Math.hypot(p.getX(i), p.getZ(i)); p.setY(i, y + .004 * (1 - Math.min(1, r * r))); } }
      shellGeo.computeVertexNormals(); }
    glaze.add(sh(new THREE.Mesh(shellGeo, glazeMat)));
    const shape = new THREE.Shape(); shape.moveTo(R, 0); pts.slice(3).forEach(v => shape.lineTo(v.x, v.y)); shape.lineTo(0, H); shape.lineTo(R, H); shape.closePath();
    const sg = new THREE.ShapeGeometry(shape, 8);
    glaze.add(faceAt(sg, ps, glazeCut)); glaze.add(faceAt(sg, ps + pl, glazeCut));
    g.add(glaze);
    return { g, layers, glaze };
  }

  /* ---------- stand + board (top of stand at y = 0) ---------- */
  const stand = new THREE.Group();
  { const pts = [[0, -.6], [.44, -.6], [.47, -.592], [.465, -.578], [.4, -.56], [.27, -.52], [.18, -.44], [.15, -.3], [.15, -.17], [.18, -.1], [.26, -.068], [.4, -.05], [1.25, -.035], [1.44, -.03], [1.485, -.018], [1.49, -.006], [1.478, .002], [1.44, 0], [0, 0]].map(([x, y]) => V2(x, y));
    stand.add(sh(new THREE.Mesh(lathe(pts), porcelain)));
    stand.add(sh(new THREE.Mesh(lathe([V2(0, 0), V2(1.085, 0), V2(1.092, .004), V2(1.092, BOARD_H - .003), V2(1.085, BOARD_H), V2(0, BOARD_H)]), goldBoard))); }

  const body = buildPiece(WEDGE / 2, Math.PI * 2 - WEDGE);
  const slice = buildPiece(-WEDGE / 2, WEDGE);

  /* ---------- decoration ---------- */
  const polar = (phi, r) => [Math.sin(phi) * r, Math.cos(phi) * r];
  const topY = r => .004 * (1 - Math.min(1, r * r));
  const raspMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .34, clearcoat: .45, clearcoatRoughness: .25, sheen: .5, sheenColor: new THREE.Color(0xff9fb0), sheenRoughness: .4 });
  function raspberries(list, parent) {
    const N = 80, geo = new THREE.SphereGeometry(1, 14, 10);
    const inst = new THREE.InstancedMesh(geo, raspMat, list.length * N); inst.castShadow = true; inst.receiveShadow = true;
    const M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), c = new THREE.Color(); let k = 0;
    list.forEach(({ pos, rot, s }) => {
      M.compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(s, s, s));
      for (let j = 0; j < N; j++) {
        const yv = 1 - (j + .5) / N * 1.78, rr = Math.sqrt(Math.max(0, 1 - yv * yv)), th = j * 2.39996 + rnd(-.08, .08);
        n.set(Math.cos(th) * rr, yv, Math.sin(th) * rr).normalize(); q.setFromUnitVectors(up, n);
        const ds = rnd(.021, .027);
        L.compose(new THREE.Vector3(n.x * .078, .095 + n.y * .095, n.z * .078), q, new THREE.Vector3(ds, ds * 1.15, ds));
        inst.setMatrixAt(k, new THREE.Matrix4().multiplyMatrices(M, L));
        inst.setColorAt(k, c.setHSL(rnd(.962, .985), rnd(.7, .85), rnd(.17, .25))); k++;
      }
    });
    parent.add(inst);
  }
  const blueMat = new THREE.MeshPhysicalMaterial({ color: 0x252b48, roughness: .55, sheen: 1, sheenColor: new THREE.Color(0xa9b6df), sheenRoughness: .65 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x15172a, roughness: .9 });
  function blueberry(pos) {
    const b = new THREE.Group(); b.position.copy(pos); b.rotation.set(rnd(-.5, .5), rnd(0, 6), rnd(-.5, .5));
    const s = sh(new THREE.Mesh(new THREE.SphereGeometry(.05, 32, 20), blueMat)); s.scale.y = .86; b.add(s);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.012, .0045, 8, 16), crownMat); ring.rotation.x = Math.PI / 2; ring.position.y = .042; b.add(ring);
    for (let i = 0; i < 5; i++) { const cn = new THREE.Mesh(new THREE.ConeGeometry(.0045, .012, 5), crownMat); const a = i / 5 * 6.283; cn.position.set(Math.cos(a) * .013, .045, Math.sin(a) * .013); cn.rotation.set(Math.sin(a) * .9, 0, -Math.cos(a) * .9); b.add(cn); }
    return b;
  }
  const goldLeafMat = new THREE.MeshStandardMaterial({ color: 0xebc066, metalness: 1, roughness: .22, side: THREE.DoubleSide });
  function leaf(pos, s) {
    const g = new THREE.CircleGeometry(1, 30), p = g.attributes.position;
    for (let i = 1; i < p.count; i++) { const k = rnd(.55, 1.05); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); p.setZ(i, rnd(-.12, .12)); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, goldLeafMat); m.position.copy(pos); m.scale.setScalar(s); m.rotation.set(rnd(-1.4, -1.1), rnd(0, 6), rnd(-.4, .4)); return m;
  }
  const chocMat = new THREE.MeshPhysicalMaterial({ color: 0x2b150c, roughness: .3, clearcoat: .4, clearcoatRoughness: .25 });
  function shard(pos, ry, tilt) {
    const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.12, .01); s.lineTo(.085, .09); s.lineTo(.03, .19); s.lineTo(-.01, .07); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2 });
    const m = sh(new THREE.Mesh(g, chocMat)); m.position.copy(pos); m.rotation.set(tilt, ry, rnd(-.1, .1)); return m;
  }
  const mintMat = new THREE.MeshPhysicalMaterial({ color: 0x3b7834, roughness: .42, sheen: .4, sheenColor: new THREE.Color(0x9fd890), side: THREE.DoubleSide });
  function mint(pos, ry) {
    const s = new THREE.Shape(), pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, w = Math.sin(t * Math.PI) * .05 * (1 + (i % 2 ? .12 : 0)); pts.push([w, t * .16]); }
    s.moveTo(0, 0); pts.forEach(([x, y]) => s.lineTo(x, y)); for (let i = pts.length - 1; i >= 0; i--) s.lineTo(-pts[i][0], pts[i][1]);
    const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, x * x * 9 - Math.abs(x) * .05 + Math.sin(y * 18) * .003); }
    g.computeVertexNormals(); const m = sh(new THREE.Mesh(g, mintMat)); m.position.copy(pos); m.rotation.set(-1.2, ry, rnd(-.3, .3)); return m;
  }

  const H = TOP - BOARD_H;
  const decor = new THREE.Group(); decor.position.y = H + T; body.glaze.add(decor);
  { // a loose crescent on the back half, away from the cut
    const berries = [];
    [[2.25, .78, 0], [2.62, .82, 0], [2.98, .76, 0], [3.32, .83, 0], [3.68, .77, 0], [4.02, .8, 0], [2.8, .58, 1], [3.48, .6, 0]].forEach(([phi, r, lie]) => {
      const [x, z] = polar(phi, r); berries.push({ pos: new THREE.Vector3(x, topY(r) - .004 + (lie ? .055 : 0), z), rot: new THREE.Euler(lie ? 1.35 : rnd(-.22, .22), rnd(0, 6), rnd(-.2, .2)), s: rnd(.9, 1.06) }); });
    raspberries(berries, decor);
    [[2.45, .64], [2.8, .7], [3.15, .64], [3.85, .66], [2.1, .62], [3.05, .9], [4.2, .66]].forEach(([phi, r]) => { const [x, z] = polar(phi, r); decor.add(blueberry(new THREE.Vector3(x, topY(r) + .043, z))); });
    [[2.55, .9, .04], [3.1, .62, .03], [3.5, .9, .036], [3.9, .88, .028], [2.25, .86, .026]].forEach(([phi, r, s]) => { const [x, z] = polar(phi, r); decor.add(leaf(new THREE.Vector3(x, topY(r) + .006 + rnd(0, .01), z), s)); });
    { const [x, z] = polar(2.95, .6); decor.add(shard(new THREE.Vector3(x, topY(.6), z), 2.3, -.3)); }
    { const [x, z] = polar(3.55, .62); decor.add(shard(new THREE.Vector3(x, topY(.62), z), 3.7, -.2)); }
    { const [x, z] = polar(3.2, .78); decor.add(mint(new THREE.Vector3(x, topY(.78) + .07, z), 2.8)); }
    { const [x, z] = polar(2.4, .68); decor.add(mint(new THREE.Vector3(x, topY(.68) + .06, z), 1.4)); }
  }
  { // slice decor: one berry and a fleck of gold
    const sd = new THREE.Group(); sd.position.y = H + T; slice.glaze.add(sd);
    const [x, z] = polar(0, .74); raspberries([{ pos: new THREE.Vector3(x, -.004, z), rot: new THREE.Euler(.1, 1, 0), s: 1 }], sd);
    sd.add(leaf(new THREE.Vector3(.04, .01, .5), .03));
  }

  /* ---------- dessert plate holding the slice, cut face toward the viewer ---------- */
  const dessertPlate = new THREE.Group();
  { const pts = [[0, 0], [.48, 0], [.52, .006], [.54, .02], [.58, .03], [.8, .068], [.86, .084], [.872, .094], [.866, .1], [.84, .097], [.6, .05], [.53, .042], [0, .042]].map(([x, y]) => V2(x, y));
    dessertPlate.add(sh(new THREE.Mesh(lathe(pts), porcelain)));
    const S = .82, ry = Math.PI / 2 + WEDGE / 2 - .25; slice.g.scale.setScalar(S); slice.g.rotation.y = ry;
    slice.g.position.set(-Math.sin(ry) * .62 * S, .042 - BOARD_H * S, -Math.cos(ry) * .62 * S);
    dessertPlate.add(slice.g);
    const crumbMat = [new THREE.MeshStandardMaterial({ color: 0xd9ad72, roughness: .9 }), new THREE.MeshPhysicalMaterial({ color: 0x1f0b05, roughness: .1, clearcoat: 1 }), new THREE.MeshStandardMaterial({ color: 0xf1d6ca, roughness: .7 })];
    for (let i = 0; i < 12; i++) { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) * rnd(.6, 1.3), p.getY(j) * rnd(.4, .9), p.getZ(j) * rnd(.6, 1.3)); g.computeVertexNormals();
      const m = sh(new THREE.Mesh(g, crumbMat[i % 3])); const a = rnd(0, 6.28), r = rnd(.45, .7); m.position.set(Math.cos(a) * r, .048, Math.sin(a) * r); m.scale.setScalar(rnd(.006, .014)); m.rotation.set(rnd(0, 3), rnd(0, 3), 0); dessertPlate.add(m); }
  }

  /* ---------- studio environment (softboxes give the glaze believable reflections) ---------- */
  function environment() {
    const env = new THREE.Scene(); env.background = new THREE.Color(0x40372f);
    const box = (w, h, k, col, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, .5, 0); env.add(m); };
    box(3.2, 5, 6, 0xfff3e6, [-4.5, 5, 3.5]);
    box(6, 6, 2, 0xffffff, [0, 8, 0]);
    box(.9, 5, 3.2, 0xf2f6ff, [5.5, 3, 1]);
    box(7, 1.2, 3.5, 0xffffff, [0, 3.5, -6]);
    box(9, 2.5, 1.2, 0xf6ece0, [0, .6, 7]);
    box(.7, 4, 5, 0xfff6ec, [-2.6, 1.6, 5.2]);   // tall strip in front-left: the crisp vertical highlight a mirror glaze shows in photos
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xeadccb).multiplyScalar(.8) })); fl.rotation.x = -Math.PI / 2; fl.position.y = -1.5; env.add(fl);
    const pm = new THREE.PMREMGenerator(renderer); const t = pm.fromScene(env, .012).texture; pm.dispose(); return t;
  }

  // hide the ragged lips once the layers are pulled apart (they only make sense where layers touch)
  // while separated, only the highlighted layer casts shadows (faded layers would throw hard wedges onto it)
  // per frame: lips only while layers touch; a part casts shadows only while it is mostly opaque (faded parts would throw hard wedges)
  const setSeparation = (e) => {
    const together = e < .02; lips.forEach(m => m.visible = together);
    LAYERS.forEach((L, i) => { const c = L.cut.opacity > .5; body.layers[i].traverse(o => { if (o.isMesh && !lips.includes(o)) o.castShadow = c; }); });
    const gc = glazeMat.opacity > .5; body.glaze.children.forEach(o => { if (o.isMesh) o.castShadow = gc; });
  };  return { setSeparation, LAYERS, GLAZE, BOARD_H, TOP, R, T, WEDGE, glazeMat, glazeCut, body, slice, stand, dessertPlate, environment, smooth };
}
