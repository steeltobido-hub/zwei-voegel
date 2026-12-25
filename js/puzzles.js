// Rätsel-Logik. Jedes Element hat: id, group, on (Zustand), reset(), update(dt).
// Läuft auch ohne Bildschirm (tools/test_level.mjs): alles Sichtbare liegt in buildVisuals().
// Bedingungen (when/solvedWhen): 'id', '!id', ['a','b'] = alle, {any:[…]} = eines davon.
// Optik im Stil von 1998: wenige Dreiecke, unbeleuchtete oder additive Flächen, geteilte Geometrie.

export const SFX = ['kristall_an', 'kristall_aus', 'maya_an', 'maya_aus', 'spiegel_dreh', 'stein_hebt', 'stein_sinkt', 'glocke1', 'glocke2', 'glocke3',
  'glocke4', 'glocke_gross', 'missklang', 'platte_an', 'platte_aus', 'gewicht', 'gewicht_stopp', 'tor_auf', 'tor_zu', 'eis_bricht', 'eis_knackt',
  'broeckeln', 'schale', 'geloest', 'einsturz', 'kugel', 'kugel_stoss', 'portal', 'aufheben'];

const FARBE = { licht: 0x7fb8ff, klang: 0xff7a3c, gold: 0xffc65a };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const xyz = v => Array.isArray(v) ? v : [v.x, v.y, v.z];
export const inRegion = (p, r) => p.x >= r[0] && p.x <= r[3] && p.y >= r[1] && p.y <= r[4] && p.z >= r[2] && p.z <= r[5];

class El {
  constructor(P, def) { this.P = P; this.def = def; this.id = def.id; this.group = def.group || null; this.on = false; }
  init() {}
  reset() { this.on = false; }
  update() {}
  // Zustand wechseln, Fortschritt melden
  set(on, sfx, pos) {
    if (on === this.on) return false;
    this.on = on;
    if (sfx) this.P.sfx(sfx, pos || this.def.pos);
    if (on) this.P.progress(this);
    return true;
  }
}

// Lichtkristall: lädt sich im Strahl auf. gold: nur gespiegeltes Licht zählt.
class Licht extends El {
  init() { this.need = this.def.need ?? 0.7; this.linger = this.def.linger ?? 1.5; this.reset(); }
  reset() { this.on = false; this.charge = 0; this.since = 99; this.hit = false; }
  // nah: antwortet nur aus der Nähe, von fern schimmert er bloß stärker
  light(gold, source) { if (this.def.nah && source && dist3(source, this.def.pos) > this.def.nah) this.fern = 0.3; else if (!this.def.gold || gold) this.hit = true; }
  // Arun leuchtet selbst auf einen goldenen Kristall, ohne Erfolg
  kalt() {
    const p = this.P.ctx.players[1], c = this.def.pos, w = `${this.id}:kalt`; if (!p?.power?.on || this.P.erlebt.has(w)) return;
    const d = [c[0] - p.eye.x, c[1] - p.eye.y, c[2] - p.eye.z], l = Math.hypot(...d); if (l < 30 && (d[0] * p.aim.x + d[1] * p.aim.y + d[2] * p.aim.z) / l > 0.985 && this.P.sicht(xyz(p.eye), c, this.def.brush)) this.P.merke(w);
  }
  update(dt) {
    if (this.def.gold && !this.on) this.kalt();
    this.fern = Math.max(0, (this.fern ?? 0) - dt);
    if (this.hit) { this.since = 0; this.charge = Math.min(this.need, this.charge + dt); } else this.since += dt;
    if (this.charge >= this.need - 1e-6 && !this.on) this.set(true, 'kristall_an');
    if (!this.hit && this.since > this.linger && !(this.on && this.def.latch)) { this.charge = 0; if (this.on) this.set(false, 'kristall_aus'); }
    this.hit = false;
    this.P.glow(this.def.brush, Math.max(this.def.gold || this.fern ? .4 : .15, this.charge / this.need), this.def.gold ? FARBE.gold : FARBE.licht);
  }
}

