// Spielfigur: Rapier-KinematicCharacterController plus alles, was das Laufen und Springen verzeihend macht.
// Ablauf je Takt: Mitfahren → Herausschieben aus Bewegtem → Zustand (Boden/Luft/Klettern/Kante/Ziehen/Sturz) → Kamera.
// pos = Füße. Yaw 0 blickt nach -z.
import { ShoulderCamera } from './camera.js';

export const TUNE = {
  speed: 5.5, accel: 48, brake: 58, turn: 85, airAccel: 24, airBrake: 9,
  jumpV: 6.75, gravUp: 17.1, gravDown: 22, gravCut: 2.7, maxFall: 26, // 1,3 m hoch, 4 m weit
  coyote: 0.12, buffer: 0.14,
  step: 0.35, slope: 50 * Math.PI / 180, snap: 0.38,
  ledgeMax: 2.35, reach: 1.95, hang: 1.62,       // Kante: höchstens so weit über dem Absprung / über den Füßen
  climbUp: 2.4, climbSide: 2.0, climbGrace: 0.4, // Gnadenfrist, wenn das Licht kurz von den Griffen rutscht
  pullMin: 0.6, pullMax: 3.4, pullDist: 1.8,     // Gefährten hochziehen
  downTime: 2, killDrop: 18,
};
const R = 0.34, HH = 0.52, GAP = 0.02, MID = R + HH + GAP; // Kapsel ≈ r .35, Höhe 1,75
const SKIN = R + 0.05;                                      // Abstand zur Wand beim Hängen/Klettern
const NO_ROT = { x: 0, y: 0, z: 0, w: 1 };
const CLIMB_H = [1.05, 1.45, 0.6, 1.7, 0.2], STEP_F = [0.12, 0.04], LEDGE_R = [0.42, 0.6, 0.8], TIMERS = ['coyote', 'buffer', 'cool', 'land'];
const NAMES = ['tara', 'arun'], COLORS = [0xe0701c, 0x3a4fb8];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
function rotate(q, v, o = {}) { // Quaternion auf Vektor
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  const x = v.x + q.w * tx + q.y * tz - q.z * ty, y = v.y + q.w * ty + q.z * tx - q.x * tz, z = v.z + q.w * tz + q.x * ty - q.y * tx;
  o.x = x; o.y = y; o.z = z; return o;
}
const yawOf = (q) => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));
// Arbeitsspeicher, damit im Takt möglichst wenig neu angelegt wird
const at = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; return o; };
const S1 = { x: 0, y: 0, z: 0 }, S2 = { x: 0, y: 0, z: 0 }, SQ = { x: 0, y: 0, z: 0, w: 1 }, DOWN = { x: 0, y: -1, z: 0 };
const POOL = Array.from({ length: 24 }, () => ({ d: 0, n: null, c: null })); let pi = 0; // Strahltreffer, gelten nur kurz

export class Player {
  constructor(ctx, idx) {
    this.ctx = ctx; this.idx = idx; this.name = NAMES[idx];
    const { THREE, RAPIER, phys } = ctx;
    const V = () => new THREE.Vector3();
    this.pos = V(); this.vel = V(); this.eye = V(); this.aim = new THREE.Vector3(0, 0, -1);
    this.yaw = 0;
    this.safePos = V(); this.safeYaw = 0; this.spawn = V(); this.spawnYaw = 0;
    this.mode = 'air'; this.locked = false; this.canPower = true;
    this.power = { kind: idx === 0 ? 'klang' : 'licht', active: false };
    this.groundId = null; this.holdId = null; this.reaching = false; this.canPull = false;
    this.anim = 'idle'; this.speed = 0;
    this.takeoffY = 0; this.airBase = { x: 0, z: 0 }; this.platVel = { x: 0, y: 0, z: 0 };
    this.anchor = null; this.smY = 0;
    this.t = { coyote: 0, buffer: 0, cool: 0, push: 0, back: 0, lost: 0, crush: 0, down: 0, safe: 0, land: 0, air: 0 };

    // Kollider ohne Körper: setTranslation wirkt sofort, mehrere Teilbewegungen je Takt sind möglich
    const desc = RAPIER.ColliderDesc.capsule(HH, R).setFriction(0);
    this.groups = ctx.world?.playerGroups?.(idx);
    if (this.groups !== undefined) desc.setCollisionGroups(this.groups);
    this.collider = phys.createCollider(desc);
    (ctx.playerColliders ??= new Set()).add(this.collider.handle);
    this.capsule = new RAPIER.Capsule(HH - 0.02, R - 0.03);
    this.foot = new RAPIER.Ball(0.28);
    this.hand = new RAPIER.Ball(0.22);
    this.flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
    const cc = this.cc = phys.createCharacterController(GAP);
    cc.setUp({ x: 0, y: 1, z: 0 });
    cc.setSlideEnabled(true);
    cc.setMaxSlopeClimbAngle(TUNE.slope);
    cc.setMinSlopeSlideAngle(TUNE.slope);
    cc.disableAutostep(); // blieb an Treppen hängen, deshalb eigene Stufen in _step()
    cc.setApplyImpulsesToDynamicBodies(true);
    cc.setCharacterMass(70);
    this._skipBody = null;
    this.solidAll = (c) => this._solid(c);
    this.solid = this.groups !== undefined ? undefined : this.solidAll; // mit Gruppen spart Rapier den Rücksprung nach JS
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    this._hits = []; this._onHit = (c) => { this._hits.push(c); return true; };
    this._w = { x: 0, z: 0 }; this._d = { x: 0, y: 0, z: 0 }; this._gp = { c: null, ny: 0, d: 0 };
    this._anchor = { b: null, c: null, l: { x: 0, y: 0, z: 0 }, yaw: 0 };
    this.now = V(); this.was = V(); this.wasYaw = 0;

    this.obj = new THREE.Group(); this.obj.name = this.name;
    this._figure();
    ctx.scene?.add(this.obj);
    this.view = new ShoulderCamera(ctx, this);
    this.camera = this.view.camera;
  }

