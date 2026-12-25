// Ton: gestreamte Musik mit Überblendung, Raumklang für zwei Hörer, erzeugte Geräusche, vertonte Zeilen. Höchstens 16 Geräusche zugleich.
//   audio.music(name|null, sek?)        name: pass tor schlucht tempel flucht herz (assets/music); audio.musicName
//   audio.sfx(name, pos?, {vol, rate})  pos: Vector3 oder [x,y,z]; ohne pos mittig. Namen: siehe KLANG
//   audio.voice(who, text) -> Promise   spielt assets/voice/<stimmId>.mp3, löst am Ende auf ({ok}); mehrere Zeilen reihen sich ein
//   Ereignisse voice:start / voice:end {who, text}; audio.speaking = true, solange gesprochen wird
//   audio.stopVoice()                   audio.volume(bus, 0..1?)   bus: musik | geraeusch | stimme
// Klangkraft und Lichtkraft hängen sich selbst an power:on / power:off / power:pulse.

const STORE = 'zv.ton', MAX = 16, BLENDE = 2.5, GRUND = 146.83;          // Grundton Sa = d
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const xyz = (p) => Array.isArray(p) ? p : [p.x, p.y, p.z];

/** FNV-1a über UTF-16, gleich wie stimm_id() in tools/gen_voice.py */
export function stimmId(who, text) {
  let h = 0x811c9dc5; const s = `${who}|${text}`;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return `${who}_${h.toString(16).padStart(8, '0')}`;
}

/** Zwei Hörer, ein Lautsprecherpaar: der nähere bestimmt die Lautstärke; die Seite mischt Richtung und Bildhälfte.
 *  hoerer: [{x,y,z,yaw}] mit Blick -z bei yaw 0 */
export function raum(pos, hoerer, weit = 40, seiten = true) {
  let laut = 0, pan = 0, sum = 0;
  hoerer.forEach((h, i) => {
    const dx = pos[0] - h.x, dy = pos[1] - h.y, dz = pos[2] - h.z, d = Math.hypot(dx, dy, dz);
    const g = d >= weit ? 0 : (1 - d / weit) / (1 + Math.max(0, d - 2) * 0.18);
    const rechts = d > 0.5 ? (dx * Math.cos(h.yaw) - dz * Math.sin(h.yaw)) / d : 0;
    laut = Math.max(laut, g); pan += g * (rechts * 0.55 + (seiten && hoerer.length > 1 ? (i ? 0.35 : -0.35) : 0)); sum += g;
  });
  return { laut, pan: sum ? clamp(pan / sum, -0.9, 0.9) : 0 };
}