// Māyā: im Licht sichtbar und fest, hält linger Sekunden nach und flackert vor dem Vergehen.
class Maya extends El {
  init() { this.linger = this.def.linger ?? 2.5; this.need = this.def.need ?? 0.2; this.reset(); }
  reset() { this.on = false; this.charge = 0; this.since = 99; this.hit = false; this.solid(false); }
  solid(b) { for (const id of this.def.brushes) this.P.enable(id, b); }
  // nah: schwacher Schimmer, der nur aus der Nähe antwortet
  light(gold, source) { if (gold ? true : !this.def.gold && !(this.def.nah && source && dist3(source, this.def.pos) > this.def.nah)) this.hit = true; }
  update(dt) {
    if (this.hit) { this.since = 0; this.charge += dt; } else { this.since += dt; if (!this.on) this.charge = 0; }
    if (!this.on && this.charge >= this.need) { this.solid(true); this.set(true, 'maya_an'); }
    if (this.on && !this.hit && this.since > this.linger) { this.solid(false); this.charge = 0; this.set(false, 'maya_aus'); }
    this.hit = false;
    if (this.on) {
      const g = this.linger - this.since < 1.2 ? (Math.floor(this.P.time * 10) % 2 ? 0.1 : 0.6) : 0.8;
      for (const id of this.def.brushes) this.P.glow(id, g, this.def.gold ? FARBE.gold : FARBE.licht);
    }
  }
}

// Drehspiegel: Licht hinein (egal woher), gebündelt in Blickrichtung hinaus. Puls dreht weiter. nach: glüht so viele Sekunden nach.
class Spiegel extends El {
  init() { this.reset(); }
  reset() { this.i = this.def.start ?? 0; this.hit = false; this.beam = 0; this.end = null; this.on = false; this.rest = 0; }
  get dir() { const d = this.def.dirs[this.i], l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; }
  light(gold, source) { if (gold || !this.def.nah || !source || dist3(source, this.def.pos) <= this.def.nah) this.hit = true; }
  sound(pos, radius, kind) {
    if (kind !== 'pulse' || dist3(pos, this.def.pos) > Math.min(radius, this.def.reach ?? 4)) return;
    this.i = (this.i + 1) % this.def.dirs.length;
    this.P.sfx('spiegel_dreh', this.def.pos); this.P.progress(this); this.P.merke(`${this.id}:dreh`);
  }
  // an = zeigt in die gewünschte Richtung
  glut(dt) { if (!this.def.nach) return; if (this.hit) this.rest = this.def.nach; else if ((this.rest = Math.max(0, this.rest - dt)) > 0) this.hit = true; }
  update() {
    if (this.def.nach) this.P.glow(this.def.brush, 0.6 * this.rest / this.def.nach, FARBE.gold);
    this.on = this.def.ziel === undefined ? this.beam > 0 : this.i === this.def.ziel;
  }
}

// Resonanzstein (oder Fallplatte): steigt bei Halteton, sinkt sonst, sinkt schneller unter Tārā.
class Resonanz extends El {
  init() { this.reset(true); }
  reset(hart = true) { this.t = 0; this.since = 99; this.on = false; this.apply(hart); }
  get mid() { return lerp3(this.def.from, this.def.to, this.t); }
  apply(hart) { this.P.move(this.def.brush, this.mid, undefined, hart); }
  sound(pos, radius, kind, dt, excl) {
    if (kind !== 'hold' || excl === this.def.brush) return;
    if (dist3(pos, this.mid) <= Math.min(radius, this.def.reach ?? 99) + (this.def.r ?? 2)) { this.since = 0; this.P.merke(`${this.id}:summt`); if (this.P.standing(0, this.def.brush)) this.P.merke('resonanz:eigen'); }
  }
  update(dt) {
    this.since += dt;
    const len = dist3(this.def.from, this.def.to), own = this.P.standing(0, this.def.brush), t0 = this.t;
    const up = this.since <= (this.def.linger ?? 0.6) && !own;
    // Hebesteine (passagier) regen sich leer nur ein wenig: Man sieht, dass der Ton wirkt, und muss nie auf den Stein warten.
    const w = (this.size ??= this.P.ctx.world.handle(this.def.brush)?.def.size ?? [2, 1, 2]), m = this.mid, neben = (p, r) => Math.abs(p.pos.x - m[0]) < w[0] / 2 + r && Math.abs(p.pos.z - m[2]) < w[2] / 2 + r;
    const besetzt = this.P.ctx.players.some(p => neben(p, 0.3) && p.pos.y > m[1] && p.pos.y < m[1] + w[1] / 2 + 1.8);
    const drunter = this.P.ctx.players.some(p => neben(p, 0.3) && p.pos.y < m[1] - w[1] / 2 && p.pos.y + 1.95 > m[1] - w[1] / 2);
    const max = this.def.passagier && !besetzt ? 0.3 / len : 1, hoch = up && t0 <= max;
    if (hoch) this.t = Math.min(max, t0 + (this.def.up ?? 1.8) * dt / len);
    else if (!drunter) this.t = Math.max(up ? max : 0, t0 - (own ? 1.6 : besetzt ? this.def.down ?? 1 : this.def.leer ?? 2.4) * dt / len);
    if (up && t0 === 0) this.P.sfx('stein_hebt', this.def.from);
    if (!up && t0 === 1) this.P.sfx('stein_sinkt', this.def.to);
    if (this.t !== t0) this.apply();
    this.P.glow(this.def.brush, up ? 0.7 : 0, FARBE.klang);
    this.set(this.t > 0.96);
  }
}