  /** Öffentlicher Zustand; gesperrt überdeckt den Rest, die Schwerkraft läuft weiter. */
  get state() { return this.locked && this.mode !== 'down' ? 'locked' : this.mode; }
  get mate() { return this.ctx.players?.[1 - this.idx]; }
  get height() { return 1.75; }

  // ---------- Physik-Abfragen ----------
  _solid(c) {
    if (this.ctx.playerColliders.has(c.handle)) return false;
    if (this._skipBody !== null && c.parent()?.handle === this._skipBody) return false;
    const only = this.ctx.world?.info?.(c.handle)?.only;
    return only === undefined || only === null || only === this.idx;
  }
  _ray(x, y, z, dx, dy, dz, len, flags = this.flags) {
    at(this.ray.origin, x, y, z); at(this.ray.dir, dx, dy, dz);
    const h = this.ctx.phys.castRayAndGetNormal(this.ray, len, true, flags, this.groups, undefined, undefined, this.solid);
    if (!h) return null;
    const o = POOL[pi = (pi + 1) % POOL.length]; o.d = h.timeOfImpact ?? h.toi; o.n = h.normal; o.c = h.collider; return o;
  }
  _free(x, y, z) { // passt die Figur mit den Füßen hierher?
    this._hits.length = 0;
    this.ctx.phys.intersectionsWithShape(at(S1, x, y + MID + 0.03, z), NO_ROT, this.capsule, this._onHit, this.flags, this.groups, undefined, undefined, this.solid);
    return this._hits.length === 0;
  }
  /** Bewegt die Kapsel mit Kollision. Gibt die tatsächliche Bewegung zurück. */
  _sweep(dx, dy, dz, snap = false) {
    const { cc, collider, pos } = this;
    collider.setTranslation(at(S1, pos.x, pos.y + MID, pos.z));
    if (snap) cc.enableSnapToGround(TUNE.snap); else cc.disableSnapToGround();
    cc.computeColliderMovement(collider, at(S2, dx, dy, dz), this.flags, this.groups, this._skipBody !== null ? this.solidAll : this.solid);
    const m = cc.computedMovement();
    pos.x += m.x; pos.y += m.y; pos.z += m.z;
    collider.setTranslation(at(S1, pos.x, pos.y + MID, pos.z));
    return m;
  }
  /** Stufe bis TUNE.step hinauf, wenn der Weg am Boden versperrt ist und dahinter Trittfläche liegt. */
  _step(dx, dz) {
    const p = this.pos, l = Math.hypot(dx, dz); if (l < 1e-4) return false;
    const ux = dx / l, uz = dz / l, up = TUNE.step + 0.05;
    let h = 0;
    for (const f of STEP_F) {
      const g = this._ray(p.x + ux * (R + f), p.y + up, p.z + uz * (R + f), 0, -1, 0, up - 0.02);
      if (g && g.d > 1e-4 && g.n.y > 0.7) { h = up - g.d; break; }
    }
    if (h <= 0 || h > TUNE.step) return false;
    const x = p.x, y = p.y, z = p.z, f = Math.max(l, 0.11);
    this._sweep(0, h + 0.01, 0);
    if (p.y - y > h - 0.02) {
      const m = this._sweep(ux * f, 0, uz * f);
      if (m.x * ux + m.z * uz > f * 0.6) { this._sweep(0, -0.03, 0); this.smY = clamp(this.smY - (p.y - y), -0.45, 0.45); return true; }
    }
    p.set(x, y, z); this.collider.setTranslation(at(S1, x, y + MID, z));
    return false;
  }
  _probe(dist) { // Boden unter den Füßen: Kugel, damit Fugen und Kanten nicht stören
    const p = this.pos;
    const h = this.ctx.phys.castShape(at(S1, p.x, p.y + 0.4, p.z), NO_ROT, DOWN, this.foot, 0, 0.12 + dist, true, this.flags, this.groups, undefined, undefined, this.solid);
    if (!h) return null;
    // Normale zeigt je nach Rapier-Fassung von oder zur Kugel; gebraucht wird nur die Steilheit
    const g = this._gp; g.c = h.collider; g.ny = Math.abs(h.normal1.y); g.d = h.time_of_impact - 0.12; return g;
  }
  _info(c) { return c ? this.ctx.world?.info?.(c.handle) ?? null : null; }

