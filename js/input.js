// Eingabe für zwei Spieler an einem Rechner: Tastatur+Maus, Gamepads, geteilte Tastatur.
// Browser-Ereignisse werden gesammelt und erst in update() (fester Takt) ausgewertet, damit kein Tastendruck verloren geht.

export const ACTIONS = ['jump', 'use', 'power', 'powerAlt', 'pause'];

const SCHEMES = [
  { id: 'km+pad', name: 'Tārā: Tastatur und Maus · Arun: Gamepad', dev: ['km', 'pad'] },
  { id: 'pad+km', name: 'Tārā: Gamepad · Arun: Tastatur und Maus', dev: ['pad', 'km'] },
  { id: 'pad+pad', name: 'Zwei Gamepads', dev: ['pad', 'pad'] },
  { id: 'wasd+pfeile', name: 'Eine Tastatur: WASD und Pfeiltasten', dev: ['wasd', 'pfeile'] },
  { id: 'solo', name: 'Allein: Tab wechselt die Figur', dev: ['km', 'km'] },
];

const WASD = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'] };
const KEYS = {
  km: { ...WASD, jump: ['Space'], use: ['KeyE'], power: ['Mouse0', 'KeyQ'], powerAlt: ['Mouse2', 'KeyF'], pause: ['Escape', 'KeyP'] },
  wasd: { ...WASD, jump: ['Space'], use: ['KeyE'], power: ['KeyQ'], powerAlt: ['KeyF'], pause: ['Escape', 'KeyP'] },
  // Kein Strg (Strg+W schließt den Tab). Umschalttasten blockieren auf einfachen Tastaturen keine anderen Tasten.
  pfeile: {
    up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
    jump: ['ShiftRight', 'Numpad0'], use: ['Period', 'Numpad2'], power: ['Enter', 'Numpad1', 'NumpadEnter'], powerAlt: ['Comma', 'Numpad3'], pause: ['Escape'],
  },
};

const KEY_LABEL = {
  Space: 'Leertaste', Mouse0: 'linke Maustaste', Mouse2: 'rechte Maustaste', ShiftRight: 'rechte Umschalttaste',
  Enter: 'Eingabetaste', Period: 'Punkt', Comma: 'Komma', Escape: 'Esc',
};
// Gamepad-Belegung nach Lage der Taste (Standard: 0 unten, 1 rechts, 2 links, 3 oben), Beschriftung nach Aufdruck.
// Bindung: {b: Taste} | {a: Achse, s: Richtung, r: Ruhewert, m: Ausschlag} | {h: Achse, d: 0 oben, 2 rechts, 4 unten, 6 links} (Steuerkreuz als eine Achse)
const B = (...n) => n.map((b) => ({ b })), A = (a, s, r = 0, m = 1) => ({ a, s, r, m });
const STANDARD = {
  std: true, left: [A(0, -1), ...B(14)], right: [A(0, 1), ...B(15)], up: [A(1, -1), ...B(12)], down: [A(1, 1), ...B(13)],
  jump: B(0), use: B(2, 3), power: B(7, 5), powerAlt: B(6, 4), pause: B(9), lookX: [A(2, 1)], lookY: [A(3, 1)],
};
// Xbox-360-Treiber von Linux (xpad), wenn der Browser ihn nicht umsortiert: Abzüge sind Achsen, das Steuerkreuz auch
const XPAD = {
  raw: [0, 1, 2, 3, 4, 5, 8, 9, 16, 10, 11], left: [A(0, -1), A(6, -1)], right: [A(0, 1), A(6, 1)], up: [A(1, -1), A(7, -1)], down: [A(1, 1), A(7, 1)],
  jump: B(0), use: B(2, 3), power: [A(5, 1, -1, 2), ...B(5)], powerAlt: [A(2, 1, -1, 2), ...B(4)], pause: B(7), lookX: [A(3, 1)], lookY: [A(4, 1)],
};
// Unbekannt und noch nicht angelernt: linker Stick und Tasten auf Verdacht; kein Blick, denn Achse 2/3 kann ein Abzug sein
const GUESS = { left: [A(0, -1)], right: [A(0, 1)], up: [A(1, -1)], down: [A(1, 1)], jump: B(0), use: B(2, 3), power: B(7, 5), powerAlt: B(6, 4), pause: B(9) };