// ---------------------------------------------------------------- Bausteine: n(ote), r(auschen)
// n: [Frequenz, Endfrequenz, Dauer, Stärke, Form, Verzögerung]   r: [Filter, Mitte, Endmitte, Güte, Dauer, Stärke, Verzögerung]
const glocke = (f, d = 2.6, v = 0.3) => ({ n: [[f, f, d, v], [f * 2.01, f * 2.01, d * 0.6, v * 0.45], [f * 2.76, f * 2.75, d * 0.4, v * 0.3], [f * 5.4, f * 5.4, d * 0.15, v * 0.15]], weit: 60 });
const S = (k) => GRUND * k;                                               // reine Stimmung über Sa
export const KLANG = {
  kristall_an: { n: [[S(4), S(4), 0.9, 0.16], [S(6), S(6), 1.1, 0.12, 'sine', 0.07], [S(8), S(8), 1.3, 0.09, 'sine', 0.14]] },
  kristall_aus: { n: [[S(6), S(5.9), 0.5, 0.1], [S(4), S(3.9), 0.7, 0.1, 'sine', 0.08]] },
  maya_an: { n: [[S(3), S(6), 0.7, 0.09, 'triangle'], [S(4.5), S(9), 0.9, 0.05, 'sine', 0.05]], r: [['bandpass', 900, 5200, 2, 0.7, 0.05]] },
  maya_aus: { n: [[S(6), S(2.5), 0.6, 0.08, 'triangle']], r: [['bandpass', 4200, 700, 2, 0.6, 0.05]] },
  spiegel_dreh: { r: [['bandpass', 420, 300, 4, 0.5, 0.3]], n: [[S(8), S(8), 0.25, 0.05, 'sine', 0.42]] },
  stein_hebt: { r: [['lowpass', 180, 340, 1, 0.9, 0.45]], n: [[S(0.5), S(0.75), 0.9, 0.18]] },
  stein_sinkt: { r: [['lowpass', 320, 140, 1, 0.8, 0.35]], n: [[S(0.75), S(0.5), 0.8, 0.14]] },
  glocke1: glocke(S(2)), glocke2: glocke(S(9 / 4)), glocke3: glocke(S(5 / 2)), glocke4: glocke(S(3)), glocke_gross: glocke(S(0.75), 5, 0.42),
  missklang: { n: [[S(2), S(1.96), 0.9, 0.16, 'triangle'], [S(2.12), S(2.1), 0.9, 0.16, 'triangle']] },
  platte_an: { n: [[95, 60, 0.2, 0.4]], r: [['lowpass', 700, 250, 1, 0.16, 0.35]] },
  platte_aus: { n: [[70, 95, 0.16, 0.25]], r: [['lowpass', 400, 600, 1, 0.12, 0.2]] },
  gewicht: { r: [['lowpass', 260, 200, 1.5, 0.45, 0.4]] },
  gewicht_stopp: { n: [[80, 45, 0.3, 0.5]], r: [['lowpass', 500, 150, 1, 0.2, 0.4]] },
  tor_auf: { r: [['lowpass', 160, 260, 2, 2.2, 0.55]], n: [[48, 60, 2, 0.25], [70, 40, 0.4, 0.4, 'sine', 2]], weit: 60 },
  tor_zu: { r: [['lowpass', 260, 150, 2, 1.1, 0.5]], n: [[75, 38, 0.45, 0.5, 'sine', 1]], weit: 60 },
  eis_bricht: { r: [['highpass', 2600, 1200, 1, 0.35, 0.4], ['bandpass', 3800, 2400, 5, 0.6, 0.2, 0.08]], n: [[1900, 700, 0.18, 0.1, 'triangle'], [2600, 1300, 0.2, 0.07, 'triangle', 0.1]], weit: 60 },
  eis_knackt: { r: [['bandpass', 2600, 1700, 6, 0.09, 0.4], ['bandpass', 3400, 2200, 6, 0.07, 0.25, 0.12]] },
  broeckeln: { r: [['lowpass', 900, 300, 1, 0.5, 0.3], ['bandpass', 1300, 700, 3, 0.35, 0.15, 0.2]] },
  schale: glocke(S(1), 4.5, 0.26),
  geloest: { n: [[S(2), S(2), 1.2, 0.15], [S(2.5), S(2.5), 1.2, 0.14, 'sine', 0.12], [S(3), S(3), 1.4, 0.14, 'sine', 0.24], [S(4), S(4), 2.2, 0.15, 'sine', 0.36]] },
  einsturz: { r: [['lowpass', 500, 90, 0.8, 2.8, 0.8], ['bandpass', 900, 300, 1, 1.4, 0.3, 0.2]], n: [[55, 30, 2.4, 0.5]], weit: 90 },
  kugel: { r: [['lowpass', 130, 110, 1.5, 0.62, 0.75]], n: [[42, 38, 0.6, 0.3]], weit: 45 },
  kugel_stoss: { n: [[70, 28, 0.8, 0.8]], r: [['lowpass', 700, 100, 1, 0.7, 0.7]], weit: 80 },
  portal: { n: [[S(1), S(2), 2.4, 0.13], [S(1.5), S(3), 2.6, 0.11, 'sine', 0.1], [S(2), S(4), 2.8, 0.08, 'triangle', 0.2]], r: [['bandpass', 300, 3000, 1.5, 2.6, 0.1]], weit: 80 },
  aufheben: { n: [[S(3), S(3), 0.35, 0.14], [S(4), S(4), 0.7, 0.14, 'sine', 0.1]] },
  damaru: { n: [[330, 190, 0.13, 0.5, 'triangle'], [440, 260, 0.1, 0.35, 'triangle', 0.11]], r: [['bandpass', 1400, 900, 2, 0.05, 0.4], ['bandpass', 1900, 1200, 2, 0.04, 0.3, 0.11]] },
  sprung: { r: [['bandpass', 700, 1100, 1, 0.12, 0.1]] },
  landung: { n: [[100, 55, 0.14, 0.3]], r: [['lowpass', 900, 300, 1, 0.14, 0.3]] },
  griff: { r: [['bandpass', 1500, 900, 1.5, 0.08, 0.2]] },
  sturz: { n: [[S(2), S(0.75), 0.7, 0.12]], r: [['bandpass', 1200, 300, 1, 0.6, 0.12]] },
  zurueck: { n: [[S(1.5), S(3), 0.6, 0.1], [S(4), S(4), 0.7, 0.07, 'sine', 0.25]] },
  schritt_schnee: { r: [['bandpass', 1500, 900, 0.8, 0.13, 0.14]] },
  schritt_stein: { r: [['bandpass', 750, 420, 1.2, 0.06, 0.2]] },
  menue: { n: [[S(4), S(4), 0.09, 0.05]] },
  wahl: { n: [[S(4), S(4), 0.12, 0.07], [S(6), S(6), 0.25, 0.06, 'sine', 0.06]] },
  wort: { n: [[S(2), S(2), 1.6, 0.1], [S(3), S(3), 1.8, 0.08, 'sine', 0.15], [S(5), S(5), 2, 0.05, 'sine', 0.3]] },
};

