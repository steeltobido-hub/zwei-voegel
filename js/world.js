// Welt: Level laden, feste Flächen je Material/Zone/Kachel zusammenfassen, Lightmap, Kollider, bewegliche Handles.
// brush: {id?, shape:'box'|'wedge'|'cyl'|'mesh', pos (Mitte), size [x,y,z] = Hüllbox, rot? [x,y,z] | yaw, mat, tag?, climb?, only?, moving?, hidden?, zone?,
//         solid?:false, visible?:false, sensor?:true, tint?: Hexfarbe, tile?: Texturkachel in m, sides?: Ecken bei cyl, shadow?:false}
//   wedge steigt nach -z an; cyl steht auf y; mesh: {verts:[[x,y,z]…] relativ zu pos, faces:[[…]]} oder ohne faces = konvexe Hülle.
// prop:  {model, pos (Mitte der Unterseite), size = größte Ausdehnung in m, rot?, solid?:'box'|'hull', id?, moving?, tag?, zone?, visible?}
// Alles mit id/only/hidden/moving/tag ist ein Handle mit eigenem Körper. Bewegtes und Verborgenes bekommt Licht zur Laufzeit (probe), der Rest per Lightmap.
// Zonen: setZones(['a','b']) zeigt nur diese (ohne zone = immer), null = alle. Kollision bleibt. Setzt der Director; ohne ihn gilt section.zones.
// Requisiten: prop.far = Sichtweite in m (Standard 25 x size, mindestens 22); cull() wählt sie je Ansicht einzeln nach Zone, Entfernung und Sichtkegel aus.
import * as THREE from 'three';
import { buildFaces, brushFaces, isBaked, polys, bake, encode, lin, skyOf, lampOf, hell } from './bake.js';
import { loadMaterials, material, info, lit, own, brightness, dropLightMaps, sun } from './materials.js';
import { loadModels, prop as modelProp, propParts } from './models.js';

export const CULL_LAYER = 3;                                  // Ebenen 3 und 4: Requisiten der ersten und zweiten Ansicht
export const GROUPS = { WORLD: 1, ONLY0: 2, ONLY1: 4, P0: 16, P1: 32, MOVER: 64 };
const G = (m, f) => ((m << 16) | f) >>> 0, CELL = 32, _m = new THREE.Matrix4(), _e = new THREE.Euler(), ONE = new THREE.Vector3(1, 1, 1);
const v3 = a => a?.isVector3 ? a.clone() : new THREE.Vector3(...(a ?? [0, 0, 0]));
const quat = r => new THREE.Quaternion().setFromEuler(Array.isArray(r) ? _e.set(r[0], r[1], r[2], 'YXZ') : _e.set(0, r ?? 0, 0, 'YXZ'));

