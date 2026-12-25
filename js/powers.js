// Kräfte: Licht (Arun: halten und zielen) und Klang (Tārā: kurz tippen = Puls, halten = anhaltender Ton).
// Regel: Deine Kraft trägt nie dich, nur den anderen. Deshalb wirkt das Licht nie auf das, woran Arun selbst steht oder hängt,
// und beim Klang geht der Stein, auf dem Tārā steht, als excludeId an puzzles.onSound.
// Zweite Krafttaste rastet die Kraft ein (gehen, ohne zu halten); noch einmal drücken löst sie.
const RAD = Math.PI / 180;
export const POWER = {
  range: 30, cone: 7 * RAD,                 // darauf ist das Level gebaut
  pulse: 10, hold: 14, tap: 0.25,
  snap: 10 * RAD, snapAuto: 20 * RAD, slow: 9 * RAD, keep: 5 * RAD,
};
const TAGS = /^(licht|spiegel|kristall)$/, RINGS = 4;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Powers {
  constructor(ctx) {
    this.ctx = ctx;
    const { THREE, RAPIER } = ctx, V = () => new THREE.Vector3();
    this.light = { on: false, from: V(), dir: new THREE.Vector3(0, 0, -1), length: 0, targets: [], lock: null };
    this.sound = { on: false, holding: false, radius: 0, t: 0 };
    this.latch = [false, false];
    this._d = V(); this._want = V(); this._p = V(); this._l = V(); this._pos = V(); this._was = new THREE.Vector3(0, 0, -1); this._wasLen = 0;
    this._q = new THREE.Quaternion(); this._half = V(); this._near = { angle: 0, l: 0 };
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    this._all = [];
    this._through = (c) => { // Māyā (only) und Spieler sind für den Strahl durchlässig
      if (ctx.playerColliders?.has(c.handle)) return false;
      const o = ctx.world?.info?.(c.handle)?.only; return o === null || o === undefined;
    };
    this._visuals();
  }
  setEnabled(idx, b) { const p = this.ctx.players[idx]; if (p) p.canPower = !!b; if (!b) this._stop(idx); }

  _stop(idx) {
    this.latch[idx] = false;
    const p = this.ctx.players[idx]; if (!p) return;
    const was = p.power.on;
    p.power.on = p.power.active = p.power.latched = false;
    if (idx === 0) { this.sound.on = this.sound.holding = false; this.sound.t = 0; }
    else { this.light.on = false; this.light.targets.length = 0; this.light.lock = null; p.view.friction = 1; }
    if (was) this._emit('power:off', idx);
  }

  update(dt) {
    this._was.copy(this.light.dir); this._wasLen = this.light.length;
    for (const p of this.ctx.players) {
      const i = p.idx, inp = this.ctx.input.get(i);
      const can = p.canPower !== false && !p.locked && p.mode !== 'down';
      if (can && inp.powerAlt.pressed) this.latch[i] = !this.latch[i];
      if (inp.power.pressed) this.latch[i] = false;
      if (!can || !(inp.power.down || this.latch[i])) {
        if (i === 0 && can && p.power.on && inp.power.released && this.sound.t < POWER.tap) this._pulse(p, dt);
        this._stop(i); continue;
      }
      const fresh = !p.power.on;
      p.power.on = p.power.active = true; p.power.latched = this.latch[i];
      if (fresh) this._emit('power:on', i);
      if (i === 0) this._klang(p, dt, fresh); else this._licht(p, dt, fresh);
    }
    this._rings(dt);
  }

  // ---------- Klang ----------
  _from(p) { return this._pos.set(p.pos.x, p.pos.y + 1, p.pos.z); }
  _pulse(p, dt) {
    this.sound.radius = POWER.pulse;
    this._ring(p.pos, POWER.pulse, 0.45, 0.8);
    this.ctx.input.rumble?.(0, 0.35, 90);
    this.ctx.puzzles?.onSound?.(this._from(p), POWER.pulse, 'pulse', dt, p.groundId);
    this._emit('power:pulse', 0);
  }
  _klang(p, dt, fresh) {
    const S = this.sound;
    if (fresh) S.t = this.latch[0] ? POWER.tap : 0;
    S.on = true; S.t += dt; S.holding = S.t >= POWER.tap;
    if (!S.holding) return;
    S.radius = POWER.hold;
    this._next -= dt;
    if (!(this._next > 0)) { this._next = 0.5; this._ring(p.pos, POWER.hold, 1.4, 0.35); }
    this.ctx.puzzles?.onSound?.(this._from(p), POWER.hold, 'hold', dt, p.groundId);
  }

  // ---------- Licht ----------
  _targets(p) { // Handles aller Ziele, ohne das, was Arun selbst trägt
    const out = this._all, w = this.ctx.world, z = this.ctx.puzzles; out.length = 0;
    const add = (h) => { if (h && h.id !== p.groundId && h.id !== p.holdId) out.push(h); };
    if (z?.lightTargets) for (const id of z.lightTargets()) add(w.handle(id));
    else for (const h of w?.all ?? []) if (h.id !== null && (h.def?.hidden || TAGS.test(h.def?.tag ?? ''))) add(h);
    return out;
  }
  _hit(from, dir, len) {
    const { phys, RAPIER, world } = this.ctx, r = this.ray;
    r.origin.x = from.x; r.origin.y = from.y; r.origin.z = from.z; r.dir.x = dir.x; r.dir.y = dir.y; r.dir.z = dir.z;
    const h = phys.castRay(r, len, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, this._through);
    if (!h) return len;
    this._hitId = world?.info?.(h.collider.handle)?.id ?? null;
    return h.timeOfImpact ?? h.toi;
  }
  /** Punkt des Ziel-Quaders, der dem Strahl am nächsten liegt → _p; dazu Winkel und Abstand. */
  _nearest(from, dir, h) {
    const s = h.def?.size, half = this._half, q = h.quat ?? h.mesh.quaternion, c = h.pos ?? h.mesh.position, p = this._p, l = this._l, N = this._near;
    if (Array.isArray(s)) half.set(s[0] / 2, s[1] / 2, s[2] / 2); else half.setScalar((typeof s === 'number' ? s : 1) / 2);
    this._q.copy(q).invert();
    let t = Math.max(0, l.copy(c).sub(from).dot(dir));
    for (let k = 0; k < 6; k++) {
      l.copy(dir).multiplyScalar(t).add(from).sub(c).applyQuaternion(this._q);
      l.x = clamp(l.x, -half.x, half.x); l.y = clamp(l.y, -half.y, half.y); l.z = clamp(l.z, -half.z, half.z);
      p.copy(l).applyQuaternion(q).add(c);
      // Bei schräg liegenden Brücken den Punkt suchen, der auch im Winkel am nächsten ist
      const n = Math.max(0, l.copy(p).sub(from).dot(dir));
      if (Math.abs(n - t) < 0.01) break; t = n;
    }
    l.copy(p).sub(from); N.l = l.length();
    N.angle = N.l < 0.05 ? 0 : Math.acos(clamp(l.dot(dir) / N.l, -1, 1));
    return N;
  }
  _sees(from, h, l) { // freie Sicht zu _p
    if (l < 0.05) return true;
    this._hitId = undefined;
    const d = this._hit(from, this._d.copy(this._p).sub(from).multiplyScalar(1 / l), l);
    return d >= l - 0.12 || this._hitId === h.id;
  }
  _licht(p, dt, fresh) {
    const L = this.light, { input, puzzles } = this.ctx;
    const from = L.from.set(p.eye.x, p.eye.y - 0.1, p.eye.z);
    const assist = !!input.assist?.(1), all = this._targets(p), want = this._want.copy(p.aim);
    let bestA = Infinity; const old = L.lock; L.lock = null;
    if (assist) { // Strahl rastet am nächsten sichtbaren Ziel ein, das alte wird bevorzugt
      const snap = input.autoCam?.(1) ? POWER.snapAuto : POWER.snap;
      for (const h of all) {
        const n = this._nearest(from, p.aim, h), a = n.angle - (h.id === old ? POWER.keep : 0);
        if (n.l > POWER.range || a >= snap || a >= bestA || !this._sees(from, h, n.l)) continue;
        bestA = a; L.lock = h.id; if (n.l > 0.05) want.copy(this._p).sub(from).normalize();
      }
    }
    p.view.friction = bestA < POWER.slow ? 0.55 : 1;
    if (fresh || !assist) L.dir.copy(want); else L.dir.lerp(want, 1 - Math.exp(-16 * dt)).normalize();
    if (fresh) this._was.copy(L.dir);
    p.aim.copy(L.dir);
    L.on = true; L.length = this._hit(from, L.dir, POWER.range);
    if (fresh) this._wasLen = L.length;
    L.targets.length = 0;
    for (const h of all) {
      const n = this._nearest(from, L.dir, h);
      if (n.l > POWER.range || n.angle > POWER.cone || !this._sees(from, h, n.l)) continue;
      L.targets.push(h.id);
      puzzles?.onLight?.(h.id, this._p, dt);
    }
  }

  // ---------- Optik: nur additive Flächen, keine Lichter ----------
  _visuals() {
    const { THREE, scene } = this.ctx;
    if (!scene || !THREE.ConeGeometry) return;
    const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, vertexColors: true });
    const shade = (g, f) => { // Helligkeit je Ecke statt Textur
      const P = g.attributes.position, c = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) c.fill(f(P.getX(i), P.getY(i), P.getZ(i)), i * 3, i * 3 + 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
    };
    const cone = new THREE.CylinderGeometry(0.04, 1, 1, 12, 3, true); cone.translate(0, -0.5, 0); cone.rotateX(Math.PI / 2); // Spitze im Ursprung, öffnet nach -z
    this.beam = new THREE.Mesh(shade(cone, (x, y, z) => (1 + z) ** 1.5), mat(0xffd890, 0.13));
    this.spot = new THREE.Mesh(shade(new THREE.CircleGeometry(1, 14), (x, y) => (x * x + y * y > 0.5 ? 0 : 1)), mat(0xffe2a8, 0.3));
    this.rings = Array.from({ length: RINGS }, () => {
      const m = new THREE.Mesh(shade(new THREE.RingGeometry(0.86, 1, 28, 1), (x, y) => (x * x + y * y > 0.9 ? 1 : 0)), mat(0xff9a3c, 0));
      m.rotation.x = -Math.PI / 2; m.userData.t = 9; return m;
    });
    for (const m of [this.beam, this.spot, ...this.rings]) { m.visible = false; m.frustumCulled = false; m.renderOrder = 8; scene.add(m); }
  }
  _ring(pos, radius, time, alpha) {
    if (!this.rings) return;
    const m = this.rings[this._ri = ((this._ri ?? -1) + 1) % RINGS];
    Object.assign(m.userData, { t: 0, time, radius, alpha }); m.position.set(pos.x, pos.y + 0.12, pos.z); m.visible = true;
  }
  _rings(dt) {
    if (!this.rings) return;
    for (const m of this.rings) {
      const u = m.userData; if (!m.visible) continue;
      u.t += dt / u.time; if (u.t >= 1) { m.visible = false; continue; }
      m.scale.setScalar(0.3 + (1 - (1 - u.t) ** 2) * u.radius); m.material.opacity = u.alpha * (1 - u.t);
    }
  }
  /** Je Bild nach players[].present(alpha). */
  present(alpha = this.ctx.alpha ?? 1) {
    if (!this.beam) return;
    const L = this.light, on = this.beam.visible = this.spot.visible = L.on;
    if (!on) return;
    const d = this._d.lerpVectors(this._was, L.dir, alpha).normalize(), len = this._wasLen + (L.length - this._wasLen) * alpha, o = this.ctx.players[1].obj.position;
    this.beam.position.set(o.x, o.y + 1.35, o.z);
    this._p.copy(this.beam.position).sub(d); this.beam.lookAt(this._p); // Mesh.lookAt richtet +z aus, der Kegel zeigt nach -z
    const r = Math.tan(POWER.cone) * len; this.beam.scale.set(r, r, len);
    this.spot.position.copy(this.beam.position).addScaledVector(d, Math.max(0.1, len - 0.12)); this.spot.quaternion.copy(this.beam.quaternion);
    this.spot.scale.setScalar(r * 1.25); this.spot.visible = len < POWER.range - 0.1;
  }
  _emit(name, idx) { const p = this.ctx.players[idx]; this.ctx.bus?.emit?.(name, { idx, kind: p.power.kind, player: p, pos: p.pos }); }
}
export default Powers;
