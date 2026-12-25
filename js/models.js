// glTF-Modelle (Draco möglich), Requisiten und geriggte Figuren. Texturen werden auf 128 px (Figuren 256) verkleinert, harte Pixel, Licht je Eckpunkt.
//   await loadModels(['p_tor'], fortschritt)      prop(name, size) -> Object3D (Boden bei y=0, größte Ausdehnung = size)
//   propParts(name) -> [{geometry, material, matrix}] für InstancedMesh        makeHero(idx) -> ch (c_tara/c_arun)
//   makeModelChar(name, {height, tint}) -> ch     Figur blickt nach -z, Ursprung an den Füßen
//   heroAnimator(ch) -> (player, dt) => …          für player.setModel(ch.root, heroAnimator(ch))
// Klettern, Hängen, Hochziehen: Die Clips aus anim.glb bewegen den Körper, Hände und Füße hält eine Zwei-Knochen-Rechnung an festen Griffen
// (Phase aus dem Weg an der Wand), sonst rutschen sie. Lampe und Trommel: Clip nur für den rechten Arm über Stehen, Gehen, Laufen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { lit, own, crisp } from './materials.js';

const LIB = new Map(), JOBS = new Map(); let CLIPS = null, clipJob = null;
const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('vendor/three/addons/libs/draco/gltf/').setWorkerLimit(1));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function shrink(map, S) {
  if (!map?.image) return null; const i = map.image, k = Math.min(1, S / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.max(1, i.width * k | 0); c.height = Math.max(1, i.height * k | 0); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  const t = crisp(new THREE.CanvasTexture(c)); t.flipY = map.flipY; i.close?.(); return t;
}
function simplify(m, S) { const s = lit(new THREE.MeshBasicMaterial({ map: shrink(m.map, S), color: m.color, side: m.side, alphaTest: m.transparent || m.alphaTest ? .5 : 0, vertexColors: m.vertexColors })); for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'specularIntensityMap', 'specularColorMap']) m[k]?.dispose(); m.dispose(); return s; }
async function loadOne(n) {
  if (LIB.has(n)) return true;
  if (!JOBS.has(n)) JOBS.set(n, loader.loadAsync(`assets/models/${n}.glb`).then(g => {
    const done = new Map(); g.scene.traverse(o => { if (o.isMesh) { if (!done.has(o.material)) done.set(o.material, simplify(o.material, n.startsWith('c_') ? 256 : 128)); o.material = done.get(o.material); for (const k of Object.keys(o.geometry.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(k)) o.geometry.deleteAttribute(k); if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); } });
    LIB.set(n, g.scene); return true;
  }).catch(e => { console.warn(`[models] ${n} fehlt oder ist defekt, Ersatzform (${e.message ?? e})`); JOBS.delete(n); return false; }));
  return JOBS.get(n);
}
const loadClips = () => clipJob ??= loader.loadAsync('assets/models/anim.glb').then(g => { CLIPS = Object.fromEntries(g.animations.map(a => [a.name, a])); }).catch(e => { CLIPS = {}; console.error('[models] Animationen fehlen', e); });
export async function loadModels(names, progress) { let k = 0; const t = names.length || 1; if (!names.length) progress?.(1); await Promise.all(names.map(n => loadOne(n).then(() => progress?.(++k / t)))); }
export const hasModel = n => LIB.has(n);
export const clipNames = () => Object.keys(CLIPS ?? {});
let ersatz = null;
function placeholder(name) { ersatz ??= lit(new THREE.MeshBasicMaterial({ color: 0x8c8476 })); const g = new THREE.Group(), tall = /saeule|tor|statue|portal|deodar|c_/.test(name), m = new THREE.Mesh(tall ? new THREE.CylinderGeometry(.14, .18, 1, 8) : new THREE.IcosahedronGeometry(.5, 0), ersatz); m.position.y = .5; g.add(m); return g; }
export function prop(name, size = 1) { const o = LIB.has(name) ? LIB.get(name).clone(true) : placeholder(name), g = new THREE.Group(); o.scale.multiplyScalar(size); g.add(o); return g; }
export function propParts(name) { const o = prop(name, 1), r = []; o.updateMatrixWorld(true); o.traverse(m => { if (m.isMesh) r.push({ geometry: m.geometry, material: m.material, matrix: m.matrixWorld.clone() }); }); return r; }

