// Oberfläche: Titelbild und Menü, Untertitel, Hinweise je Bildhälfte, Pause, Einstellungen, Weltenbaum.
//   ui.say(who, text, {dauer})    Untertitel, läuft mit der Aufnahme mit      ui.hint(idx|null, text, {dauer})   leerer Text = weg
//   ui.title(text, sub)           Ortsname                                   ui.menu.open('start'|'pause'|…) / ui.menu.close() / ui.menu.offen
//   ui.ebene(el, zurueck?, wechsel?)  wechsel = Y oder Schultertasten; meldet eine Tafel für Tastatur- und Gamepad-Bedienung an; gibt eine Funktion zum Abmelden zurück
// Farben und Schrift kommen aus style.css. Keine dauernden Bewegungen über dem Spielbild.
import { maleBaum } from './baum.js';

const STAND = 'zv.stand', WAHL = 'zv.ui', BLATT = 'zv.blaetter';
const lies = (k, sonst) => { try { return JSON.parse(localStorage.getItem(k)) ?? sonst; } catch { return sonst; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } };
const NAME = { tara: 'Tārā', arun: 'Arun', hueterin: 'Die Hüterin', vers: 'Die Hüterin' };

/** el('div.klasse', {…}, ...kinder): Texte werden immer als Text eingesetzt, nie als HTML */
export function el(art, attr = {}, ...kinder) {
  const [tag, ...kl] = art.split('.'), e = document.createElement(tag || 'div'); if (kl.length) e.className = kl.join(' ');
  for (const [k, v] of Object.entries(attr ?? {})) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  e.append(...kinder.filter((x) => x != null)); return e;
}

export const blaetter = {
  alle: () => { const b = lies(BLATT, []); return Array.isArray(b) ? b.filter((x) => x && typeof x === 'object') : []; },
  dazu(b) { schreib(BLATT, [...this.alle(), b].slice(-200)); },
  leeren() { try { localStorage.removeItem(BLATT); } catch { /* privat */ } },
};

