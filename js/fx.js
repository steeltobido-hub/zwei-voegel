// Effekte im GoldSrc-Stil: kantige Partikel, additive Sprites, Fleckschatten. ctx.fx steht vor Spielern und Rätseln bereit.
//   fx.burst(kind, pos, {n, dir, spread, speed, size, color, life, area})   kind: 'schnee'|'staub'|'funken'|'eis'|'licht'|'klang'|'blatt'
//   fx.stream(kind, pos|() => Vector3, rate, opts) -> s; s.stop(), s.rate, s.pos       dauerhafte Quelle (Fackel, Rieseln)
//   fx.beam({color, strength}) -> b; b.set(von, nach, breiteVon, breiteNach), b.on(true|false), b.color(hex), b.remove()
//   fx.ring(pos, {radius, color, dur, strength})      Klangring am Boden plus aufrechter Ring, läuft einmal auf radius
//   fx.hum({color, every}) -> h; h.set(pos, radius), h.on(b), h.remove()   anhaltender Klang: Ringe, solange an
//   fx.glow(pos, {color, size, strength}) -> g; g.pos, g.strength, g.remove()   Lichtschein (additives Sprite, kostet kein Licht)
//   fx.weather({snow:0..1, wind:[x,y,z], color})      Schneefall um jede Kamera (snow:0 = aus); Level: sky.snowfall
//   fx.blob(obj, {r, skip}) -> b; b.remove()          runder Fleckschatten unter obj
import * as THREE from 'three';