  // ---------- Mitfahren ----------
  _attach(c) {
    const b = c?.parent?.();
    if (!b || !b.isKinematic()) { this.anchor = null; return; }
    const t = b.translation(), q = b.rotation(), p = this.pos, a = this._anchor;
    SQ.x = -q.x; SQ.y = -q.y; SQ.z = -q.z; SQ.w = q.w;
    a.b = b; a.c = c; rotate(SQ, at(S1, p.x - t.x, p.y - t.y, p.z - t.z), a.l); a.yaw = yawOf(q);
    this.anchor = a;
  }
  _carry(dt) {
    const a = this.anchor, pv = this.platVel; pv.x = pv.y = pv.z = 0;
    if (!a) return null;
    if (!a.c.isValid() || !a.b.isValid() || !a.c.isEnabled()) { this.anchor = null; return null; }
    const t = a.b.translation(), q = a.b.rotation(), w = rotate(q, a.l, S1), p = this.pos;
    const d = at(this._d, t.x + w.x - p.x, t.y + w.y - p.y, t.z + w.z - p.z);
    if (Math.hypot(d.x, d.y, d.z) > 0.8) { this.anchor = null; return null; } // Plattform wurde versetzt
    const yaw = yawOf(q); this.yaw += wrap(yaw - a.yaw);
    if (Math.abs(d.x) + Math.abs(d.y) + Math.abs(d.z) < 1e-6) return d;
    pv.x = d.x / dt; pv.y = d.y / dt; pv.z = d.z / dt;
    if (this.mode === 'pull') return d; // Zug verschiebt seinen ganzen Weg selbst
    this._skipBody = a.b.handle;
    this._sweep(d.x, d.y, d.z);
    this._skipBody = null;
    return d;
  }
  /** Schiebt die Figur aus Körpern heraus, die sich in sie hineinbewegt haben. */
  _unstick(dt) {
    const { phys } = this.ctx, p = this.pos;
    let stuck = false;
    for (let k = 0; k < 4; k++) {
      const list = this._hits; list.length = 0;
      phys.intersectionsWithShape(at(S1, p.x, p.y + MID, p.z), NO_ROT, this.capsule, this._onHit, this.flags, this.groups, undefined, undefined, this.solid);
      stuck = list.length > 0;
      if (!stuck) break;
      for (const h of list) {
        const s = h.contactShape(this.capsule, at(S1, p.x, p.y + MID, p.z), NO_ROT, 0.02);
        if (!s || s.distance >= 0) continue;
        const m = Math.min(0.5, 0.035 - s.distance);
        p.x += s.normal1.x * m; p.y += s.normal1.y * m; p.z += s.normal1.z * m;
        if (s.normal1.y > 0.7 && this.vel.y < 0) this.vel.y = 0;
      }
    }
    this.t.crush = stuck ? this.t.crush + dt : 0;
    if (this.t.crush > 0.3) this.fall('eingeklemmt');
  }

  // ---------- Kante ----------
  _findLedge(dx, dz, minH, maxH) {
    const p = this.pos, F = this.flags | this.ctx.RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC;
    for (const r of LEDGE_R) {
      const y0 = p.y + maxH + 0.05;
      const top = this._ray(p.x + dx * r, y0, p.z + dz * r, 0, -1, 0, maxH + 0.05 - minH, F);
      if (!top || top.d < 1e-4 || top.n.y < 0.75) continue;
      const y = y0 - top.d;
      const face = this._ray(p.x, y - 0.07, p.z, dx, 0, dz, r + 0.05, F);
      if (!face || face.d < 1e-4 || Math.abs(face.n.y) > 0.4) continue;
      const l = Math.hypot(face.n.x, face.n.z), nx = face.n.x / l, nz = face.n.z / l;
      if (dx * nx + dz * nz > -0.4) continue;
      const info = this._info(top.c);
      if (info?.tag === 'glatt') continue;
      const ex = p.x + dx * face.d, ez = p.z + dz * face.d;
      const sx = ex - nx * (R + 0.08), sz = ez - nz * (R + 0.08);
      const g = this._ray(sx, y + 0.5, sz, 0, -1, 0, 0.8, F); // Absätze direkt hinter der Kante
      if (!g || g.d < 1e-4 || g.n.y < 0.64) continue;
      const sy = Math.max(y, y + 0.5 - g.d) + 0.01;
      if (!this._free(sx, sy, sz) || !this._free(ex + nx * (SKIN + 0.02), sy, ez + nz * (SKIN + 0.02))) continue;
      return { y, ex, ez, nx, nz, c: top.c, id: info?.id ?? null, sx, sy, sz };
    }
    return null;
  }
  _startPull(x, y, z, time, c = null) {
    this.mode = 'pull';
    this.pull = { t: 0, time, a: { x: this.pos.x, y: this.pos.y, z: this.pos.z }, b: { x, y, z } };
    this.vel.set(0, 0, 0); this.t.buffer = 0;
    this._attach(c);
  }
  _tryGrab(w) {
    if (this.t.cool > 0 || this.vel.y > 2.5) return false;
    let dx = w.x, dz = w.z; const l = Math.hypot(dx, dz);
    if (l > 0.25) { dx /= l; dz /= l; } else { dx = -Math.sin(this.yaw); dz = -Math.cos(this.yaw); }
    const climb = this._climbHit(dx, dz);
    if (climb && l > 0.25) { this._startClimb(climb); return true; }
    const e = this._findLedge(dx, dz, 0.12, TUNE.reach);
    if (!e || e.y > this.takeoffY + TUNE.ledgeMax) return false;
    const rel = e.y - this.pos.y;
    if (rel < 1.0) { // niedrig: gleich drüber, aber nur wenn man auch hin will
      if (l < 0.25) return false;
      this._startPull(e.sx, e.sy, e.sz, 0.16 + rel * 0.16, e.c); return true;
    }
    this.mode = 'ledge'; this.ledge = e; this.holdId = e.id; this.vel.set(0, 0, 0);
    this.t.push = this.t.back = 0;
    this._emit('player:grab');
    this._hangTo(e, 1);
    this._attach(e.c);
    return true;
  }
  _hangTo(e, k) {
    const p = this.pos;
    this.yaw += wrap(Math.atan2(e.nx, e.nz) - this.yaw) * k;
    this._sweep((e.ex + e.nx * SKIN - p.x) * k, (e.y - TUNE.hang - p.y) * k, (e.ez + e.nz * SKIN - p.z) * k);
  }