const CSS = `
@font-face{font-family:ZVTitel;src:url(data/fonts/titel.woff2) format('woff2');font-display:swap}
@font-face{font-family:ZVSanskrit;src:url(data/fonts/skt.woff2) format('woff2');font-display:swap}
#ui{--gold:#d8b26a;--stein:#171a26;--stein2:#232838;--titel:ZVTitel,"Palatino Linotype","Book Antiqua",Palatino,"URW Palladio L","Noto Serif",Georgia,serif;--skt:ZVSanskrit,"Nirmala UI","Noto Serif Devanagari","Noto Sans Devanagari","Kohinoor Devanagari",Mangal,"Lohit Devanagari",serif}
#ui{font-size:max(12px,min(3.1vh,2.3vw))}
#ui .tafel{position:absolute;inset:0;pointer-events:auto;background:var(--nacht);overflow:auto}
#ui .tafel.halb{background:rgba(8,9,15,.8)}
#ui canvas.bild{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;image-rendering:pixelated}
#ui .spalte{position:relative;min-height:100%;width:min(31em,100%);padding:5vh 1.6em 5vh max(5vw,1.2em);display:flex;flex-direction:column;justify-content:center;background:rgba(9,11,19,.84);border-right:2px solid var(--gold)}
#ui h1,#ui h2{font-family:var(--titel);font-weight:400;margin:0;color:var(--papier);line-height:1.1}
#ui h1{font-size:3em}#ui h2{font-size:1.9em;margin-bottom:.4em}
#ui .unter{color:var(--gold);margin:.1em 0 1.1em;font-family:var(--titel);font-size:1.35em}#ui p{line-height:1.4}
#ui button{outline:0;font:inherit;color:var(--papier);background:none;border:0;cursor:pointer;text-align:left}
#ui .wahl{display:flex;justify-content:space-between;gap:1em;align-items:baseline;width:100%;padding:.26em .7em;font-size:1.05em;line-height:1.35;border-left:.22em solid transparent}
#ui .wahl:hover{background:var(--stein2)}
#ui .wahl.an,#ui .knopf.an,#ui .leise.an,#ui .blatt.an{outline:0;border-left-color:var(--safran);background:#33405f}
#ui .wahl b{font-weight:400;color:var(--gold);white-space:nowrap}#ui .wahl[data-regler] b::before{content:"‹ "}#ui .wahl[data-regler] b::after{content:" ›"}
#ui .lerntext{font-size:1.4em;min-height:4.2em;margin:.2em 0 .5em}#ui .wahl[disabled]{opacity:.35;cursor:default}
#ui .eng .wahl{padding-top:.15em;padding-bottom:.15em}#ui .eng h2{margin-bottom:.25em}#ui .eng .fuss{margin-top:.5em;min-height:2.7em}
#ui .fuss{margin:.9em 0 0;font-size:1em;line-height:1.35;color:#c9c3b4}#ui .fuss.achtung{color:var(--papier);border-left:.22em solid var(--safran);padding-left:.7em}
#ui .knopf{padding:.4em .9em;border:2px solid var(--gold);border-left-width:.25em;background:var(--stein)}#ui .knopf:hover{background:var(--stein2)}
#ui .leise{color:#c9c3b4;padding:.4em .7em;border-left:.25em solid transparent}#ui textarea:focus{outline:0;border-color:var(--papier)}
#ui .rede{position:absolute;left:50%;bottom:6vh;transform:translateX(-50%);width:max-content;max-width:88vw;padding:.25em .8em;background:rgba(8,9,15,.86);font-size:max(16px,4.3vh);line-height:1.3;text-align:center}
#ui .rede i{font-style:normal;margin-right:.5em}#ui .tara{color:var(--safran)}#ui .arun{color:var(--indigo)}#ui .hueterin,#ui .vers{color:var(--gold)}
#ui .hinweis{position:absolute;padding:.35em .8em;background:rgba(8,9,15,.86);border-left:.25em solid var(--gold);max-width:40vw;font-size:max(14px,3.4vh);line-height:1.3}
#ui .h0{left:5vw;top:6vh;border-color:var(--safran)}#ui .h1{left:52vw;top:6vh;border-color:var(--indigo)}#ui .h2{left:50%;top:6vh;transform:translateX(-50%)}
body.split-h #ui .h1{left:5vw;top:53vh}body.split-h #ui .hinweis{max-width:70vw}
#ui .ort{position:absolute;left:5vw;right:5vw;top:24vh;text-align:center;text-shadow:0 2px 0 #000;opacity:0;transition:opacity .7s}#ui .ort.da{opacity:1}
#ui .ort p{margin:.2em 0 0;font-family:var(--titel);font-size:1.5em;color:var(--papier)}
#ui .klick{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(8,9,15,.9);padding:.6em 1em;border:2px solid var(--gold);font-size:1.1em}
#ui table{border-collapse:collapse;width:100%}#ui td,#ui th{padding:.3em .6em .3em 0;text-align:left;font-weight:400;line-height:1.25;vertical-align:top}
#ui .baumtext{position:relative;margin-left:auto;width:min(24em,100%);height:100%;padding:5vh max(5vw,1em) 5vh 1em;background:rgba(9,11,19,.88);border-left:2px solid var(--gold);display:flex;flex-direction:column;gap:.4em}
#ui .blatt{display:block;width:100%;padding:.4em .7em;line-height:1.35;border-left:.22em solid #5d8a4e;font-size:max(14px,4vh);overflow-wrap:anywhere}#ui .blatt small{display:block;color:var(--gold);font-size:max(12px,3.1vh)}
#ui .liste{overflow:auto;flex:1 1 auto;min-height:5em}
@media (prefers-reduced-motion:reduce){#ui .ort{transition:none}}
`;