// Klangschale: füllt sich, solange der Ton klingt.
class Schale extends El {
  init() { this.reset(); }
  reset() { this.on = false; this.charge = 0; this.since = 99; }
  sound(pos, radius, kind) { if (kind === 'hold' && dist3(pos, this.def.pos) <= Math.min(radius, this.def.reach ?? 8)) this.since = 0; }
  update(dt) {
    this.since += dt;
    this.charge = this.since < 0.3 ? Math.min(1, this.charge + dt / (this.def.need ?? 0.6)) : Math.max(0, this.charge - dt * 2);
    this.P.glow(this.def.brush, this.charge, FARBE.klang);
    this.set(this.charge >= 1 || (this.on && this.charge > 0), this.on ? null : 'schale');
  }
}

// Glockenfolge: Licht weckt (und zeigt die Punkte), Puls läutet die nächste Glocke.
class Glocken extends El {
  init() { this.reset(); }
  reset() { this.on = false; this.n = 0; this.awake = {}; this.rung = {}; this.quiet = 0; }
  light(gold, source, brush) { if (this.quiet <= 0) { this.awake[brush] = this.def.wach ?? 5; this.P.merke(`${this.id}:wach`); } }
  sound(pos, radius, kind) {
    if (kind !== 'pulse' || this.on || this.quiet > 0) return;
    let best = null, bd = Math.min(radius, this.def.reach ?? 5);
    for (const b of this.def.bells) { const d = dist3(pos, b.pos); if (d <= bd && this.P.ok(b.frei)) { bd = d; best = b; } }
    if (!best || this.rung[best.brush]) return;
    if (!(this.awake[best.brush] > 0)) { this.P.sfx('missklang', best.pos); this.P.merke(`${this.id}:stumm`); return; } // schläft: nur ein dumpfer Ton, keine Strafe
    if (this.def.order[this.n] === best.brush) {
      this.rung[best.brush] = true; this.n++;
      this.P.sfx('glocke' + this.n, best.pos); this.P.progress(this); this.P.ring(best.pos);
      if (this.n === this.def.order.length) this.set(true, 'geloest', best.pos);
    } else {
      this.n = 0; this.rung = {}; this.awake = {}; this.quiet = 1.2;
      this.P.sfx('missklang', best.pos); this.P.emit('puzzle:reset', { group: this.group, soft: true });
    }
  }
  update(dt) {
    this.quiet -= dt;
    for (const b of this.def.bells) {
      if (this.awake[b.brush] > 0) this.awake[b.brush] -= dt;
      this.P.glow(b.brush, this.rung[b.brush] ? 1 : this.awake[b.brush] > 0 ? 0.6 : 0, this.rung[b.brush] ? FARBE.gold : FARBE.licht);
    }
  }
}

// Einzelne große Glocke
class Glocke extends El {
  sound(pos, radius, kind) {
    if (kind !== 'pulse' || this.on || !this.P.ok(this.def.when) || dist3(pos, this.def.pos) > Math.min(radius, this.def.reach ?? 5)) return;
    this.set(true, 'glocke_gross'); this.P.ring(this.def.pos);
  }
  update() { this.P.glow(this.def.brush, this.on ? 1 : 0, FARBE.gold); }
}

// Druckplatte. nur:'gewicht' → Personen lassen sie glimmen (touch), lösen aber nicht aus.
class Platte extends El {
  reset() { this.on = false; this.touch = false; this.war = false; this.weg = 0; }
  update() {
    const d = this.def, [w, l] = d.size;
    const over = p => Math.abs(p[0] - d.pos[0]) <= w / 2 && Math.abs(p[2] - d.pos[2]) <= l / 2;
    const person = this.P.ctx.players.some((pl, i) => (d.who == null || d.who === i) && Math.abs(pl.pos.y - d.pos[1]) < 0.5 && over(xyz(pl.pos)));
    const last = this.P.els.some(g => g instanceof Gewicht && g.moving === null && Math.abs(g.at[1] - d.pos[1]) < 1.6 && over(g.at));
    if (this.war && !person && !last) this.P.merke(`${this.id}:verlassen${++this.weg}`);
    this.war = person; this.touch = person || last;
    const on = d.nur === 'gewicht' ? last : this.touch;
    if (!(this.on && d.latch)) this.set(on, on ? 'platte_an' : 'platte_aus');
    this.P.glow(d.brush, this.on ? 1 : this.touch ? 0.5 : 0, FARBE.gold);
  }
}

