// Schulterkamera. Ruhe geht vor: Sprünge bewegen das Bild kaum, Stufen werden geglättet, kein Wackeln, kein Nachfedern.
const HEAD = 1.5, DIST = 4.1, SIDE = 0.5, AIM_DIST = 2.5, AIM_SIDE = 0.62;
const PITCH_MIN = -1.15, PITCH_MAX = 1.05, PITCH_REST = -0.16;
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const wrap = (a) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const set = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; return o; };
const NO_ROT = { x: 0, y: 0, z: 0, w: 1 };

export class ShoulderCamera {
  constructor(ctx, player) {
    this.ctx = ctx; this.p = player;
    this.camera = new ctx.THREE.PerspectiveCamera(60, 0.9, 0.08, 1500);
    this.camera.rotation.order = 'YXZ';
    this.camera.userData.hideOwn = false;
    this.yaw = 0; this.pitch = PITCH_REST;
    this.look = new ctx.THREE.Vector3();   // geglätteter Punkt am Kopf
    this.dist = DIST; this.side = SIDE; this.aiming = 0; this.floorY = 0;
    this.idle = 9; this.friction = 1; this.follow = 0;
    this.ball = new ctx.RAPIER.Ball(0.18);
    // Lage im Takt (at) und im Takt davor (was); die Three-Kamera steht je Bild dazwischen
    this.at = new ctx.THREE.Vector3(); this.was = new ctx.THREE.Vector3(); this.wasYaw = 0; this.wasPitch = 0;
    this._f = { x: 0, z: -1 }; this._r = { x: 1, z: 0 }; this._dir = { x: 0, y: 0, z: 0 }; this._from = { x: 0, y: 0, z: 0 };
  }
  forward() { const f = this._f; f.x = -Math.sin(this.yaw); f.z = -Math.cos(this.yaw); return f; }
  right() { const r = this._r; r.x = Math.cos(this.yaw); r.z = -Math.sin(this.yaw); return r; }
  keep() { this.was.copy(this.at); this.wasYaw = this.yaw; this.wasPitch = this.pitch; }
  present(a) {
    const c = this.camera;
    c.position.lerpVectors(this.was, this.at, a);
    c.rotation.set(this.wasPitch + (this.pitch - this.wasPitch) * a, this.wasYaw + wrap(this.yaw - this.wasYaw) * a, 0);
    c.updateMatrixWorld();
  }
  /** Ohne Maus und rechten Stick zielt Arun beim Leuchten im Stand mit den Lauftasten. */
  steersAim() {
    const p = this.p;
    return p.idx === 1 && p.power.active && !p.power.latched && !p.locked && !!this.ctx.input?.autoCam?.(1) && p.mode === 'ground';
  }
  snap(yaw) {
    const p = this.p;
    this.yaw = yaw; this.pitch = PITCH_REST; this.floorY = p.pos.y; this.follow = 0; this.idle = 9;
    this.look.set(p.pos.x, p.pos.y + HEAD, p.pos.z);
    this.dist = DIST; this.side = SIDE; this.aiming = 0;
    this._place(1); this.keep();
  }