export class UI {
  constructor(ctx) {
    this.ctx = ctx; this.root = document.getElementById('ui') ?? document.body.appendChild(el('div', { id: 'ui' }));
    document.head.append(el('style', { textContent: CSS }));
    this.wahl = { teilung: 'v', untertitel: true, maus: 1, ...lies(WAHL, {}), hueterin: 'ohne' };   // Online-Fassung ohne Server: am Portal hört der andere zu
    this.redeEl = el('div.rede', { hidden: true }); this.redeEl.setAttribute('aria-live', 'polite'); this.redeName = el('i'); this.redeText = el('span'); this.redeEl.append(this.redeName, this.redeText);
    this.hinweise = [0, 1, 2].map((i) => ({ el: el(`div.hinweis.h${i}`, { hidden: true, role: 'status' }), t: 0 }));
    this.ortName = el('h1'); this.ortSub = el('p'); this.ortEl = el('div.ort', {}, this.ortName, this.ortSub); this.ortT = 0;
    this.klick = el('div.klick', { hidden: true }, 'Klickt ins Bild, dann folgt der Blick der Maus.'); this.frei = 0;
    this.root.append(this.redeEl, ...this.hinweise.map((h) => h.el), this.ortEl, this.klick);
    this.wartend = []; this.redeT = 0; this.ebenen = []; this.pad = {}; this.gestartet = false;
    this.menu = new Menue(this);
    const on = (n, f) => ctx.bus?.on(n, f);
    on('voice:start', (e) => { const i = this.wartend.findIndex((z) => z.text === e.text); if (i >= 0) { this._zeige(this.wartend[i], 60); this.wartend.splice(0, i + 1); } });
    on('voice:end', (e) => { if (this.redeText.textContent === e.text) this.redeT = 0.7; });
    on('checkpoint', (e) => { if (e?.section && e.section !== 'ende' && !ctx.q?.has('auto') && this.gestartet) { const s = lies(STAND, {}); schreib(STAND, { abschnitt: e.section, gesehen: [...new Set([...(s.gesehen ?? []), e.section])] }); } });
    on('start', () => { this.gestartet = true; this._einrichten(); });
    on('chapter:end', () => this.menu.open('ende'));
    on('input:learn', (L) => this.menu._gelernt(L));
    on('input:pad', (e) => this.hint(null, e.connected && this.fremdesPad() !== null ? 'Unbekanntes Gamepad. Im Menü unter „Gamepad einrichten“ anlernen.' : e.switched ? 'Anderes Gamepad übernimmt' : e.connected ? 'Gamepad verbunden' : 'Gamepad getrennt. Die Tastatur springt ein.', { dauer: 4 }));
    addEventListener('keydown', (e) => this._taste(e), true);
    addEventListener('keyup', (e) => { if (this.ebenen.length && e.code === 'Space' && e.target?.tagName === 'BUTTON') e.preventDefault(); }, true);
    ctx.renderer?.domElement?.addEventListener('click', () => { if (!ctx.paused) ctx.input?.lockPointer?.(); });
  }
  _einrichten() { const R = this.ctx.render; if (R && R.mode !== 'one' && R.mode !== this.wahl.teilung && !this.ctx.q?.get('split')) R.setSplit?.(this.wahl.teilung); if (this.ctx.input && !this.ctx.input.platzhalter) this.ctx.input.sensitivity = this.wahl.maus; }
  /** Spieler, dessen Gamepad noch angelernt werden muss, sonst null */
  fremdesPad() { return [0, 1].find((i) => this.ctx.input?.needsLearn?.(i) === true) ?? null; }
  /** Klartext zum Gamepad: {gut, text} */
  padStand() {
    let da = []; try { da = [...(navigator.getGamepads?.() ?? [])].filter((p) => p?.connected); } catch { /* gesperrt */ }
    if (this.fremdesPad() !== null) return { gut: false, text: 'Dieses Gamepad ist noch unbekannt. Bitte einmal die Tasten anlernen (Gamepad einrichten).' };
    if (da.length) return { gut: true, text: da.length === 1 ? 'Gamepad erkannt.' : `${da.length} Gamepads erkannt.` };
    if (globalThis.isSecureContext === false) return { gut: false, text: 'Die Adresse beginnt mit http. Viele Browser geben Gamepad und Mikrofon dann nicht frei. Mit https oder als localhost auf diesem Rechner geht beides.' };
    if (!navigator.getGamepads) return { gut: false, text: 'Dieser Browser kennt keine Gamepads. Die Tastatur springt ein.' };
    return { gut: false, text: 'Kein Gamepad erkannt. Zum Verbinden eine Taste am Gamepad drücken.' };
  }
  merke(k, v) { this.wahl[k] = v; schreib(WAHL, this.wahl); this._einrichten(); }

  // ------------------------------------------------ Texte über dem Spiel
  say(who, text, { dauer } = {}) { if (!text) return; const z = { who, text, dauer: dauer ?? 1.5 + text.length * 0.06, alt: 0 }; this.wartend.push(z); while (this.wartend.length > 5) this.wartend.shift(); }
  _zeige(z, sek) { this.redeName.textContent = NAME[z.who] ?? ''; this.redeName.className = NAME[z.who] ? z.who : ''; this.redeText.textContent = z.text; this.redeEl.hidden = !this.wahl.untertitel; this.redeT = sek; }
  hint(idx, text, { dauer = 9 } = {}) { const h = this.hinweise[idx === 0 || idx === 1 ? idx : 2]; h.el.textContent = text ?? ''; h.el.hidden = !text; h.t = text ? dauer : 0; }
  title(text, sub = '') { this.ortName.textContent = text ?? ''; this.ortSub.textContent = sub ?? ''; this.ortEl.classList.toggle('da', !!text); this.ortT = text ? 4 : 0; }