const NAMES = {
  xbox: ['A-Taste', 'B-Taste', 'X-Taste', 'Y-Taste', 'LB', 'RB', 'LT', 'RT', 'Ansicht-Taste', 'Menü-Taste'],
  xbox360: ['A-Taste', 'B-Taste', 'X-Taste', 'Y-Taste', 'LB', 'RB', 'LT', 'RT', 'Back-Taste', 'Start-Taste'],
  ps: ['Kreuz-Taste', 'Kreis-Taste', 'Quadrat-Taste', 'Dreieck-Taste', 'L1', 'R1', 'L2', 'R2', 'Share-Taste', 'Options-Taste'],
  nintendo: ['B-Taste', 'A-Taste', 'Y-Taste', 'X-Taste', 'L', 'R', 'ZL', 'ZR', 'Minus-Taste', 'Plus-Taste'],
};
const REST_NAMES = { 10: 'linker Stick (drücken)', 11: 'rechter Stick (drücken)', 12: 'Steuerkreuz oben', 13: 'Steuerkreuz unten', 14: 'Steuerkreuz links', 15: 'Steuerkreuz rechts', 16: 'Mitteltaste' };

/** Schritte beim Anlernen, in dieser Reihenfolge. opt = darf übersprungen werden. */
export const LEARN_STEPS = [
  { id: 'left', text: 'Linken Stick oder Steuerkreuz nach links drücken und loslassen' },
  { id: 'right', text: 'Nach rechts drücken und loslassen' },
  { id: 'up', text: 'Nach oben drücken und loslassen' },
  { id: 'down', text: 'Nach unten drücken und loslassen' },
  { id: 'jump', text: 'Taste für Springen drücken' },
  { id: 'use', text: 'Taste für Benutzen drücken' },
  { id: 'power', text: 'Taste für die Kraft drücken' },
  { id: 'powerAlt', text: 'Taste für die zweite Kraft drücken (rastet die Kraft ein)', opt: true },
  { id: 'pause', text: 'Taste für Pause drücken', opt: true },
  { id: 'lookX', text: 'Rechten Stick nach rechts drücken und loslassen. Gibt es keinen: überspringen', opt: true },
  { id: 'lookY', text: 'Rechten Stick nach unten drücken und loslassen', opt: true },
];
const DIRS = ['left', 'right', 'up', 'down'], STICKS = [...DIRS, 'lookX', 'lookY'];

const GROUP_LABEL = {
  km: { move: 'WASD', look: 'Maus' }, wasd: { move: 'WASD', look: 'folgt selbst' },
  pfeile: { move: 'Pfeiltasten', look: 'folgt selbst' }, pad: { move: 'linker Stick', look: 'rechter Stick' },
};

const MOUSE = 0.0022;              // Radiant je Mauspixel
const STICK_YAW = 2.7, STICK_PITCH = 1.8; // Radiant je Sekunde bei Vollausschlag

/** Stick mit runder Totzone; danach beginnt der Wert wieder bei 0 (kein Sprung). */
export function deadzone(x, y, dz = 0.18, max = 0.95, curve = 1) {
  const l = Math.hypot(x, y);
  if (!(l > dz)) return { x: 0, y: 0 };
  const m = Math.pow(Math.min(1, (l - dz) / (max - dz)), curve);
  return { x: x / l * m, y: y / l * m };
}