export class Audio {
  constructor(ctx) {
    this.ctx = ctx; this.ac = null; this.musicName = null; this.rufe = []; this.spieler = null; this.schlange = []; this.jetzt = null; this.halten = [null, null]; this.weg = [0, 0]; this.letzte = new Map();
    this.laut = { musik: 0.55, geraeusch: 0.8, stimme: 1 };
    try { Object.assign(this.laut, JSON.parse(localStorage.getItem(STORE)) ?? {}); } catch { /* privat */ }
    const b = ctx.bus, on = (n, f) => b?.on(n, f);
    on('gesture', () => this.start());
    on('power:on', (e) => this._kraft(e.idx, true)); on('power:off', (e) => this._kraft(e.idx, false)); on('power:pulse', (e) => this.sfx('damaru', e.pos));
    for (const [n, s] of [['player:jump', 'sprung'], ['player:grab', 'griff'], ['player:pull', 'griff'], ['player:down', 'sturz'], ['player:back', 'zurueck']]) on(n, (e) => this.sfx(s, e?.pos));
    on('player:land', (e) => this.sfx('landung', e.pos, { vol: clamp(e.speed / 9, 0.3, 1) }));
    on('pause', (p) => { if (p) for (const i of [0, 1]) this._kraft(i, false); });
    this.uhr = globalThis.window ? setInterval(() => this._takt(0.08), 80) : 0;
  }

  /** Erst nach einer Eingabe erlaubt; vorher gemerkte Musik beginnt dann. */
  start() {
    if (this.ac) { this.ac.resume?.(); return; }
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC({ latencyHint: 'interactive' });
    const aus = ac.createDynamicsCompressor(); aus.threshold.value = -10; aus.ratio.value = 8; aus.connect(ac.destination);
    this.bus = {}; for (const k of ['musik', 'geraeusch', 'stimme']) { const g = this.bus[k] = ac.createGain(); g.gain.value = this.laut[k]; g.connect(aus); }
    this.senke = ac.createGain(); this.senke.connect(this.bus.musik);       // Musik tritt unter Stimmen zurück
    const N = ac.sampleRate, buf = this.rausch = ac.createBuffer(1, N, N), d = buf.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1;
    ac.resume?.();
    const m = this.musicName; if (m) { this.musicName = null; this.music(m); }
    this._weiter();
  }

  volume(k, v) {
    if (v === undefined) return this.laut[k];
    this.laut[k] = clamp(+v || 0, 0, 1); if (this.bus) this.bus[k].gain.setTargetAtTime(this.laut[k], this.ac.currentTime, 0.05);
    try { localStorage.setItem(STORE, JSON.stringify(this.laut)); } catch { /* privat */ }
  }