  update(dt) {
    const c = this.ctx, spielt = !c.paused; if (this.ebenen.length) this.sperre = 0.25;
    this._gamepad(); if ((this.padT = (this.padT ?? 0) + dt) > 0.5) { this.padT = 0; this.menu._padZeigen(); }
    if (this.sperre > 0) this.sperre = Math.max(0, this.sperre - dt);    // dieselbe Taste, die die Pause schließt, soll sie nicht gleich wieder öffnen
    if (!this.sperre && this.gestartet && c.input?.any?.('pause') === true) this.menu.open('pause');
    this.root.classList.toggle('ruht', !spielt);
    if (!spielt) { this.klick.hidden = true; this.frei = 0; return; }
    if (this.redeT > 0 && (this.redeT -= dt) <= 0) this.redeEl.hidden = true;
    const z = this.wartend[0];                                             // keine Aufnahme angelaufen: Zeile trotzdem zeigen
    if (z && c.audio?.speaking !== true && (z.alt += dt) > 0.6) { this.wartend.shift(); this._zeige(z, z.dauer); }
    for (const h of this.hinweise) if (h.t > 0 && (h.t -= dt) <= 0) h.el.hidden = true;
    if (this.ortT > 0 && (this.ortT -= dt) <= 0) this.ortEl.classList.remove('da');
    const lose = !c.q?.has('auto') && c.input?.usesMouse?.() === true && !c.input.locked; this.frei = lose ? this.frei + dt : 0; this.klick.hidden = this.frei < 0.8;
  }

