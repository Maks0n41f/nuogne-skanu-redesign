import * as THREE from 'three';
import { createCake } from './cake-model.js';

const root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const canvas = document.getElementById('gl');
const wrapEl = document.getElementById('gl-wrap');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) { root.classList.add('no-gl'); dispatchEvent(new Event('gl:ready')); throw e; }

const mobile = () => innerWidth < 820;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 100);
const TAN = Math.tan(THREE.MathUtils.degToRad(12));

/* ---------- the cake (realistic entremet model, shared with lab/) ---------- */
const C = createCake(renderer);
const { LAYERS, GLAZE, BOARD_H, TOP, body, glazeMat, glazeCut } = C;
scene.environment = C.environment();
scene.environmentIntensity = 0.85;

/* ---------- lights: soft studio, window from the left ---------- */
const key = new THREE.DirectionalLight(0xfff1e2, 2.2);
key.position.set(-4, 6.5, 5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { near: 1, far: 22, left: -3.2, right: 3.2, top: 3.2, bottom: -3.2 });
key.shadow.radius = 5; key.shadow.bias = -0.0003; key.shadow.normalBias = 0.015;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfeef0, 1.0); rim.position.set(3, 4, -5); scene.add(rim);

/* ---------- scene graph ---------- */
const world = new THREE.Group(); scene.add(world);
const cakeRoot = new THREE.Group(); world.add(cakeRoot);
const spin = new THREE.Group(); cakeRoot.add(spin);
spin.add(C.stand); spin.add(body.g);

// still-life: the cut slice on its own dessert plate (hero only)
const table = new THREE.Group(); cakeRoot.add(table); table.add(C.dessertPlate);
function placeTable() { C.dessertPlate.position.set(mobile() ? .85 : 1.05, -.6, 1.55); }
placeTable(); addEventListener('resize', placeTable);

// ground: shadow catcher + soft contact shadow
const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: .18 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.6; ground.receiveShadow = true; cakeRoot.add(ground);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(50,30,18,.5)'); rg.addColorStop(.4, 'rgba(50,30,18,.16)'); rg.addColorStop(1, 'rgba(50,30,18,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  cs.rotation.x = -Math.PI / 2; cs.position.y = -.598; cakeRoot.add(cs); }

/* ---------- callout (DOM) ---------- */
const callout = document.getElementById('callout');
const pin = document.querySelector('.story-pin');
const ANCHOR_R = [1.04, 1.04, .84, 1.04, .96]; // the berry insert is narrower (it sits inside the mousse)
let calloutStep = -1;
function setCallout(s) {
  if (!callout || s === calloutStep) return; calloutStep = s;
  const L = s < 4 ? LAYERS[s] : GLAZE;
  callout.querySelector('.cl-lbl').innerHTML = `<small>0${s + 1} / 05</small><b>${L.name}</b><span>${L.spec}</span>`;
  callout.classList.remove('pop'); void callout.offsetWidth; callout.classList.add('pop');
}

