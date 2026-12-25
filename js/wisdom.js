// Weisheitsportal: Vers hören, reden, in eigenen Worten antworten. Kein Richtig oder Falsch; nach höchstens zwei Rückfragen öffnet es sich immer.
//   await wisdom.open('vogel'|'herz') -> {answer, reply, offline}     wisdom.titel(id)
// Ablauf ohne Netz: Der Mitspieler hört zu und öffnet. Blätter liegen nur in localStorage (zv.blaetter).
import { el, blaetter } from './ui.js';
import { maleBaum, maleVogel } from './baum.js';

const RUNDEN = 3, WARTEN = 9000, GEDULD = 5000, JE = 560;                                // Zeichen je Feld; zwei Felder bleiben unter dem Limit des Servers (1200)

/** Hinweise auf Lebensmüdigkeit, auch ohne Netz erkannt. Lieber einmal zu oft. */
export function krise(text) {
  return /\b(nicht mehr|nimmer)\s+(leben|weiterleben|da sein|aufwachen)\b|\bumbringen\b|\bsuizid|\bselbstmord|\bselbsttötung|\b(will|möchte|wollte)\s+(ich\s+)?(nur\s+|einfach\s+|am liebsten\s+)*(sterben|tot sein)\b|\bmir (et)?was antun\b|\b(kill|hurt|cut) myself\b|\b(want|wanna) (to )?die\b|\bsuicid/i.test(text);
}
// Wortanfänge, die auf Trauer, Verlust, Krankheit, Angst, Einsamkeit oder Gewalt deuten. Im Zweifel achtsam: ein Fehlalarm kostet nur einen Scherz.
const SCHWER = new RegExp(`(?<!\\p{L})(?:${[
  'gestorben|verstorben|verstarb|starb|sterb|stirb|tod(?!müde|lang|schick)|tot(?!al|o)|tödlich|umgekommen|beerdig|begraben|begräbnis|beisetz|friedhof|grab(?!\\p{L})|sarg|hospiz|witwe',
  'trauer|traurig|vermiss|verlust|verlor|verlier|nicht mehr (?:da|hier|unter uns|bei (?:mir|uns)|am leben)|von uns gegangen|fehl(?:t|en|st du) (?:mir|uns)|(?:mir|uns) fehl(?:t|en)',
  'krebs|tumor|krank(?!enschwester)|erkrank|diagnos|intensivstation|chemo|demenz|alzheimer|schlaganfall|herzinfarkt|schmerz|leide(?:n|t)?(?!\\p{L})|tut (?:so |sehr |noch |immer )*weh|unfall|koma(?!\\p{L})',
  'ängst|panik|fürcht(?!erlich)|bedroh|depress|burn-?out|ausgebrannt|verzweif|hoffnungslos|sinnlos|wertlos|unglücklich|überforder|zusammengebrochen|schuldgefühl|selbstverletz',
  '(?:kann|können|schaffe?|will) (?:ich |wir |es |das |einfach )*nicht mehr|halte? (?:ich )?(?:es|das) (?:einfach )?nicht (?:mehr )?aus|geweint|weine(?:n|t)?(?!\\p{L})',
  'einsam|(?:so|ganz|immer|nur noch|völlig) allein|allein(?:e)? gelassen|(?:niemand|keiner|niemanden|keinen) (?:mehr|liebt|ruft|mag|versteht|hört)|verlassen|trennung|getrennt|scheidung|geschieden',
  'missbrauch|misshandel|vergewaltig|gewalt(?!ig)|geschlagen|schlägt (?:mich|uns|sie|ihn)|schlug (?:mich|uns)|verprügel|gequält|mobb|gemobbt|süchtig|alkoholi|fehlgeburt|totgeburt|abtreibung|(?:im|der|vom|vor dem) krieg(?!\\p{L})',
  'died|dying|dead|death|passed away|grie[fv]|mourn|lost (?:my|him|her|them|a)|miss(?:ing)? (?:him|her|them|my)|cancer|afraid|scared|anxi|lonely|abus|hits? me|divorce|crying|hopeless',
].join('|')})|(?<![gl])angst(?!rom)|heimweh|liebeskummer`, 'iu');
/** Klingt nach etwas Schwerem? Nur für den Weg ohne Hüterin, die sonst selbst zuhört. */
export const schwer = (text) => SCHWER.test(text.normalize('NFC').replace(/\s+/g, ' '));
/** Antwort um die eigenen Kernworte herum zerlegen: [davor, kern, danach] */
export function teile(antwort, kern) {
  const i = kern ? antwort.toLowerCase().indexOf(kern.toLowerCase()) : -1;
  return i < 0 || antwort.toLowerCase().length !== antwort.length ? [antwort, '', ''] : [antwort.slice(0, i), antwort.slice(i, i + kern.length), antwort.slice(i + kern.length)];
}
/** Beiträge beider zu einer Antwort; Namen gehen nicht mit. */
export const zusammen = (a, b) => [a, b].map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' / ');
/** Prüft die Serverantwort; null = unbrauchbar */
export function lesbar(d) {
  if (!d || typeof d !== 'object' || typeof d.antwort !== 'string' || !d.antwort.trim() || typeof d.oeffnen !== 'boolean') return null;
  if (!d.oeffnen && (typeof d.rueckfrage !== 'string' || !d.rueckfrage)) return null;
  return { oeffnen: d.oeffnen, antwort: d.antwort.slice(0, 700), rueckfrage: d.oeffnen ? '' : d.rueckfrage.slice(0, 400), kern: typeof d.kern === 'string' ? d.kern : '', achtsam: ['schwer', 'krise'].includes(d.achtsam) ? d.achtsam : 'nein' };
}