  // ------------------------------------------------ Bedienung der obersten Tafel
  ebene(e, zurueck, wechsel) {
    const E = { e, zurueck, wechsel, vorher: document.activeElement }; this.ebenen.push(E); this.ctx.input?.freePointer?.(); this.ctx.input?.releaseAll?.(); this._decke();
    return () => { const i = this.ebenen.indexOf(E); if (i >= 0) this.ebenen.splice(i, 1); e.remove(); this._decke(); this.ctx.input?.releaseAll?.(); };
  }
  _decke() { this.ctx.verdeckt = this.ebenen.some((x) => !x.e.classList.contains('halb')); }
  _ziele() { const E = this.ebenen.at(-1); return E ? [...E.e.querySelectorAll('button,textarea,input')].filter((x) => !x.disabled && x.offsetParent) : []; }
  /** Rollt den langen Text der Tafel; false = kein Text da oder schon am Ende */
  _rolle(n) { const r = this.ebenen.at(-1)?.e.querySelector('.rolle'); if (!r) return false; const alt = r.scrollTop; r.scrollTop += n * Math.max(40, r.clientHeight * 0.6); return Math.abs(r.scrollTop - alt) > 1; }
  _schritt(n) { if (!this._rolle(n)) this._neben(n); }
  _neben(n) { const z = this._ziele(); if (!z.length) return; const i = z.indexOf(document.activeElement); z[i < 0 ? 0 : (i + n + z.length) % z.length].focus(); this.ctx.audio?.sfx?.('menue'); }
  _regler(n) { const a = document.activeElement; if (a?._dreh) a._dreh(n); else if (this.ebenen.at(-1)?.e.classList.contains('portal')) this._neben(n); }
  _taste(e) {
    const E = this.ebenen.at(-1); if (!E) return;
    const feld = /^(TEXTAREA|INPUT)$/.test(e.target?.tagName ?? '');
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (feld) e.target.blur(); else if (!e.repeat) E.zurueck?.(); return; }
    if (/^Page(Up|Down)$/.test(e.code)) { if (this._rolle(e.code === 'PageUp' ? -1 : 1)) e.preventDefault(); if (!feld) e.stopPropagation(); return; }
    if (feld) return;
    e.stopPropagation();                                                   // im Menü bekommt das Spiel keine Tasten
    const k = { ArrowDown: 1, ArrowUp: -1, KeyS: 1, KeyW: -1 }[e.code], q = { ArrowRight: 1, ArrowLeft: -1, KeyD: 1, KeyA: -1 }[e.code];
    if (k) { e.preventDefault(); this._schritt(k); } else if (q) { e.preventDefault(); this._regler(q); }
    else if (/^(Enter|NumpadEnter|Space)$/.test(e.code) && e.target?.tagName === 'BUTTON') { e.preventDefault(); if (!e.repeat) e.target.click(); }
    else if (e.key === 'Tab') { const z = this._ziele(), i = z.indexOf(document.activeElement); if (i < 0 || (e.shiftKey ? i === 0 : i === z.length - 1)) { e.preventDefault(); z[e.shiftKey ? z.length - 1 : 0]?.focus(); } }
  }
  _gamepad() {
    const I = this.ctx.input;
    let pads = []; try { pads = [...(navigator.getGamepads?.() ?? [])].filter(Boolean); } catch { /* gesperrt */ }
    // Standardbelegung direkt lesen (auch Gamepads ohne Spieler); alle anderen über die angelernte Belegung aus input.js
    const std = pads.filter((p) => p.mapping === 'standard'), fremd = [0, 1].map((i) => (pads.some((p) => p.mapping !== 'standard' && p.index === I?.padOf?.[i]) ? I.get(i) : null)).filter(Boolean);
    const an = (b) => std.some((p) => p.buttons[b]?.pressed), ax = (a) => std.reduce((m, p) => (Math.abs(p.axes[a] ?? 0) > Math.abs(m) ? p.axes[a] : m), 0), f = (k) => fremd.some(k);
    const jetzt = { hoch: an(12) || ax(1) < -0.6 || f((s) => s.move.y > 0.6), tief: an(13) || ax(1) > 0.6 || f((s) => s.move.y < -0.6), links: an(14) || ax(0) < -0.6 || f((s) => s.move.x < -0.6), rechts: an(15) || ax(0) > 0.6 || f((s) => s.move.x > 0.6),
      ja: an(0) || f((s) => s.jump.down), nein: an(1) || f((s) => s.powerAlt.down), wechsel: an(3) || an(4) || an(5) || f((s) => s.use.down), pause: an(9) || f((s) => s.pause.down) }, t = performance.now();
    const E = this.ebenen.at(-1), a = document.activeElement;                // Markierung selbst setzen: :focus fehlt, solange das Fenster keinen Fokus hat
    if (E && a !== this.markiert && a !== document.body) { this.markiert?.classList.remove('an'); this.markiert = a; a?.classList.add('an'); this.menu.fussEl && (this.menu.fussEl.textContent = a?._hilfe ?? ''); }
    for (const k in jetzt) {
      const v = this.pad[k] ??= { an: false, t: 0 }, neu = jetzt[k] && !v.an, wieder = jetzt[k] && v.an && t > v.t && !/ja|nein|pause|wechsel/.test(k);
      if (neu) v.t = t + 420; else if (wieder) v.t = t + 130;
      v.an = jetzt[k]; if (I?.learn || !E || E !== this.ebenen.at(-1) || !(neu || wieder)) continue;
      if (k === 'hoch') this._schritt(-1); else if (k === 'tief') this._schritt(1); else if (k === 'links') this._regler(-1); else if (k === 'rechts') this._regler(1);
      else if (k === 'ja') { if (document.activeElement?.tagName === 'BUTTON') document.activeElement.click(); else this._schritt(1); } else if (k === 'wechsel') E.wechsel?.(); else E.zurueck?.();
    }
  }
}

// ---------------------------------------------------------------- Menü
class Menue {
  constructor(ui) { this.ui = ui; this.ctx = ui.ctx; this.weg = null; this.pfad = []; }
  get offen() { return !!this.weg; }
  open(seite = 'start') {
    if (!this.offen) { this.grund = seite; this.pfad = []; }
    if (seite === 'start' || seite === 'ende') { this.grund = seite; this.pfad = []; this.ctx.audio?.stopVoice?.(); if (seite === 'start') this.ctx.audio?.music?.('pass'); }
    this.ctx.pause?.(true); this.pfad.push(seite); this._zeig();
  }
  close() { this.weg?.(); this.weg = null; this.pfad = []; }
  _weiter() { this.close(); this.ctx.pause?.(false); this.ctx.input?.lockPointer?.(); }
  _los(abschnitt) { if (this.ui.wahl.vollbild && this.ctx.render?.fullscreen === false) this.ctx.render.setFullscreen?.(true); this.close(); this.ctx.start?.(abschnitt); this.ctx.input?.lockPointer?.(); }
  _zurueck() { if (this.pfad.length > 1) { this.pfad.pop(); this._zeig(); } else if (this.grund === 'pause') this._weiter(); }
  _geh(s) { this.pfad.push(s); this._zeig(); }