  // ------------------------------------------------ Musik: Medienelemente, also gestreamt
  music(name, sek = BLENDE) {
    if (name === this.musicName) return; this.musicName = name ?? null; if (!this.ac) return;
    this._musikWeg(this.spieler, sek); this.spieler = null; if (name) this.spieler = this._musikAn(name, sek);
  }
  _musikAn(name, sek) {
    const el = document.createElement('audio'); el.src = `assets/music/${name}.mp3`; el.preload = 'auto';
    const g = this.ac.createGain(), q = this.ac.createMediaElementSource(el); g.gain.value = 0; q.connect(g).connect(this.senke);
    const s = { el, g, q, name }; el.play().then(() => { if (!s.ende) this._rampe(g.gain, 1, sek); }).catch(() => { if (this.spieler === s) this.spieler = null; });
    return s;
  }
  _musikWeg(s, sek) {
    if (!s || s.ende) return; s.ende = true; this._rampe(s.g.gain, 0, sek);
    setTimeout(() => { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); s.q.disconnect(); s.g.disconnect(); }, sek * 1000 + 150);
  }
  _rampe(p, v, sek) { const t = this.ac.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + Math.max(0.02, sek)); }

  // ------------------------------------------------ Geräusche
  _hoerer() { return (this.ctx.players ?? []).filter((p) => p?.pos).map((p) => ({ x: p.pos.x, y: p.pos.y + 1.5, z: p.pos.z, yaw: p.yaw || 0 })); }
  _ort(pos, weit) { const m = this.ctx.render?.mode; return pos ? raum(xyz(pos), this._hoerer(), weit, m !== 'h' && m !== 'one') : { laut: 1, pan: 0 }; }

  sfx(name, pos, { vol = 1, rate = 1 } = {}) {
    const K = KLANG[name], ac = this.ac; if (!K || !ac || ac.state !== 'running') return false;
    const t = ac.currentTime; if (t - (this.letzte.get(name) ?? -1) < 0.045) return false;      // Doppelrufe im selben Takt
    const o = this._ort(pos, K.weit ?? 35), L = o.laut * vol; if (L < 0.015) return false;
    this.rufe = this.rufe.filter((r) => r.bis > t);
    if (this.rufe.length >= MAX) { const leise = this.rufe.reduce((a, b) => (b.L < a.L ? b : a)); if (leise.L > L) return false; this._ende(leise); }
    this.letzte.set(name, t);
    const g = ac.createGain(); g.gain.value = L; const p = this._pan(o.pan); g.connect(p).connect(this.bus.geraeusch);
    const quellen = []; let bis = t;
    for (const [f0, f1, d, v, form = 'sine', dl = 0] of K.n ?? []) {
      const q = ac.createOscillator(), h = ac.createGain(), a = t + dl; q.type = form; q.frequency.setValueAtTime(f0 * rate, a); q.frequency.exponentialRampToValueAtTime(f1 * rate, a + d);
      this._huelle(h.gain, v, a, d); q.connect(h).connect(g); q.start(a); q.stop(a + d + 0.05); quellen.push(q); bis = Math.max(bis, a + d + 0.05);
    }
    for (const [typ, f0, f1, guete, d, v, dl = 0] of K.r ?? []) {
      const q = ac.createBufferSource(), f = ac.createBiquadFilter(), h = ac.createGain(), a = t + dl; q.buffer = this.rausch; q.loop = true;
      f.type = typ; f.Q.value = guete; f.frequency.setValueAtTime(f0 * rate, a); f.frequency.exponentialRampToValueAtTime(f1 * rate, a + d);
      this._huelle(h.gain, v, a, d); q.connect(f).connect(h).connect(g); q.start(a, Math.random() * 0.9); q.stop(a + d + 0.05); quellen.push(q); bis = Math.max(bis, a + d + 0.05);
    }
    const r = { L, bis, g, p, quellen }; this.rufe.push(r);
    setTimeout(() => { g.disconnect(); p.disconnect(); }, (bis - t) * 1000 + 120);
    return true;
  }
  _huelle(p, v, a, d) { p.setValueAtTime(0.0001, a); p.exponentialRampToValueAtTime(Math.max(v, 0.0002), a + Math.min(0.012, d / 4)); p.exponentialRampToValueAtTime(0.0001, a + d); }
  _pan(v) { if (this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = v; return p; } return this.ac.createGain(); }
  _ende(r) { r.bis = 0; for (const q of r.quellen) try { q.stop(); } catch { /* schon still */ } r.g.disconnect(); this.rufe = this.rufe.filter((x) => x !== r); }

  // ------------------------------------------------ Kräfte als anhaltender Ton
  _kraft(i, an) {
    const alt = this.halten[i], ac = this.ac; if (!!alt === !!an) return;
    if (!an) { this.halten[i] = null; const t = ac.currentTime; alt.g.gain.cancelScheduledValues(t); alt.g.gain.setTargetAtTime(0, t, i ? 0.12 : 0.18); setTimeout(() => { for (const q of alt.q) q.stop(); alt.p.disconnect(); }, 1200); return; }
    if (!ac || ac.state !== 'running') return;
    const g = ac.createGain(), p = this._pan(0), q = []; g.gain.value = 0; g.connect(p).connect(this.bus.geraeusch);
    // Klang: Sa mit reinen Obertönen, je zwei leicht verstimmt (Schwebung). Licht: leises, hohes Schimmern.
    const teile = i ? [[S(8), 0.02], [S(8.03), 0.02], [S(12), 0.012]] : [[S(1), 0.2], [S(1.004), 0.16], [S(1.5), 0.1], [S(2), 0.1], [S(2.006), 0.07], [S(3), 0.05], [S(4), 0.025], [S(5), 0.02]];
    for (const [f, v] of teile) { const o = ac.createOscillator(), h = ac.createGain(); o.frequency.value = f; h.gain.value = v; o.connect(h).connect(g); o.start(); q.push(o); }
    this.halten[i] = { g, p, q, soll: 1 }; this._kraftOrt(i);
  }
  _kraftOrt(i) { const k = this.halten[i], p = this.ctx.players?.[i]; if (!k || !p) return; const o = this._ort(p.pos, 45), t = this.ac.currentTime; k.g.gain.setTargetAtTime(o.laut * (i ? 0.6 : 0.8), t, i ? 0.15 : 0.08); k.p.pan?.setTargetAtTime(o.pan, t, 0.1); }

  _takt(dt) {
    const ac = this.ac; if (!ac) return;
    const m = this.spieler;                                                // Schleife: kurz vor Schluss mit dem Anfang überblenden
    if (m && m.el.duration && m.el.currentTime > m.el.duration - 1.2) { this.spieler = this._musikAn(m.name, 0.9); this._musikWeg(m, 0.9); }
    for (const i of [0, 1]) {
      this._kraftOrt(i); const p = this.ctx.players?.[i]; if (!p?.vel || this.ctx.paused || p.state !== 'ground') continue;
      const v = Math.hypot(p.vel.x, p.vel.z); this.weg[i] = v > 0.8 ? this.weg[i] + v * dt : 1;
      if (this.weg[i] > 1.9) { this.weg[i] = 0; this.sfx(/pass|schlucht/.test(this.ctx.sectionId ?? '') ? 'schritt_schnee' : 'schritt_stein', p.pos, { rate: 0.9 + Math.random() * 0.25, vol: 0.8 }); }
    }
  }

  // ------------------------------------------------ Stimmen
  voice(who, text) {
    return new Promise((fertig) => {
      if (!text) return fertig({ ok: false });
      this.schlange.push({ who, text, url: `assets/voice/${stimmId(who, text)}.mp3`, fertig });
      while (this.schlange.length > 4) this.schlange.shift().fertig({ ok: false });
      this._weiter();
    });
  }
  _weiter() {
    if (this.jetzt || !this.schlange.length) return;
    const z = this.schlange.shift(); if (!this.ac) { z.fertig({ ok: false }); return this._weiter(); }
    const el = document.createElement('audio'); el.src = z.url; const q = this.ac.createMediaElementSource(el), p = this._pan(z.who === 'tara' ? -0.2 : z.who === 'arun' ? 0.2 : 0); q.connect(p).connect(this.bus.stimme);
    this.jetzt = z; this._rampe(this.senke.gain, 0.4, 0.3);
    z.schluss = (ok) => { if (this.jetzt !== z) return; this.ctx.bus?.emit('voice:end', { who: z.who, text: z.text }); clearTimeout(z.notaus); this.jetzt = null; el.pause(); q.disconnect(); p.disconnect(); z.fertig({ ok }); if (this.schlange.length) this._weiter(); else this._rampe(this.senke.gain, 1, 1); };
    el.onended = () => z.schluss(true); el.onerror = () => z.schluss(false); z.notaus = setTimeout(() => z.schluss(false), 60000);
    el.play().then(() => { if (this.jetzt === z) this.ctx.bus?.emit('voice:start', { who: z.who, text: z.text }); }).catch(() => z.schluss(false));
  }
  stopVoice() { for (const z of this.schlange.splice(0)) z.fertig({ ok: false }); this.jetzt?.schluss(false); }
  get speaking() { return !!this.jetzt; }
}
export default Audio;