// ---------------------------------------------------------------- Figuren
const SET = { idle: 'Idle_Loop', walk: 'Walk_Loop', run: 'Jog_Fwd_Loop', sprint: 'Sprint_Loop', talk: 'Idle_Talking_Loop', crouch: 'Crouch_Idle_Loop', sit: 'Sitting_Idle_Loop', jump: 'Jump_Start', fall: 'Jump_Loop', land: 'Jump_Land', interact: 'Interact', down: 'Death01', roll: 'Roll', cast: 'Spell_Simple_Enter',
  climb: 'Climb_Loop', hold: 'Climb_Idle', ledge: 'Ledge_Hang', mantle: 'Ledge_Climb', reach: 'Reach_Down', heave: 'Reach_Pull', pulled: 'Pulled_Up' };
const ONCE = new Set(['jump', 'land', 'interact', 'down', 'roll', 'cast', 'mantle', 'heave']);
export function makeModelChar(name, o = {}) {
  const root = new THREE.Group(), src = LIB.get(name); root.name = name; const ch = { root, name, anim: 'idle', cur: null, acts: {}, bones: {}, phase: 0, dir: [0, 1], ik: 0, feet: 0, pw: 0, sink: 0, hub: .5, heb: 0, turn: 0, time: 0, height: o.height ?? 1.75, lit: null };
  if (!src) { root.add(prop(name, ch.height)); return ch; }
  const inst = ch.inst = skClone(src); inst.scale.multiplyScalar(ch.height / 1.83); inst.rotation.y += Math.PI; root.add(inst);
  inst.traverse(m => { if (m.isMesh) { m.material = own(m.material); if (ch.lit) Object.assign(m.material.userData.lit, ch.lit); else ch.lit = m.material.userData.lit; if (o.tint != null) m.material.color.set(o.tint); m.geometry.computeBoundingSphere(); if (m.isSkinnedMesh) m.boundingSphere = new THREE.Sphere(V(0, .9, 0), 2.2); } if (m.isBone) ch.bones[m.name.replace(/[.]/g, '').replace('DEF-', '')] = m; });
  ch.mixer = new THREE.AnimationMixer(inst);
  for (const k in SET) if (CLIPS?.[SET[k]]) { const a = ch.acts[k] = ch.mixer.clipAction(CLIPS[SET[k]]); if (ONCE.has(k)) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
  play(ch, 'idle', 0); return ch;
}
const GERAET = [['p_damaru', .2], ['p_lampe', .26]];
export async function makeHero(idx) {
  const n = idx ? 'c_arun' : 'c_tara', height = idx ? 1.78 : 1.7; await Promise.all([loadClips(), loadOne(n), loadOne(GERAET[idx][0])]);
  const ch = makeModelChar(n, { height }), [g, size] = GERAET[idx]; if (!ch.mixer) return ch;
  ch.tool = prop(g, size); ch.tool.visible = false; ch.toolLit = []; ch.tool.traverse(m => { if (m.isMesh) { m.material = own(m.material); m.frustumCulled = false; ch.toolLit.push(m.material.userData.lit); } }); ch.root.add(ch.tool);
  ch.arm = CLIPS[idx ? 'Lamp_Hold' : 'Drum_Loop']?.tracks.filter(t => /(shoulder|upper_arm|forearm|hand|f_\w+0\d)[.]?R[.]quaternion$/.test(t.name)).map(t => ({ bone: ch.bones[t.name.split('.quaternion')[0].replace(/[.]/g, '').replace('DEF-', '')], f: t.createInterpolant(), end: t.times.at(-1) })).filter(t => t.bone) ?? []; ch.armDur = idx ? 2.4 : .4; ch.lamp = !!idx;
  return ch;
}
function play(ch, k, fade = .15, ts = 1) { const a = ch.acts[k]; if (!a) return; a.timeScale = ts; if (ch.cur === k) return; const old = ch.acts[ch.cur]; a.reset().setEffectiveWeight(1).play(); if (old) fade > 0 ? a.crossFadeFrom(old, fade, false) : old.stop(); ch.cur = k; }
const _a = V(), _b = V(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _w = new THREE.Quaternion(), D = V();
// Knochen so drehen, dass er (Gelenk -> Kindgelenk) in Weltrichtung dir zeigt, unabhängig von den Achsen des Skeletts
function point(bone, child, dir, w) {
  if (!bone || !child || w <= 0) return; bone.updateWorldMatrix(true, false); child.updateWorldMatrix(false, false); _a.setFromMatrixPosition(bone.matrixWorld); _b.setFromMatrixPosition(child.matrixWorld).sub(_a).normalize(); _q.setFromUnitVectors(_b, dir);
  bone.getWorldQuaternion(_w); bone.parent.getWorldQuaternion(_p); _q.multiply(_w); _p.invert().multiply(_q); bone.quaternion.slerp(_p, w); bone.updateMatrixWorld(true);
}
// Arm oder Bein so beugen, dass das Ende (Hand, Knöchel) bei ziel (Welt) liegt; der Ellbogen bleibt auf der Seite, auf der ihn der Clip hat
const S0 = V(), E0 = V(), H0 = V(), T0 = V(), N0 = V(), P0 = V(), G = V(), Q0 = new THREE.Quaternion(), M0 = new THREE.Matrix4(), P1 = V(), UP = V(0, 1, 0);
function reach(a, b, c, ziel, w) {
  if (!a || !b || !c || w < .01) return; a.updateWorldMatrix(true, false); b.updateWorldMatrix(false, false); c.updateWorldMatrix(false, false); S0.setFromMatrixPosition(a.matrixWorld); E0.setFromMatrixPosition(b.matrixWorld); H0.setFromMatrixPosition(c.matrixWorld);
  const l = E0.distanceTo(S0), m = H0.distanceTo(E0); T0.copy(ziel).sub(S0); const d = Math.min(Math.max(T0.length(), Math.abs(l - m) + .05), (l + m) * .995); T0.normalize(); const x = (l * l - m * m + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l * l - x * x));
  N0.copy(E0).sub(S0); N0.addScaledVector(T0, -N0.dot(T0)); if (N0.lengthSq() < 1e-6) N0.set(0, -1, 0).addScaledVector(T0, T0.y); N0.normalize();
  E0.copy(S0).addScaledVector(T0, x).addScaledVector(N0, h); H0.copy(S0).addScaledVector(T0, d); P0.copy(E0).sub(S0).normalize(); point(a, b, P0, w); E0.setFromMatrixPosition(b.matrixWorld); P0.copy(H0).sub(E0).normalize(); point(b, c, P0, w);
}
const arm = (ch, S, ziel, w) => reach(ch.bones['upper_arm' + S], ch.bones['forearm' + S], ch.bones['hand' + S], ziel, w);
const bein = (ch, S, ziel, w) => reach(ch.bones['thigh' + S], ch.bones['shin' + S], ch.bones['foot' + S], ziel, w);
const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, WAND = .39;   // Abstand Figurmitte - Wand in player.js
// Griff einer Hand/eines Fußes: halbe Runde fest an der Wand (wandert mit genau dem Weg des Körpers zurück), halbe Runde vor zum nächsten Griff
function griff(ch, u, hub, x, y, z, hebeY, hebeZ) {
  u -= Math.floor(u); const fest = u < .5, s = (u - .5) * 2, k = fest ? .5 - 2 * u : ease(s) - .5, b = fest ? 0 : Math.sin(s * Math.PI) * ch.heb;
  return ch.root.localToWorld(G.set(x + ch.dir[0] * k * hub, y + ch.dir[1] * k * hub + hebeY * b, z + hebeZ * b));
}
// Zustände des Players auf Clips, Griffe und Gerät abbilden
export function heroAnimator(ch) {
  let land = 0, was = 'ground', vy = 0, art = null, still = 0, hilf = 0, kante = 1.59; const px = V(), NAMES = Object.fromEntries(Object.entries(SET).map(([a, b]) => [b, a])), C = THREE.MathUtils.clamp, zu = (k, ziel, tempo, dt) => { ch[k] += (ziel - ch[k]) * Math.min(1, dt * tempo); };
  const scrub = (k, t) => { play(ch, k, .1, 0); ch.acts[k].time = t; };
  return (p, dt) => {
    if (!ch.mixer) return; const s = p.state, v = p.speed ?? 0, mate = p.mate, K = s === 'climb', L = s === 'ledge', Z = s === 'pull', pv = p.platVel ?? { x: 0, y: 0, z: 0 }; ch.time += dt;
    // eigener Weg an der Wand: ohne das, was eine Plattform beiträgt; r = rechts, h = hoch
    const dx = p.pos.x - px.x - pv.x * dt, dz = p.pos.z - px.z - pv.z * dt, h = K ? p.pos.y - px.y - pv.y * dt : 0, r = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw), weg = Math.hypot(r, h); px.copy(p.pos);
    if ((K || L) && was === s && weg < .5) { const hub = ch.hub = K ? .5 - .24 * Math.abs(ch.dir[0]) : .3; if (weg > .002) { still = 0; const k = Math.min(1, dt * 14); ch.dir[0] += (r / weg - ch.dir[0]) * k; ch.dir[1] += (h / weg - ch.dir[1]) * k; ch.phase += weg / (hub * 2); } else still += dt; } else { still = 0; if (L) ch.dir = [1, 0]; else if (K) ch.dir = [0, 1]; if ((K || L) && was !== s) ch.phase = .2; }
    if (Z && was !== 'pull') { art = mate?.reaching ? 'pulled' : was === 'ledge' || was === 'climb' ? 'mantle' : 'niedrig'; if (art === 'pulled') mate.model && (mate.model.heave = .001); }
    if (was === 'air' && s === 'ground' && vy < -5) land = .22; vy = p.vel?.y ?? 0; land -= dt;
    // Hinabreichen und Ziehen: so lange der Gefährte unterwegs ist
    if (p.reaching) hilf = .12; else if (ch.heave && mate?.mode === 'pull') hilf = .15; else hilf -= dt; const hilft = hilf > 0 && v < .6 && s === 'ground'; if (!hilft) ch.heave = 0;
    const q = p.pull, t = Z && q ? q.t : 1;
    if (K) { if (still > .35) play(ch, 'hold', .3); else { play(ch, 'climb', .12, 0); ch.acts.climb.time = (ch.phase + .25) % 1; } }
    else if (L) play(ch, 'ledge', .15);
    else if (Z) { if (art === 'pulled' && t < .62) play(ch, 'pulled', .1); else if (t < .85) scrub('mantle', art === 'mantle' ? t * .78 : .3 + t * .36); else play(ch, 'idle', .12); }
    else if (hilft) { if (ch.heave) { ch.heave += dt; scrub('heave', Math.min(.8, mate?.pull ? mate.pull.t * .8 : .8)); } else play(ch, 'reach', .2); }
    else if (s === 'down') play(ch, 'fall', .15); else if (s === 'air') { if (vy < -1.5) play(ch, 'fall', .25); else play(ch, 'jump', .08, 1.6); }
    else if (v > 2.6) play(ch, 'run', .15, C(v / 4.6, .6, 1.5)); else if (v > .25) play(ch, 'walk', .18, C(v / 1.5, .5, 1.8)); else if (land > 0) play(ch, 'land', .06, 1.7); else play(ch, s === 'locked' && ch.acts[NAMES[p.anim]] ? NAMES[p.anim] : 'idle', .2);
    was = s;
    // Beim Hängen etwas tiefer, damit die Arme lang werden; beim Helfen zum Gefährten drehen
    zu('sink', L ? .15 : 0, 10, dt); ch.inst.position.y = -ch.sink; let dreh = 0; if (hilft && mate) { dreh = Math.atan2(p.pos.x - mate.pos.x, p.pos.z - mate.pos.z) - p.yaw; dreh -= Math.round(dreh / (2 * Math.PI)) * 2 * Math.PI; } zu('turn', dreh, 12, dt); ch.inst.rotation.y = Math.PI + ch.turn;
    ch.mixer.update(dt); ch.root.updateWorldMatrix(true, false);
    zu('heb', still > .08 ? 0 : 1, 12, dt); zu('ik', K || L || (Z && t < .45 && art !== 'niedrig') || hilft ? 1 : 0, 16, dt); zu('feet', K ? 1 : 0, 14, dt);
    if (K) { const f = ch.phase, hoch = ch.height / 1.75; for (const [S, x, o] of [['L', -1, 0], ['R', 1, .5]]) { arm(ch, S, griff(ch, f + o, ch.hub, x * .2, 1.54 * hoch, -WAND + .07, 0, .1), ch.ik); bein(ch, S, griff(ch, f + o + .5, ch.hub, x * .17, .42, -WAND + .15, 0, .1), ch.feet); } }
    else if (L) { kante = (p.ledge?.y ?? p.pos.y + 1.62) - p.pos.y - .03; for (const [S, x, o] of [['L', -1, 0], ['R', 1, .5]]) arm(ch, S, griff(ch, ch.phase + o, ch.hub, x * .22, kante, -WAND + .04, .07, .03), ch.ik); }
    else if (Z && ch.ik > .01) {
      if (art === 'pulled') { const m = mate?.model?.bones?.handR; if (m) arm(ch, 'R', G.setFromMatrixPosition(m.matrixWorld), ch.ik); }
      else if (art === 'mantle' && q) for (const [S, x] of [['L', -1], ['R', 1]]) { const c = Math.cos(p.yaw), n = Math.sin(p.yaw); G.set(x * .22, 0, -WAND + .04); G.set(q.a.x + G.x * c + G.z * n, q.a.y + kante, q.a.z - G.x * n + G.z * c); arm(ch, S, ch.root.localToWorld(P1.copy(G).sub(p.now ?? p.pos).applyAxisAngle(UP, -p.yaw)), ch.ik); }
    } else if (hilft && mate?.model?.root) { G.set(.1, 1.95, -.15); mate.model.root.localToWorld(G); arm(ch, 'R', G, ch.ik); }
    // Lampe, Trommel
    const an = !!p.power?.active && !K && !L && !Z && !hilft; zu('pw', an ? 1 : 0, 12, dt); if (an) (ch._ad ??= V()).copy(p.aim).normalize();
    if (ch.tool) ch.tool.visible = ch.pw > .3; if (ch.pw < .01 || !ch.arm) return;
    for (const a of ch.arm) { const e = a.f.evaluate(Math.min(ch.time % ch.armDur, a.end)); a.bone.quaternion.slerp(Q0.fromArray(e), ch.pw); } ch.inst.updateMatrixWorld(true);
    if (ch.lamp && ch._ad) { D.copy(ch._ad); D.y -= .45; D.normalize(); point(ch.bones.upper_armR, ch.bones.forearmR, D, ch.pw * .8); point(ch.bones.forearmR, ch.bones.handR, ch._ad, ch.pw * .8); }
    const H = ch.bones.handR; if (!H || !ch.tool) return; H.updateWorldMatrix(true, false); M0.copy(ch.root.matrixWorld).invert().multiply(H.matrixWorld); G.set(0, .09, .02).applyMatrix4(M0); ch.tool.position.copy(G); if (ch.lamp) ch.tool.position.y -= .1; else { ch.tool.quaternion.setFromRotationMatrix(M0); ch.tool.position.y -= .06; } for (const l of ch.toolLit) if (l && ch.lit) Object.assign(l, ch.lit);
  };
}
