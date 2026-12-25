// Start und Takt. Fester Schritt 1/60 s, gezeichnet wird dazwischen (ctx.alpha). Fehlende Module anderer werden durch Platzhalter ersetzt und gemeldet.
// Adresse: ?level=test &section=<id> &debug (window.G, Anzeige, F3) &auto (ohne Menü) &god &q=low|mid|high|res=50 &fps=30 &split=h
// ctx zusätzlich zu TECHNIK.md: render, powers, alpha, level, sectionId, perf, god, quit()
//   ctx.start(sectionId?)  Spiel (neu) beginnen, vom Menü aufzurufen      ctx.pause(b)  Pause setzen; Ereignis 'pause' (b)
//   ctx.loadLevel(name, sectionId?)  anderes Level laden. Ereignisse: 'loaded', 'start', 'pause', 'split', 'gesture' (erste Eingabe, für Ton)
import * as THREE from 'three';
import RAPIER from 'rapier';
import { Render } from './render.js';
import { World } from './world.js';
import { Fx } from './fx.js';
import { makeHero, heroAnimator } from './models.js';
import { tick as tickMaterials } from './materials.js';

const STEP = 1 / 60, $ = id => document.getElementById(id);
class Bus { constructor() { this.m = new Map(); } on(n, f) { (this.m.get(n) ?? this.m.set(n, new Set()).get(n)).add(f); return () => this.off(n, f); } off(n, f) { this.m.get(n)?.delete(f); } emit(n, d) { for (const f of [...(this.m.get(n) ?? [])]) try { f(d); } catch (e) { report(`Ereignis ${n}`, e); } } }
const seen = new Map();
function report(where, e) { const k = where + (e?.message ?? e), n = (seen.get(k) ?? 0) + 1; seen.set(k, n); if (n <= 3) console.error(`[${where}]`, e); }
// Platzhalter: jede Methode ist leer, jede Eigenschaft undefined
const stub = name => new Proxy({ platzhalter: name }, { get: (o, k) => k in o ? o[k] : typeof k === 'symbol' || k === 'then' || /^(menu|scheme|enabled)$/.test(k) ? undefined : () => undefined, set: (o, k, v) => (o[k] = v, true) });
async function module(file, cls) {
  try { const r = await fetch(`js/${file}.js`, { method: 'HEAD' }); if (!r.ok) { console.warn(`[main] js/${file}.js fehlt noch, Platzhalter aktiv`); return null; } const m = await import(`./${file}.js`), C = m[cls] ?? m.default; if (!C) throw new Error(`Klasse ${cls} nicht exportiert`); return C; } catch (e) { console.error(`[main] js/${file}.js lässt sich nicht laden`, e); return null; }
}
const make = (C, name, ...a) => { if (!C) return stub(name); try { return new C(...a); } catch (e) { console.error(`[main] ${name} startet nicht`, e); return stub(name); } };
const call = (o, f, ...a) => { if (o && typeof o[f] === 'function') try { return o[f](...a); } catch (e) { report(`${o.constructor?.name ?? '?'}.${f}`, e); } };
// Notspieler: steht am Startpunkt, Kamera kreist langsam
class NoPlayer { constructor(ctx, i) { this.ctx = ctx; this.idx = i; this.name = i ? 'Arun' : 'Tārā'; this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.yaw = 0; this.aim = new THREE.Vector3(0, 0, -1); this.eye = new THREE.Vector3(); this.state = 'ground'; this.power = { active: false }; this.camera = new THREE.PerspectiveCamera(65, 1, .1, 200); this.obj = new THREE.Group(); ctx.scene.add(this.obj); } teleport(v, y) { this.pos.set(...(v.isVector3 ? v.toArray() : v)); this.yaw = y ?? 0; } setModel(o, a) { this.obj.clear(); this.obj.add(o); this.a = a; } update(dt) { this.a?.(this, dt); } present() { this.obj.position.copy(this.pos); this.obj.rotation.y = this.yaw; const t = this.ctx.time * .2 + this.idx; this.camera.position.copy(this.pos).add(new THREE.Vector3(Math.sin(t) * 4, 2.4, Math.cos(t) * 4)); this.camera.lookAt(this.pos.x, this.pos.y + 1.2, this.pos.z); } lock() {} respawn() {} }

function fail(title, text) { $('laden').hidden = false; $('laden').classList.add('fehler'); $('laden-titel').textContent = title; $('laden-text').textContent = text; $('laden-balken').hidden = true; }
const progress = (f, t) => { $('laden-fuell').style.width = Math.round(f * 100) + '%'; if (t) $('laden-text').textContent = t; };