const CSS = `
#ui .portal .mitte{position:relative;height:100%;width:90vw;margin:0 auto;padding:5vh 0;display:flex;flex-direction:column;justify-content:center}
#ui .portal .mitte.oben{justify-content:flex-start}
#ui .portal .brett{background:rgba(9,11,19,.9);border-top:2px solid var(--gold);border-bottom:2px solid var(--gold);padding:.9em 1.4em;display:flex;flex-direction:column;gap:.55em;max-height:100%}#ui .portal .brett>*{flex:none}#ui .portal p{margin:0}
#ui .portal .brett>.rolle{flex:0 1 auto;min-height:4.5em;overflow:auto;display:flex;flex-direction:column;gap:.45em}#ui .portal .rolle>*{flex:none}#ui .portal .lang .antwort,#ui .portal .lang .frage{font-size:max(16px,4vh)}#ui .portal .weiter-lesen{color:var(--gold)}
#ui .portal .skt{font-family:var(--skt);font-size:max(16px,5vh);line-height:1.5;color:var(--gold)}#ui .portal .iast{font-style:italic;color:#c9c3b4;font-size:max(14px,4vh);line-height:1.3}
#ui .portal .lang .skt{font-size:max(15px,4vh)}#ui .portal .vers{font-family:var(--titel);font-size:max(18px,5.6vh);line-height:1.35;color:var(--papier)}
#ui .portal .quelle{color:#c9c3b4;font-size:max(14px,4vh);line-height:1.3}#ui .portal .frage{font-family:var(--titel);font-size:max(18px,5.4vh);line-height:1.25;color:var(--gold)}
#ui .portal .zwei{display:flex;gap:1em}#ui .portal .wer{display:flex;align-items:center;gap:.5em;flex:1 1 0;min-width:0;padding:.2em .6em;border-bottom:.22em solid transparent;opacity:.5}#ui .portal .wer canvas{width:3.2em;height:2.4em;image-rendering:pixelated;flex:none}
#ui .portal .wer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--papier)}#ui .portal .wer.dran{opacity:1;border-color:currentColor;background:var(--stein2)}#ui .portal .wer.tara{color:var(--safran)}#ui .portal .wer.arun{color:var(--indigo)}
#ui .portal textarea{width:100%;height:4.4em;resize:none;font:inherit;font-size:max(16px,4.2vh);line-height:1.35;color:var(--papier);background:#10131e;border:2px solid #3b4258;padding:.3em .5em}
#ui .portal .reihe{display:flex;flex-wrap:wrap;gap:.6em;align-items:center}#ui .portal .klein-text{color:#c9c3b4}
#ui .portal .antwort{font-family:var(--titel);font-size:max(18px,5vh);line-height:1.35}#ui .portal .worte{font-size:max(16px,4vh);color:#d6cfbf;overflow-wrap:anywhere}
#ui .portal .worte mark{background:none;color:#eaffd6;font-family:var(--titel);font-size:1.4em;text-shadow:0 0 6px #9fe08a}
#ui .portal .hilfe{border-left:.25em solid var(--gold);padding-left:.8em;font-size:max(16px,4vh)}#ui .portal .hilfe strong{color:var(--gold)}
`;