const N = 500, V = () => new THREE.Vector3(), _c = new THREE.Color(), _d = V(), _n = V(), UP = new THREE.Vector3(0, 1, 0);
const KIND = {
  schnee: { color: 0xf4f8ff, size: .09, life: 1, g: 4, drag: 2, n: 12, speed: 2 }, staub: { color: 0x9c8a72, size: .3, life: 1.1, g: -.2, drag: 2.5, n: 9, speed: 1.4 }, eis: { color: 0xbfe8ff, size: .12, life: 1, g: 9, drag: .4, n: 18, speed: 4 },
  funken: { color: 0xffb050, size: .05, life: .7, g: 7, drag: .6, n: 14, speed: 5, add: 1 }, licht: { color: 0xffe2a0, size: .07, life: 1.6, g: -.5, drag: 1.4, n: 12, speed: .9, add: 1 }, klang: { color: 0xff8a4a, size: .07, life: 1, g: -.2, drag: 1.6, n: 12, speed: 2.2, add: 1 }, blatt: { color: 0x9fd86a, size: .1, life: 2.5, g: .5, drag: 2, n: 8, speed: 1 },
};
function sprite(fn) { const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = Math.round(Math.max(0, Math.min(1, fn((x + .5) / 32 - 1, (y + .5) / 32 - 1))) * 24) / 24 * 255, i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = v; } g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Fx {
  constructor(ctx) {
    this.ctx = ctx; this.t = 0; this.streams = new Set(); this.waves = []; this.objs = new Set(); this.blobs = new Set(); this.px = { value: 300 };
    this.root = new THREE.Group(); this.root.name = 'fx'; ctx.scene.add(this.root);
    this.tGlow = sprite((x, y) => Math.max(0, 1 - Math.hypot(x, y)) ** 2); this.tRing = sprite((x, y) => { const r = Math.hypot(x, y); return r > .98 ? 0 : Math.max(0, 1 - Math.abs(r - .9) * 14) + Math.max(0, 1 - Math.abs(r - .68) * 12) * .35; }); this.tBlob = sprite((x, y) => (1 - Math.hypot(x, y)) * 1.5);
    this.flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.quad = new THREE.PlaneGeometry(2, 2); this.tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0);
    this.pn = this._points(false); this.pa = this._points(true); this._weather();
  }
  _points(add) {
    const g = new THREE.BufferGeometry(), at = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }, S = { pos: at('position', 3), col: at('aCol', 4), p: Array.from({ length: N }, () => ({ l: 0 })), i: 0, live: 0 };
    const m = new THREE.ShaderMaterial({ uniforms: { uPx: this.px }, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, vertexShader: 'attribute vec4 aCol; varying vec3 vC; uniform float uPx; void main(){ vC=aCol.rgb; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=max(1.,min(aCol.a*uPx*projectionMatrix[1][1]/max(.1,-p.z),96.)); if(aCol.a<=0.) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor=vec4(vC,.8);\n#include <colorspace_fragment>\n}' });
    S.o = new THREE.Points(g, m); S.o.frustumCulled = false; S.o.visible = false; S.o.renderOrder = 20; this.root.add(S.o); return S;
  }
  burst(kind, pos, o = {}) {
    const K = KIND[kind] ?? KIND.staub, S = K.add ? this.pa : this.pn, sp = o.speed ?? K.speed, sd = o.spread ?? 1, D = o.dir; _c.set(o.color ?? K.color);
    for (let n = o.n ?? K.n; n > 0; n--) { const p = S.p[S.i]; S.i = (S.i + 1) % N; const a = Math.random() * 6.283, z = Math.random(), r = Math.sqrt(1 - z * z), s = sp * (.35 + Math.random() * .8), w = o.area ?? .15, b = .7 + Math.random() * .3;
      p.x = pos.x + (Math.random() - .5) * w; p.y = pos.y; p.z = pos.z + (Math.random() - .5) * w; p.vx = r * Math.cos(a) * s * sd + (D?.x ?? 0) * s; p.vy = z * s * sd * .8 + (D?.y ?? 0) * s; p.vz = r * Math.sin(a) * s * sd + (D?.z ?? 0) * s; p.l = p.m = (o.life ?? K.life) * (.6 + Math.random() * .6); p.s = (o.size ?? K.size) * (.6 + Math.random() * .8); p.K = K; p.r = _c.r * b; p.g = _c.g * b; p.b = _c.b * b; }
  }
  _tick(S, dt) {
    const P = S.pos.array, C = S.col.array; let live = 0;
    for (let i = 0; i < N; i++) { const p = S.p[i]; if (p.l <= 0) { C[i * 4 + 3] = 0; continue; } live++; p.l -= dt; const e = Math.exp(-p.K.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.K.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.min(1, Math.max(0, p.l / p.m) * 2), f = p.K.add ? k : 1; P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; C[i * 4] = p.r * f; C[i * 4 + 1] = p.g * f; C[i * 4 + 2] = p.b * f; C[i * 4 + 3] = p.l > 0 ? p.s * k : 0; }
    if (live || S.live) S.pos.needsUpdate = S.col.needsUpdate = true; S.live = live; S.o.visible = live > 0;
  }
  stream(kind, pos, rate = 8, opts = {}) { const s = { kind, pos, rate, opts, acc: 0, stop: () => this.streams.delete(s) }; this.streams.add(s); return s; }
  _weather() {
    const n = 700, a = Float32Array.from({ length: n * 3 }, Math.random), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); this.wU = { uT: { value: 0 }, uPx: this.px, uW: { value: new THREE.Vector3(1.2, -1.6, .5) }, uC: { value: new THREE.Color(0xffffff) }, uA: { value: 0 } };
    this.wx = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.wU, transparent: true, depthWrite: false, vertexShader: 'uniform float uT,uPx,uA; uniform vec3 uW; void main(){ float id=fract(position.x*91.7+position.y*37.3); vec3 q=position*18.+uW*uT*(.7+.6*id); q.x+=sin(uT*1.3+id*40.)*.3; vec3 w=cameraPosition+mod(q-cameraPosition,18.)-9.; vec4 p=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*p; gl_PointSize=clamp(.05*uPx*projectionMatrix[1][1]/max(.3,-p.z),1.,5.); if(id>uA) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,.75);\n#include <colorspace_fragment>\n}' })); this.wx.frustumCulled = false; this.wx.visible = false; this.wx.renderOrder = 19; this.root.add(this.wx);
  }
  weather({ snow = 0, wind, color } = {}) { this.wU.uA.value = snow; this.wx.visible = snow > 0; if (wind) this.wU.uW.value.fromArray(wind); if (color != null) this.wU.uC.value.set(color); }

  _mesh(geo, map, color, o = {}) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, ...o })); m.renderOrder = 15; this.root.add(m); return m; }
  _drop(m) { m.removeFromParent(); m.material.dispose(); }
  beam({ color = 0xffe6b0, strength = .35 } = {}) {
    const m = this._mesh(this.tube, null, color, { opacity: 0 }); m.visible = false; const b = { mesh: m, strength, active: false, on: v => { b.active = !!v; return b; }, color: c => { m.material.color.set(c); return b; }, remove: () => { this.objs.delete(b); this._drop(m); },
      set: (p, q, r0 = .05, r1 = r0) => { _d.subVectors(q, p); const L = _d.length(); if (L > 1e-3) { m.position.copy(p); m.quaternion.setFromUnitVectors(UP, _d.divideScalar(L)); m.scale.set((r0 + r1) / 2, L, (r0 + r1) / 2); } return b; }, tick: dt => { m.material.opacity += ((b.active ? b.strength : 0) - m.material.opacity) * Math.min(1, dt * 10); m.visible = m.material.opacity > .01; } }; this.objs.add(b); return b;
  }
  ring(pos, { radius = 10, color = 0xff8a4a, dur = .8, strength = 1 } = {}) { const a = this._mesh(this.flat, this.tRing, color), b = this._mesh(this.quad, this.tRing, color); a.position.copy(pos).y += .08; b.position.copy(pos).y += .9; b.onBeforeRender = (r, s, c) => { b.quaternion.copy(c.quaternion); b.updateMatrixWorld(); b.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, b.matrixWorld); }; const w = { a, b, radius, dur, strength, t: 0 }; this.waves.push(w); this._wave(w, 0); return w; }
  _wave(w, dt) { w.t += dt; const k = Math.min(1, w.t / w.dur), r = Math.max(.05, w.radius * (1 - (1 - k) ** 2)); w.a.scale.setScalar(r); w.b.scale.setScalar(r * .5); w.a.material.opacity = (1 - k) * w.strength; w.b.material.opacity = (1 - k) * .5 * w.strength; return k >= 1; }
  hum({ color = 0xff8a4a, every = .45, strength = .6 } = {}) { const h = { p: V(), r: 14, active: false, acc: 0, set: (p, r) => { h.p.copy(p); if (r) h.r = r; return h; }, on: v => { if (v && !h.active) h.acc = every; h.active = !!v; return h; }, remove: () => this.objs.delete(h), tick: dt => { if (h.active && (h.acc += dt) >= every) { h.acc = 0; this.ring(h.p, { radius: h.r, color, dur: 1.2, strength }); } } }; this.objs.add(h); return h; }
  glow(pos, { color = 0xffd890, size = 1, strength = 1 } = {}) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tGlow, color, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: strength })); m.scale.setScalar(size); m.position.copy(pos); m.renderOrder = 16; this.root.add(m); return { mesh: m, pos: m.position, get strength() { return m.material.opacity; }, set strength(v) { m.material.opacity = v; m.visible = v > .01; }, color: c => m.material.color.set(c), remove: () => this._drop(m) }; }
  blob(obj, { r = .5, skip = null } = {}) { const m = this._mesh(this.flat, this.tBlob, 0x000000, { blending: THREE.NormalBlending, opacity: .55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.renderOrder = 4.5; const b = { m, obj, r, skip, y: null, remove: () => { this.blobs.delete(b); this._drop(m); } }; this.blobs.add(b); return b; }
  // je Takt: Boden suchen; je Bild (present): an die gezeichnete Lage setzen
  _ground(b) { const R = this.ctx.RAPIER, p = b.obj.position; if (!b.obj.visible) { b.y = null; return; } const h = this.ctx.phys.castRayAndGetNormal(new R.Ray({ x: p.x, y: p.y + .4, z: p.z }, { x: 0, y: -1, z: 0 }), 8, true, R.QueryFilterFlags.EXCLUDE_SENSORS, this.ctx.world.rayGroups(null), null, null, c => !this.ctx.playerColliders?.has(c.handle)); if (!h) { b.y = null; return; } b.y = p.y + .4 - h.timeOfImpact; b.m.quaternion.setFromUnitVectors(UP, _n.copy(h.normal)); }
  present() { for (const b of this.blobs) { const p = b.obj.position; b.m.visible = b.y !== null && b.obj.visible; if (!b.m.visible) continue; const d = Math.max(0, p.y - b.y); b.m.position.set(p.x, b.y + .02, p.z); b.m.scale.setScalar(b.r * (1 + d * .15)); b.m.material.opacity = .6 * Math.max(0, 1 - d / 6); } }
  beforeView(cam, view, H) { this.px.value = H * .5; }
  clear() { this.streams.clear(); for (const w of this.waves) { this._drop(w.a); this._drop(w.b); } this.waves.length = 0; for (const o of [...this.objs]) o.remove(); this.weather(); }
  update(dt) {
    this.t += dt; this.wU.uT.value = this.t;
    for (const s of this.streams) { s.acc += s.rate * dt; const n = s.acc | 0; if (n) { s.acc -= n; const p = typeof s.pos === 'function' ? s.pos() : s.pos; if (p) this.burst(s.kind, p, { ...s.opts, n }); } }
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; if (this._wave(w, dt)) { this._drop(w.a); this._drop(w.b); this.waves.splice(i, 1); } }
    for (const o of this.objs) o.tick(dt); this._tick(this.pn, dt); this._tick(this.pa, dt); for (const b of this.blobs) this._ground(b);
  }
}