  // ---------- Klettern ----------
  _climbHit(dx, dz, len = R + 0.4, ox = 0, oy = 0, oz = 0) {
    const p = this.pos;
    for (const h of CLIMB_H) {
      const r = this._ray(p.x + ox, p.y + oy + h, p.z + oz, dx, 0, dz, len);
      if (!r || r.d < 1e-4 || Math.abs(r.n.y) > 0.5) continue;
      const info = this._info(r.c);
      if (!info?.climb) continue;
      const l = Math.hypot(r.n.x, r.n.z), nx = r.n.x / l, nz = r.n.z / l;
      if (dx * nx + dz * nz > -0.4) continue;
      return { nx, nz, d: r.d * -(dx * nx + dz * nz), h, c: r.c, id: info.id ?? null };
    }
    return null;
  }
  _startClimb(h) {
    this.mode = 'climb'; this.wall = h; this.holdId = h.id; this.vel.set(0, 0, 0); this.t.lost = 0;
    this.climbRaw = null;
    this._emit('player:grab');
    this._attach(h.c);
  }
  _climb(dt, m, w, inp) {
    const W = this.wall; let { nx, nz } = W;
    if (inp.use.pressed) return this._drop(0.45);
    if (this.t.buffer > 0) { // hoch: kurzer Satz nach oben; sonst Absprung von der Wand
      this.t.buffer = 0;
      const up = m.y > 0.3, side = this._side(m, w, nx, nz);
      this._drop(up ? 0.22 : 0.35);
      this.vel.set((up ? 0 : nx * 4) + nz * side * 3, up ? 5.6 : 5.8, (up ? 0 : nz * 4) - nx * side * 3);
      this._emit('player:jump');
      return;
    }
    const moving = Math.hypot(m.x, m.y) > 0.2;
    const f = this.view.forward(), face = -(f.x * nx + f.z * nz);
    if (!moving) this.climbRaw = null;
    else if (this.climbRaw === null) this.climbRaw = Math.abs(face) > 0.35; // Steuerart gilt, bis der Stick losgelassen wird
    const up = this.climbRaw === false ? -(w.x * nx + w.z * nz) : m.y;
    const side = this._side(m, w, nx, nz);
    // Oben angekommen?
    if (up > 0.3) {
      const e = this._findLedge(-nx, -nz, 0.1, 1.55);
      if (e) return this._startPull(e.sx, e.sy, e.sz, 0.22 + (e.y - this.pos.y) * 0.14, e.c);
    }
    const dy = up * TUNE.climbUp * dt, ds = side * TUNE.climbSide * dt;
    const sx = nz * ds, sz = -nx * ds, len = R + 0.45;
    let hit = null, mx = 0, my = 0, mz = 0;
    // Nur dorthin, wo noch Griffe sind: erst schräg, dann einzeln
    for (const [a, b] of [[1, 1], [1, 0], [0, 1]]) {
      hit = this._climbHit(-nx, -nz, len, sx * b, dy * a, sz * b);
      if (hit) { mx = sx * b; my = dy * a; mz = sz * b; break; }
    }
    hit ??= this._climbHit(-nx, -nz, len);
    if (!hit) {
      this.t.lost += dt;
      if (this.t.lost > TUNE.climbGrace) this._drop(0);
      return;
    }
    this.t.lost = 0; this.wall = hit; this.holdId = hit.id; ({ nx, nz } = hit);
    const corr = clamp(SKIN - hit.d, -3 * dt, 3 * dt);
    const got = this._sweep(mx + nx * corr, my, mz + nz * corr);
    this.vel.set(got.x / dt, got.y / dt, got.z / dt);
    this.yaw += wrap(Math.atan2(nx, nz) - this.yaw) * Math.min(1, 12 * dt);
    this._attach(hit.c);
    if (up < -0.2) { const g = this._probe(0.06); if (g && g.ny > 0.64) { this._land(g, 0); this.t.cool = 0.15; } }
  }
  /** Seitwärts entlang der Wand, positiv = rechts mit Blick zur Wand. */
  _side(m, w, nx, nz) { return this.climbRaw === false ? w.x * nz - w.z * nx : m.x * (this.view.right().x * nz - this.view.right().z * nx < -0.35 ? -1 : 1); }

  _drop(cool) {
    this.mode = 'air'; this.takeoffY = this.pos.y; this.holdId = null; this.ledge = this.wall = null;
    this.vel.set(this.platVel.x, 0, this.platVel.z); this.airBase.x = this.airBase.z = 0;
    this.anchor = null; this.t.cool = cool; this.t.coyote = 0; this.t.air = 0;
  }