// Gewicht auf einer Rille mit Haltepunkten. Puls schiebt es vom Klang weg, zur passenden Verbindung (beide Richtungen, also nie eine Sackgasse).
class Gewicht extends El {
  init() { this.reset(); }
  reset() { this.k = this.def.start ?? 0; this.moving = null; this.on = false; this.at = [...this.def.stops[this.k]]; this.P.move(this.def.brush, this.at, undefined, true); }
  sound(pos, radius, kind) {
    if (kind !== 'pulse' || this.moving !== null || !this.P.ok(this.def.when)) return;
    const d = [this.at[0] - pos[0], this.at[2] - pos[2]], l = Math.hypot(...d);
    if (l < 0.3 || dist3(pos, this.at) > Math.min(radius, this.def.reach ?? 9)) return;
    let best = -1, bs = 0.72;
    for (const [a, b] of this.def.links) {
      const to = a === this.k ? b : b === this.k ? a : -1;
      if (to < 0) continue;
      const s = this.def.stops[to], e = [s[0] - this.at[0], s[2] - this.at[2]], dot = (d[0] * e[0] + d[1] * e[1]) / (l * Math.hypot(...e));
      if (dot > bs) { bs = dot; best = to; }
    }
    if (best < 0) return this.P.merke(`${this.id}:quer${this.k}`);
    const need = this.def.needs?.[Math.min(best, this.k) + '-' + Math.max(best, this.k)];
    if (need && !this.P.ok(need)) { this.P.sfx('gewicht_stopp', this.at); this.P.emit('puzzle:blocked', { id: this.id, need }); return; }
    this.moving = best; this.P.sfx('gewicht', this.at); this.P.progress(this);
  }
  update(dt) {
    if (this.moving !== null) {
      const z = this.def.stops[this.moving], l = dist3(this.at, z), s = (this.def.speed ?? 2.4) * dt;
      this.at = l <= s ? [...z] : lerp3(this.at, z, s / l);
      this.P.move(this.def.brush, this.at);
      if (l <= s) { this.k = this.moving; this.moving = null; this.P.sfx('gewicht_stopp', this.at); }
    }
    this.on = this.def.ziel !== undefined && this.moving === null && this.k === this.def.ziel;
  }
}

// Tor, Riegel, Steg, Treppe: bewegt Brushes aus ihrer Ausgangslage nach `to`, solange die Bedingung gilt.
class Tor extends El {
  init() { this.from = this.def.brushes.map(b => this.P.home(b.id)); this.reset(); }
  reset() { this.t = 0; this.wait = 0; this.open = false; this.on = false; this.apply(true); }
  apply(hart) { const s = this.t * this.t * (3 - 2 * this.t); this.def.brushes.forEach((b, i) => this.P.move(b.id, lerp3(this.from[i], b.to, s), undefined, hart)); }
  update(dt) {
    const w = this.P.ok(this.def.when) || (this.open && !!this.def.latch);
    if (w && !this.open) { this.wait += dt; if (this.wait >= (this.def.delay ?? 0)) { this.open = true; this.P.sfx('tor_auf', this.from[0]); } } else if (!w) {
      if (this.open) this.P.sfx('tor_zu', this.from[0]);
      this.open = false; this.wait = 0;
    }
    const t0 = this.t;
    this.t = clamp(t0 + (this.open ? dt : -dt) / (this.def.dauer ?? 1.5), 0, 1);
    if (this.t !== t0) this.apply();
    this.set(this.t > 0.95);
  }
}

// Eis: bricht unter dem Puls.
class Eis extends El {
  init() { this.reset(); }
  reset() { this.on = false; this.hits = 0; this.P.enable(this.def.brush, true); }
  sound(pos, radius, kind) {
    if (kind !== 'pulse' || this.on || dist3(pos, this.def.pos) > Math.min(radius, this.def.reach ?? 8) + (this.def.r ?? 0)) return;
    if (++this.hits < (this.def.hits ?? 1)) { this.P.sfx('eis_knackt', this.def.pos); this.P.progress(this); return; }
    this.P.enable(this.def.brush, false); this.P.burst('eis', this.def.pos, { size: this.def.r ?? 2 });
    this.set(true, 'eis_bricht');
  }
}