  _padZeile() { return this._w('Gamepad einrichten', () => this._geh('gamepad'), this.ui.fremdesPad() !== null ? 'neu' : null); }
  _gamepad() {
    const I = this.ctx.input, z = [el('h2', {}, 'Gamepad einrichten')], NAME = ['Tārā', 'Arun'];
    for (const i of [0, 1]) {
      const p = I?.padAt?.(i); if (!p?.id) continue; const gelernt = !!I.learned?.maps?.[p.id];
      z.push(el(`p.${i ? 'arun' : 'tara'}`, {}, `${NAME[i]}: ${p.id.replace(/\s*\(.*$/, '').slice(0, 34)}`),
        this._w(gelernt ? 'Neu anlernen' : 'Tasten anlernen', () => this._lernen(i), I.needsLearn(i) ? 'nötig' : gelernt ? 'gelernt' : 'geht schon'),
        this._r('Aufdruck der Tasten', [[null, 'selbst erkennen'], ['xbox360', 'Xbox 360'], ['xbox', 'Xbox'], ['nintendo', 'Nintendo'], ['ps', 'PlayStation']], I.learned?.kinds?.[p.id] ?? null, (x) => I.setPadKind(i, x)));
      if (gelernt) z.push(this._w('Gelerntes vergessen', () => { I.learnReset(i); this._zeig(); }));
    }
    if (z.length === 1) z.push(this._w('Tasten anlernen', () => this._lernen(null)));
    return [...z, this._z(), this._padEl()];
  }
  _lernen(i) { this.lernText = ''; if (this.ctx.input?.learnStart?.(i) === true) this._geh('lernen'); else { this.padEl.textContent = 'Kein Gamepad gefunden. Bitte anstecken und eine Taste darauf drücken.'; this.padEl.classList.add('achtung'); this.padEl = null; } }
  _lernenSeite() {
    const I = this.ctx.input, L = I.learn; this.lern = { zahl: el('p.unter', {}, ''), text: el('p.lerntext', { role: 'status' }), fehler: el('p.fuss.achtung', { hidden: true }),
      weiter: this._w('Überspringen', () => I.learnSkip()), zurueck: this._w('Einen Schritt zurück', () => I.learnBack()), ab: this._w('Abbrechen', () => I.learnCancel()) };
    queueMicrotask(() => this._gelernt(L)); const x = this.lern;
    return [el('h2', {}, 'Gamepad anlernen'), x.zahl, x.text, x.fehler, x.weiter, x.zurueck, x.ab, x.fuss = el('p.fuss', {}, 'Bedient dieses Fenster mit Tastatur oder Maus: Das Gamepad lernt gerade.')];
  }
  _gelernt(L) {
    if (!L || !this.offen || this.pfad.at(-1) !== 'lernen') return;
    if (L.phase === 'abbruch') { this.pfad.pop(); this._zeig(); return; }
    const x = this.lern; if (!x) return;
    if (L.phase === 'fertig') { x.zahl.textContent = 'Geschafft'; x.text.textContent = L.text; x.fehler.hidden = true; x.weiter.hidden = x.zurueck.hidden = x.fuss.hidden = true; x.ab.textContent = 'Fertig'; x.ab.focus(); x.ab.addEventListener('click', () => { this.pfad.pop(); this._zeig(); }, { once: true }); this.ctx.audio?.sfx?.('geloest'); return; }
    if (L.phase === 'warten' && L.number > (this.lernSchritt ?? 0)) this.ctx.audio?.sfx?.('wahl'); this.lernSchritt = L.number;
    x.zahl.textContent = `Schritt ${L.number} von ${L.total}`; x.text.textContent = L.text; x.fehler.textContent = L.error ?? ''; x.fehler.hidden = !L.error;
    x.weiter.disabled = !L.optional || L.phase === 'ruhe'; x.zurueck.disabled = L.number < 2;
    if (document.activeElement?.disabled || document.activeElement === document.body) x.ab.focus();
  }