async function boot() {
  const q = new URLSearchParams(location.search), bus = new Bus(), ctx = { THREE, RAPIER, q, bus, players: [], playerColliders: new Set(), time: 0, paused: true, alpha: 1, god: q.has('god'), perf: { js: 0, phys: 0, draw: 0, frame: 16, fps: 0 } };
  if (q.has('debug')) window.CTX = ctx;
  try { ctx.render = new Render(ctx, $('bild')); } catch (e) { console.error(e); return fail('WebGL 2 fehlt', 'Dieser Browser oder die Grafikkarte unterstützt kein WebGL 2. Bitte einen aktuellen Firefox oder Chrome nehmen und in den Einstellungen die Hardwarebeschleunigung einschalten.'); }
  $('bild').addEventListener('webglcontextlost', e => { e.preventDefault(); fail('Die Grafik hat ausgesetzt', 'Bitte die Seite neu laden.'); });
  ctx.scene = ctx.render.scene; ctx.renderer = ctx.render.renderer; progress(.05, 'Die Physik erwacht …');
  const [, Input, Player, Powers, Puzzles, Director, Wisdom, UI, Sound] = await Promise.all([RAPIER.init({}), module('input', 'Input'), module('player', 'Player'), module('powers', 'Powers'), module('puzzles', 'Puzzles'), module('director', 'Director'), module('wisdom', 'Wisdom'), module('ui', 'UI'), module('audio', 'Audio')]);
  ctx.phys = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); ctx.phys.timestep = STEP;
  ctx.world = new World(ctx); ctx.fx = new Fx(ctx); ctx.input = make(Input, 'input', ctx); ctx.audio = make(Sound, 'audio', ctx); ctx.ui = make(UI, 'ui', ctx); ctx.wisdom = make(Wisdom, 'wisdom', ctx);
  for (const i of [0, 1]) { let p = null; if (Player) try { p = new Player(ctx, i); } catch (e) { console.error('[main] Player startet nicht', e); } ctx.players.push(p ?? new NoPlayer(ctx, i)); }
  ctx.powers = make(Powers, 'powers', ctx); ctx.puzzles = make(Puzzles, 'puzzles', ctx); ctx.director = make(Director, 'director', ctx);
  if (q.get('split')) ctx.render.setSplit(q.get('split'));

  ctx.pause = b => { if (ctx.paused === !!b) return; ctx.paused = !!b; bus.emit('pause', ctx.paused); };
  ctx.loadLevel = async (name, section) => {
    ctx.paused = true; $('laden').hidden = false; progress(.1, 'Der Weg wird gebaut …'); call(ctx.puzzles, 'clear'); ctx.fx.clear();
    let level; try { level = (await import(`../level/${name}.js`)).default; if (!level?.brushes) throw new Error('kein Level exportiert'); } catch (e) { console.error(`[main] Level ${name} lässt sich nicht laden`, e); if (name === 'test') throw e; console.warn('[main] nehme das Testlevel'); level = (await import('../level/test.js')).default; }
    ctx.level = level; await ctx.render.setSky(level.sky); await ctx.world.load(level, f => progress(.15 + f * .6)); if (level.sky?.snowfall) ctx.fx.weather({ snow: level.sky.snowfall, wind: level.sky.wind });
    call(ctx.puzzles, 'load', level.puzzles ?? []); call(ctx.director, 'load', level); ctx.start(section, true); await ctx.render.himmel('dschungel', true); ctx.render.vorwaermen(); bus.emit('loaded', level.id); progress(1); $('laden').hidden = true;
  };
  // Ohne Director setzt main die Spieler selbst an den Abschnitt
  ctx.start = (section, still) => {
    const S = ctx.level.sections ?? [], s = S.find(x => x.id === section) ?? S[0]; if (section && s?.id !== section) console.warn('[main] Abschnitt unbekannt:', section); ctx.sectionId = s?.id;
    if (ctx.director.platzhalter || typeof ctx.director.goto !== 'function') { s?.spawn?.forEach((p, i) => ctx.players[i].teleport(new THREE.Vector3(p[0], p[1], p[2]), p[3] ?? 0)); bus.emit('section:enter', { id: s?.id }); } else call(ctx.director, 'goto', s?.id);
    if (!still) { ctx.pause(false); bus.emit('start', s?.id); }
  };
  let gest = false; const g = () => { if (!gest) { gest = true; bus.emit('gesture'); } }; for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, g, { capture: true });
  progress(.1, 'Die zwei Gefährten machen sich bereit …');
  await Promise.all([0, 1].map(async i => { try { const ch = await makeHero(i), p = ctx.players[i]; p.model = ch; p.setModel?.(ch.root, heroAnimator(ch)); ctx.fx.blob(p.obj, { r: .42 }); } catch (e) { console.error('[main] Figur', i, e); } }));
  try { await ctx.loadLevel(q.get('level') ?? 'kapitel1', q.get('section') ?? undefined); } catch (e) { console.error(e); return fail('Das Level lässt sich nicht laden', String(e.message ?? e)); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { call(ctx.input, 'releaseAll'); } last = 0; });
  loop(ctx); if (q.has('debug')) { window.G = ctx; hud(ctx); }
  if (q.has('auto')) ctx.start(ctx.sectionId); else if (typeof ctx.ui.menu?.open === 'function') ctx.ui.menu.open('start'); else { const b = $('los'); b.hidden = false; b.onclick = () => { b.hidden = true; ctx.start(ctx.sectionId); }; }
}