// Brüchiger Tritt: bricht unter der ersten Person, wächst nach, solange niemand in `oben` steht.
class Bruechig extends El {
  init() { this.reset(); }
  reset() { this.on = false; this.t = 0; this.gone = 0; this.P.enable(this.def.brush, true); this.P.move(this.def.brush, this.def.pos, undefined, true); }
  update(dt) {
    const d = this.def;
    if (this.on) {
      this.gone = this.P.ctx.players.some(p => inRegion(p.pos, d.oben)) ? Math.min(this.gone + dt, d.back - 2) : this.gone + dt;
      if (this.gone > d.back) this.reset();
      return;
    }
    // auch wer sich nur darüber hochzieht, belastet ihn
    const drauf = this.P.ctx.players.some(p => p.groundId === d.brush || (Math.abs(p.pos.x - d.pos[0]) < 0.8 && Math.abs(p.pos.z - d.pos[2]) < 0.8 && p.pos.y > d.pos[1] + 0.6 && p.pos.y < d.pos[1] + 2.6));
    if (this.t > 0 || drauf) {
      if (this.t === 0) this.P.sfx('broeckeln', d.pos);
      this.t += dt; this.P.move(d.brush, [d.pos[0] + Math.sin(this.t * 60) * 0.02, d.pos[1], d.pos[2]]);
      if (this.t >= d.delay) { this.set(true); this.gone = 0; this.P.enable(d.brush, false); this.P.burst('staub', d.pos, { size: 1 }); }
    }
  }
}

// Bereich: who 0 | 1 | 'both' | 'any'
class Zone extends El {
  update() {
    const p = this.P.ctx.players, w = this.def.who ?? 'both', i = x => inRegion(p[x].pos, this.def.region);
    const on = w === 'both' ? i(0) && i(1) : w === 'any' ? i(0) || i(1) : i(w);
    if (!(this.on && this.def.latch)) this.set(on);
  }
}

// Verknüpfung mit Haltezeit
class Logik extends El {
  init() { this.t = 0; }
  reset() { this.on = false; this.t = 0; }
  update(dt) {
    if (this.on && this.def.latch) return;
    this.t = this.P.ok(this.def.when) ? this.t + dt : 0;
    this.set(this.t > 0 && this.t >= (this.def.hold ?? 0));
  }
}

// Schalter, den der Director setzt
class Flag extends El {}

// Rätselgruppe: gelöst bleibt gelöst.
class Gruppe extends El {
  update() { if (!this.on && this.P.ok(this.def.solvedWhen)) { this.set(true, 'geloest'); this.P.emit('puzzle:solved', { id: this.id, group: this.id }); } }
}

// Steinkugel auf einem Weg (Bogenlänge s); der Director rollt sie.
class Kugel extends El {
  init() {
    const p = this.def.path; this.len = [0];
    for (let i = 1; i < p.length; i++) this.len.push(this.len[i - 1] + dist3(p[i - 1], p[i]));
    this.total = this.len[p.length - 1]; this.reset();
  }
  // unsichtbar, bis der Director sie losrollen lässt (sie wartet sonst sichtbar im Tempel)
  reset() { this.on = false; this.place(0, true); this.zeigen(false); }
  zeigen(b) { (this.P.bild(this.def.brush) ?? this.P.ctx.world.handle(this.def.brush))?.setVisible?.(b); }
  at(s) {
    let i = 1; while (i < this.len.length - 1 && this.len[i] < s) i++;
    return lerp3(this.def.path[i - 1], this.def.path[i], (s - this.len[i - 1]) / (this.len[i] - this.len[i - 1]));
  }
  // Fortschritt entlang des Weges für ein z (der Gang läuft immer nach -z)
  sOf(z) {
    const p = this.def.path; if (z >= p[0][2]) return 0;
    for (let i = 1; i < p.length; i++) if (z >= p[i][2]) return this.len[i - 1] + (this.len[i] - this.len[i - 1]) * (p[i - 1][2] - z) / (p[i - 1][2] - p[i][2]);
    return this.total;
  }
  place(s, hart) { this.s = clamp(s, 0, this.total); this.pos = this.at(this.s); this.P.move(this.def.brush, this.pos, -this.s / this.def.r, hart); }
}

const TYPEN = { licht: Licht, maya: Maya, spiegel: Spiegel, resonanz: Resonanz, schale: Schale, glocken: Glocken, glocke: Glocke, platte: Platte, gewicht: Gewicht,
  tor: Tor, eis: Eis, bruechig: Bruechig, zone: Zone, logik: Logik, flag: Flag, gruppe: Gruppe, kugel: Kugel };

export class Puzzles {
  constructor(ctx) { this.ctx = ctx; this.els = []; this.map = new Map(); this.byBrush = new Map(); this.time = 0; this.vis = []; this._glow = new Map(); this.erlebt = new Set(); }

  // ---- Laden ----
  load(defs) {
    this.clear();
    for (const def of defs || []) {
      const T = TYPEN[def.type];
      if (!T) { if (def.type !== 'ringe' && def.type !== 'flammen') console.warn('Rätsel: unbekannter Typ', def.type); continue; }
      const el = new T(this, def);
      if (def.id) this.map.set(def.id, el);
      this.els.push(el);
      if (el.light) for (const b of def.brushes || (def.bells ? def.bells.map(x => x.brush) : [def.brush])) this.byBrush.set(b, el);
    }
    for (const el of this.els) el.init();
    this.buildVisuals(defs || []);
  }
  clear() {
    const weg = new Set();
    for (const v of this.vis) { v.obj.removeFromParent(); v.obj.traverse(o => { if (o.geometry) weg.add(o.geometry); if (o.material) weg.add(o.material); }); }
    for (const x of weg) x.dispose();
    this.vis = []; this.els = []; this.map.clear(); this.byBrush.clear(); this._glow.clear(); this.erlebt.clear();
  }