  _zeig(fokus = 0) {
    this.weg?.(); this.padEl = this.fussEl = null; const s = this.pfad.at(-1), voll = this.grund !== 'pause' || s === 'baum';
    const t = el(`div.tafel${voll ? '' : '.halb'}`, { role: 'dialog' }); t.setAttribute('aria-modal', 'true');
    if (voll) { const c = el('canvas.bild', { width: 384, height: 216 }); c.setAttribute('aria-hidden', 'true'); maleBaum(c, { blaetter: blaetter.alle().length, mitte: s === 'baum' ? 0.33 : 0.69 }); t.append(c); }
    t.append(s === 'baum' ? this._baum() : el(`div.spalte${s === 'einstellungen' ? '.eng' : ''}`, {}, ...(s === 'lernen' ? this._lernenSeite() : this[`_${s}`]())));
    this._padZeigen(); this.ui.root.append(t); this.weg = this.ui.ebene(t, () => (this.ctx.input?.learn ? this.ctx.input.learnCancel() : this._zurueck())); this.ui._ziele()[fokus]?.focus();
  }
  _padEl() { return (this.padEl = el('p.fuss', { role: 'status' })); }
  _padZeigen() { const e = this.padEl; if (!e) return; const s = this.ui.padStand(); if (e.textContent !== s.text) { e.textContent = s.text; e.classList.toggle('achtung', !s.gut); } }
  _w(text, tun, wert) { return el('button.wahl', { type: 'button', onclick: () => { this.ctx.audio?.sfx?.('wahl'); tun(); } }, text, wert != null ? el('b', {}, wert) : null); }
  /** Zeile mit umschaltbarem Wert: links/rechts oder Klick */
  _r(text, werte, ist, setz) {
    const b = el('b'), k = el('button.wahl', { type: 'button' }, text, b); k.dataset.regler = '';
    let i = Math.max(0, werte.findIndex((w) => w[0] === ist)); const zeig = () => { b.textContent = werte[i][1]; };
    k._dreh = (n) => { i = (i + n + werte.length) % werte.length; zeig(); setz(werte[i][0]); this.ctx.audio?.sfx?.('menue'); };
    k.addEventListener('click', () => k._dreh(1)); zeig(); return k;
  }
  _z() { return this._w('Zurück', () => this._zurueck()); }