export class Wisdom {
  constructor(ctx) {
    this.ctx = ctx; this.offen = false; this.t = 0; this.daten = {}; this.stimmen = {};
    document.head.append(el('style', { textContent: CSS }));
    const hol = (f) => fetch(f).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${f}: ${r.status}`))));
    this.bereit = Promise.all([hol('data/weisheiten.json').then((d) => { this.daten = d; }), hol('data/stimmen.json').then((d) => { this.stimmen = d.hueterin ?? {}; })]).catch((e) => console.error('[wisdom]', e));
  }
  titel(id) { return this.daten[id]?.titel ?? ''; }

  async open(id) {
    if (this.offen) return null;
    this.offen = true; const c = this.ctx; c.pause?.(true); c.audio?.stopVoice?.();
    try {
      await this.bereit; const w = this.daten[id];
      if (!w) { console.error('[wisdom] unbekannte Weisheit', id); return { answer: '', reply: '', offline: true }; }
      c.bus?.emit('wisdom:open', { id });
      const erg = await this._szene(w); c.bus?.emit('wisdom:done', { id, ...erg }); return erg;
    } finally { this.offen = false; this.bild = null; this._ab?.(); this._ab = null; c.pause?.(false); c.input?.releaseAll?.(); c.input?.lockPointer?.(); }
  }

  _szene(w) {
    return new Promise((fertig, schief) => {
      const c = this.ctx, vorher = c.audio?.musicName, bild = el('canvas.bild', { width: 320, height: 180 }), brett = el('div.brett'), tafel = el('div.tafel.portal', { role: 'dialog' }, bild, el('div.mitte', {}, brett));
      tafel.setAttribute('aria-modal', 'true'); tafel.setAttribute('aria-label', w.titel); bild.setAttribute('aria-hidden', 'true');
      const Z = this.z = { w, brett, antworten: [], reply: '', offline: false, lauf: 0 };
      this.bild = { c: bild, ziel: 0, ist: 0, alt: 1 }; (c.ui?.root ?? document.body).append(tafel);
      this._ab = c.ui?.ebene ? c.ui.ebene(tafel, () => {}, () => this.z.wechsel?.()) : () => tafel.remove();
      Z.ende = () => { Z.lauf++; c.audio?.stopVoice?.(); this.mikro?.abort?.(); this._ab?.(); this._ab = null; if (typeof vorher === 'string') c.audio.music(vorher); fertig({ answer: Z.ernst ? '' : Z.antworten.join(' / '), reply: Z.reply, offline: Z.offline }); };
      c.audio?.music?.('herz');
      try { this._hoeren(); } catch (e) { Z.lauf++; schief(e); }
    });
  }
  /** Neue Seite. Eine Liste darin ist der Teil, der bei Platzmangel rollt (hoch und runter, siehe ui.js); alles andere bleibt sichtbar. */
  _tausch(kl, ...k) {
    this.z.wechsel = null; const b = this.z.brett; b.className = `brett ${kl}`; b.parentElement.classList.toggle('oben', kl.includes('oben'));
    b.replaceChildren(...k.filter(Boolean).map((x) => (Array.isArray(x) ? el('div.rolle', {}, ...x.filter(Boolean)) : x)));
    (b.querySelector('textarea,button.knopf') ?? b.querySelector('button'))?.focus({ preventScroll: true });
    const r = b.querySelector('.rolle'); if (!r || r.scrollHeight <= r.clientHeight + 2) return;
    r.after(el('p.klein-text.weiter-lesen', {}, '↑ ↓ weiterlesen'));
    const m = r.querySelector('mark'); if (m) r.scrollTop += m.getBoundingClientRect().top - r.getBoundingClientRect().top - r.clientHeight / 3;
  }
  _knopf(t, f, kl = 'knopf') { return el(`button.${kl}`, { type: 'button', onclick: f }, t); }
  async _sprich(...zeilen) { const Z = this.z, l = ++Z.lauf; for (const [who, text] of zeilen) { if (l !== Z.lauf || !text) return; await this.ctx.audio?.voice?.(who, text); } }

  // ------------------------------------------------ 1. Hören
  _hoeren() {
    const Z = this.z, { w } = Z, H = this.stimmen; let l = 0;
    this._tausch(w.devanagari.length > 200 ? 'lang' : '', [el('p.skt', { lang: 'sa' }, w.devanagari), el('p.iast', { lang: 'sa-Latn' }, w.iast), el('p.quelle', {}, w.quelle)],
      el('div.reihe', {}, this._knopf('Auf Deutsch', () => { this._stumm(); this._deutsch(); })));
    const vor = async () => { l = Z.lauf + 1; const t = performance.now(); await this._sprich(['hueterin', H.einladung], ['vers', w.devanagari]); if (Z.lauf === l && performance.now() - t > 4000) this._deutsch(); };
    vor();                                                                 // blättert nur weiter, wenn wirklich vorgetragen wurde
  }
  _deutsch() {
    const { w } = this.z, H = this.stimmen;
    this._tausch('', [el('p.vers', {}, w.deutsch), el('p.quelle', {}, w.quelle)], el('div.reihe', {},
      this._knopf('Darüber reden', () => { this._stumm(); this._antworten(w.frage); this._sprich(['hueterin', w.frage], ['hueterin', H.reden]); }), this._knopf('Original noch einmal', () => { this._stumm(); this._hoeren(); }, 'leise')));
    this._sprich(['hueterin', w.deutsch]);
  }
  _stumm() { this.z.lauf++; this.ctx.audio?.stopVoice?.(); }

  // ------------------------------------------------ 2. Antworten
  // Ein Feld, eine Tastatur: Sie wird weitergereicht, der sprechende Vogel leuchtet. Am Gamepad ruft Y (oder LB/RB) den anderen auf.
  _antworten(frage, antwort = '') {
    const netz = this.ctx.ui?.wahl?.hueterin !== 'ohne', hinweis = el('p.klein-text', { role: 'status' }, netz ? 'Eure Worte gehen mit dem Vers an Google Gemini. Abschalten: Einstellungen.' : 'Eure Worte bleiben auf diesem Rechner.');
    const worte = ['', ''], NAMEN = ['Tārā', 'Arun'], t = el('textarea', { maxLength: JE, spellcheck: false, autocomplete: 'off' }), weiter = this._knopf('', () => wechsel()); let i = 0;
    const wer = NAMEN.map((n, k) => { const c = el('canvas', { width: 24, height: 18 }); maleVogel(c, k); c.setAttribute('aria-hidden', 'true'); return el(`button.wer.${k ? 'arun' : 'tara'}`, { type: 'button', onclick: () => wechsel(k) }, c, el('span')); });
    const zeig = () => { wer.forEach((e, k) => { e.classList.toggle('dran', k === i); e.setAttribute('aria-pressed', k === i); e.lastChild.textContent = k === i ? `${NAMEN[k]} spricht` : worte[k] || NAMEN[k]; }); t.style.borderColor = i ? '#5b70c4' : '#b06a2c'; t.setAttribute('aria-label', `Worte von ${NAMEN[i]}`); weiter.textContent = `Tastatur an ${NAMEN[1 - i]} geben`; };
    const wechsel = (k = 1 - i) => { this.mikro?.abort?.(); worte[i] = t.value; if (k !== i) this.ctx.audio?.sfx?.('wahl'); i = k; t.value = worte[i]; zeig(); t.focus(); };
    const los = () => { worte[i] = t.value; const x = zusammen(...worte); if (!x) { hinweis.textContent = 'Ein Wort genügt. Einer von euch beiden reicht auch.'; t.focus(); return; } this.mikro?.abort?.(); this._stumm(); this._frag(x); };
    t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (e.ctrlKey || e.metaKey) los(); else senden.focus(); } });
    const senden = this._knopf(netz ? 'Der Hüterin sagen' : 'Einander sagen', los); zeig();
    this._tausch(antwort.length + frage.length > 200 ? 'lang' : '', [antwort ? el('p.antwort', {}, antwort) : null, el('p.frage', {}, frage)], el('div.zwei', {}, ...wer), t,
      el('div.reihe', {}, senden, weiter, this._mikro(t, hinweis), this._knopf('Heute lieber schweigen', () => { this._stumm(); this._still(); }, 'leise')), hinweis);
    this.z.wechsel = () => wechsel();
  }
  /** Spracheingabe nur, wo der Browser sie hat und erlaubt (HTTPS oder localhost) */
  _mikro(t, hinweis) {
    const SR = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition; if (!SR || !globalThis.isSecureContext) return null;
    const k = el('button.leise', { type: 'button' }, 'Sprechen statt tippen'); let r = null, sicher = false;
    k.addEventListener('click', () => {
      if (r) { r.stop(); return; }
      if (!sicher && !Wisdom.mikroOk) { sicher = true; k.textContent = 'Ja, Mikrofon benutzen'; hinweis.textContent = 'Das Verstehen übernimmt euer Browser. Je nach Browser wird die Aufnahme dafür an dessen Hersteller geschickt.'; return; }
      Wisdom.mikroOk = true; this.mikro?.abort?.(); this._stumm(); r = this.mikro = new SR(); r.lang = 'de-DE'; r.continuous = true; r.interimResults = true; const davor = t.value.trim();
      r.onresult = (e) => { t.value = [davor, [...e.results].map((x) => x[0].transcript.trim()).join(' ')].filter(Boolean).join(' ').slice(0, JE); };
      r.onerror = (e) => { hinweis.textContent = e.error === 'not-allowed' ? 'Das Mikrofon ist nicht freigegeben. Tippen geht immer.' : e.error === 'aborted' ? '' : 'Das Mikrofon hat nichts verstanden. Tippen geht immer.'; };
      r.onend = () => { r = null; this.mikro = null; k.textContent = 'Sprechen statt tippen'; };
      try { r.start(); k.textContent = 'Ich höre zu. Fertig?'; } catch { r = null; hinweis.textContent = 'Das Mikrofon startet nicht. Tippen geht immer.'; }
    });
    return k;
  }

  // ------------------------------------------------ 3. Die Hüterin fragen
  async _frag(text) {
    const Z = this.z; Z.antworten.push(text);
    if (this.ctx.ui?.wahl?.hueterin === 'ohne' || Z.ausfall) return this._gefaehrte();
    this._tausch('', [el('p.worte', {}, text)], el('p.frage', { role: 'status' }, 'Die Hüterin hört zu …')); this.bild.ziel = 0.18;
    const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), WARTEN); let d = null;
    const geduld = setTimeout(() => { if (this.z !== Z) return; const k = this._knopf('Ohne die Hüterin weitergehen', () => ab.abort()); Z.brett.append(el('div.reihe', {}, k)); k.focus(); }, GEDULD);
    try { const r = await fetch('api/deutung', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: Z.w.id, antworten: Z.antworten.slice(-RUNDEN) }), signal: ab.signal }); if (r.ok) d = lesbar(await r.json()); else console.warn('[wisdom] Server', r.status); } catch (e) { console.warn('[wisdom] ohne Netz:', e.name); } finally { clearTimeout(uhr); clearTimeout(geduld); }
    if (this.z !== Z) return;
    if (!d) { Z.ausfall = true; return this._gefaehrte(); }                  // in diesem Portal nicht noch einmal warten
    Z.reply = d.antwort; if (krise(Z.antworten.join(' '))) { d.achtsam = 'krise'; d.oeffnen = true; }
    if (d.oeffnen || Z.antworten.length >= RUNDEN) this._oeffnen(text, d); else { this._antworten(d.rueckfrage, d.antwort); this.ctx.audio?.sfx?.('schale'); }
  }

  // Ohne Netz: Der andere hört zu und öffnet
  _gefaehrte() {
    const Z = this.z, text = Z.antworten.at(-1), H = this.stimmen; Z.offline = true;
    if (krise(Z.antworten.join(' '))) return this._oeffnen(text, { antwort: '', achtsam: 'krise', kern: '' });
    if (schwer(Z.antworten.join(' '))) return this._oeffnen(text, { antwort: '', achtsam: 'schwer', kern: '' });
    const n = Z.antworten.length, R = Z.w.rueckfragen ?? [];
    this._tausch('', el('p.antwort', {}, H.ohneNetz ?? ''), [el('p.worte', {}, text)], el('p.frage', {}, 'Lest es einander vor, wenn ihr mögt. Was hat der andere darin gehört?'),
      el('div.reihe', {}, this._knopf('Ich habe dich gehört', () => { this._stumm(); this._oeffnen(text, { antwort: '', achtsam: 'nein', kern: text.split(' / ').at(-1).split(' ').slice(0, 8).join(' ') }); }),
        n < RUNDEN && R[n - 1] ? this._knopf('Frag mich weiter', () => { this._stumm(); this._antworten(R[n - 1]); this._sprich(['hueterin', R[n - 1]]); }, 'leise') : null,
        this._knopf('Das bleibt unter uns', () => { this._stumm(); this._still('Dann bleibt es bei euch.'); }, 'leise')));
    this._sprich(['hueterin', H.ohneNetz]);
  }

  // ------------------------------------------------ 4. Das Portal
  _still(satz = 'Auch gut. Manches Wort braucht länger.') { const Z = this.z; this._blatt(''); this.bild.ziel = 1; this._tausch('oben', el('p.antwort', {}, satz), el('div.reihe', {}, this._knopf('Hindurchgehen', Z.ende))); Z.reply = ''; }
  _blatt(worte) { blaetter.dazu({ id: this.z.w.id, worte, datum: new Date().toLocaleDateString('de-DE') }); }
  _oeffnen(text, d) {
    const Z = this.z, ernst = d.achtsam !== 'nein', [vor, kern, nach] = teile(text, ernst ? '' : d.kern);
    this.bild.ziel = ernst ? 0.35 : 1; Z.ernst = ernst; if (!ernst) this._blatt(text);  // Schweres wird nicht aufgehoben und verlässt das Portal nicht
    if (!ernst) { this.ctx.audio?.sfx?.('wort'); this.ctx.audio?.sfx?.('portal'); }
    this._tausch(text.length + d.antwort.length > 420 ? 'oben lang' : 'oben', ernst ? null : [el('p.worte', {}, vor, kern ? el('mark', {}, kern) : null, nach)], d.antwort ? el('p.antwort', {}, d.antwort) : ernst ? el('p.antwort', {}, d.achtsam === 'krise' ? 'Das ist ernst, und es ist gut, dass es ausgesprochen ist. Das Spiel kann warten.' : 'Das klingt nach etwas Schwerem. Ihr müsst nichts daraus machen und nichts dazu sagen. Lasst euch Zeit, das Spiel wartet.') : null,
      d.achtsam === 'krise' ? el('div.hilfe', {}, el('p', {}, 'Sprecht jetzt mit einem Menschen. Rund um die Uhr, kostenlos und anonym:'), el('p', {}, 'Telefonseelsorge ', el('strong', {}, '0800 111 0 111'), ' oder ', el('strong', {}, '116 123')), el('p', {}, 'Bei unmittelbarer Gefahr: ', el('strong', {}, '112'))) : null,
      el('div.reihe', {}, this._knopf(ernst ? 'Weiter, wenn ihr so weit seid' : 'Hindurchgehen', Z.ende)));
    if (!ernst) this._sprich(['hueterin', this.stimmen.offen]);
  }

  /** Kleines Portalbild, höchstens zwölfmal je Sekunde neu gemalt */
  update(dt) {
    const b = this.bild; if (!b) return; this.t += dt; b.alt += dt; if (b.alt < 1 / 12) return;
    if (b.gemalt && b.ist === b.ziel && b.ziel === 0) return;
    b.ist = Math.abs(b.ziel - b.ist) < 0.01 ? b.ziel : b.ist + Math.sign(b.ziel - b.ist) * Math.min(Math.abs(b.ziel - b.ist), b.alt * 0.45); b.alt = 0; b.gemalt = true;
    maleBaum(b.c, { mitte: 0.5, portal: b.ist, wuchs: 0.2 + b.ist * 0.5, blaetter: blaetter.alle().length, t: this.t });
  }
}
export default Wisdom;
