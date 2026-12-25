// Bild im GoldSrc-Stil: zwei Scissor-Ansichten direkt auf die Leinwand. Keine Schatten, keine Nachbearbeitung, keine Zwischenziele.
// API (ctx.render):
//   frame(ctx, dt)                    ein Bild zeichnen            stats {calls, tris, ms, views:[{calls,tris}]} des letzten Bildes
//   setSplit('v'|'h'|'one', camera?)  'one' = Zwischensequenz über das ganze Bild; ohne Kamera die von Tārā
//   setSky(sky)                       sky:{sun, sunColor, sunIntensity, ambient, top, horizon, ground, fog, fogNear, fogFar, stars, clouds, mountains, map}
//                                     map (oder name) = Name für assets/sky/<map>_{px,nx,py,ny,pz,nz}.webp; fehlt er, wird ein Himmel gemalt
//   setMood({light, fog, fogNear, fogFar, sky}, sek)   weich überblenden; light = Helligkeit gesamt (1 normal); sky = Himmelhelligkeit; null = Level-Standard
//   fade(ziel, sek, farbe?) -> Promise                 Abblende 1 = zu, 0 = offen
//   shake(staerke, sek)
//   addLight({pos,color,intensity,distance,flicker,follow}) / removeLight(l)    bewegtes Licht; nur die 2 wichtigsten leuchten wirklich.
//                                     Feste Lampen gehören in level.lights (vorab berechnet, kosten nichts).
//   setResolution('auto'|50|75|100)   setFps(30|60)    settings {res, fps, hell}
//   setBrightness(0.6..1.8)           Helligkeitsregler, 1 = normal; wirkt sofort, ohne zusätzlichen Durchgang, wird gespeichert
//   setFullscreen(b?) -> Promise<bool> Vollbild an/aus/umschalten; braucht einen Klick oder Tastendruck (Gamepad allein reicht Browsern nicht)
//   fullscreen (bool), canFullscreen (bool), Ereignis 'vollbild' (bool)
//                                     Die 3D-Auflösung gilt nur für die Leinwand; Schrift (HTML) bleibt immer in voller Schärfe.
//   VIEW_LAYER(idx): Ebene, die nur Ansicht idx sieht
import * as THREE from 'three';
import { SKY, skyOf, lin } from './bake.js';
import { sun, dyn, gain } from './materials.js';

export const VIEW_LAYER = idx => idx + 1;
const STORE = 'zv-bild', MAXH = 1080, LIGHTS = 2;

// ---------------------------------------------------------------- gemalter Würfelhimmel (6 x 128 px)
function h2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function n2(x, y) { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = h2(i, j), q = h2(i + 1, j), r = h2(i, j + 1), s = h2(i + 1, j + 1); return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b; }
const fb = (x, y, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * n2(x, y); x = x * 2.03 + 5.1; y = y * 2.03 + 1.7; a *= .5; } return s; };
function paintSky(S) {
  const N = 128, hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255], top = hex(S.top), hor = hex(S.horizon), sc = hex(S.sunColor), fog = hex(S.fog), sd = new THREE.Vector3().fromArray(S.sun).normalize();
  const F = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
  const ridge = (a, l) => { const p = [Math.cos(a), Math.sin(a)]; let s = 0, k = .5, f = 2 + l * 1.4; for (let i = 0; i < 5; i++) { s += k * (1 - Math.abs(n2(p[0] * f + 20 + l * 9, p[1] * f + 40) * 2 - 1)); f *= 2.1; k *= .5; } return (s * .55 - .2) * (1 - l * .28); };
  return F.map(fn => {
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const q = fn((x + .5) / N * 2 - 1, (y + .5) / N * 2 - 1), l = Math.hypot(...q), d = [-q[0] / l, q[1] / l, q[2] / l], up = Math.max(0, d[1]), k = 1 - Math.exp(-up * 3), s = Math.max(0, d[0] * sd.x + d[1] * sd.y + d[2] * sd.z);
      let o = hor.map((v, i) => v + (top[i] - v) * k);
      if (S.stars) { const e = h2(Math.floor(d[0] * 90) + Math.floor(d[1] * 90) * 57, Math.floor(d[2] * 90)); if (e > .975) o = o.map(v => v + S.stars * (e - .975) * 40 * 200 * h2(e * 99, 3)); const mw = Math.exp(-(((d[0] * .5 + d[1] * .4 - d[2] * .6) * 3) ** 2)); o = o.map((v, i) => v + S.stars * mw * fb(d[0] * 6 + 9, d[1] * 6 + d[2] * 6) * [26, 28, 52][i]); }
      if (S.clouds && d[1] > .01) { const u = d[0] / (d[1] + .18), v = d[2] / (d[1] + .18), m = Math.min(1, Math.max(0, (fb(u * 1.3 + 7, v * 2.4 + 3, 5) - .62 + S.clouds * .3) * 4)) * Math.min(1, d[1] * 9); o = o.map((w, i) => w + ((hor[i] * .5 + 128) - w) * m * .8); }
      if (S.sunIntensity > 0 && !S.stars) o = o.map((v, i) => v + sc[i] * (s ** 8 * .16 + s ** 60 * .35 + (s > .9988 ? 1 : 0)));
      if (S.mountains) { const a = Math.atan2(d[2], d[0]), e = d[1] / Math.max(1e-3, Math.hypot(d[0], d[2])); for (const L of [1, 0]) { const H = ridge(a, L) * S.mountains; if (e < H) { const r = fb(a * 9 + L * 5, e * 14, 4), side = n2(a * 26 + e * 22, e * 9 + L), snow = e > H * (.3 + r * .7) ? 1 : 0, b = (snow ? 205 : 88) * (.55 + side * .5), t = Math.min(1, .3 + L * .25 + Math.exp(-Math.max(e, 0) * 16) * .7); o = [b * .95, b, b * 1.1].map((v, i) => v + (fog[i] - v) * t); } } }
      if (d[1] < 0) { const t = Math.min(1, -d[1] * 10); o = o.map((v, i) => v + (fog[i] - v) * t); }
      const j = (y * N + x) * 4; for (let i = 0; i < 3; i++) im.data[j + i] = Math.round(o[i] / 6 + (((x ^ y) & 1) - .5) * .6) * 6; im.data[j + 3] = 255;
    }
    g.putImageData(im, 0, 0); return c;
  });
}