  _start() {
    const s = lies(STAND, {}), S = this.ctx.level?.sections ?? [], da = S.find((x) => x.id === s.abschnitt);
    return [el('h1', {}, 'Zwei Vögel'), el('p.unter', {}, 'Der Baum der Welten'),
      da ? this._w('Weiterwandern', () => this._los(da.id), da.name ?? da.id) : null,
      this._w(da ? 'Von vorn beginnen' : 'Aufbrechen', () => this._los(S[0]?.id)),
      (s.gesehen?.length ?? 0) > 1 ? this._w('Ort wählen', () => this._geh('orte')) : null,
      this._w('Wer spielt womit', () => this._geh('steuerung')), this._padZeile(), this._w('Einstellungen', () => this._geh('einstellungen')),
      this._w('Weltenbaum', () => this._geh('baum'), blaetter.alle().length ? `${blaetter.alle().length} ${blaetter.alle().length === 1 ? 'Blatt' : 'Blätter'}` : null),
      this._padEl()];
  }
  _pause() {
    return [el('h2', {}, 'Rast'), this._w('Weiter', () => this._weiter()),
      this._w('Rätsel neu beginnen', () => { this.ctx.director?.resetPuzzle?.(); this._weiter(); }),
      this._w('Wer spielt womit', () => this._geh('steuerung')), this._padZeile(), this._w('Einstellungen', () => this._geh('einstellungen')), this._w('Weltenbaum', () => this._geh('baum')),
      this._w('Zum Titelbild', () => { this.close(); this.ui.gestartet = false; this.open('start'); })];
  }
  _ende() {
    return [el('h2', {}, 'Der erste Ast trägt'), el('p', {}, 'Hinter dem Portal liegt der Dschungel. Dorthin führt Kapitel 2, es ist noch nicht gebaut.'),
      this._w('Weltenbaum ansehen', () => this._geh('baum')), this._w('Zum Titelbild', () => { this.close(); this.ui.gestartet = false; this.open('start'); })];
  }
  _orte() { const g = lies(STAND, {}).gesehen ?? []; return [el('h2', {}, 'Ort wählen'), ...(this.ctx.level?.sections ?? []).filter((x) => g.includes(x.id)).map((x) => this._w(x.name ?? x.id, () => this._los(x.id))), this._z()]; }
  _steuerung() {
    const I = this.ctx.input, L = I?.constructor?.SCHEMES ?? [];
    return [el('h2', {}, 'Wer spielt womit'), ...L.map((x, i) => this._w(x.name, () => { I.setScheme(x.id); this._zeig(i); }, x.id === I.scheme ? 'gewählt' : null)),
      this._w('Tasten zeigen', () => this._geh('tasten')), this._z(), this._padEl()];
  }
  _tasten() {
    const I = this.ctx.input, l = (i, a) => { const t = I?.label?.(i, a); return typeof t === 'string' ? t : ''; };
    const zeilen = [['Laufen', 'move'], ['Umsehen', 'look'], ['Springen', 'jump'], ['Greifen, Hand reichen', 'use'], ['Kraft (halten)', 'power'], ['Kraft einrasten', 'powerAlt'], ['Pause', 'pause']];
    return [el('h2', {}, 'Tasten'), el('table', {}, el('tr', {}, el('th'), el('th.tara', {}, 'Tārā'), el('th.arun', {}, 'Arun')), ...zeilen.map(([t, a]) => el('tr', {}, el('td', {}, t), el('td', {}, l(0, a)), el('td', {}, l(1, a))))), this._z()];
  }
  _einstellungen() {
    const R = this.ctx.render, A = this.ctx.audio, U = this.ui, p = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v = (k) => { const x = A?.volume?.(k); return Math.round((typeof x === 'number' ? x : 1) * 10); };
    const ton = (n, k) => this._r(n, p.map((x) => [x, x ? `${x * 10} %` : 'aus']), v(k), (x) => A?.volume?.(k, x / 10));
    const fuss = this.fussEl = el('p.fuss'), hilfe = (k, t) => { k._hilfe = t; return k; };
    const voll = this._r('Vollbild', [[false, 'aus'], [true, 'an']], R?.fullscreen === true, async (x) => { U.merke('vollbild', x); if ((await R?.setFullscreen?.(x)) === false && x) fuss.textContent = 'Das Vollbild lässt sich nur mit Tastatur oder Maus einschalten. Es kommt sonst beim nächsten Aufbruch.'; });
    return [el('h2', {}, 'Einstellungen'), voll,
      hilfe(this._r('Helligkeit', [[0.8, '80 %'], [1, '100 %'], [1.2, '120 %'], [1.4, '140 %'], [1.6, '160 %'], [1.8, '180 %']], R?.settings?.hell ?? 1, (x) => R?.setBrightness?.(x)), 'Heller stellen, wenn dunkle Ecken am Fernseher schwarz werden.'),
      this._r('Auflösung', [['auto', 'Automatisch'], [50, '50 %'], [75, '75 %'], [100, '100 %']], R?.settings?.res ?? 'auto', (x) => R?.setResolution?.(x)),
      this._r('Bilder je Sekunde', [[30, '30'], [60, '60']], R?.settings?.fps ?? 60, (x) => R?.setFps?.(x)),
      this._r('Bild teilen', [['v', 'nebeneinander'], ['h', 'übereinander']], U.wahl.teilung, (x) => U.merke('teilung', x)),
      this._r('Maus', [[0.5, 'träge'], [0.75, 'ruhig'], [1, 'normal'], [1.4, 'flink'], [2, 'sehr flink']], U.wahl.maus, (x) => U.merke('maus', x)),
      ton('Musik', 'musik'), ton('Geräusche', 'geraeusch'), ton('Stimmen', 'stimme'),
      this._r('Untertitel', [[true, 'an'], [false, 'aus']], U.wahl.untertitel, (x) => U.merke('untertitel', x)),
      this._z(), fuss];
  }
  _baum() {
    const B = blaetter.alle(), W = this.ctx.wisdom?.titel?.bind?.(this.ctx.wisdom), titel = (b) => { const t = W?.(b.id); return typeof t === 'string' ? t : ''; };
    const weg = el('button.leise', { type: 'button' }, 'Alle Blätter loslassen'); let sicher = false;
    weg.addEventListener('click', () => { if (!sicher) { sicher = true; weg.textContent = 'Wirklich? Sie kommen nicht zurück.'; return; } blaetter.leeren(); this._zeig(); });
    return el('div.baumtext', {}, el('h2', {}, 'Weltenbaum'),
      B.length ? el('div.liste', {}, ...[...B].reverse().map((b) => el('button.blatt', { type: 'button' }, el('small', {}, [titel(b), b.datum].filter(Boolean).join(' · ')), b.worte || 'Ein stilles Blatt.')))
        : el('p', {}, 'Noch kahl. An jedem Portal, an dem ihr einem alten Wort eure eigenen Worte gebt, wächst hier ein Blatt.'),
      this._z(), B.length ? weg : null, el('p.fuss', {}, 'Die Blätter liegen nur in diesem Browser.'));
  }
}
export default UI;
