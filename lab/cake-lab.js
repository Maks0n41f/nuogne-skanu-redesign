// Lab harness: renders the cake exactly as the site does (alpha canvas over the page colour, fov 24,
// same lights, same scroll choreography) but driven by sliders instead of scroll.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCake } from '../cake-model.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
const mobile = () => innerWidth < 820;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile() ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, .1, 100);
const TAN = Math.tan(THREE.MathUtils.degToRad(12));

const _t0 = performance.now(); const C = createCake(renderer); window.__buildMs = Math.round(performance.now() - _t0);
const { LAYERS, BOARD_H, TOP, body, glazeMat, glazeCut } = C;
scene.environment = C.environment();
scene.environmentIntensity = .85;

const key = new THREE.DirectionalLight(0xfff1e2, 2.2); key.position.set(-4, 6.5, 5); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { near: 1, far: 22, left: -3.2, right: 3.2, top: 3.2, bottom: -3.2 });
key.shadow.radius = 5; key.shadow.bias = -.0003; key.shadow.normalBias = .015; scene.add(key);
const rim = new THREE.DirectionalLight(0xdfeef0, 1.0); rim.position.set(3, 4, -5); scene.add(rim);

const world = new THREE.Group(); scene.add(world);
const cakeRoot = new THREE.Group(); world.add(cakeRoot);
const spin = new THREE.Group(); cakeRoot.add(spin);
spin.add(C.stand); spin.add(body.g);
const table = new THREE.Group(); cakeRoot.add(table); table.add(C.dessertPlate);
const placeTable = () => C.dessertPlate.position.set(mobile() ? .85 : 1.05, -.6, 1.55); placeTable();

// ground: shadow catcher + contact shadow (transparent, so the page colour shows through)
const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ opacity: .18 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -.6; ground.receiveShadow = true; cakeRoot.add(ground);
{ const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  rg.addColorStop(0, 'rgba(50,30,18,.5)'); rg.addColorStop(.4, 'rgba(50,30,18,.16)'); rg.addColorStop(1, 'rgba(50,30,18,0)'); g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  cs.rotation.x = -Math.PI / 2; cs.position.y = -.598; cakeRoot.add(cs); }

/* ---------- UI ---------- */
const $ = id => document.getElementById(id);
const ui = { story: $('story'), p: $('p'), free: $('free'), spinBox: $('spin') };
const PRESETS = { hero: [0, 0], s1: [1, .095], s2: [1, .285], s3: [1, .475], s4: [1, .665], s5: [1, .86], closed: [1, .0] };
const applyPreset = name => { const [s, p] = PRESETS[name]; ui.story.value = s; ui.p.value = p; ui.free.checked = false; controls.enabled = false; document.querySelectorAll('[data-preset]').forEach(x => x.classList.toggle('on', x.dataset.preset === name)); };
const controls = new OrbitControls(camera, canvas); controls.enabled = false;
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => applyPreset(b.dataset.preset));
window.applyPreset = applyPreset;
// inspection helper: lab.look([camX,camY,camZ],[tx,ty,tz]) in world space
window.lab = { camera, controls, cakeRoot, spin, look(pos, tgt) { ui.free.checked = true; controls.enabled = true; camera.position.set(...pos); controls.target.set(...tgt); controls.update(); } };
const q = new URLSearchParams(location.search); if (PRESETS[q.get('preset')]) applyPreset(q.get('preset'));
ui.free.onchange = () => { controls.enabled = ui.free.checked; if (ui.free.checked) { controls.target.set(cakeRoot.position.x, .2, 0); controls.update(); } };

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); placeTable(); }
addEventListener('resize', resize); resize();

/* ---------- frame: same choreography as the site ---------- */
let t = 0, last = performance.now();
const acts = [0, 0, 0, 0, 0];
let fr = 0, ft = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now; if (ui.spinBox.checked) t += dt;
  const m = mobile(), aspect = camera.aspect;
  const storyIn = +ui.story.value, p = +ui.p.value, heroP = storyIn;
  const inStory = storyIn > .99 ? 1 : 0;

  const G = smooth(0, .07, p) * (1 - smooth(.86, .97, p)) * inStory;
  const E = smooth(.04, .12, p) * (1 - smooth(.72, .82, p)) * inStory;
  const step = p < .76 ? Math.min(3, Math.floor(p / .19)) : 4;
  for (let i = 0; i < 4; i++) { const c = .095 + i * .19; acts[i] = smooth(c - .1, c - .06, p) * (1 - smooth(c + .06, c + .1, p)); }
  acts[4] = smooth(.78, .82, p) * (1 - smooth(.9, .95, p));
  if (p < .04) acts[0] = 0;
  const anyAct = Math.max(...acts) * inStory;

  const baseDist = m ? Math.max(12, 1.85 / (TAN * aspect)) : Math.max(9.6, 3.5 / (TAN * aspect));
  const dist = lerp(baseDist, baseDist * (m ? 1.05 : 1.02), storyIn);
  const halfW = TAN * dist * aspect, halfH = TAN * dist;
  const tx = m ? lerp(-.35, 0, storyIn) : halfW * lerp(.28, .12, storyIn);
  const ty = m ? lerp(.32, .3, storyIn) * halfH : 0;

  const ry = .75 + Math.sin(t * .22) * .14 + heroP * .2 - p * .35;
  spin.rotation.y = ry;
  const toCam = new THREE.Vector3(Math.sin(-ry), 0, Math.cos(-ry));
  const gap = .52;
  body.layers.forEach((lg, i) => {
    const a = acts[i] * E;
    lg.position.set(toCam.x * a * .55, LAYERS[i].base + E * gap * i + a * .04, toCam.z * a * .55);
    const op = 1 - .86 * E * anyAct * (1 - acts[i]);
    LAYERS[i].side.opacity = LAYERS[i].cut.opacity = LAYERS[i].top.opacity = op;
    LAYERS[i].side.emissiveIntensity = LAYERS[i].cut.emissiveIntensity = LAYERS[i].top.emissiveIntensity = a * .1;
  });

  const gA = acts[4];
  body.glaze.position.y = BOARD_H + G * .9 + E * gap * 3;
  body.glaze.position.x = toCam.x * gA * .3; body.glaze.position.z = toCam.z * gA * .3;
  glazeMat.opacity = glazeCut.opacity = 1 - .86 * G * (1 - gA) * (E > .05 ? 1 : 0);
  C.setSeparation(E);

  const heroOnly = 1 - smooth(.15, .55, storyIn);
  table.visible = heroOnly > .01;
  table.position.set((1 - heroOnly) * 2.5, 0, (1 - heroOnly) * 1.5);

  let focusY = .3;
  if (anyAct > 0 && E + G > .05) { const s = step < 4 ? body.layers[step].position.y + LAYERS[step].h / 2 : body.glaze.position.y + (TOP - BOARD_H) / 2; focusY = lerp(.3, s, Math.max(E, step === 4 ? G : 0) * .85); }
  cakeRoot.position.set(tx, ty - focusY + .3, 0);
  if (!controls.enabled) { camera.position.set(0, dist * lerp(.27, .25, storyIn), dist); camera.lookAt(0, .25, 0); } else controls.update();

  renderer.render(scene, camera);
  fr++; if (now - ft > 1000) { $('stat').textContent = fr + ' fps · step ' + (step + 1); fr = 0; ft = now; }
  window.__ready = true;
}
requestAnimationFrame(frame);