  update(dt, inp) {
    const p = this.p, auto = !!this.ctx.input?.autoCam?.(p.idx);
    // 1 Drehen
    let lx = inp.look.x * this.friction, ly = inp.look.y * this.friction;
    if (this.steersAim()) { lx = inp.move.x * 1.5 * dt * this.friction; ly = -inp.move.y * 1.0 * dt * this.friction; }
    const looked = Math.abs(lx) + Math.abs(ly) > 1e-5;
    this.idle = looked ? 0 : this.idle + dt;
    this.yaw -= lx; this.pitch = clamp(this.pitch - ly, PITCH_MIN, PITCH_MAX);
    // 2 Selbst nachführen: nur bei Seitwärtslauf, nie beim Lauf auf die Kamera zu, mit weichem Anlauf
    let goal = 0;
    const steer = !p.power.active || p.idx === 0;
    if (p.mode !== 'down' && !p.locked && !looked && (auto || this.idle > 1.6)) {
      if (p.mode === 'climb' || p.mode === 'ledge') {
        const h = p.wall ?? p.ledge;
        if (h) goal = clamp(wrap(Math.atan2(h.nx, h.nz) - this.yaw) * 2, -1.5, 1.5);
      } else if (steer && p.speed > 1 && this.ctx.input?.device?.(p.idx) !== 'km') {
        const d = wrap(Math.atan2(-p.vel.x, -p.vel.z) - this.yaw);
        goal = Math.sin(d) * (auto ? 1.7 : 0.8) * Math.min(1, p.speed / 5.5);
      }
      if (auto && steer && p.speed > 1) this.pitch += (PITCH_REST - this.pitch) * damp(0.9, dt);
    }
    this.follow += (goal - this.follow) * damp(6, dt);
    if (!looked) this.yaw += this.follow * dt; else this.follow = 0;
    this.yaw = wrap(this.yaw);
    // 3 Kopfpunkt: waagerecht eng, senkrecht träge; die normale Sprunghöhe wird ignoriert
    if (p.mode === 'down') { this._place(dt); return; }
    const o = p.now, y = o.y;
    if (p.mode === 'air') { if (y < this.floorY) this.floorY = y; else if (y > this.floorY + 1.45) this.floorY = y - 1.45; }
    else this.floorY = y;
    this.look.x += (o.x - this.look.x) * damp(22, dt);
    this.look.z += (o.z - this.look.z) * damp(22, dt);
    const ty = this.floorY + HEAD, fast = Math.abs(ty - this.look.y) > 1.2 ? 16 : 8;
    this.look.y += (ty - this.look.y) * damp(fast, dt);
    // 4 Beim Leuchten näher über die Schulter
    this.aiming += ((p.idx === 1 && p.power.active ? 1 : 0) - this.aiming) * damp(7, dt);
    this._place(dt);
  }

  _cast(from, dir, len) {
    const p = this.p;
    const h = this.ctx.phys.castShape(from, NO_ROT, dir, this.ball, 0, len, true, p.flags, p.groups, undefined, undefined, p.solid);
    return h ? Math.max(0, h.time_of_impact) : len;
  }
  _place(dt) {
    const L = this.look, r = this.right();
    const want = DIST + (AIM_DIST - DIST) * this.aiming, wantSide = SIDE + (AIM_SIDE - SIDE) * this.aiming;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const fx = -Math.sin(this.yaw) * cp, fz = -Math.cos(this.yaw) * cp, D = this._dir, from = this._from;
    // erst zur Schulter, dann nach hinten: so steht nie eine Wand zwischen Figur und Bild
    const s = this._cast(L, set(D, r.x, 0, r.z), wantSide);
    this.side = s < this.side ? s : this.side + (s - this.side) * (dt >= 1 ? 1 : damp(5, dt));
    set(from, L.x + r.x * this.side, L.y, L.z + r.z * this.side);
    // Blick nach oben: Kamera nicht in den Boden drücken, sondern heranholen
    const d = this._cast(from, set(D, -fx, -sp, -fz), want);
    this.dist = d < this.dist ? d : this.dist + (d - this.dist) * (dt >= 1 ? 1 : damp(3.5, dt));
    this.at.set(from.x - fx * this.dist, from.y - sp * this.dist, from.z - fz * this.dist);
    this.camera.userData.hideOwn = this.dist < 0.85;
  }

  /** Richtung vom Auge zu dem Punkt in der Bildmitte. Der Strahl wird nur fürs Leuchten gebraucht. */
  aimFrom(eye, out) {
    const c = this.at, cp = Math.cos(this.pitch), y = Math.sin(this.pitch), x = -Math.sin(this.yaw) * cp, z = -Math.cos(this.yaw) * cp;
    if (this.p.idx !== 1 || !this.p.power.active) return out.set(x, y, z);
    // erst ab der Figur suchen, sonst trifft der Strahl Dinge zwischen Kamera und Rücken
    const skip = Math.max(0, (eye.x - c.x) * x + (eye.y - c.y) * y + (eye.z - c.z) * z);
    const h = this.p._ray(c.x + x * skip, c.y + y * skip, c.z + z * skip, x, y, z, 45);
    const t = skip + (h && h.d > 0.6 ? h.d : 45);
    return out.set(c.x + x * t - eye.x, c.y + y * t - eye.y, c.z + z * t - eye.z).normalize();
  }
}
export default ShoulderCamera;