function facesGeo(faces, baked) {
  const p = [], n = [], u = [], l = [], ix = [];
  for (const f of faces) { const o = p.length / 3; f.pts.forEach((q, i) => { p.push(...q); n.push(...f.n); u.push(...f.uv[i]); if (baked) l.push(...f.luv[i]); }); for (let k = 1; k < f.pts.length - 1; k++) ix.push(o, o + k, o + k + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); if (baked) g.setAttribute('uv1', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); return g;
}

class Handle {
  constructor(w, def, mesh, body, colliders) {
    Object.assign(this, { w, def, mesh, body, colliders, id: def.id ?? null, collider: colliders[0] ?? null, enabled: true, reveal: 1, goal: 1, mats: [], lights: [], probeAt: null, mover: false });
    this.pos = v3(def.pos); this.quat = quat(def.rot); this.vel = new THREE.Vector3(); this.p0 = this.pos.clone(); this.p1 = this.pos.clone(); this.q0 = this.quat.clone(); this.q1 = this.quat.clone(); this.moved = true; if (def.moving) this._mover();
  }
  // Bewegtes ist für Rapier ein fester Körper, der jeden Takt versetzt wird: Auf kinematischen Körpern kommt der Figurenregler
  // (Rapier 0.21) kaum vom Fleck (0,28 statt 2,57 m in 30 Takten). Tempo steht deshalb in handle.vel, ob etwas fährt in handle.mover.
  // Die drei Methoden am Körper sind nur eine Brücke für player.js, bis es über world.info(...).handle fragt (docs/WUENSCHE.md).
  _mover() { const b = this.body; this.mover = true; b.isKinematic = () => true; b.isFixed = () => false; b.linvel = () => this.vel; }
  // sofort = true: ohne Schwung und ohne Zwischenbilder versetzen (Zurücksetzen)
  setPose(pos, q, sofort = false) {
    if (pos) this.pos.copy(pos.isVector3 ? pos : v3(pos)); if (q) this.quat.copy(q); if (!this.mover) this._mover();
    this.body.setTranslation(this.pos, true); this.body.setRotation(this.quat, true); this.moved = true;
    if (sofort) { this.p0.copy(this.pos); this.p1.copy(this.pos); this.q0.copy(this.quat); this.q1.copy(this.quat); this.vel.set(0, 0, 0); } return this;
  }
  setEnabled(b) { b = !!b; if (this.enabled === b) return this; this.enabled = b; for (const c of this.colliders) c.setEnabled(b); this.goal = b ? 1 : 0; this.shown = true; if (b) this.w._show(this); this.w.fading.add(this); return this; }
  setVisible(b) { this.shown = !!b; this.w._show(this); return this; }
  _own() { if (!this.mats.length) this.mesh.traverse(o => { if (o.isMesh) { o.material = own(o.material); this.mats.push(o.material); } }); return this.mats; }
  /** v 0..1 zusätzliches Leuchten in Farbe color */
  setGlow(v, color = 0xffe0a0) { for (const m of this._own()) { const U = m.userData; U.g0 ??= U.glow.value.clone(); U.glow.value.set(color).multiplyScalar(Math.max(0, v)).add(U.g0); } return this; }
  _fade(dt) {
    this.reveal += Math.sign(this.goal - this.reveal) * dt / .35; const done = this.goal ? this.reveal >= 1 : this.reveal <= 0; if (done) this.reveal = this.goal; const full = info(this.def.mat).opacity ?? 1;
    for (const m of this._own()) { const t = this.reveal < 1 || full < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = this.reveal * full; }
    if (done && !this.goal) { this.shown = false; this.mesh.visible = false; } return done;
  }
}

export class World {
  constructor(ctx) { this.ctx = ctx; this.root = new THREE.Group(); this.root.name = 'welt'; ctx.scene.add(this.root); this.bright = 1; this._reset(); ctx.bus?.on('section:enter', d => { if (ctx.director && !ctx.director.platzhalter) return; const id = d?.id ?? d?.section ?? d, s = this.level?.sections?.find(x => x.id === id); if (s) this.setZones(s.zones ?? null); }); }
  _reset() { this.handles = new Map(); this.all = []; this.infos = new Map(); this.fading = new Set(); this.fixed = []; this.sets = []; this.level = null; this.zones = null; this.lightMap = null; this.killY = undefined; this.turn = 0; }
  playerGroups(i) { return G(i ? GROUPS.P1 : GROUPS.P0, GROUPS.WORLD | GROUPS.MOVER | (i ? GROUPS.ONLY1 : GROUPS.ONLY0)); }
  rayGroups(i = null) { return G(0xffff, GROUPS.WORLD | GROUPS.MOVER | (i === null ? GROUPS.ONLY0 | GROUPS.ONLY1 : i ? GROUPS.ONLY1 : GROUPS.ONLY0)); }
  _groups(d) { return G(d.only === 0 ? GROUPS.ONLY0 : d.only === 1 ? GROUPS.ONLY1 : d.moving ? GROUPS.MOVER : GROUPS.WORLD, 0xffff); }
  handle(id) { return this.handles.get(id) ?? null; }
  info(h) { return this.infos.get(h) ?? null; }
  _isHandle(d) { return d.id != null || d.moving || d.hidden || d.only === 0 || d.only === 1 || d.tag != null; }

  async load(level, progress = () => {}) {
    this.clear(); this.level = level; const { brushes = [], props = [] } = level, S = skyOf(level); this.sunCol = lin(S.sunColor).map(v => v * S.sunIntensity); this.amb = S.ambient; this.lamps = (level.lights ?? []).map(l => ({ ...lampOf(l), p: v3(l.pos) })); if (level.killY != null) this.killY = level.killY;
    await Promise.all([loadMaterials(['fels', ...brushes.map(b => b.mat ?? 'fels')]), loadModels([...new Set(props.map(p => p.model))], f => progress(f * .8))]);
    const built = buildFaces(level), L = await this._light(level, built), drop = new Set(L.drop), by = new Map(), buckets = new Map();
    this.lightMap = L.tex; built.faces.forEach((f, i) => { if (drop.has(i)) return; (by.get(f.b) ?? by.set(f.b, []).get(f.b)).push(f); });
    brushes.forEach((d, i) => { try {
      if (this._isHandle(d)) return void this._brushHandle(d, by.get(i)); if (d.solid !== false) this._reg(this.ctx.phys.createCollider(this._place(this._desc(d), d)), d); if (!by.has(i)) return;
      const k = [d.mat ?? 'fels', d.tint ?? '', d.zone ?? '', ...d.pos.map(v => Math.floor(v / CELL))].join('|'); (buckets.get(k) ?? buckets.set(k, []).get(k)).push(...by.get(i));
    } catch (e) { console.error('[world] Brush fehlerhaft', d, e); } });
    for (const [k, fs] of buckets) { const [mat, tint, zone] = k.split('|'), m = new THREE.Mesh(facesGeo(fs, true), material(mat, { lightMap: this.lightMap, tint: tint ? +tint : null })); m.matrixAutoUpdate = false; m.name = 'fest:' + k; if (m.material.transparent) m.renderOrder = 5; m.userData.zone = zone || null; this.root.add(m); this.fixed.push(m); }
    this._props(props, L.props); brightness(this.bright); this.ctx.phys.step(); this.update(1 / 60); this.interpolate(1); for (const h of this.all) this._probe(h); progress(1);
  }
  async _light(level, built) {
    try { const j = await (await fetch(`assets/light/${level.id}.json`)).json(); if (j.hash === built.hash) { const t = await new THREE.TextureLoader().loadAsync(`assets/light/${level.id}.png?${j.hash}`); return { tex: this._lmTex(t), drop: j.drop, props: j.props }; } console.warn(`[world] Lightmap veraltet: node tools/bake_light.mjs ${level.id}`); } catch { console.warn(`[world] Lightmap fehlt: node tools/bake_light.mjs ${level.id}`); }
    const t0 = performance.now(), r = bake(level, built, { sky: 5, step: 4 }), e = encode(r.rgb), a = new Uint8Array(built.w * built.h * 4); for (let i = 0, j = 0; i < a.length; i += 4, j += 3) { a[i] = e[j]; a[i + 1] = e[j + 1]; a[i + 2] = e[j + 2]; a[i + 3] = 255; }
    const t = new THREE.DataTexture(a, built.w, built.h); t.needsUpdate = true; console.info(`[world] Licht grob selbst berechnet, ${(performance.now() - t0).toFixed(0)} ms`); return { tex: this._lmTex(t), drop: r.drop, props: r.props };
  }
  _lmTex(t) { t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; }
  _place(c, d) { const p = v3(d.pos), q = quat(d.rot); return c.setTranslation(p.x, p.y, p.z).setRotation(q); }
  _desc(d) {
    const R = this.ctx.RAPIER.ColliderDesc, s = v3(d.size ?? [1, 1, 1]); let c;
    if (d.shape === 'mesh' && d.faces) c = R.trimesh(new Float32Array(d.verts.flat()), new Uint32Array(d.faces.flatMap(q => { const t = []; for (let k = 1; k < q.length - 1; k++) t.push(q[0], q[k], q[k + 1]); return t; })));
    else if (d.shape === 'wedge' || d.shape === 'mesh') c = R.convexHull(new Float32Array(polys(d).flat(2)));
    else if (d.shape === 'cyl') c = Math.abs(s.x - s.z) < .01 ? R.cylinder(s.y / 2, s.x / 2) : R.convexHull(new Float32Array(polys(d).flat(2)));
    else c = R.cuboid(s.x / 2, s.y / 2, s.z / 2);
    if (!c) throw new Error('Kollider nicht baubar'); return c.setSensor(!!d.sensor).setCollisionGroups(this._groups(d)).setFriction(d.friction ?? (info(d.mat).slip ? .05 : .8));
  }
  _reg(c, d, handle = null) { this.infos.set(c.handle, { id: d.id ?? null, tag: d.tag ?? null, climb: !!d.climb, only: d.only ?? null, mat: d.mat ?? null, brush: d, handle }); return c; }
  /** Auch zur Laufzeit (Trümmer, Kugel); liefert immer ein Handle */
  addBrush(d) { const h = this._brushHandle(d, null); this._probe(h); return h; }
  _brushHandle(d, baked) {
    const pos = v3(d.pos), q = quat(d.rot), useLm = !!(baked && this.lightMap), g = facesGeo(baked ?? brushFaces(d), useLm); g.applyMatrix4(_m.compose(pos, q, ONE).invert());
    const m = useLm ? material(d.mat ?? 'fels', { lightMap: this.lightMap, tint: d.tint }) : lit(d.mat ?? 'fels'); if (!useLm && d.tint != null) m.color.set(d.tint);
    const mesh = new THREE.Mesh(g, m); if (m.transparent) mesh.renderOrder = 5; const h = this._handle(d, mesh, pos, q, d.solid === false ? [] : [this._desc(d)]); if (!useLm) { h.mats = [m]; h.lights.push(m.userData.lit); } return h;
  }
  _handle(d, mesh, pos, q, descs) {
    const R = this.ctx.RAPIER, P = this.ctx.phys, body = P.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(pos.x, pos.y, pos.z).setRotation(q));
    mesh.position.copy(pos); mesh.quaternion.copy(q); this.root.add(mesh); const cols = descs.map(x => P.createCollider(x, body)), h = new Handle(this, d, mesh, body, cols); h.shown = d.visible !== false;
    for (const c of cols) this._reg(c, d, h); if (h.id != null) { if (this.handles.has(h.id)) console.warn('[world] id doppelt:', h.id); this.handles.set(h.id, h); } this.all.push(h);
    if (d.hidden) { h.enabled = h.shown = false; h.reveal = h.goal = 0; for (const c of cols) c.setEnabled(false); } this._show(h); return h;
  }
  _show(h) { h.mesh.visible = h.shown && this._in(h.def.zone); }
  _in(z) { return z == null || z === '' || !this.zones || this.zones.has(String(z)); }
  setZones(list) { this.zones = list ? new Set(list.map(String)) : null; for (const m of this.fixed) if (!m.isInstancedMesh) m.visible = this._in(m.userData.zone); for (const h of this.all) this._show(h); }
  setBrightness(k) { if (k === this.bright) return; this.bright = k; brightness(k); for (const h of this.all) { for (const m of h.mats) if (m.lightMap) m.lightMapIntensity = 2 * Math.PI * k; h.probeAt = null; } }

  addProp(d) {
    const o = modelProp(d.model, d.size ?? 1), h = this._handle(d, o, v3(d.pos), quat(d.rot), this._propDescs(d, o)); o.traverse(m => { if (m.isMesh) { m.material = own(m.material); h.mats.push(m.material); h.lights.push(m.material.userData.lit); } }); this._probe(h); return h;
  }
  _propDescs(d, o) {
    if (!d.solid) return []; const R = this.ctx.RAPIER.ColliderDesc, P0 = o.position.clone(), Q0 = o.quaternion.clone(); o.position.set(0, 0, 0); o.quaternion.identity(); o.updateMatrixWorld(true); let c;
    if (d.solid === 'hull') { const pts = [], p = new THREE.Vector3(); o.traverse(m => { if (m.isMesh) { const A = m.geometry.attributes.position, st = Math.max(1, Math.floor(A.count / 200)); for (let i = 0; i < A.count; i += st) { p.fromBufferAttribute(A, i).applyMatrix4(m.matrixWorld); pts.push(p.x, p.y, p.z); } } }); c = R.convexHull(new Float32Array(pts)); }
    if (!c) { const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), m = b.getCenter(new THREE.Vector3()); c = R.cuboid(s.x / 2, s.y / 2, s.z / 2).setTranslation(m.x, m.y, m.z); }
    o.position.copy(P0); o.quaternion.copy(Q0); return [c.setCollisionGroups(this._groups(d)).setFriction(.8)];
  }
  _props(list, light = []) {
    const inst = new Map();
    list.forEach((d, i) => { try {
      if (this._isHandle(d)) return void this.addProp(d); const pos = v3(d.pos), q = quat(d.rot), s = d.size ?? 1;
      if (d.solid) for (const c of this._propDescs(d, modelProp(d.model, s))) { const t = new THREE.Vector3(c.translation.x, c.translation.y, c.translation.z).applyQuaternion(q).add(pos); this._reg(this.ctx.phys.createCollider(c.setTranslation(t.x, t.y, t.z).setRotation(q)), d); }
      if (d.visible === false) return; (inst.get(d.model) ?? inst.set(d.model, []).get(d.model)).push({ m: new THREE.Matrix4().compose(pos, q, new THREE.Vector3(s, s, s)), l: light[i] ?? [.6, .6, .6, 1], c: pos.clone().setY(pos.y + s * .5), r: s * .87, far: farOf(d), zone: d.zone ?? null });
    } catch (e) { console.error('[world] Requisite fehlerhaft', d, e); } });
    // je Modellteil zwei Sammelmeshes (eins je Ansicht, Ebenen CULL_LAYER), gefüllt nur mit Sichtbarem
    for (const [model, items] of inst) { const meshes = [0, 1].map(v => propParts(model).map(part => {
      const g = new THREE.BufferGeometry(); for (const n in part.geometry.attributes) g.setAttribute(n, part.geometry.attributes[n]); g.setIndex(part.geometry.index); for (const n of ['aAmb', 'aSun']) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const m = new THREE.InstancedMesh(g, part.material, items.length); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.set(CULL_LAYER + v); m.name = `requisite:${model}:${v}`; m.userData.part = part.matrix; this.root.add(m); this.fixed.push(m); return m; }));
      this.sets.push({ items, meshes, key: ['', ''] }); }
  }
  /** Vor jeder Ansicht v (0|1) von render.js: Requisiten nach Zone, Entfernung und Sichtkegel auswählen */
  cull(v, cam) {
    _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert())); _p.setFromMatrixPosition(cam.matrixWorld);
    const seen = (c, r, far) => c.distanceTo(_p) - r < far && _f.intersectsSphere(_s.set(c, r));
    for (const S of this.sets) {
      const list = S.items.filter(i => this._in(i.zone) && seen(i.c, i.r, i.far)), key = list.map(i => S.items.indexOf(i)).join(); if (key === S.key[v]) continue; S.key[v] = key;
      for (const m of S.meshes[v]) { const A = m.geometry.attributes.aAmb, B = m.geometry.attributes.aSun; list.forEach((it, i) => { m.setMatrixAt(i, _m.multiplyMatrices(it.m, m.userData.part)); A.setXYZ(i, it.l[0], it.l[1], it.l[2]); B.setXYZ(i, ...this.sunCol.map(c => c * it.l[3])); }); m.count = list.length; m.visible = list.length > 0; m.instanceMatrix.needsUpdate = A.needsUpdate = B.needsUpdate = true; }
    }
    for (const h of this.all) if (h.def.model) { const s = h.def.size ?? 1; _c.copy(h.mesh.position).y += s * .5; h.mesh.visible = h.shown && this._in(h.def.zone) && seen(_c, s * .87, farOf(h.def)); }
  }
  // ---- Licht für Bewegtes: Sonne per Strahl, Himmel über 5 Strahlen, Lampen nach Abstand
  probe(p, out, skip = null) {
    const R = this.ctx.RAPIER, W = this.ctx.phys, f = G(0xffff, GROUPS.WORLD), free = (d, max) => !W.castRay(new R.Ray(p, d), max, true, R.QueryFilterFlags.EXCLUDE_SENSORS, f, null, skip);
    const s = free(sun.dir.value, 120) ? this.bright : 0; let o = 0; for (const [x, y, z, w] of SKYRAYS) if (free({ x, y, z }, 40)) o += w; const a = this.amb * (.22 + .78 * o) * this.bright, c = [a, a, a * 1.05];
    for (const l of this.lamps) { const d = l.p.distanceTo(p); if (d < l.d) { const k = (1 - d / l.d) ** 2 * .8; for (let i = 0; i < 3; i++) c[i] += l.c[i] * k; } }
    out.amb.value.setRGB(...hell(c, .3 * this.bright)); out.sun.value.setRGB(this.sunCol[0] * s, this.sunCol[1] * s, this.sunCol[2] * s); return out;
  }
  _probe(h) { if (!h.lights.length) return; h.probeAt = h.p1.clone(); _p.copy(h.p1).y += .3; this.probe(_p, h.lights[0], h.body); for (const l of h.lights) { l.amb.value.copy(h.lights[0].amb.value); l.sun.value.copy(h.lights[0].sun.value); } }
  // nach phys.step(): Lage übernehmen; gezeichnet wird zwischen zwei Takten (interpolate)
  update(dt) {
    for (const h of this.all) { if (!h.moved || !h.mover) continue; const t = h.body.translation(), r = h.body.rotation(); h.p0.copy(h.p1); h.q0.copy(h.q1); h.p1.set(t.x, t.y, t.z); h.q1.set(r.x, r.y, r.z, r.w); h.vel.subVectors(h.p1, h.p0).divideScalar(dt); h.moved = !h.p0.equals(h.p1) || !h.q0.equals(h.q1); h.dirty = 2; }
    for (const h of this.fading) if (h._fade(dt)) this.fading.delete(h);
    if (this.all.length) { const h = this.all[this.turn = (this.turn + 1) % this.all.length]; if (h.lights.length && h.mesh.visible && (!h.probeAt || h.probeAt.distanceToSquared(h.p1) > .4)) this._probe(h); }
  }
  interpolate(a) { for (const h of this.all) { if (!h.dirty) continue; h.mesh.position.lerpVectors(h.p0, h.p1, a); h.mesh.quaternion.slerpQuaternions(h.q0, h.q1, a); if (!h.moved) { h.mesh.position.copy(h.p1); h.mesh.quaternion.copy(h.q1); h.dirty = 0; } } }
  remove(h) { if (typeof h === 'string') h = this.handle(h); if (!h || !this.all.includes(h)) return; for (const c of h.colliders) this.infos.delete(c.handle); this.ctx.phys.removeRigidBody(h.body); h.mesh.removeFromParent(); if (!h.def.model) h.mesh.geometry.dispose(); for (const m of h.mats) m.dispose(); if (this.handles.get(h.id) === h) this.handles.delete(h.id); this.all.splice(this.all.indexOf(h), 1); this.fading.delete(h); }
  /** Körper, Kollider, Geometrie und Lightmap freigeben; Modell- und Texturvorlagen bleiben für das nächste Level im Zwischenspeicher */
  clear() {
    for (const h of [...this.all]) this.remove(h); for (const k of this.infos.keys()) { const c = this.ctx.phys.getCollider(k); if (c) this.ctx.phys.removeCollider(c, false); }
    for (const m of this.fixed) { m.removeFromParent(); if (m.isInstancedMesh) m.dispose(); m.geometry.dispose(); } dropLightMaps(); this.lightMap?.dispose(); this._reset();
  }
}
const farOf = d => d.far ?? Math.max(22, (d.size ?? 1) * 25), _f = new THREE.Frustum(), _s = new THREE.Sphere(), _c = new THREE.Vector3();
const _p = new THREE.Vector3(), SKYRAYS = [[0, 1, 0, .4], [.7, .7, 0, .15], [-.7, .7, 0, .15], [0, .7, .7, .15], [0, .7, -.7, .15]];