  // ---------- Gefährten hochziehen ----------
  /** Weg für den Gefährten zu mir nach oben, oder null. */
  _pullPath() {
    const b = this.mate, p = this.pos;
    if (!b || this.mode !== 'ground' || b.mode === 'down' || b.mode === 'pull' || b.locked) return null;
    const dy = p.y - b.pos.y, dx = b.pos.x - p.x, dz = b.pos.z - p.z, d = Math.hypot(dx, dz);
    if (dy < TUNE.pullMin || dy > TUNE.pullMax || d > TUNE.pullDist || d < 0.2) return null;
    if (dy < 1 && b.mode === 'ground') return null;
    const ux = dx / d, uz = dz / d;
    let to = null;
    for (const [s, f] of [[0.7, 0], [-0.7, 0], [0, -0.8], [0, 0]]) {
      const x = p.x - uz * s + ux * f, z = p.z + ux * s + uz * f;
      const g = b._ray(x, p.y + 0.4, z, 0, -1, 0, 0.7);
      if (g && g.d > 1e-4 && g.n.y > 0.64 && b._free(x, p.y + 0.41 - g.d, z)) { to = { x, y: p.y + 0.41 - g.d, z }; break; }
    }
    if (!to) return null;
    for (const out of [0, 0.3]) { // Kopf frei nach oben, dann hinüber?
      const x = b.pos.x + ux * out, z = b.pos.z + uz * out, y0 = b.pos.y + 1.3, y1 = to.y + 0.9;
      const free = (from, dir, len) => len <= 0 || !this.ctx.phys.castShape(from, NO_ROT, dir, b.hand, 0, len, true, b.flags, b.groups, undefined, undefined, b.solid);
      const hx = to.x - x, hz = to.z - z, hl = Math.hypot(hx, hz) || 1;
      if (free({ x, y: y0, z }, { x: 0, y: 1, z: 0 }, y1 - y0) && free({ x, y: Math.max(y0, y1), z }, { x: hx / hl, y: 0, z: hz / hl }, hl)) return { to, dy };
    }
    return null;
  }
  _help(inp) {
    this.reaching = false; this.canPull = false;
    const path = this._pullPath();
    if (!path) return false;
    this.canPull = true;
    if (!inp.use.down || this.locked) return false;
    this.reaching = true;
    const b = this.mate, bi = this.ctx.input?.get?.(b.idx);
    // Wer unten steht, sagt mit Sprung oder Benutzen ja; wer springt oder hängt, wird sofort gegriffen
    if (b.mode !== 'ground' || bi?.jump.down || bi?.use.down) {
      b.ledge = b.wall = null; b.holdId = null;
      b._startPull(path.to.x, path.to.y, path.to.z, 0.45 + path.dy * 0.1);
      const c = this.anchor?.c; if (c) b._attach(c);
      this._emit('player:pull', { from: this.idx, idx: b.idx });
      this.ctx.input?.rumble?.(this.idx, 0.5, 200); this.ctx.input?.rumble?.(b.idx, 0.5, 200);
    }
    return true;
  }

  // ---------- Sturz und Rückkehr ----------
  fall(reason = 'sturz') {
    if (this.mode === 'down') return;
    this.mode = 'down'; this.t.down = TUNE.downTime; this.vel.set(0, 0, 0); this.anchor = null; this.holdId = null; this.groundId = null;
    this.power.active = false;
    this.obj.visible = false;
    this._emit('player:down', { reason });
  }
  respawn() {
    const m = this.mate, r = this.ctx.director?.returnPoint?.(this.idx);
    let p = null, yaw = 0;
    if (r) { p = { x: r[0], y: r[1], z: r[2] }; yaw = r[3] ?? 0; }
    else if (m && m.mode !== 'down') { p = this._spotNear(m.safePos); yaw = m.safeYaw; }
    if (!p) { p = this.safePos; yaw = this.safeYaw; }
    this._place(p, yaw);
    this._emit('player:back');
  }
  _spotNear(c) {
    for (let k = 0; k < 9; k++) {
      const a = k * Math.PI / 4, r = k < 8 ? 0.9 : 0, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      const g = this._ray(x, c.y + 0.6, z, 0, -1, 0, 1);
      if (g && g.d > 1e-4 && g.n.y > 0.7 && this._free(x, c.y + 0.62 - g.d, z)) return { x, y: c.y + 0.62 - g.d, z };
    }
    return null;
  }
  _place(v, yaw) {
    this.pos.set(v.x, v.y, v.z); this.vel.set(0, 0, 0); this.yaw = yaw;
    this.mode = 'air'; this.anchor = this.ledge = this.wall = null; this.groundId = this.holdId = null;
    this.smY = 0; this.takeoffY = v.y; this.airBase.x = this.airBase.z = 0; this.reaching = this.canPull = false;
    for (const k in this.t) this.t[k] = 0;
    this.collider.setTranslation({ x: v.x, y: v.y + MID, z: v.z });
    this.obj.visible = true;
    this._pose();
    this.view.snap(yaw);
    this.was.copy(this.now); this.wasYaw = yaw; this.present(1); // nach dem Versetzen nicht verwischen
  }
  teleport(v, yaw = this.yaw) {
    const p = Array.isArray(v) ? { x: v[0], y: v[1], z: v[2] } : v;
    this._place(p, yaw);
    this.safePos.copy(this.pos); this.safeYaw = yaw; this.spawn.copy(this.pos); this.spawnYaw = yaw;
  }
  lock(b = true) { this.locked = !!b; if (b) { this.t.buffer = 0; this.power.active = false; } }

  // ---------- Takt ----------
  update(dt) {
    this.was.copy(this.now); this.wasYaw = this.yaw; this.view.keep();
    this._tick(dt);
  }
  /** Je Bild vor dem Zeichnen: Figur und Kamera zwischen den letzten zwei Takten (alpha 0..1). */
  present(alpha = this.ctx.alpha ?? 1) {
    this.obj.position.lerpVectors(this.was, this.now, alpha);
    this.obj.rotation.y = this.wasYaw + wrap(this.yaw - this.wasYaw) * alpha;
    this.view.present(alpha);
  }
  _tick(dt) {
    const T = this.t, inp = this.ctx.input?.get?.(this.idx) ?? IDLE;
    for (const k of TIMERS) T[k] = Math.max(0, T[k] - dt);
    const raw = this.locked ? IDLE : inp;
    const m = this.view.steersAim() ? NONE : raw.move;
    if (raw.jump.pressed) T.buffer = TUNE.buffer;
    // Wunschrichtung relativ zur Kamera
    const f = this.view.forward(), r = this.view.right();
    const w = this._w; w.x = r.x * m.x + f.x * m.y; w.z = r.z * m.x + f.z * m.y;

    if (this.mode === 'down') {
      T.down -= dt;
      if (T.down <= 0 || this.ctx.q?.has?.('god')) this.respawn();
      this.view.update(dt, raw);
      return;
    }
    const carried = this._carry(dt);
    if (this.mode !== 'pull') this._unstick(dt);
    if (this.mode === 'down') return;

    if (this.mode === 'ground' || this.mode === 'air') this._walk(dt, w, raw);
    else if (this.mode === 'climb') this._climb(dt, m, w, raw);
    else if (this.mode === 'ledge') this._hang(dt, m, w, raw);
    else if (this.mode === 'pull') this._pulling(dt, w, carried);

    if (this.mode === 'ground' || this.mode === 'air') {
      const kill = this.ctx.world?.killY;
      if ((typeof kill === 'number' && this.pos.y < kill) || this.pos.y < this.safePos.y - TUNE.killDrop) this._abyss(kill);
    }
    this.smY *= Math.exp(-13 * dt);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    this._pose(dt);
    this.view.update(dt, raw);
    this._aim();
  }
  _abyss(kill) {
    // Tiefer Fall, aber fester Boden in Sicht (große Treppe, Rutsche): weiterspielen
    const under = this._ray(this.pos.x, this.pos.y + 0.5, this.pos.z, 0, -1, 0, 12);
    if (under && !(typeof kill === 'number' && this.pos.y < kill)) return;
    this.fall('sturz');
  }