  // ---- Abfragen ----
  get(id) { return this.map.get(id); }
  state(id) { return !!this.map.get(id)?.on; }
  ok(c) {
    if (c == null) return true;
    if (typeof c === 'string') return c[0] === '!' ? !this.state(c.slice(1)) : this.state(c);
    if (Array.isArray(c)) return c.every(x => this.ok(x));
    return !!c.any?.some(x => this.ok(x));
  }
  setFlag(id, on = true) { this.map.get(id)?.set(on); }

  /** Was die Spieler zum ersten Mal getan oder gesehen haben: 'element:was'. Auslöser hängen mit `nach` daran. */
  merke(was) { this.erlebt.add(was); }

  // ---- Zurücksetzen: gelöste Gruppen bleiben gelöst ----
  reset(group) {
    if (group && this.state(group)) return false;
    for (const e of this.els) if (group ? e.group === group || e.id === group : !(e.group && this.state(e.group)) && !(e instanceof Gruppe)) e.reset();
    this.emit('puzzle:reset', { group });
    return true;
  }
  // Gruppe als gelöst setzen (Einstieg mitten im Kapitel)
  force(group) {
    for (const e of this.els) {
      if (e.group !== group) continue;
      if (e instanceof Tor && e.def.latch) { e.open = true; e.t = 1; e.on = true; e.apply(true); } else if (e instanceof Eis) { e.on = true; this.enable(e.def.brush, false); } else if (e instanceof Gewicht && e.def.ziel !== undefined) {
        e.k = e.def.ziel; e.at = [...e.def.stops[e.k]]; e.on = true; this.move(e.def.brush, e.at, undefined, true);
      } else if (e instanceof Flag || e instanceof Glocke || e instanceof Glocken || e.def.latch) e.on = true;
    }
    const g = this.map.get(group); if (g) g.on = true;
  }

  // ---- Kräfte ----
  lightTargets() {
    const out = [];
    for (const [b, e] of this.byBrush) {
      if ((e instanceof Glocken && e.on) || (e.def.gold && !(e instanceof Spiegel))) continue; // Goldenes kennt nur der Spiegelstrahl
      out.push(b);
    }
    return out;
  }
  onLight(brushId, punkt, dt) { this.byBrush.get(brushId)?.light(false, xyz(this.ctx.players[1].pos), brushId); }
  onSound(pos, radius, kind, dt, excludeId) {
    const p = xyz(pos);
    for (const e of this.els) if (e.sound) e.sound(p, radius, kind, dt || 1 / 60, excludeId);
  }

  // ---- Takt ----
  update(dt) {
    this.time += dt;
    for (const e of this.els) e.glut?.(dt);
    this.traceMirrors();
    for (const e of this.els) e.update(dt);
    this.updateVisuals(dt);
  }