export class Render {
  constructor(ctx, canvas) {
    this.ctx = ctx; this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
    r.autoClear = false; r.info.autoReset = false; r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = false; r.setPixelRatio(1);
    const scene = this.scene = new THREE.Scene(); scene.fog = new THREE.Fog(0xc4cede, 20, 140); scene.matrixWorldAutoUpdate = false;
    this.fallbackCam = new THREE.PerspectiveCamera(65, 1, .1, 200); this.fallbackCam.position.set(6, 5, 12); this.fallbackCam.lookAt(0, 1, 0);
    this.ambient = new THREE.AmbientLight(0xffffff, 1.6); scene.add(this.ambient);      // nur für Materialien, die nicht aus materials.js kommen
    this.mode = 'v'; this.oneCam = null; this.stats = { calls: 0, tris: 0, ms: 0, views: [] };
    this.lights = []; this.real = Array.from({ length: LIGHTS }, () => ({ src: null }));
    let s = {}; try { s = JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { /* privat */ }
    const q = { niedrig: 50, low: 50, mittel: 75, mid: 75, hoch: 100, high: 100 }[ctx.q?.get('q')] ?? ctx.q?.get('res');
    this.settings = { res: q ? +q : s.res ?? 'auto', fps: +(ctx.q?.get('fps') ?? s.fps ?? 60), hell: +(ctx.q?.get('hell') ?? s.hell ?? 1) || 1 }; gain.value = this.settings.hell;
    document.addEventListener('fullscreenchange', () => { if (!this.fullscreen) navigator.keyboard?.unlock?.(); ctx.bus?.emit('vollbild', this.fullscreen); }); this.auto = 1; this._slow = 0; this._fast = 0;
    this.shakeT = 0; this.shakeA = 0; this.shakeD = 1; this.fadeV = 0; this.sky = { ...SKY };
    this.black = document.createElement('div'); this.black.style.cssText = 'position:fixed;inset:0;pointer-events:none;opacity:0;background:#000;z-index:5'; canvas.after(this.black);
    addEventListener('resize', () => this._resize()); this._resize();
  }
  _resize() {
    const k = this.settings.res === 'auto' ? this.auto : this.settings.res / 100, w = innerWidth, h = innerHeight, c = Math.min(1, MAXH / h) * k;
    this.W = Math.max(320, Math.round(w * c)); this.H = Math.max(180, Math.round(h * c)); this.renderer.setSize(this.W, this.H, false);
  }
  _save() { try { localStorage.setItem(STORE, JSON.stringify(this.settings)); } catch { /* privat */ } }
  setResolution(v) { this.settings.res = v === 'auto' ? 'auto' : +v; this.auto = 1; this._slow = 0; this._save(); this._resize(); }
  setFps(v) { this.settings.fps = +v === 30 ? 30 : 60; this._save(); }
  setBrightness(v) { this.settings.hell = gain.value = Math.min(1.8, Math.max(.6, +v || 1)); this._save(); if (this.now) this._apply(); }
  get fullscreen() { return !!document.fullscreenElement; }
  get canFullscreen() { return !!document.fullscreenEnabled; }
  async setFullscreen(b = !this.fullscreen) {
    try { if (b && !this.fullscreen) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']).catch(() => {}); } else if (!b && this.fullscreen) await document.exitFullscreen(); } catch (e) { console.warn('[render] Vollbild abgelehnt:', e.message); }
    return this.fullscreen;
  }
  // Automatik: Bildabstand gegen die Bildgrenze; schnell herunter, nur zögernd wieder herauf
  adapt(ms) {
    if (this.settings.res !== 'auto' || ms > 400) return; const goal = 1000 / this.settings.fps;
    // Mittelwert über 60 Bilder: einzelne lange Bilder zählen nicht, erst zwei langsame Abschnitte hintereinander
    this._sum = (this._sum ?? 0) + ms; this._n = (this._n ?? 0) + 1; if (this._n < 60) return; const m = this._sum / this._n, dauer = this._sum; this._sum = this._n = 0;
    if (m > goal * 1.2) { this._slow++; this._fast = 0; } else { this._slow = 0; this._fast += dauer; }
    if (this._slow >= 2 && this.auto > .5) { this.auto -= .25; this._slow = 0; this._up = Math.min(120000, (this._up ?? 10000) * 2); this._resize(); }
    else if (this._fast > (this._up ?? 10000) && this.auto < 1) { this.auto += .25; this._fast = 0; this._resize(); }
  }

  async setSky(def = {}) {
    const S = this.sky = skyOf({ sky: def }); sun.dir.value.fromArray(S.sun).normalize(); this.sunCol = lin(S.sunColor).map(v => v * S.sunIntensity); let t = null;
    if (S.map) t = await new THREE.CubeTextureLoader().loadAsync(['px', 'nx', 'py', 'ny', 'pz', 'nz'].map(k => `assets/sky/${S.map}_${k}.webp`)).catch(() => { console.warn('[render] Himmelsbilder fehlen, gemalter Himmel statt', S.map); return null; });
    if (!t) { t = new THREE.CubeTexture(paintSky(S)); t.needsUpdate = true; }
    t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    this.cube?.dispose(); this.cube = t;
    // eigener Würfel statt scene.background: wird nach allem Festen gezeichnet, verdeckte Punkte kosten nichts
    if (!this.dome) { this.dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww; }', fragmentShader: 'varying vec3 d; uniform samplerCube t; uniform float k; void main(){ gl_FragColor=vec4(textureCube(t,vec3(-d.x,d.yz)).rgb*k,1.);\n#include <colorspace_fragment>\n}' })); this.dome.frustumCulled = false; this.dome.renderOrder = 3; this.scene.add(this.dome); }
    this.dome.material.uniforms.t.value = t; this.setMood(null, 0);
  }
  /** nur die Himmelsbilder tauschen (Zwischensequenz); null = Himmel des Levels. laden = nur vorab holen */
  async himmel(name, laden = false) {
    if (!laden) this.himmelName = name; if (!name) { if (this.dome) this.dome.material.uniforms.t.value = this.cube; return; }
    const C = this.himmelBilder ??= {}; C[name] ??= new THREE.CubeTextureLoader().loadAsync(['px', 'nx', 'py', 'ny', 'pz', 'nz'].map(k => `assets/sky/${name}_${k}.webp`)).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; }).catch(() => null);
    const t = await C[name]; if (t && !laden && this.himmelName === name) this.dome.material.uniforms.t.value = t;
  }
  /** Beim Laden alles einmal winzig zeichnen: Shader und Texturen sind dann fertig, im Spiel ruckelt es nicht */
  vorwaermen() {
    const r = this.renderer, ctx = this.ctx, war = [], tief = new THREE.Vector3(0, -500, 0), g = this.warm ??= new THREE.Group(), fx = ctx.fx;
    if (!g.children.length) { // Stoffe, die sonst erst mitten im Spiel entstehen; bleiben unsichtbar in der Szene, damit three die Shader behält
      const add = { transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }, q = new THREE.PlaneGeometry(1, 1), pt = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
      for (const p of [{ ...add, side: THREE.DoubleSide }, { ...add, side: THREE.DoubleSide, map: fx?.tGlow }, { ...add, side: THREE.DoubleSide, map: fx?.tRing }, { ...add, fog: true }, { fog: true }]) g.add(new THREE.Mesh(q, new THREE.MeshBasicMaterial(p)));
      g.add(new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: fx?.tGlow }))); for (const fog of [true, false]) g.add(new THREE.Points(pt, new THREE.PointsMaterial({ transparent: true, depthWrite: false, fog })));
      g.position.copy(tief); this.scene.add(g);
    }
    this.scene.traverse(o => { if (o.isLight || o === this.scene) return; war.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
    const c = new THREE.PerspectiveCamera(60, 1, .1, 400); c.layers.enableAll(); r.setScissorTest(true); r.setViewport(0, 0, 4, 4); r.setScissor(0, 0, 4, 4);
    try { r.render(this.scene, c); } catch (e) { console.warn('[render] Vorwärmen übersprungen:', e.message); }
    for (const [o, v, f] of war) { o.visible = v; o.frustumCulled = f; } g.visible = false; r.setScissorTest(false); r.setViewport(0, 0, this.W, this.H); r.clear(true, true, false);
  }
  _base() { const S = this.sky; return { light: 1, sky: 1, fogNear: S.fogNear, fogFar: S.fogFar, fog: new THREE.Color(S.fog) }; }
  setMood(m, sec = 1.5) {
    const g = this._base(); for (const k in m ?? {}) if (k in g) g[k] = k === 'fog' ? new THREE.Color(m[k]) : m[k];
    this.from = this.now ? { ...this.now, fog: this.now.fog.clone() } : g; this.goal = g; this.moodT = sec > 0 ? 0 : 1; this.moodD = Math.max(sec, .001); this._mood(0);
  }
  _mood(dt) {
    if (!this.goal) return; if (this.now && this.moodT >= 1 && dt) return; this.moodT = Math.min(1, this.moodT + dt / this.moodD); const n = this.now ??= { fog: new THREE.Color() }, a = this.from, b = this.goal, t = this.moodT;
    for (const k of ['light', 'sky', 'fogNear', 'fogFar']) n[k] = a[k] + (b[k] - a[k]) * t; n.fog.copy(a.fog).lerp(b.fog, t);
this._apply();
  }
  _apply() {
    const n = this.now, h = gain.value; this.scene.fog.color.copy(n.fog).multiplyScalar(h); this.scene.fog.near = n.fogNear; this.scene.fog.far = n.fogFar; if (this.dome) this.dome.material.uniforms.k.value = n.sky * h; this.ambient.intensity = (.5 + this.sky.ambient * 1.6) * n.light * h; this.ctx.world?.setBrightness?.(n.light);
  }
  fade(to, sec = .6, color = 0) { this._fade?.res(); this.black.style.background = '#' + new THREE.Color(color).getHexString(); return new Promise(res => { this._fade = { from: this.fadeV, to, t: 0, d: Math.max(sec, .001), res }; }); }
  shake(a = .1, sec = .4) { this.shakeA = Math.max(this.shakeA, a); this.shakeT = this.shakeD = Math.max(this.shakeT, sec); }

  addLight(d) { const l = { pos: d.pos?.isVector3 ? d.pos.clone() : new THREE.Vector3(...(d.pos ?? [0, 0, 0])), color: new THREE.Color(d.color ?? 0xffc080), intensity: d.intensity ?? 1.2, distance: d.distance ?? 8, flicker: !!d.flicker, follow: d.follow ?? null, on: d.on ?? true, seed: Math.random() * 99 }; this.lights.push(l); return l; }
  removeLight(l) { const i = this.lights.indexOf(l); if (i >= 0) this.lights.splice(i, 1); }
  _lights(dt, cams, t) {
    for (const l of this.lights) { if (l.follow) _v.setFromMatrixPosition(l.follow.matrixWorld), l.pos.copy(_v); let d = 1e9; for (const c of cams) d = Math.min(d, _v.setFromMatrixPosition(c.matrixWorld).distanceTo(l.pos)); l.score = l.on && d < l.distance + 40 ? l.intensity * l.distance / (4 + d) : 0; }
    const top = this.lights.filter(l => l.score > 0).sort((a, b) => b.score - a.score).slice(0, LIGHTS);
    for (const r of this.real) if (!top.includes(r.src)) r.src = null;
    this.real.forEach((r, i) => { const s = r.src ??= top.find(l => !this.real.some(q => q.src === l)) ?? null, P = dyn.pos.value[i]; if (!s) { P.w = 0; return; } P.set(s.pos.x, s.pos.y, s.pos.z, 1 / s.distance); dyn.col.value[i].copy(s.color).multiplyScalar(s.intensity * (s.flicker ? .85 + .1 * Math.sin(t * 9 + s.seed) + .08 * Math.sin(t * 23.7 + s.seed) : 1)); });
  }

  setSplit(mode = 'v', camera = null) { this.mode = mode; this.oneCam = camera; document.body.classList.toggle('split-h', mode === 'h'); document.body.classList.toggle('split-one', mode === 'one'); this.ctx.bus?.emit('split', mode); }
  /** Rechtecke in Bildpunkten der Leinwand (Ursprung unten links) */
  views() {
    const w = this.W, h = this.H, P = this.ctx.players ?? [], cam = i => P[i]?.camera ?? this.fallbackCam;
    if (this.mode === 'one') return [{ cam: this.oneCam ?? cam(0), x: 0, y: 0, w, h, idx: this.oneCam ? -1 : 0 }];
    if (this.mode === 'h') { const a = h >> 1; return [{ cam: cam(0), x: 0, y: h - a, w, h: a, idx: 0 }, { cam: cam(1), x: 0, y: 0, w, h: a, idx: 1 }]; }
    const a = w >> 1; return [{ cam: cam(0), x: 0, y: 0, w: a, h, idx: 0 }, { cam: cam(1), x: w - a, y: 0, w: a, h, idx: 1 }];
  }
  frame(ctx, dt = 1 / 60) {
    const t0 = performance.now(), r = this.renderer, t = t0 / 1000, V = this.views(); r.info.reset(); this._mood(dt);
    if (this._fade) { const f = this._fade; f.t += dt; const k = Math.min(1, f.t / f.d); this.fadeV = f.from + (f.to - f.from) * k; this.black.style.opacity = this.fadeV; if (k >= 1) { this._fade = null; f.res(); } }
    if (this.shakeT > 0) this.shakeT -= dt; else this.shakeA = 0;
    if (ctx.verdeckt && this.stats?.w === this.W && this.stats.h === this.H) return; // Vollbild-Menü davor: das letzte Bild bleibt stehen
    this.scene.updateMatrixWorld(); for (const v of V) if (!v.cam.parent) v.cam.updateMatrixWorld();
    this._lights(dt, V.map(v => v.cam), t); r.setScissorTest(true); const st = []; let pc = 0, pt = 0;
    V.forEach((v, i) => {
      const c = v.cam, a = v.w / v.h, far = Math.min(400, this.now ? this.now.fogFar + 5 : 200); if (Math.abs(c.aspect - a) > 1e-4 || c.far !== far) { c.aspect = a; c.far = far; c.updateProjectionMatrix(); }
      c.layers.disable(1); c.layers.disable(2); if (v.idx >= 0) c.layers.enable(VIEW_LAYER(v.idx));
      const own = v.idx >= 0 && c.userData.hideOwn ? ctx.players?.[v.idx]?.obj : null, vis = own?.visible; if (own) own.visible = false;
      const k = this.shakeA ? this.shakeA * Math.max(0, this.shakeT / this.shakeD) : 0, sx = Math.sin(t * 71 + i) * k, sy = Math.sin(t * 53 + 2 + i) * k; if (k) { c.translateX(sx); c.translateY(sy); c.updateMatrixWorld(); }
      c.layers.disable(3); c.layers.disable(4); c.layers.enable(3 + i); ctx.world?.cull?.(i, c); ctx.fx?.beforeView?.(c, v, v.h);
      r.setViewport(v.x, v.y, v.w, v.h); r.setScissor(v.x, v.y, v.w, v.h); r.clear(true, true, false); r.render(this.scene, c);
      if (k) { c.translateX(-sx); c.translateY(-sy); } if (own) own.visible = vis;
      const I = r.info.render; st.push({ calls: I.calls - pc, tris: I.triangles - pt }); pc = I.calls; pt = I.triangles;
    });
    r.setScissorTest(false); this.stats = { calls: pc, tris: pt, ms: performance.now() - t0, views: st, w: this.W, h: this.H };
  }
}
const _v = new THREE.Vector3();