  _walk(dt, w, inp) {
    const v = this.vel, T = this.t, p = this.pos;
    const was = this.mode === 'ground';
    const hold = was && this._help(inp);
    if (!was) this.reaching = this.canPull = false;
    if (hold) { w.x = w.z = 0; T.buffer = 0; }

    // Griff an Kletterwand vom Boden aus: kurz dagegen drücken
    const wl = Math.hypot(w.x, w.z);
    if (was && wl > 0.4 && T.cool <= 0) {
      const c = this._climbHit(w.x / wl, w.z / wl, R + 0.2);
      T.push = c && c.h > 0.3 ? T.push + dt : 0;
      if (T.push > 0.1) { T.push = 0; this._startClimb(c); return; }
    } else T.push = 0;

    // Waagerecht: zur Wunschgeschwindigkeit hin beschleunigen
    const bx = was ? 0 : this.airBase.x, bz = was ? 0 : this.airBase.z;
    const tx = w.x * TUNE.speed + bx, tz = w.z * TUNE.speed + bz;
    const ex = tx - v.x, ez = tz - v.z, el = Math.hypot(ex, ez);
    if (el > 1e-6) {
      const against = v.x * w.x + v.z * w.z < 0;
      const a = was ? (wl < 0.05 ? TUNE.brake : against ? TUNE.turn : TUNE.accel) : (wl < 0.05 ? TUNE.airBrake : TUNE.airAccel);
      const k = Math.min(1, a * dt / el); v.x += ex * k; v.z += ez * k;
    }
    const mt = this.mate; // sanft auseinander, die Gefährten blockieren sich nie
    if (was && mt?.mode === 'ground' && Math.abs(mt.pos.y - p.y) < 1) {
      const dx = p.x - mt.pos.x, dz = p.z - mt.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.6 && d > 1e-3) { const s = (0.6 - d) * 25 * dt; v.x += dx / d * s; v.z += dz / d * s; }
    }

    // Sprung
    if (was) { T.coyote = TUNE.coyote; this.takeoffY = p.y; }
    let jumped = false;
    if (T.buffer > 0 && T.coyote > 0) {
      T.buffer = T.coyote = 0; jumped = true;
      this.airBase.x = this.platVel.x; this.airBase.z = this.platVel.z;
      if (was) { v.x += this.platVel.x; v.z += this.platVel.z; }
      v.y = TUNE.jumpV + clamp(this.platVel.y, 0, 3) * 0.5;
      this.mode = 'air'; this.anchor = null; this.groundId = null; T.air = 0; this.jumpHeld = true;
      this._emit('player:jump');
    }
    if (!inp.jump.down) this.jumpHeld = false;

    let dy;
    if (this.mode === 'ground') { v.y = 0; dy = -0.04; }
    else {
      if (!jumped && this._tryGrab(w)) return;
      let g = v.y > 0 ? TUNE.gravUp * (this.jumpHeld ? 1 : TUNE.gravCut) : TUNE.gravDown;
      const v0 = v.y; v.y = Math.max(-TUNE.maxFall, v.y - g * dt);
      dy = (v0 + v.y) / 2 * dt; T.air += dt;
    }
    const dx = v.x * dt, dz = v.z * dt, stepping = this.mode === 'ground';
    const got = this._sweep(dx, dy, dz, stepping);
    const grounded = this.cc.computedGrounded();
    // Rapier zieht Figuren selbst mit bewegten Körpern mit; das macht hier schon _carry, also den doppelten Anteil abziehen
    const pv = this.platVel, pl = stepping ? Math.hypot(pv.x, pv.z) : 0;
    if (stepping && pv.y > 1e-3 && got.y > 0) { const e = Math.min(got.y, pv.y * dt * 1.05); got.y -= e; p.y -= e; this.collider.setTranslation(at(S1, p.x, p.y + MID, p.z)); }
    if (pl > 1e-3) {
      const ux = pv.x / pl, uz = pv.z / pl, extra = clamp((got.x - dx) * ux + (got.z - dz) * uz, 0, pl * dt * 1.05);
      if (extra > 1e-5) { got.x -= ux * extra; got.z -= uz * extra; p.x -= ux * extra; p.z -= uz * extra; this.collider.setTranslation(at(S1, p.x, p.y + MID, p.z)); }
    }

    if (stepping && dx * dx + dz * dz < 1e-10 && Math.hypot(got.x, got.y, got.z) < 0.004) { // im Stand nicht die Schräge hinunterkriechen
      p.x -= got.x; p.y -= got.y; p.z -= got.z; got.x = got.y = got.z = 0; this.collider.setTranslation(at(S1, p.x, p.y + MID, p.z));
    }
    const stepped = stepping && Math.hypot(got.x, got.z) < Math.hypot(dx, dz) * 0.8 && this._step(dx - got.x, dz - got.z);