/* ---------- loop ---------- */
let mxT = 0, myT = 0, mx = 0, my = 0;
addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; mxT = e.clientX / innerWidth - .5; myT = e.clientY / innerHeight - .5; }, { passive: true });
function resize() { const w = innerWidth, h = wrapEl.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const storyEl = document.getElementById('story');
const v3 = new THREE.Vector3();
let t = 0, last = performance.now(), first = true;
const cur = { x: 0, y: 0, dist: 10, look: .3, E: 0, G: 0 };
const acts = [0, 0, 0, 0, 0];

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const vh = innerHeight, sr = storyEl.getBoundingClientRect();
  const visible = sr.bottom > -50;
  wrapEl.style.visibility = visible ? 'visible' : 'hidden';
  if (!visible || document.hidden) return;
  const rm = root.classList.contains('rm'); if (!rm) t += dt;

  const m = mobile(), aspect = camera.aspect;
  const heroP = clamp(scrollY / vh, 0, 1);
  const storyIn = clamp((vh - sr.top) / vh, 0, 1);
  const p = clamp(-sr.top / (sr.height - vh), 0, 1);
  const exit = clamp(1 - sr.bottom / vh, 0, 1);

  // choreography: glaze lifts off -> 4 layer steps -> layers close -> glaze step -> glaze returns
  const G = smooth(.0, .07, p) * (1 - smooth(.86, .97, p));
  const E = smooth(.04, .12, p) * (1 - smooth(.72, .82, p));
  const step = p < .76 ? Math.min(3, Math.floor(p / .19)) : 4;
  for (let i = 0; i < 4; i++) { const c = .095 + i * .19; acts[i] = smooth(c - .1, c - .06, p) * (1 - smooth(c + .06, c + .1, p)); }
  acts[4] = smooth(.78, .82, p) * (1 - smooth(.9, .95, p));
  if (p < .04) acts[0] *= 0;
  const anyAct = Math.max(...acts);
  setCallout(step);

  // camera + placement (computed from screen fractions so it adapts to any width)
  const baseDist = m ? Math.max(12, 1.85 / (TAN * aspect)) : Math.max(9.6, 3.5 / (TAN * aspect));
  const dist = lerp(baseDist, baseDist * (m ? 1.05 : 1.02), storyIn);
  const halfW = TAN * dist * aspect, halfH = TAN * dist;
  const tx = m ? lerp(-.35, 0, storyIn) : halfW * lerp(.28, .12, storyIn);
  const ty = (m ? lerp(.32, .3, storyIn) * halfH : 0) + exit * 3;
  const k = rm ? 1 : 1 - Math.pow(.001, dt);
  const ke = rm ? 1 : 1 - Math.pow(.0005, dt);
  if (first) { cur.x = tx; cur.y = ty; cur.dist = dist; cur.E = E; cur.G = G; first = false; }
  cur.x = lerp(cur.x, tx, k); cur.y = lerp(cur.y, ty, k); cur.dist = lerp(cur.dist, dist, k);
  cur.E = lerp(cur.E, E, ke); cur.G = lerp(cur.G, G, ke);

  // spin: gentle sway that keeps the cut facing us
  mx += (mxT - mx) * .05; my += (myT - my) * .05;
  const ry = .75 + Math.sin(t * .22) * .14 + mx * .3 + heroP * .2 - p * .35;
  spin.rotation.y = ry;
  const toCam = new THREE.Vector3(Math.sin(-ry), 0, Math.cos(-ry));

  // layers
  const gap = .52;
  body.layers.forEach((lg, i) => {
    const a = acts[i] * cur.E;
    lg.position.set(toCam.x * a * .55, LAYERS[i].base + cur.E * gap * i + a * .04, toCam.z * a * .55);
    const op = 1 - .86 * cur.E * anyAct * (1 - acts[i]);
    LAYERS[i].side.opacity = LAYERS[i].cut.opacity = LAYERS[i].top.opacity = op;
    LAYERS[i].side.emissiveIntensity = LAYERS[i].cut.emissiveIntensity = LAYERS[i].top.emissiveIntensity = a * .1;
  });
  const gA = acts[4];
  body.glaze.position.y = BOARD_H + cur.G * .9 + cur.E * gap * 3;
  body.glaze.position.x = toCam.x * gA * .3; body.glaze.position.z = toCam.z * gA * .3;
  glazeMat.opacity = glazeCut.opacity = 1 - .86 * cur.G * (1 - gA) * (cur.E > .05 ? 1 : 0);
  C.setSeparation(cur.E);

  // slice + table pieces only in the hero
  const heroOnly = 1 - smooth(.15, .55, storyIn);
  table.visible = heroOnly > .01 && !m; // on phones the slice would sit on top of the hero text
  table.position.set((1 - heroOnly) * 2.5, 0, (1 - heroOnly) * 1.5);

  // focus: camera looks at the active layer
  let focusY = .3;
  if (anyAct > 0 && cur.E + cur.G > .05) {
    const s = step < 4 ? body.layers[step].position.y + LAYERS[step].h / 2 : body.glaze.position.y + (TOP - BOARD_H) / 2;
    focusY = lerp(.3, s, Math.max(cur.E, step === 4 ? cur.G : 0) * .85);
  }
  cur.look = lerp(cur.look, focusY, k);
  cakeRoot.position.set(cur.x, cur.y - cur.look + .3, 0);
  cakeRoot.rotation.x = my * .05;
  world.rotation.y = mx * .08;
  camera.position.set(0, cur.dist * lerp(.27, .25, storyIn), cur.dist);
  camera.lookAt(0, .25, 0);

  // callout anchor: right-hand edge of the active part
  if (callout) {
    const show = !m && anyAct > .3 && (step < 4 ? cur.E > .5 : cur.G > .2);
    callout.style.opacity = show ? 1 : 0;
    if (show) {
      const right = new THREE.Vector3(Math.cos(ry), 0, Math.sin(ry)); // world +X in spin space
      const tgt = step < 4 ? body.layers[step] : body.glaze;
      const yy = step < 4 ? LAYERS[step].h / 2 : (TOP - BOARD_H) / 2;
      const r = ANCHOR_R[step];
      v3.set(tgt.position.x + right.x * r, tgt.position.y + yy, tgt.position.z + right.z * r);
      spin.localToWorld(v3); v3.project(camera);
      const pr = pin.getBoundingClientRect();
      const sx = (v3.x + 1) / 2 * innerWidth - pr.left, sy = (1 - v3.y) / 2 * vh - pr.top;
      callout.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`;
    }
  }

  wrapEl.style.opacity = (1 - exit).toFixed(3);
  renderer.render(scene, camera);
  if (!window.__glOK) { window.__glOK = true; dispatchEvent(new Event('gl:ready')); }
}
requestAnimationFrame(frame);