let last = 0, acc = 0, probeN = 0;
function step(ctx) {
  const dt = STEP, P = ctx.perf; ctx.input.update?.(dt);
  if (!ctx.paused) {
    ctx.time += dt; for (const p of ctx.players) call(p, 'update', dt); call(ctx.powers, 'update', dt); call(ctx.puzzles, 'update', dt); call(ctx.director, 'update', dt);
    const t = performance.now(); ctx.phys.step(); P.phys += (performance.now() - t - P.phys) * .05; ctx.world.update(dt); tickMaterials(dt); ctx.fx.update(dt);
    const i = ++probeN % 16; if (i < 2) { const p = ctx.players[i], L = p.model?.lit; if (L) { _t.copy(p.pos).y += 1; ctx.world.probe(_t, p.want ??= { amb: { value: new THREE.Color() }, sun: { value: new THREE.Color() } }); } }
    for (const p of ctx.players) if (p.want && p.model?.lit) { p.model.lit.amb.value.lerp(p.want.amb.value, .12); p.model.lit.sun.value.lerp(p.want.sun.value, .12); }
  }
  call(ctx.audio, 'update', dt); call(ctx.wisdom, 'update', dt); call(ctx.ui, 'update', dt);
}
const _t = new THREE.Vector3();
function loop(ctx) {
  const R = ctx.render, P = ctx.perf; let shown = 0, due = 0;
  const frame = now => {
    requestAnimationFrame(frame); const lim = 1000 / R.settings.fps; if (now < due - 2) return; due = due + lim < now ? now + lim : due + lim; const ms = shown ? now - shown : 16; shown = now;
    const d = last ? Math.min(.1, (now - last) / 1000) : STEP; last = now; acc += d; const t0 = performance.now(); let n = 0; while (acc >= STEP && n < 5) { step(ctx); acc -= STEP; n++; } if (n === 5) acc = 0;     // höchstens 5 Takte nachholen, sonst Zeitlupe
    ctx.alpha = ctx.paused ? 1 : acc / STEP; ctx.world.interpolate(ctx.alpha); for (const p of ctx.players) call(p, 'present', ctx.alpha); call(ctx.powers, 'present', ctx.alpha); ctx.fx.present();
    try { R.frame(ctx, d); } catch (e) { report('render', e); }
    P.js += (performance.now() - t0 - P.js) * .05; P.draw += (R.stats.ms - P.draw) * .05; P.frame += (ms - P.frame) * .05; P.fps = 1000 / P.frame; if (!document.hidden) R.adapt(ms);
  };
  requestAnimationFrame(frame);
}
function hud(ctx) { const d = $('messung'); d.hidden = false; addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); d.hidden = !d.hidden; } }); setInterval(() => { const P = ctx.perf, S = ctx.render.stats; d.textContent = `${P.fps.toFixed(0)} fps  ${S.w}x${S.h}  JS ${P.js.toFixed(1)} ms (Physik ${P.phys.toFixed(2)}, Zeichnen ${P.draw.toFixed(1)})\n${S.views.map((v, i) => `Ansicht ${i + 1}: ${v.calls} Aufrufe, ${v.tris} Dreiecke`).join('\n')}\n${ctx.sectionId ?? ''} ${ctx.players.map(p => `${p.name} ${p.pos.toArray().map(v => v.toFixed(1)).join(' ')} ${p.state}`).join(' | ')}`; }, 500); }
boot().catch(e => { console.error(e); fail('Das Spiel startet nicht', String(e?.message ?? e)); });