export function padKind(id = '') {
  if (/057e|nintendo|joy-?con|pro controller|switch/i.test(id)) return 'nintendo';
  if (/028e|0291|0719|x-?box ?360/i.test(id)) return 'xbox360';
  if (/054c|sony|playstation|dualsense|dualshock|wireless controller/i.test(id) && !/x-?box/i.test(id)) return 'ps';
  return 'xbox';
}

const pressed = (b) => !!b && (b.pressed || b.value > 0.35);
/** Wert einer Bindung, -1..1 (negativ nur bei Achsen in Gegenrichtung). */
function read(p, c) {
  if (c.b !== undefined) return pressed(p.buttons[c.b]) ? 1 : 0;
  if (c.h !== undefined) { // acht Stellungen von -1 (oben) im Uhrzeigersinn bis 1 (oben links); in Ruhe außerhalb
    const v = p.axes[c.h]; if (!(v >= -1.05 && v <= 1.05)) return 0;
    const d = Math.abs(Math.round((v + 1) * 3.5) - c.d); return Math.min(d, 8 - d) <= 1 ? 1 : 0;
  }
  const v = p.axes[c.a]; return Number.isFinite(v) ? Math.max(-1, Math.min(1, (v - c.r) * c.s / c.m)) : 0;
}
function most(p, list) { let m = 0; if (list) for (const c of list) m = Math.max(m, read(p, c)); return m; }
const okBind = (c) => c && ((Number.isInteger(c.b) && c.b >= 0) || (Number.isInteger(c.h) && Number.isInteger(c.d)) || (Number.isInteger(c.a) && Math.abs(c.s) === 1 && Number.isFinite(c.r) && c.m > 0.2));
const okMap = (m) => !!m && [...DIRS, 'jump', 'use', 'power'].every((k) => Array.isArray(m[k]) && m[k].length) && LEARN_STEPS.every(({ id }) => m[id] === undefined || (Array.isArray(m[id]) && m[id].every(okBind)));
const same = (x, y) => (x.b !== undefined ? x.b === y.b : x.h !== undefined ? x.h === y.h && x.d === y.d : x.a === y.a && x.s === y.s);

const button = () => ({ down: false, pressed: false, released: false });
const isText = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName || ''));

export class Input {
  static SCHEMES = SCHEMES;

  /** env nur für Tests: { window, document, navigator, storage } */
  constructor(ctx, env = {}) {
    this.ctx = ctx;
    this.win = env.window ?? globalThis.window;
    this.doc = env.document ?? globalThis.document;
    this.nav = env.navigator ?? globalThis.navigator;
    try { this.store = env.storage ?? globalThis.localStorage; } catch { this.store = null; }
    this.held = new Set();      // gerade gedrückte Codes
    this.tapped = new Set();    // seit dem letzten Takt gedrückt (auch wenn schon wieder los)
    this.mouse = { x: 0, y: 0 };
    this.sensitivity = 1;
    this.invertY = false;
    this.active = 0;            // nur 'solo': gesteuerte Figur
    this.padOf = [null, null];  // Gamepad-Index je Spieler
    this.seen = new Map();      // Gamepad-Index → { id, btn: gedrückte Tasten, at: zuletzt gedrückt }
    this.clock = 0;
    this.learn = null;          // laufendes Anlernen, siehe learnStart()
    this.learned = { maps: {}, kinds: {} };
    try { const o = JSON.parse(this.store?.getItem('zv.pads') ?? 'null'); for (const [id, m] of Object.entries(o?.maps ?? {})) if (okMap(m)) this.learned.maps[id] = m; for (const [id, k] of Object.entries(o?.kinds ?? {})) if (NAMES[k]) this.learned.kinds[id] = k; } catch { /* unlesbar: neu anlernen */ }
    this.state = [0, 1].map(() => ({
      move: { x: 0, y: 0 }, look: { x: 0, y: 0 },
      ...Object.fromEntries(ACTIONS.map((a) => [a, button()])),
    }));
    this.off = [];
    let s = ctx?.q?.get?.('input') ?? null;
    try { s ??= this.store?.getItem('zv.input'); } catch { /* privat */ }
    this.scheme = SCHEMES.some((x) => x.id === s) ? s : 'km+pad';
    if (this.win?.addEventListener) this._listen();
  }

