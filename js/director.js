// Ablauf eines Kapitels: Abschnitte, Rastpunkte, Auslöser, Zwischensequenzen, Kugel, Hinweise, Zonen, Weisheiten.
// Öffentlich: load(level), goto(sectionId), update(dt), respawnPoint(idx) → {pos,yaw}, returnPoint(idx) → [x,y,z,yaw],
//   resetPuzzle() (Menü: „Rätsel zurücksetzen“), section, groupNow(), zonesFor(idx).
import { inRegion } from './puzzles.js';

const STUFEN = ['blick', 'naechst', 'loesung'], ZEITEN = [45, 90, 150]; // Hinweise: erst Blick lenken, dann nächster Schritt, dann dessen Lösung
const DUNST = 0xd2b397;
const HALTBAR = 8; // Sekunden, nach denen eine wartende Zeile verfällt
const KRAFT = ['Klang gefunden. Tippen: Puls. Halten: Ton, der Arun trägt.', 'Licht gefunden. Halten und zielen: Es trägt Tārā.'];

export class Director {
  constructor(ctx) {
    this.ctx = ctx; this.level = null; this.section = null; this.scene = null; this.queue = []; this.sayT = 0; this.extra = []; this.token = 0;
    this.rastOf = [null, null]; this.zoneOf = [null, null]; this.kugel = null; this.busy = false; this.uhren = new Map(); this.done = new Set(); this.gehalten = new Map(); this.lehr = [null, null]; this.zeigBis = [0, 0]; this.zeit = 0;
    const b = ctx.bus;
    b?.on?.('player:pull', d => ctx.puzzles?.merke?.('zug:' + d.from));
    // Netz: falls die Figur doch woanders zurückkommt als am eigenen Rastpunkt
    b?.on?.('player:back', d => { const i = d?.idx ?? d?.player?.idx, r = this.respawnPoint(i), p = ctx.players[i]; if (r && p && p.pos.distanceTo(r.pos) > 3) p.teleport(r.pos, r.yaw); });
  }
  v(a) { return new this.ctx.THREE.Vector3(a[0], a[1], a[2]); }