  // Strahl durch die Spiegelkette
  traceMirrors() {
    const mirrors = this.els.filter(e => e instanceof Spiegel), done = new Set();
    for (const m of mirrors) m.beam = 0;
    for (let more = true; more;) {
      more = false;
      for (const m of mirrors) if (m.hit && !done.has(m)) { done.add(m); more = true; m.beam = 1; this.trace(m); }
    }
    for (const m of mirrors) m.hit = false;
  }
  trace(m) {
    const o = m.def.pos, d = m.dir, { phys, RAPIER, world } = this.ctx;
    let len = m.def.weit ?? 40, hitId = null;
    if (phys && RAPIER) {
      const ray = new RAPIER.Ray({ x: o[0], y: o[1], z: o[2] }, { x: d[0], y: d[1], z: d[2] });
      const h = phys.castRay(ray, len, true, undefined, world.rayGroups(null), undefined, undefined, c => { const i = world.info(c.handle); return !!i && i.id !== m.def.brush; });
      if (h) { len = h.timeOfImpact; hitId = world.info(h.collider.handle)?.id ?? null; }
    }
    for (const [b, e] of this.byBrush) {
      if (e === m || !e.def.pos) continue;
      const c = e.def.pos, r = e.def.r ?? 0.7, v = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
      if (t < 0.3) continue;
      const off = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t);
      if (off <= r && (hitId === b || t <= len + r)) e.light(true, o, b);
    }
    m.end = [o[0] + d[0] * len, o[1] + d[1] * len, o[2] + d[2] * len];
  }

  /** freie Sicht von a nach b (Brush `ziel` darf im Weg sein) */
  sicht(a, b, ziel) {
    const { phys, RAPIER, world } = this.ctx, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (!phys || !RAPIER) return false;
    const h = phys.castRay(new RAPIER.Ray({ x: a[0], y: a[1], z: a[2] }, { x: d[0] / l, y: d[1] / l, z: d[2] / l }), l, true, undefined, world.rayGroups(null), undefined, undefined, c => !!world.info(c.handle));
    return !h || world.info(h.collider.handle)?.id === ziel;
  }

  // ---- Helfer für die Elemente ----
  home(id) { const h = this.ctx.world.handle(id); return h ? [...xyz(h.def.pos)] : [0, 0, 0]; }
  // Requisite, die das Aussehen eines unsichtbaren Rätselkörpers trägt (Bau.bild)
  bild(id) { return this.ctx.world.handle(id + '_v'); }
  move(id, p, roll, hart) {
    const h = this.ctx.world.handle(id), T = this.ctx.THREE; if (!h) return;
    const pos = new T.Vector3(p[0], p[1], p[2]), q = roll === undefined ? undefined : new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), roll), b = this.bild(id);
    h.setPose(pos, q, hart); if (!b) return;
    const v = new T.Vector3(...b.def.pos).sub(new T.Vector3(...h.def.pos)); if (q) v.applyQuaternion(q); b.setPose(v.add(pos), q, hart);
  }
  enable(id, b) { this.ctx.world.handle(id)?.setEnabled(b); }
  glow(id, v, c) { // nur bei Änderung, sonst kostet es jeden Takt
    if (!id) return; const k = Math.round(v * 20) + ':' + c;
    if (this._glow.get(id) === k) return; this._glow.set(id, k); (this.bild(id) ?? this.ctx.world.handle(id))?.setGlow?.(v, c);
  }
  standing(idx, brushId) { return this.ctx.players[idx]?.groundId === brushId; }
  emit(n, d) { this.ctx.bus?.emit(n, d); }
  progress(el) { this.emit('puzzle:progress', { id: el.id, group: el.group }); }
  sfx(n, p) { this.ctx.audio?.sfx?.(n, p ? new this.ctx.THREE.Vector3(...xyz(p)) : undefined); }
  ring(p) { this.ctx.fx?.ring?.(new this.ctx.THREE.Vector3(...p), { color: FARBE.klang }); }
  burst(kind, p, o) { this.ctx.fx?.burst?.(kind, new this.ctx.THREE.Vector3(...p), o); }

  // ---- Sichtbares ---- (userData.zone wie bei brushes, damit KERN ferne Zonen ausblenden kann)
  buildVisuals(defs) {
    const { THREE: T, scene, headless, world } = this.ctx;
    if (!scene || headless) return;
    const add = (obj, zone, upd) => { obj.userData.zone = zone; scene.add(obj); this.vis.push({ obj, upd }); };
    const flach = (c, o = 1) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false });
    const up = new T.Vector3(0, 1, 0), geo = { pfeil: new T.ConeGeometry(0.14, 0.5, 4).rotateX(-Math.PI / 2).translate(0, 1.3, -0.3),
      strahl: new T.CylinderGeometry(0.09, 0.09, 1, 5, 1, true), punkt: new T.OctahedronGeometry(0.13), ring: new T.RingGeometry(0.78, 1, 16).rotateX(-Math.PI / 2) };
    const mGold = new T.MeshBasicMaterial({ color: 0xd9a441 }), mStrahl = flach(FARBE.gold, 0.8);
    for (const e of this.els) {
      const d = e.def, zone = d.zone;
      if (e instanceof Spiegel) {
        const g = new T.Group(); g.add(new T.Mesh(geo.pfeil, mGold)); g.position.set(...d.pos);
        const q = new T.Quaternion(), fwd = new T.Vector3(0, 0, -1), v = new T.Vector3(), bild = this.bild(d.brush), qb = new T.Quaternion(), dreh = new T.Quaternion(); let steht = null;
        add(g, zone, dt => { q.setFromUnitVectors(fwd, v.set(...e.dir)); if (e.dir[2] > 0.99) q.set(0, 1, 0, 0); g.quaternion.slerp(q, Math.min(1, dt * 9));
          if (!bild || steht === e.i) return; // Scheibe (Vorderseite +z) dreht nur um die Hochachse
          dreh.setFromAxisAngle(up, Math.atan2(e.dir[0], e.dir[2])); if (steht === null) qb.copy(dreh); else qb.slerp(dreh, Math.min(1, dt * 9)); if (qb.angleTo(dreh) < .01) { qb.copy(dreh); steht = e.i; } else if (steht === null) steht = -1; bild.setPose(undefined, qb, steht === e.i); });
        const s = new T.Mesh(geo.strahl, mStrahl), a = new T.Vector3(...d.pos), b = new T.Vector3();
        add(s, zone, () => { s.visible = e.beam > 0 && !!e.end; if (!s.visible) return; b.set(...e.end); s.position.addVectors(a, b).multiplyScalar(0.5); b.sub(a); s.scale.set(1, b.length(), 1); s.quaternion.setFromUnitVectors(up, b.normalize()); });
      } else if (e instanceof Glocken) for (const b of d.bells) {
        const nr = d.order.indexOf(b.brush) + 1, mat = flach(FARBE.licht), g = new T.InstancedMesh(geo.punkt, mat, nr), m = new T.Matrix4();
        for (let i = 0; i < nr; i++) g.setMatrixAt(i, m.makeTranslation((i - (nr - 1) / 2) * 0.36, 0, 0));
        g.position.set(b.pos[0], b.pos[1] + 1.1, b.pos[2]);
        add(g, zone, dt => { g.visible = e.rung[b.brush] || e.awake[b.brush] > 0; mat.color.setHex(e.rung[b.brush] ? FARBE.gold : FARBE.licht); g.rotation.y += dt * 0.8; });
      } else if (e instanceof Maya) {
        // Staub, der auch im Verborgenen schimmert: So sieht man, wo Licht fehlt.
        const pos = []; for (const id of d.brushes) { const w = world.handle(id)?.def; if (w) for (let i = 0; i < 26; i++) for (let a = 0; a < 3; a++) pos.push(w.pos[a] + (Math.random() - 0.5) * (w.size[a] + 0.15)); }
        const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        const pts = new T.Points(pg, new T.PointsMaterial({ color: d.gold ? FARBE.gold : FARBE.licht, size: 0.2, transparent: true, blending: T.AdditiveBlending, depthWrite: false }));
        add(pts, zone, () => { pts.material.opacity = e.on ? 0.9 : 0.4 + 0.25 * Math.sin(this.time * 1.7); });
      } else if (e instanceof Resonanz) {
        const s = world.handle(d.brush)?.def.size, w = Math.min(s?.[0] ?? 0, s?.[2] ?? 0);
        if (w > 1) { const mat = flach(FARBE.klang), r = new T.Mesh(geo.ring, mat); r.scale.setScalar(w * 0.4); add(r, zone, () => { const p = e.mid; r.position.set(p[0], p[1] + s[1] / 2 + 0.03, p[2]); mat.opacity = e.since < 0.6 ? 0.95 : 0.4 + 0.15 * Math.sin(this.time * 2); }); }
      }
    }
    // Feuerschalen: {type:'flammen', orte:[[x,y,z,größe]]}, ein Zeichenaufruf je Zone
    for (const d of defs) if (d.type === 'flammen') {
      const g = new T.InstancedMesh(new T.ConeGeometry(0.26, 0.8, 5, 1, true).translate(0, 0.4, 0), flach(0xff9a3c, 0.85), d.orte.length), m = new T.Matrix4(), s = new T.Vector3(), p = new T.Vector3(), q = new T.Quaternion(); let n = 0;
      const setze = () => { d.orte.forEach((o, i) => { const f = o[3] * (0.85 + 0.3 * Math.abs(Math.sin(this.time * 9 + i * 2.1))); g.setMatrixAt(i, m.compose(p.set(o[0], o[1], o[2]), q.setFromAxisAngle(up, this.time * 3 + i), s.set(o[3], f, o[3]))); }); g.instanceMatrix.needsUpdate = true; };
      setze(); g.computeBoundingSphere(); add(g, d.zone, () => { if (g.layers.mask && ++n % 6 === 0) setze(); });
    }
    // Tempeltür: {type:'ringe', pos, r, of:[Gruppen], touch:{Gruppe: Platte}}, je Gruppe ein Ring
    for (const d of defs) if (d.type === 'ringe') {
      const g = new T.Group(); g.position.set(...d.pos);
      const mats = d.of.map((id, i) => { const m = flach(FARBE.gold, 0.1), r = d.r * (1 - i * 0.18); g.add(new T.Mesh(new T.RingGeometry(r - 0.17, r, 20), m)); return m; });
      add(g, d.zone, dt => d.of.forEach((id, i) => { const z = this.state(id) ? 1 : this.map.get(d.touch?.[id])?.touch ? 0.45 : 0.1; mats[i].opacity += (z - mats[i].opacity) * Math.min(1, dt * 3); }));
    }
  }
  updateVisuals(dt) { for (const v of this.vis) v.upd(dt); }
}