  _on(t, name, fn, o) { t.addEventListener(name, fn, o); this.off.push(() => t.removeEventListener(name, fn, o)); }

  _listen() {
    const { win, doc } = this;
    this._on(win, 'keydown', (e) => {
      if (isText(e.target)) return;
      if (e.code === 'Tab' && this.scheme === 'solo') { e.preventDefault(); if (!e.repeat) this._swap(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return; // Browser-Kürzel in Ruhe lassen
      if (!this._isGameKey(e.code)) return;
      // Eingabe/Leertaste auf einem Menüknopf muss den Knopf auslösen
      if (!(/^(BUTTON|A)$/.test(e.target?.tagName || '') && /^(Enter|Space|NumpadEnter)$/.test(e.code))) e.preventDefault();
      if (!e.repeat) { this.held.add(e.code); this.tapped.add(e.code); }
    });
    this._on(win, 'keyup', (e) => this.held.delete(e.code));
    this._on(win, 'blur', () => this.releaseAll());
    this._on(doc, 'focusin', (e) => { if (isText(e.target)) this.releaseAll(); });
    this._on(doc, 'visibilitychange', () => { if (doc.hidden) this.releaseAll(); });
    this._on(win, 'mousedown', (e) => {
      if (!this.locked) return;
      this.held.add('Mouse' + e.button); this.tapped.add('Mouse' + e.button);
    });
    this._on(win, 'mouseup', (e) => this.held.delete('Mouse' + e.button));
    this._on(win, 'mousemove', (e) => {
      if (!this.locked) return;
      // Manche Browser liefern beim Fangen einen einzelnen Riesensprung
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouse.x += e.movementX; this.mouse.y += e.movementY;
    });
    this._on(win, 'contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    this._on(doc, 'pointerlockchange', () => {
      const was = this._wasLocked; this._wasLocked = this.locked;
      // Esc beendet den Mausfang ohne keydown: als Pause werten, außer wir haben selbst freigegeben
      if (was && !this.locked) { if (!this._freed && !isText(doc.activeElement)) this.tapped.add('Escape'); this.held.delete('Mouse0'); this.held.delete('Mouse2'); }
      this._freed = false;
    });
    const pad = (e, on) => {
      const i = this._assignPads();
      this.ctx?.bus?.emit('input:pad', { connected: on, id: e.gamepad?.id, slot: i });
    };
    this._on(win, 'gamepadconnected', (e) => pad(e, true));
    this._on(win, 'gamepaddisconnected', (e) => pad(e, false));
  }

  dispose() { this.off.forEach((f) => f()); this.off = []; }

  get locked() { return !!this.doc?.pointerLockElement; }
  usesMouse() { return this.device(0) === 'km' || this.device(1) === 'km'; }

  /** Aus einem Klick heraus aufrufen. */
  lockPointer(el = this.ctx?.renderer?.domElement) {
    if (!el?.requestPointerLock || this.locked || !this.usesMouse()) return;
    try { el.requestPointerLock()?.catch?.(() => {}); } catch { /* ohne Fang weiter */ }
  }
  freePointer() { if (this.locked) { this._freed = true; this.doc.exitPointerLock(); } }

  _isGameKey(code) {
    return [0, 1].some((i) => { const k = KEYS[this.device(i)]; return k && Object.values(k).some((c) => c.includes(code)); });
  }

  _swap() { this.active = 1 - this.active; this.ctx?.bus?.emit('input:active', { idx: this.active }); }

  setScheme(id) {
    if (!SCHEMES.some((s) => s.id === id)) return false;
    this.scheme = id;
    this.releaseAll();
    if (!this.usesMouse()) this.freePointer();
    this._assignPads();
    try { this.store?.setItem('zv.input', id); } catch { /* egal */ }
    this.ctx?.bus?.emit('input:scheme', { scheme: id });
    return true;
  }

  _pads() { try { return [...(this.nav?.getGamepads?.() ?? [])].filter((p) => p && p.connected !== false && p.buttons?.length > 1); } catch { return []; } }

  /** Merkt sich, auf welchem Gamepad zuletzt eine Taste gedrückt wurde. Gibt frisch gedrückte zurück. */
  _presses(pads) {
    let fresh = null;
    for (const [i, o] of this.seen) if (!pads.some((p) => p.index === i && p.id === o.id)) this.seen.delete(i);
    for (const p of pads) {
      let o = this.seen.get(p.index);
      if (!o) this.seen.set(p.index, o = { id: p.id, btn: [], at: 0 });
      for (let b = 0; b < p.buttons.length; b++) {
        const n = pressed(p.buttons[b]);
        if (n && !o.btn[b]) { o.at = this.clock; (fresh ??= []).push(p); }
        o.btn[b] = n;
      }
    }
    return fresh;
  }

  /** Gamepads auf Spieler verteilen: wer eins hat, behält es, bis auf einem freien Gamepad gedrückt wird. */
  _assignPads(pads = this._pads(), fresh = null) {
    const dev = SCHEMES.find((s) => s.id === this.scheme).dev, at = (i) => this.seen.get(i)?.at ?? 0;
    for (const i of [0, 1]) if (dev[i] !== 'pad' || !pads.some((p) => p.index === this.padOf[i])) this.padOf[i] = null;
    let got = null;
    if (fresh && !this.learn) for (const p of fresh) {
      if (this.padOf.includes(p.index)) continue;
      // freier Platz zuerst, sonst der, dessen Gamepad am längsten nicht gedrückt wurde
      let to = null;
      for (const i of [0, 1]) if (dev[i] === 'pad' && (to === null || (this.padOf[to] !== null && (this.padOf[i] === null || at(this.padOf[i]) < at(this.padOf[to]))))) to = i;
      if (to === null) break;
      const swap = this.padOf[to] !== null;
      this.padOf[to] = p.index; got = to;
      if (swap) this.ctx?.bus?.emit('input:pad', { connected: true, switched: true, id: p.id, slot: to });
    }
    for (const i of [0, 1]) {
      if (dev[i] !== 'pad' || this.padOf[i] !== null) continue;
      let p = null;
      for (const x of pads) if (!this.padOf.includes(x.index) && (!p || at(x.index) > at(p.index))) p = x;
      if (p) { this.padOf[i] = p.index; got = i; }
    }
    return got;
  }
  padAt(idx) { const n = this.padOf[idx]; return n === null ? null : this._pads().find((p) => p.index === n) ?? null; }
  _map(p) { return this.learned.maps[p.id] ?? (p.mapping === 'standard' ? STANDARD : /^xbox/.test(padKind(p.id)) && /x-?box|045e/i.test(p.id) && p.axes.length >= 8 ? XPAD : GUESS); }

  // ---------- Anlernen ----------
  /** Unbekanntes Gamepad ohne gespeicherte Belegung? Dann sollte die Anzeige das Anlernen anbieten. */
  needsLearn(idx) { const p = this.padAt(idx); return !!p && this._map(p) === GUESS; }
  /** Startet das Anlernen für das Gamepad des Spielers; ohne idx (oder ohne Zuordnung) für das zuletzt gedrückte. */
  learnStart(idx = null) {
    const pads = this._pads(); let p = idx === null ? null : this.padAt(idx);
    if (!p) for (const x of pads) if (!p || (this.seen.get(x.index)?.at ?? 0) > (this.seen.get(p.index)?.at ?? 0)) p = x;
    if (!p) return false;
    const map = { ...(p.mapping === 'standard' ? { std: true } : null) };
    this.learn = { id: p.id, pad: p.index, phase: 'ruhe', step: LEARN_STEPS[0].id, number: 1, total: LEARN_STEPS.length, text: '', optional: false, error: null, map, t: 0, n: 0, rest: [], stuck: [], lo: [], hi: [], last: [], still: 0, btn: null };
    this.releaseAll(); this._learnShow('ruhe');
    return true;
  }
  learnSkip() { const L = this.learn; if (!L || L.phase === 'ruhe' || !LEARN_STEPS[L.n].opt) return false; if (L.step === 'lookX') L.n++; this._learnNext(); return true; }
  learnBack() {
    const L = this.learn; if (!L || !L.n) return false;
    L.n--; delete L.map[LEARN_STEPS[L.n].id]; this._learnArm(); return true;
  }
  learnCancel() { if (!this.learn) return; const { id, pad } = this.learn; this.learn = null; this.ctx?.bus?.emit('input:learn', { phase: 'abbruch', id, pad }); }
  /** Gespeicherte Belegung des Gamepads vergessen. */
  learnReset(idx) { const p = this.padAt(idx); if (!p || !this.learned.maps[p.id]) return false; delete this.learned.maps[p.id]; this._savePads(); return true; }
  /** Aufdruck von Hand festlegen: 'xbox' | 'xbox360' | 'ps' | 'nintendo', null = selbst erkennen. */
  setPadKind(idx, kind) { const p = this.padAt(idx); if (!p || (kind && !NAMES[kind])) return false; if (kind) this.learned.kinds[p.id] = kind; else delete this.learned.kinds[p.id]; this._savePads(); return true; }
  _savePads() { try { this.store?.setItem('zv.pads', JSON.stringify(this.learned)); } catch { /* gilt dann nur bis zum Neuladen */ } }

  _learnShow(phase, error = null) {
    const L = this.learn, S = LEARN_STEPS[L.n];
    L.phase = phase; L.error = error; L.step = S.id; L.number = L.n + 1; L.optional = !!S.opt;
    L.text = phase === 'ruhe' ? 'Gamepad bitte loslassen und kurz ruhig liegen lassen' : phase === 'loslassen' ? 'Jetzt loslassen' : S.text;
    this.ctx?.bus?.emit('input:learn', L);
  }
  _learnArm(error = null) { const L = this.learn; L.lo = L.rest.slice(); L.hi = L.rest.slice(); L.last = L.rest.slice(); L.still = 0; L.btn = null; this._learnShow('warten', error); }
  _learnNext() {
    const L = this.learn;
    if (++L.n < LEARN_STEPS.length) return this._learnArm();
    this.learned.maps[L.id] = L.map; this._savePads();
    L.phase = 'fertig'; L.text = 'Fertig. Das Gamepad ist gemerkt.'; L.optional = false; L.error = null; this.learn = null;
    this.ctx?.bus?.emit('input:learn', L);
  }
  _learnTick(p, dt) {
    const L = this.learn; if (!p) return this.learnCancel();
    let moved = false;
    for (let a = 0; a < p.axes.length; a++) { if (Math.abs(p.axes[a] - (L.last[a] ?? 9)) > 0.06) { moved = true; L.last[a] = p.axes[a]; } }
    if (L.phase === 'ruhe') { // Ruhewerte: erst wenn 0,4 s nichts gedrückt ist und sich nichts bewegt; klemmende Tasten nach 3 s ignorieren
      L.t += dt; const any = p.buttons.some(pressed);
      L.still = moved || (any && L.t < 3) ? 0 : L.still + dt;
      if (L.still < 0.4) return;
      L.rest = [...p.axes]; L.stuck = p.buttons.map(pressed); this._learnArm(); return;
    }
    L.still = moved ? 0 : L.still + dt;
    let btn = -1; for (let b = 0; b < p.buttons.length; b++) if (pressed(p.buttons[b]) && !L.stuck[b]) { btn = b; break; }
    let ax = -1, far = 0.5;
    for (let a = 0; a < p.axes.length; a++) {
      const v = p.axes[a]; L.lo[a] = Math.min(L.lo[a], v); L.hi[a] = Math.max(L.hi[a], v);
      const d = Math.max(L.hi[a] - L.rest[a], L.rest[a] - L.lo[a]); if (d > far) { far = d; ax = a; }
    }
    if (btn >= 0) L.btn ??= btn;
    if (L.btn === null && ax < 0) return;
    if (L.phase === 'warten') this._learnShow('loslassen');
    if (btn >= 0) return;
    if (ax >= 0) { // alle ausgelenkten Achsen müssen zurück sein
      for (let a = 0; a < p.axes.length; a++) {
        if (Math.max(L.hi[a] - L.rest[a], L.rest[a] - L.lo[a]) <= 0.5 || Math.abs(p.axes[a] - L.rest[a]) < 0.25) continue;
        // Abzug, der bis zur ersten Berührung 0 meldet und in Ruhe bei -1 (oder 1) liegt: Ruhewert berichtigen
        if (L.still > 0.3 && L.hi[a] - L.lo[a] > 1.5 && Math.abs(p.axes[a]) > 0.8 && Math.abs(L.rest[a]) < 0.3) { L.rest[a] = p.axes[a]; continue; }
        return;
      }
    }
    this._learnTake(p, ax);
  }
  _learnTake(p, ax) {
    const L = this.learn, id = L.step, stick = STICKS.includes(id), look = id === 'lookX' || id === 'lookY';
    let c = null;
    const useAxis = ax >= 0 && (stick || L.btn === null);
    if (useAxis) {
      const r = L.rest[ax], up = L.hi[ax] - r, dn = r - L.lo[ax];
      if (Math.abs(r) > 1.05) { // Steuerkreuz als eine Achse
        const v = up > dn ? L.hi[ax] : L.lo[ax]; c = { h: ax, d: Math.round((v + 1) * 3.5) % 8 };
      } else c = { a: ax, s: up > dn ? 1 : -1, r: +r.toFixed(3), m: +Math.max(up, dn).toFixed(3) };
    } else if (L.btn !== null) c = { b: L.btn };
    if (look && c?.a === undefined) return this._learnArm('Bitte den rechten Stick bewegen oder überspringen');
    for (const S of LEARN_STEPS) for (const x of L.map[S.id] ?? []) if (S.id !== id && (same(x, c) || (look && x.a === c.a))) return this._learnArm(`Schon vergeben: ${S.text.split(' (')[0]}`);
    L.map[id] = [c]; this._learnNext();
  }

  /** Tatsächliches Gerät. Fehlt das Gamepad, springt die Tastatur ein, damit immer beide spielen können. */
  device(idx) {
    const dev = SCHEMES.find((s) => s.id === this.scheme).dev;
    if (dev[idx] !== 'pad' || this.padOf[idx] !== null) return dev[idx];
    return this.scheme === 'pad+pad' && idx === 0 ? 'wasd' : 'pfeile';
  }

  /** Ohne Maus/rechten Stick: Kamera führt sich selbst nach. */
  autoCam(idx) { const d = this.device(idx); if (d === 'pad') { const p = this.padAt(idx); return !!p && !this._map(p).lookX; } return d === 'wasd' || d === 'pfeile'; }
  /** Zielhilfe überall außer mit der Maus. */
  assist(idx) { return this.device(idx) !== 'km'; }

  releaseAll() { this.held.clear(); this.tapped.clear(); this.mouse.x = this.mouse.y = 0; }

  update(dt = 1 / 60) {
    const pads = this._pads();
    this.clock += dt;
    this._assignPads(pads, this._presses(pads));
    const teach = this.learn?.pad ?? null;
    if (this.learn) this._learnTick(pads.find((p) => p.index === teach && p.id === this.learn.id), dt);
    for (const i of [0, 1]) {
      const s = this.state[i], d = this.device(i);
      const mute = this.scheme === 'solo' && i !== this.active;
      let mx = 0, my = 0, lx = 0, ly = 0;
      const down = {};
      if (mute) { /* andere Figur wartet */ }
      else if (d === 'pad') {
        const p = pads.find((x) => x.index === this.padOf[i]);
        if (p && p.index !== teach) { // beim Anlernen steuert dieses Gamepad nichts
          const M = this._map(p), m = deadzone(most(p, M.right) - most(p, M.left), most(p, M.up) - most(p, M.down));
          mx = m.x; my = m.y;
          if (M.lookX) {
            const l = deadzone(read(p, M.lookX[0]), M.lookY ? read(p, M.lookY[0]) : 0, 0.14, 0.95, 1.7);
            lx = l.x * STICK_YAW * dt; ly = l.y * STICK_PITCH * dt;
          }
          for (const a of ACTIONS) down[a] = most(p, M[a]) > 0.35;
        }
      } else {
        const k = KEYS[d], on = (c) => this.held.has(c) || this.tapped.has(c);
        mx = k.right.some(on) - k.left.some(on); my = k.up.some(on) - k.down.some(on);
        if (d === 'km') { lx = this.mouse.x * MOUSE; ly = this.mouse.y * MOUSE; }
        for (const a of ACTIONS) down[a] = k[a].some(on);
      }
      const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
      s.move.x = mx; s.move.y = my;
      s.look.x = lx * this.sensitivity; s.look.y = ly * this.sensitivity * (this.invertY ? -1 : 1);
      for (const a of ACTIONS) {
        const b = s[a], n = !!down[a];
        b.pressed = n && !b.down; b.released = !n && b.down; b.down = n;
      }
    }
    this.tapped.clear();
    this.mouse.x = this.mouse.y = 0;
  }

  get(idx) { return this.state[idx]; }
  any(action, kind = 'pressed') { return this.state.some((s) => s[action][kind]); }

  /** Beschriftung für Hinweise, passend zum gerade benutzten Gerät. */
  label(idx, action) {
    const d = this.device(idx);
    if (d === 'pad') return this._padLabel(this.padAt(idx), action);
    if (GROUP_LABEL[d][action]) return GROUP_LABEL[d][action];
    const c = KEYS[d][action]?.[0];
    return c ? KEY_LABEL[c] ?? c.replace(/^Key/, '') : action;
  }

  _padLabel(p, action) {
    const M = p ? this._map(p) : STANDARD;
    if (action === 'look' && !M.lookX) return 'folgt selbst';
    if (action === 'move' && M.left[0].a === undefined) return 'Steuerkreuz';
    if (GROUP_LABEL.pad[action]) return GROUP_LABEL.pad[action];
    const c = M[action]?.[0]; if (!c) return 'nicht belegt';
    const names = NAMES[this.learned.kinds[p?.id] ?? padKind(p?.id)];
    if (M === XPAD) return c.a !== undefined ? (action === 'power' ? 'RT' : 'LT') : names[XPAD.raw[c.b]] ?? action;
    if (c.b === undefined) return c.h !== undefined ? 'Steuerkreuz' : 'Schultertaste';
    if (M.std) return names[c.b] ?? REST_NAMES[c.b] ?? `Taste ${c.b + 1}`;
    return `Taste ${c.b + 1}`; // alte Gamepads tragen meist Nummern ab 1
  }

  rumble(idx, strength = 0.4, ms = 120) {
    if (this.device(idx) !== 'pad') return;
    const p = this.padAt(idx);
    try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength })?.catch?.(() => {}); } catch { /* egal */ }
  }
}
export default Input;