  // ------------------------------------------------ Laden und Springen
  load(level) { this.level = level; this.lines = new Map((level.dialoge || []).map(l => [l.id, l])); this.section = null; }
  goto(id) {
    const L = this.level, P = this.ctx.puzzles, S = L.sections, i = Math.max(0, S.findIndex(s => s.id === id)), s = S[i];
    this.token++; this.aufraeumen(); this.done.clear(); this.gehalten.clear(); this.uhren.clear(); P.erlebt.clear(); this.lehrenEnde(); this.queue = []; this.satz = null; this.sayT = 0; this.kugel = null; this.fails = 0; this.ctx.render?.himmel?.(null);
    for (const e of P.els) e.reset();
    S.forEach((x, k) => { if (k < i) for (const g of x.groups || []) P.force(g); });
    for (const t of L.triggers || []) if (t.when && P.ok(t.when)) this.done.add(t); // Vergangenes bleibt still
    this.ctx.players.forEach((p, k) => { p.lock?.(false); p.teleport(this.v(s.spawn[k]), s.spawn[k][3] || 0); this.rastOf[k] = { pos: s.spawn[k], yaw: s.spawn[k][3] || 0, tiefe: 8 }; });
    this.kraefte(s.kraft !== false);
    this.enter(s, true);
  }
  enter(s, teleport = false) {
    if (this.section === s && !teleport) return;
    if (!teleport) { this.queue = this.queue.filter(q => q.alt < 3); this.lehrenEnde(); }
    this.section = s;
    this.ctx.sectionId = s.id;
    this.ctx.bus?.emit('section:enter', { id: s.id, name: s.name }); this.ctx.bus?.emit('checkpoint', { section: s.id });
    this.ctx.ui?.title?.(s.name, s.sub); this.ctx.audio?.music?.(s.music || s.id); this.ctx.render?.setMood?.(s.mood || null, teleport ? 0 : 3);
    this.zoneKey = null; this.zonen();
  }
  kraefte(an) {
    for (const i of [0, 1]) { this.ctx.powers?.setEnabled?.(i, an); this.ctx.players[i].canPower = an; }
    for (const id of ['x_trommel', 'x_lampe']) this.ctx.world.handle(id)?.setVisible?.(!an);
  }
  aufraeumen() {
    this.scene = null; this.busy = false; this.szenenZonen = null;
    for (const o of this.extra) { o.removeFromParent(); o.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); }
    this.extra = [];
    const T = this.ctx.world.handle('h_portal'); if (T) { T.setVisible(false); T.setPose(this.v(T.def.pos), undefined, true); }
    for (let i = 0; ; i++) { const h = this.ctx.world.handle('p_br' + i); if (!h) break; h.setPose(this.v(h.def.pos), undefined, true); }
    const R = this.ctx.render; if (this.splitVorher) { R?.setSplit?.(this.splitVorher); this.splitVorher = null; }
    R?.setMood?.(null, 0); R?.fade?.(0, 0.4);
  }

  // ------------------------------------------------ Rückkehr nach Sturz
  respawnPoint(idx) { const r = this.rastOf[idx]; return r ? { pos: this.v(r.pos), yaw: r.yaw || 0 } : null; }
  returnPoint(idx) { const r = this.rastOf[idx]; return r ? [r.pos[0], r.pos[1], r.pos[2], r.yaw || 0] : null; }
  rasten() {
    for (const p of this.ctx.players) {
      const i = p.idx, r0 = this.rastOf[i];
      if (p.state === 'ground') for (const r of this.level.rast || []) if (r !== r0 && (r.who == null || r.who === i) && inRegion(p.pos, r.region)) { this.rastOf[i] = r; break; }
      const r = this.rastOf[i];
      if (r && (p.state === 'ground' || p.state === 'air') && p.pos.y < r.pos[1] - (r.tiefe ?? 6)) p.fall?.('sturz');
    }
  }

  // ------------------------------------------------ Takt
  update(dt) {
    if (!this.level || !this.section) return;
    this.zeit += dt; this.sprechen(dt);
    if (this.scene) { this.szeneTakt(dt); if (this.scene?.sperrt) return; }
    if (this.busy) return;
    this.rasten(); this.ausloeser(dt);
    for (const w of this.level.wechsel || []) if (this.section.id !== w.nach && this.ctx.players.every(p => inRegion(p.pos, w.region)) && this.idx(w.nach) > this.idx(this.section.id)) this.enter(this.level.sections[this.idx(w.nach)]);
    if (this.kugel) this.rollen(dt);
    this.hinweise(dt); this.lehren(dt); this.zonen();
  }
  idx(id) { return this.level.sections.findIndex(s => s.id === id); }

  // Bedingungen: abschnitt, needs, unless, when, nach ('element:was', siehe Puzzles.merke), region+who; still: so viele Sekunden am Stück erfüllt
  ausloeser(dt = 0) {
    const P = this.ctx.puzzles, pl = this.ctx.players;
    for (const t of this.level.triggers || []) {
      if (this.done.has(t) || (t.abschnitt && t.abschnitt !== this.section.id) || (t.nach && !P.erlebt.has(t.nach))) continue;
      if (t.still) { const g = this.gehalten.get(t); if (g && g.zuletzt < this.zeit - dt * 1.5) this.gehalten.delete(t); }
      if (t.needs && !P.ok(t.needs)) continue;
      if (t.unless && P.ok(t.unless)) continue;
      if (t.when && !P.ok(t.when)) continue;
      if (t.region) { const in_ = i => pl[i].state !== 'down' && inRegion(pl[i].pos, t.region), w = t.who ?? 'any'; if (!(w === 'both' ? in_(0) && in_(1) : w === 'any' ? in_(0) || in_(1) : in_(w))) continue; }
      if (t.still) { const g = this.gehalten.get(t) ?? this.gehalten.set(t, { seit: this.zeit }).get(t); g.zuletzt = this.zeit; if (this.zeit - g.seit < t.still) continue; }
      this.done.add(t); for (const a of t.do) this.tun(a);
      if (this.busy) return;
    }
  }
  tun([art, ...a]) {
    if (art === 'say') this.say(...a);
    else if (art === 'ruf') { this.queue = []; this.sayT = 0; this.ctx.audio?.stopVoice?.(); this.say(...a); } // eilig: unterbricht, was gerade gesagt wird
    else if (art === 'szene') this.szene(a[0]);
    else if (art === 'kraft') {
      const [i, prop] = a; this.ctx.powers?.setEnabled?.(i, true); this.ctx.players[i].canPower = true; this.ctx.world.handle(prop)?.setVisible?.(false);
      this.ctx.audio?.sfx?.('aufheben', this.ctx.players[i].pos); this.ctx.fx?.burst?.('funken', this.ctx.players[i].pos, { color: i ? 0x7fb8ff : 0xff7a3c });
      this.zeig(i, `${KRAFT[i]} ({power})`, 9);
    } else if (art === 'kugel') this.kugelStart();
    else if (art === 'weisheit') this.weisheit(...a);
  }

  // ------------------------------------------------ Sprechen
  say(...ids) { const satz = {}; for (const id of ids) this.queue.push({ id, satz, alt: 0 }); }
  sprechen(dt) {
    this.sayT -= dt; for (const q of this.queue) if (q.satz !== this.satz) q.alt += dt; this.queue = this.queue.filter(q => q.alt < HALTBAR); // Verspätetes lieber gar nicht
    if (this.sayT > 0 || !this.queue.length || (this.ctx.audio?.speaking === true && this.sayT > -6)) return;
    const q = this.queue.shift(); this.satz = q.satz; for (const r of this.queue) if (r.satz === q.satz) r.alt = 0; // ein Wortwechsel bleibt zusammen
    const l = this.lines.get(q.id); if (!l) return;
    this.sayT = 1.1 + l.text.length * 0.055;
    this.ctx.ui?.say?.(l.who, l.text, { id: l.id, dauer: this.sayT }); this.ctx.audio?.voice?.(l.who, l.text, l.id);
  }

  // ------------------------------------------------ Weisheit: öffnet immer, auch wenn etwas schiefgeht
  async weisheit(id, flag) {
    const tok = this.token; this.busy = true; for (const p of this.ctx.players) p.lock?.(true);
    try { await this.ctx.wisdom?.open?.(id); } catch (e) { console.error('[director] Weisheit', id, e); }
    if (tok !== this.token) return;
    for (const p of this.ctx.players) p.lock?.(false);
    this.busy = false; this.ctx.puzzles.setFlag(flag);
  }

  // ------------------------------------------------ Zonen: Vereinigung dessen, was beide sehen können
  zonesFor(idx) {
    if (this.szenenZonen) return this.szenenZonen;
    const Z = this.level.zonen || [], p = this.ctx.players[idx].pos;
    this.zoneOf[idx] = Z.find(z => inRegion(p, z.region)) || this.zoneOf[idx];
    return this.zoneOf[idx]?.sicht || this.section.zones || [];
  }
  zonen() {
    if (!this.level.zonen) return;
    const set = new Set([...this.zonesFor(0), ...this.zonesFor(1)]), key = [...set].sort().join();
    if (key === this.zoneKey) return;
    this.zoneKey = key; this.ctx.world.setZones?.([...set]);
    for (const v of this.ctx.puzzles.vis || []) v.obj.parent && (v.obj.layers.mask = !v.obj.userData.zone || set.has(v.obj.userData.zone) ? 1 : 0, v.obj.traverse(o => { o.layers.mask = v.obj.layers.mask; }));
  }

  // ------------------------------------------------ Hinweise
  // Je Rätselgruppe eine Uhr. Nur ein Schritt, der zum ersten Mal erreicht wird, stellt sie zurück; Umherlaufen und Wiederholen nicht.
  /** Text mit Tastennamen: {jump} für die eigene, {0:power} für Tārās, {1:power} für Aruns Taste. Hält die Lernhinweise solange zurück. */
  zeig(i, text, dauer = 14) { if (i === 0 || i === 1) this.zeigBis[i] = this.zeit + dauer; this.ctx.ui?.hint?.(i, this.fuell(text, i), { dauer }); }
  fuell(text, i) { return text.replace(/\{(?:([01]):)?(\w+)\}/g, (_, k, a) => { const l = this.ctx.input?.label?.(k === undefined ? i ?? 0 : +k, a); return typeof l === 'string' ? l : a; }); }
  groupNow() {
    const P = this.ctx.puzzles, s = this.section, offen = (s.groups || []).filter(g => !P.state(g)), frei = (s.frei || []).filter(g => offen.includes(g));
    if (frei.length) return frei.find(g => this.zoneOf.some(z => 'r_' + z?.id === g)) || frei[0];
    return offen[0] || null;
  }
  hinweise(dt) {
    const g = this.groupNow(), H = g && this.level.hinweise?.[g]; if (!H) return;
    const U = this.uhren.get(g) ?? this.uhren.set(g, { t: 0, stufe: 0, gesehen: new Set() }).get(g), P = this.ctx.puzzles, offen = H.findIndex(s => !s.bis(P)), k = offen < 0 ? H.length - 1 : offen, s = H[k];
    if (!U.gesehen.has(k)) { U.gesehen.add(k); U.t = 0; U.stufe = 0; }
    U.t += dt; const Z = s.zeiten || ZEITEN;
    if (U.stufe < 3 ? U.t < Z[U.stufe] : U.t < Z[2] + 60) return;
    if (U.stufe === 3) U.t = Z[2]; else U.stufe++; // die Lösung danach jede Minute wieder
    const h = s[STUFEN[U.stufe - 1]]; this.ctx.bus?.emit('hinweis', { group: g, schritt: k, stufe: U.stufe });
    if (this.lines.has(h)) this.say(h); else this.zeig(s.an, h);
  }

  // ------------------------------------------------ Grundgriffe: kurze Tasteneinblendung je Bildhälfte, bis es gelungen ist
  lehren(dt) {
    const L = this.level.lehren?.[this.section.id]; if (!L) return;
    for (const p of this.ctx.players) {
      const i = p.idx, m = this.lehr[i] ??= { fertig: new Set(), start: p.pos.clone(), blick: 0, an: null, t: 0 }, l = this.ctx.input?.get?.(i)?.look; if (l) m.blick += Math.abs(l.x) + Math.abs(l.y);
      const o = { p, i, andere: this.ctx.players[1 - i], P: this.ctx.puzzles, m, folgt: !!this.ctx.input?.autoCam?.(i) };
      for (const x of L) if (!m.fertig.has(x) && x.fertig(o)) m.fertig.add(x);
      const x = L.find(y => !m.fertig.has(y) && y.wo(o)) ?? null, frei = this.zeit >= this.zeigBis[i]; m.t += dt;
      if (x !== m.an) { if (frei) this.ctx.ui?.hint?.(i, x ? this.fuell(x.text, i) : '', { dauer: 6 }); m.an = x; m.t = 0; } else if (x && frei && m.t > 3) { m.t = 0; this.ctx.ui?.hint?.(i, this.fuell(x.text, i), { dauer: 6 }); }
    }
  }
  lehrenEnde() { this.lehr.forEach((m, i) => { if (m?.an) this.ctx.ui?.hint?.(i, ''); }); this.lehr = [null, null]; }
  /** Fürs Menü: aktuelles Rätsel in den Anfangszustand, beide an ihren Rastpunkt. */
  resetPuzzle() { const g = this.groupNow(); if (g) this.ctx.puzzles.reset(g); for (const p of this.ctx.players) { const r = this.respawnPoint(p.idx); if (r) p.teleport(r.pos, r.yaw); } return g; }

  // ------------------------------------------------ Flucht vor der Kugel
  kugelStart() {
    const K = this.ctx.puzzles.get('kugel'); if (!K) return;
    K.place(0, true); K.zeigen(true); this.fails = 0; this.kugel = { K, warte: 1.6, klemm: 0, eis: 0, brumm: 0 };
    this.ctx.render?.shake?.(0.12, 1.6); this.ctx.audio?.sfx?.('einsturz', this.v(K.pos));
  }
  rollen(dt) {
    const B = this.kugel, K = B.K, F = this.level.flucht, P = this.ctx.puzzles, pl = this.ctx.players;
    if (P.state('r_flucht')) { this.kugel = null; return; }
    if (B.warte > 0) { B.warte -= dt; return; }
    const s = pl.map(p => K.sOf(p.pos.z)), hinten = Math.min(...s) - K.s;
    // langsamer als 5,5 m/s; nah dran wird sie gemächlich, weit weg holt sie auf
    let v = Math.max(2.9, 4.6 - this.fails * 0.6); if (hinten > 18) v = 6.5; else if (hinten < 8) v *= 0.6;
    // Sie klemmt vor der Eiswand und im Bogen, bis beide weiter sind (mit Obergrenze)
    if (!P.state('f_eis_e') && K.s >= K.sOf(F.eis) && B.eis < 25) { B.eis += dt; v = 0; }
    const oben = K.sOf(F.oben), drueben = pl.every(p => p.pos.z < F.drueben);
    if (!drueben && K.s >= oben - 0.05 && K.s < oben + 0.5 && B.klemm < 40) { B.klemm += dt; v = 0; }
    if (v > 0) K.place(!drueben && B.klemm < 40 ? Math.min(K.s + v * dt, Math.max(K.s, oben)) : K.s + v * dt);
    B.brumm -= dt; if (v > 0 && B.brumm <= 0) { B.brumm = 0.4; this.ctx.audio?.sfx?.('kugel', this.v(K.pos)); if (hinten < 16) this.ctx.render?.shake?.(0.03 + 0.05 * Math.max(0, 1 - hinten / 16), 0.45); }
    const nah = pl.some((p, i) => p.state !== 'down' && (Math.hypot(p.pos.x - K.pos[0], p.pos.y + 0.9 - K.pos[1], p.pos.z - K.pos[2]) < K.def.r + 0.35 || s[i] < K.s - 1.5));
    if (nah) this.erwischt();
  }
  erwischt() {
    const F = this.level.flucht, pl = this.ctx.players; this.fails++;
    const cps = this.level.rast.filter(r => r.flucht !== undefined).sort((a, b) => a.flucht - b.flucht);
    // weitester Kontrollpunkt, den beide erreicht haben
    const tief = Math.max(...pl.map(p => p.pos.z)); let c = cps[0]; for (const r of cps) if (tief <= r.region[5]) c = r;
    this.ctx.audio?.sfx?.('kugel_stoss', pl[0].pos); this.ctx.render?.shake?.(0.25, 0.4);
    this.scene = { name: 'erwischt', t: 0, sperrt: true, k: 0, schritte: [
      [0, () => { this.ctx.render?.fade?.(1, 0.3); pl.forEach(p => p.lock?.(true)); }],
      [0.45, () => { pl.forEach((p, i) => { this.rastOf[i] = c; p.lock?.(false); p.teleport(this.v([c.pos[0] + (i ? 1 : -1), c.pos[1], c.pos[2]]), 0); });
        const K = this.kugel.K; K.place(K.sOf(F.start[c.flucht]), true); Object.assign(this.kugel, { warte: 2 + this.fails * 0.7, klemm: 0, eis: 0 }); this.ctx.render?.fade?.(0, 0.35); }],
    ] };
  }

  // ------------------------------------------------ Zwischensequenzen: [Zeit, Funktion], je Takt optional
  szeneTakt(dt) {
    const s = this.scene; s.t += dt; s.takt?.(s.t, dt);
    while (this.scene === s && s.k < s.schritte.length && s.t >= s.schritte[s.k][0]) s.schritte[s.k++][1]();
    if (this.scene === s && s.k >= s.schritte.length && s.t >= (s.ende ?? 0)) this.scene = null;
  }
  szene(name) {
    const { THREE: T, render: R, world: W, audio: A, fx: X, scene: S } = this.ctx, start = (o) => { this.scene = { name, t: 0, k: 0, schritte: [], ...o }; }, zu = (o) => { S?.add(o); this.extra.push(o); return o; };
    if (name === 'einsturz') {
      const teile = []; for (let i = 0; W.handle('p_br' + i); i++) teile.push(W.handle('p_br' + i));
      start({ sperrt: true, takt: t => teile.forEach((h, i) => { const k = t - 1.3 - (i % 3) * 0.12 - i * 0.03, p = h.def.pos; h.setPose(this.v([p[0], p[1] + (k > 0 ? -9 * k * k : Math.sin(t * 50 + i) * 0.025), p[2]])); }),
        schritte: [[0, () => { this.say('pass_07'); A?.sfx?.('einsturz', this.v(teile[4]?.def.pos || [0, 0, 0])); R?.shake?.(0.16, 2.4); teile.forEach(h => X?.burst?.('staub', this.v(h.def.pos))); }],
          [2.3, () => R?.fade?.(1, 0.6)], [3.1, () => this.goto('tor')]] });
    } else if (name === 'verkeilt') {
      const K = this.ctx.puzzles.get('kugel'); K?.place(K.total); this.kugel = null; R?.shake?.(0.3, 0.7); A?.sfx?.('kugel_stoss', K && this.v(K.pos)); A?.music?.('herz');
    } else if (name === 'weite') {
      // Die Wände weichen (Tor h_weit), dahinter Nacht und Sterne
      A?.sfx?.('portal'); R?.setMood?.({ light: 0.75, fog: 0x0a1030, fogNear: 60, fogFar: 260, sky: 0 }, 5);
      if (!S || this.ctx.headless) return;
      const c = this.level.kulisse.herz, g = zu(new T.Group()); g.position.set(c[0], c[1], c[2] - 16);
      const n = 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = -0.5 + ((i * 0.754877) % 1) * 1.5, a = i * 2.399963, r = Math.sqrt(Math.max(0, 1 - y * y)) * 150; pos.set([Math.cos(a) * r, y * 150, Math.sin(a) * r], i * 3); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      const mat = new T.PointsMaterial({ color: 0xdfe8ff, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }); g.add(new T.Points(geo, mat));
      start({ ende: 8, takt: t => { mat.opacity = Math.min(1, t / 6); } });
    } else if (name === 'portal') {
      // Die Belohnung für ihre Worte: ein gemeinsames Bild, der Ring steigt aus dem Boden, dann füllt er sich mit Grün
      const c = this.level.kulisse.herz, tor = W.handle('h_portal'), zuhause = tor?.def.pos, pl = this.ctx.players, sanft = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }; let g = null, cam = null;
      if (S && !this.ctx.headless) {
        g = zu(new T.Group()); g.position.set(c[0], c[1] + 2.85, c[2] - 26); g.visible = false;
        // Durch den Ring sieht man schon die nächste Welt, davor ein grüner Schimmer
        const bild = new T.TextureLoader().load('assets/sky/dschungel_nz.webp'); bild.colorSpace = T.SRGBColorSpace;
        const blick = new T.Mesh(new T.CircleGeometry(2, 24), new T.MeshBasicMaterial({ map: bild, side: T.DoubleSide, fog: false })); blick.position.z = -0.03; g.add(blick);
        g.add(new T.Mesh(new T.CircleGeometry(2, 16), new T.MeshBasicMaterial({ color: 0x8fe08a, transparent: true, opacity: 0.18, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })));
      }
      start({ sperrt: true, ende: 6.5, takt: t => {
        if (tor) { const k = sanft((t - 0.8) / 2.4); tor.setPose(this.v([zuhause[0], zuhause[1] - 6 * (1 - k), zuhause[2]])); }
        if (g) { g.visible = t > 3; g.scale.setScalar(Math.max(0.01, sanft((t - 3) / 1.2))); }
        if (cam) { const e = sanft(t / 6); cam.position.set(c[0] + 5 - 2.6 * e, c[1] + 3.4, c[2] - 8.5 - 5 * e); cam.lookAt(c[0], c[1] + 2.7, c[2] - 26); }
      }, schritte: [
        [0, () => { pl.forEach(p => p.lock?.(true)); if (g && T.PerspectiveCamera) { cam = new T.PerspectiveCamera(55, 16 / 9, 0.3, 300); this.splitVorher = R?.mode && R.mode !== 'one' ? R.mode : 'v'; R?.setSplit?.('one', cam); } }],
        [0.8, () => { tor?.setVisible?.(true); A?.sfx?.('stein_hebt', this.v([c[0], c[1], c[2] - 26])); R?.shake?.(0.05, 2.2); }],
        [3, () => { A?.sfx?.('portal'); X?.burst?.('licht', this.v([c[0], c[1] + 2.85, c[2] - 26]), { color: 0x8fe08a }); }],
        [6.2, () => { if (this.splitVorher) { R?.setSplit?.(this.splitVorher); this.splitVorher = null; } pl.forEach(p => { p.view.yaw = Math.atan2(p.pos.x - c[0], p.pos.z - (c[2] - 26)); p.view.pitch = 0; p.lock?.(false); }); }],
      ] });
    } else if (name === 'ende') {
      const pl = this.ctx.players, o = this.level.kulisse.dschungel; let cam = null;
      start({ sperrt: true, ende: 24, takt: t => { if (!cam) return; const k = Math.min(1, Math.max(0, (t - 1) / 20)), e = k * k * (3 - 2 * k); cam.position.set(o[0] - 12 + 20 * e, o[1] + 16 + 12 * e, o[2] + 74 - 34 * e); cam.lookAt(o[0] + 14 * e, o[1] + 12, o[2] - 50); },
        schritte: [[0, () => { pl.forEach(p => p.lock?.(true)); R?.fade?.(1, 0.9, 0xffffff); A?.sfx?.('portal'); }],
          [1, () => { if (T?.PerspectiveCamera) { cam = new T.PerspectiveCamera(60, 16 / 9, 0.3, 300); this.splitVorher = R?.mode && R.mode !== 'one' ? R.mode : 'v'; R?.setSplit?.('one', cam); } this.szenenZonen = ['dschungel']; this.zonen(); R?.himmel?.('dschungel'); R?.setMood?.({ light: 1.05, fog: DUNST, fogNear: 40, fogFar: 230, sky: 1 }, 0); R?.fade?.(0, 1.6, 0xffffff); this.say('ende_01', 'ende_02'); }],
          [10, () => this.ctx.ui?.title?.('Ende von Kapitel 1', 'Der Himalaya-Ast trägt wieder Blätter')], [17, () => { this.ctx.bus?.emit('checkpoint', { section: 'ende' }); this.ctx.bus?.emit('chapter:end', { id: this.level.id, naechstes: 'maya' }); }]] });
    }
  }
}
export default Director;