    // An Wänden Tempo verlieren, aber entlang gleiten
    const want = Math.hypot(dx, dz);
    if (!stepped && want > 1e-5 && Math.hypot(got.x, got.z) < want * 0.95) {
      const n = this.cc.numComputedCollisions();
      for (let i = 0; i < n; i++) {
        const c = this.cc.computedCollision(i), nn = c?.normal1;
        if (!nn || Math.abs(nn.y) > 0.5) continue;
        const l = Math.hypot(nn.x, nn.z), ax = nn.x / l, az = nn.z / l;
        let into = v.x * ax + v.z * az;
        const g = (got.x * ax + got.z * az) / dt;
        if (into < 0 && g > into) { into -= Math.min(0, g); v.x -= ax * into; v.z -= az * into; }
      }
    }
    if (v.y > 0 && got.y < dy * 0.4) v.y = 0; // Kopf angestoßen

    // Boden?
    let probe = v.y <= 0.01 ? this._probe(stepping ? 0.12 : 0.05) : null, down = 0;
    if (stepping && !probe) { // Rapiers Bodenhaftung verfehlt manche Treppenstufe: selbst nachsetzen
      probe = this._probe(TUNE.snap);
      if (probe && probe.ny <= 0.64) { // auf einer Stufenkante: zählt, wenn unter der Mitte Boden liegt
        const g = this._ray(p.x, p.y + 0.1, p.z, 0, -1, 0, TUNE.snap + 0.1);
        if (g && g.n.y > 0.64) probe.ny = 1;
      }
      if (probe && probe.ny > 0.64) down = this._sweep(0, -probe.d - 0.02, 0).y; else probe = null;
    }
    if (v.y <= 0.01 && probe && (probe.ny > 0.64 || grounded)) {
      if (stepping && !stepped && Math.abs(got.y + down) > 0.1) this.smY = clamp(this.smY - got.y - down, -0.45, 0.45); // Stufe: Bild gleitet nach
      const impact = -v.y;
      if (!was || jumped) this._land(probe, impact); else { this.groundId = this._info(probe.c)?.id ?? null; this._attach(probe.c); }
      this._safe(dt, probe);
    } else if (was && !jumped) { // über die Kante gelaufen
      this.mode = 'air'; this.anchor = null; this.groundId = null; this.jumpHeld = false; T.air = 0;
      this.airBase.x = this.platVel.x; this.airBase.z = this.platVel.z; v.x += this.platVel.x; v.z += this.platVel.z; v.y = 0;
    }
    // Blick: beim Leuchten zum Ziel, sonst in Laufrichtung
    let goal = null;
    if (this.power.active && this.idx === 1) goal = this.view.yaw;
    else if (wl > 0.15) goal = Math.atan2(-w.x, -w.z);
    if (goal !== null) this.yaw += clamp(wrap(goal - this.yaw), -14 * dt, 14 * dt);
  }
  _land(probe, impact) {
    this.mode = 'ground'; this.holdId = null; this.wall = null;
    const b = probe.c.parent(), pv = b?.isKinematic() ? b.linvel() : null; // am Boden zählt das Tempo relativ zur Plattform
    if (pv) { this.vel.x -= pv.x; this.vel.z -= pv.z; }
    this.vel.y = 0; this.airBase.x = this.airBase.z = 0;
    this.takeoffY = this.pos.y;
    this.groundId = this._info(probe.c)?.id ?? null;
    this._attach(probe.c);
    if (impact > 3) { this.t.land = 0.18; this._emit('player:land', { speed: impact }); if (impact > 12) this.ctx.input?.rumble?.(this.idx, 0.4, 120); }
  }
  /** Letzter sicherer Stand: fest, für beide da, nicht direkt am Rand. */
  _safe(dt, probe) {
    this.t.safe -= dt;
    if (this.t.safe > 0) return;
    const b = this._info(probe.c), body = probe.c.parent();
    if ((body && !body.isFixed()) || b?.brush?.moving || (b && b.only !== null && b.only !== undefined) || b?.brush?.hidden || b?.tag === 'gefahr') return;
    const p = this.pos;
    for (const [x, z] of [[0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]) if (!this._ray(p.x + x, p.y + 0.3, p.z + z, 0, -1, 0, 0.9)) return;
    this.safePos.copy(p); this.safeYaw = this.yaw; this.t.safe = 0.25;
  }

  _hang(dt, m, w, inp) {
    const T = this.t, e = this.ledge;
    const to = -(w.x * e.nx + w.z * e.nz);
    // Kante noch da? (fährt mit, kann verschwinden)
    const n = this._findLedge(-e.nx, -e.nz, 0.9, TUNE.reach + 0.1);
    if (!n) { T.lost += dt; if (T.lost > TUNE.climbGrace) return this._drop(0.2); this._attach(e.c); return; }
    T.lost = 0; this.ledge = n; this.holdId = n.id;
    T.push = to > 0.5 ? T.push + dt : 0; T.back = to < -0.6 ? T.back + dt : 0;
    if (inp.use.pressed || T.back > 0.25) return this._drop(0.45);
    if (T.buffer > 0 || T.push > 0.16) return this._startPull(n.sx, n.sy, n.sz, 0.42, n.c);
    this._hangTo(n, Math.min(1, 14 * dt));
    const side = w.x * e.nz - w.z * e.nx; // hangeln
    if (Math.abs(side) > 0.5) {
      const d = Math.sign(side) * 1.3 * dt, x = this.pos.x, z = this.pos.z, y = this.pos.y;
      this._sweep(e.nz * d, 0, -e.nx * d);
      if (!this._findLedge(-e.nx, -e.nz, 0.9, TUNE.reach + 0.1)) { this.pos.set(x, y, z); this.collider.setTranslation({ x, y: y + MID, z }); }
    }
    this._attach(n.c);
  }
  _pulling(dt, w, d) {
    const q = this.pull, p = this.pos;
    if (d) for (const e of [q.a, q.b]) { e.x += d.x; e.y += d.y; e.z += d.z; }
    q.t = Math.min(1, q.t + dt / q.time);
    const ease = (t) => t * t * (3 - 2 * t), u = ease(clamp(q.t / 0.7, 0, 1)), h = ease(clamp((q.t - 0.5) / 0.5, 0, 1));
    p.set(q.a.x + (q.b.x - q.a.x) * h, q.a.y + (q.b.y - q.a.y) * u, q.a.z + (q.b.z - q.a.z) * h);
    this.collider.setTranslation(at(S1, p.x, p.y + MID, p.z));
    if (q.b.x !== q.a.x || q.b.z !== q.a.z) this.yaw += wrap(Math.atan2(q.a.x - q.b.x, q.a.z - q.b.z) - this.yaw) * Math.min(1, 12 * dt);
    const c = this.anchor?.c; if (c) this._attach(c);
    if (q.t < 1) return;
    this.pull = null; this.mode = 'air'; this.anchor = null; this.holdId = null; this.t.cool = 0; this.takeoffY = p.y; this.t.air = 0;
    this.t.coyote = TUNE.coyote; // Sprung direkt aus dem Hochziehen
    this.vel.set(w.x * 3, -0.5, w.z * 3); this.airBase.x = this.airBase.z = 0;
  }

  // ---------- Blick, Figur ----------
  _aim() {
    const p = this.pos;
    this.eye.set(p.x, p.y + this.smY + 1.5, p.z);
    this.view.aimFrom(this.eye, this.aim);
  }
  _pose(dt = 0) {
    const p = this.pos, v = this.platVel, k = this.anchor ? 1 / 60 : 0; // Plattform ist beim Zeichnen schon einen Takt weiter
    this.now.set(p.x + v.x * k, p.y + v.y * k + this.smY, p.z + v.z * k);
    const T = this.t, M = this.mode;
    this.anim = M === 'climb' ? 'climb' : M === 'ledge' ? 'ledge' : M === 'pull' ? 'pull' : M === 'down' ? 'down'
      : M === 'air' ? (this.vel.y > 0 ? 'jump' : T.air > 0.12 ? 'fall' : 'run')
      : this.reaching ? 'crouch' : this.speed > 3 ? 'run' : this.speed > 0.4 ? 'walk' : T.land > 0 ? 'land' : 'idle';
    this._animate?.(this, dt);
  }
  /** Ersetzt die Ersatzfigur. animate(player, dt) läuft jeden Takt nach dem Setzen von .anim und .speed. */
  setModel(object3d, animate = null) {
    this.obj.clear(); this.obj.add(object3d); this._animate = animate;
  }
  _figure() { // schlichte Ersatzfigur, bis KERN ein Modell einsetzt
    const { THREE } = this.ctx;
    if (!THREE.CapsuleGeometry) return;
    const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
    const add = (g, c, x, y, z) => { const me = new THREE.Mesh(g, mat(c)); me.position.set(x, y, z); this.obj.add(me); return me; };
    add(new THREE.CapsuleGeometry(0.22, 0.55, 2, 6), COLORS[this.idx], 0, 1.05, 0);
    add(new THREE.SphereGeometry(0.15, 7, 5), 0xb98058, 0, 1.6, 0);
    add(new THREE.BoxGeometry(0.2, 0.05, 0.08), 0x2a1a12, 0, 1.62, -0.12);
    const legs = [-0.11, 0.11].map((x) => { const g = new THREE.CapsuleGeometry(0.085, 0.5, 1, 5); g.translate(0, -0.32, 0); return add(g, 0x4a3a2c, x, 0.75, 0); });
    const arms = [-0.29, 0.29].map((x) => { const g = new THREE.CapsuleGeometry(0.06, 0.42, 1, 5); g.translate(0, -0.25, 0); return add(g, COLORS[this.idx], x, 1.38, 0); });
    let ph = 0;
    this._animate = (p, dt) => {
      const a = p.anim, up = a === 'climb' || a === 'ledge' || a === 'pull';
      ph += (up ? Math.hypot(p.vel.x, p.vel.y, p.vel.z) * 3 : p.speed * 2) * dt;
      const s = Math.sin(ph) * Math.min(1, p.speed / 4) * 0.8;
      legs[0].rotation.x = a === 'jump' ? 0.6 : s; legs[1].rotation.x = a === 'jump' ? -0.3 : -s;
      const lift = up ? 2.8 + Math.sin(ph) * 0.25 : p.reaching ? 0.9 : 0;
      arms[0].rotation.x = lift || -s; arms[1].rotation.x = up ? 2.8 - Math.sin(ph) * 0.25 : p.power.active ? 1.5 : lift || s;
    };
  }
  _emit(name, data = {}) { this.ctx.bus?.emit?.(name, { idx: this.idx, player: this, pos: this.pos, ...data }); }
  dispose() {
    this.ctx.playerColliders?.delete(this.collider.handle);
    this.ctx.phys.removeCollider(this.collider, false); this.ctx.phys.removeCharacterController(this.cc);
    this.obj.removeFromParent();
  }
}
const OFF = { down: false, pressed: false, released: false }, NONE = { x: 0, y: 0 };
const IDLE = { move: NONE, look: NONE, jump: OFF, use: OFF, power: OFF, powerAlt: OFF, pause: OFF };
export default Player;
