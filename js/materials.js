// Materialien im GoldSrc-Stil: nur Farbtextur (assets/tex/<name>.webp, 128 px, kachelbar), harte Pixel mit Mipmaps, kein Glanz.
//   await loadMaterials(namen)         material(name, {lightMap, tint}) -> geteiltes Material für feste Flächen
//   lit(name|vorhandenes Material)     eigenes Material für Bewegtes/Modelle: Licht aus userData.lit {amb, sun} statt Lightmap
//   texture(name) -> THREE.Texture     info(name) -> Eintrag aus MAT      Fehlt eine Textur, wird eine gemalt.
import * as THREE from 'three';
import { RANGE } from './bake.js';

export const MAT = {
  schnee: {}, eis: { slip: true }, fels: {}, tempelstein: {}, relief: {}, gold: { glow: .12 }, holz: {}, boden: {},
  kristall: { glow: .45 }, wasser: { opacity: .78, flow: true }, maya: { opacity: .7, glow: .9, add: true, flow: true },
};
export const info = n => MAT[n] ?? MAT.fels;
export const sun = { dir: { value: new THREE.Vector3(0, 1, 0) } };
const tex = new Map(), mats = new Map(), jobs = new Map();
export const missing = new Set();

// ---- gemalter Ersatz: 128 px, wenige Farbstufen
function lattice(p, seed) { let s = seed; return Float32Array.from({ length: p * p }, () => (s = s * 16807 % 2147483647) / 2147483647); }
function fbm(S, f, oct, seed, sx = 1) {
  const o = new Float32Array(S * S); let a = .5, sum = 0;
  for (let k = 0; k < oct; k++, f *= 2, a *= .55) { const px = f * sx, L = lattice(px, seed + k * 97); sum += a; for (let y = 0; y < S; y++) { const v = y / S * f, j = v | 0, b = v - j; for (let x = 0; x < S; x++) { const u = x / S * px, i = u | 0, c = u - i, n = (p, q) => L[(q % f) * px + p % px]; o[y * S + x] += a * ((n(i, j) * (1 - c) + n(i + 1, j) * c) * (1 - b) + (n(i, j + 1) * (1 - c) + n(i + 1, j + 1) * c) * b); } } }
  return o.map(v => v / sum);
}
const PAL = { schnee: [0xc6d2e6, 0xf8fbff], eis: [0x6fa6c6, 0xdaf1ff], fels: [0x3f3b37, 0x9a9085], tempelstein: [0x6d5f4c, 0xc2ad8a], relief: [0x5d4e3b, 0xc7a978], gold: [0x8a5c1c, 0xffd873], holz: [0x3d2414, 0x94663c], boden: [0x57503f, 0x9c927e], kristall: [0x4f9fd0, 0xe2f8ff], wasser: [0x1c4a60, 0x5f9db0], maya: [0x3a62d8, 0xbcd4ff] };
function paint(name) {
  const S = 128, A = fbm(S, 4, 5, 11 + name.length), B = fbm(S, 16, 3, 5), W = name === 'holz' ? fbm(S, 2, 5, 9, 16) : null, [c0, c1] = PAL[name] ?? PAL.fels, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), ch = (h, k) => h >> (16 - k * 8) & 255;
  const rows = { tempelstein: 4, boden: 2, relief: 1, gold: 2 }[name] ?? 0, cols = { tempelstein: 2, boden: 2, relief: 1, gold: 2 }[name] ?? 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = A[y * S + x] * 1.5 - .25 + (B[y * S + x] - .5) * .45, m = 1; if (W) { v = W[y * S + x] * 1.5 - .3; if (x % 32 < 1) m = .45; else if (x % 32 < 2) m = 1.15; }
    if (rows) { const rh = S / rows, cw = S / cols, r = y / rh | 0, yy = y % rh, xx = (x + (name === 'tempelstein' && r % 2 ? cw / 2 : 0)) % cw; if (yy < 2 || xx < 2) m = .5; else if (yy < 4 || xx < 4) m = 1.2; else if (yy > rh - 3 || xx > cw - 3) m = .78; }
    if (name === 'relief') { const u = x % 64 - 32, w = y - 64, d = Math.hypot(u, w * .9), a = Math.atan2(w, u), p = 24 + 5 * Math.abs(Math.cos(a * 4)); if (Math.abs(d - p) < 1.4) m = .5; else if (Math.abs(d - p + 2.5) < 1.2) m = 1.25; if (Math.abs(d - 9) < 1.3) m = .55; if (Math.abs(Math.abs(w) - 48) < 1.5) m = .5; }
    if (name === 'fels' && Math.abs(A[y * S + x] - .5) < .012) m = .6;
    if (name === 'maya') { m = x % 32 < 2 || y % 32 < 2 ? 1.5 : .75; }
    v = Math.round(Math.min(1, Math.max(0, v)) * 9) / 9; const i = (y * S + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = (ch(c0, k) + (ch(c1, k) - ch(c0, k)) * v) * m; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return new THREE.CanvasTexture(c);
}
export function crisp(t) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 1; return t; }
const tl = new THREE.TextureLoader();
export function loadMaterials(names) {
  return Promise.all([...new Set(names)].map(n => { if (!MAT[n]) { if (!jobs.has(n)) console.error(`[materials] unbekanntes Material „${n}“, nehme fels`); n = n in MAT ? n : 'fels'; }
    if (!jobs.has(n)) jobs.set(n, tl.loadAsync(`assets/tex/${n}.webp`).catch(() => { missing.add(n); return paint(n); }).then(t => { tex.set(n, crisp(t)); })); return jobs.get(n); }))
    .then(() => { if (missing.size) console.info('[materials] gemalter Ersatz für:', [...missing].join(', ')); });
}
export const texture = n => tex.get(n) ?? tex.get('fels') ?? null;
// Eigener Zusatz zu MeshBasicMaterial (auf alten Grafikkernen deutlich billiger als Lambert):
//   feste Flächen: Lightmap + bis zu 2 bewegte Lichter je Bildpunkt (abgeschaltet kosten sie nichts) + Leuchten
//   Modelle: Licht je Eckpunkt aus userData.lit {amb, sun} (bei InstancedMesh je Exemplar aAmb, aSun)
export const dyn = { pos: { value: [new THREE.Vector4(0, 0, 0, 0), new THREE.Vector4(0, 0, 0, 0)] }, col: { value: [new THREE.Color(0), new THREE.Color(0)] } };   // pos.w = 1/Reichweite, 0 = aus
export const gain = { value: 1 };                              // Helligkeitsregler: hebt auch ganz dunkle Stellen an
const GAIN = ' reflectedLight.indirectDiffuse=max(vec3(0.),reflectedLight.indirectDiffuse*zvB+(zvB-1.)*.08);';
const DYN = 'uniform vec4 zvLP[2]; uniform vec3 zvLC[2];\nvec3 zvDyn(vec3 w){ vec3 r=vec3(0.); for(int i=0;i<2;i++){ if(zvLP[i].w>0.){ float k=max(0.,1.-distance(w,zvLP[i].xyz)*zvLP[i].w); r+=zvLC[i]*k*k; } } return r; }\n';
function zv(m, model) {
  const U = m.userData; U.glow ??= { value: new THREE.Color(0) }; if (model) U.lit ??= { amb: { value: new THREE.Color(.6, .6, .6) }, sun: { value: new THREE.Color(.5, .5, .5) } };
  m.onBeforeCompile = s => {
    s.uniforms.zvGlow = U.glow; s.uniforms.zvB = gain; s.uniforms.zvLP = dyn.pos; s.uniforms.zvLC = dyn.col; if (model) { s.uniforms.zvAmb = U.lit.amb; s.uniforms.zvSun = U.lit.sun; s.uniforms.zvDir = sun.dir; }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (model ? DYN + 'varying vec3 vZvL; uniform vec3 zvAmb,zvSun,zvDir;\n#ifdef USE_INSTANCING\nattribute vec3 aAmb,aSun;\n#endif' : 'varying vec3 vZvW;'))
      .replace('#include <fog_vertex>', `#include <fog_vertex>
vec4 zw=vec4(transformed,1.);
#ifdef USE_INSTANCING
zw=instanceMatrix*zw;
#endif
zw=modelMatrix*zw;
` + (model ? `
#ifdef USE_SKINNING
vec3 zn=inverseTransformDirection(transformedNormal,viewMatrix);
#else
vec3 zn=normal;
#ifdef USE_INSTANCING
zn=mat3(instanceMatrix)*zn;
#endif
zn=normalize(mat3(modelMatrix)*zn);
#endif
float zh=.82+.18*zn.y, zs=max(dot(zn,zvDir),0.);
#ifdef USE_INSTANCING
vZvL=aAmb*zh+aSun*zs;
#else
vZvL=zvAmb*zh+zvSun*zs;
#endif
vZvL+=zvDyn(zw.xyz);` : 'vZvW=zw.xyz;'));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 zvGlow; uniform float zvB;\n' + (model ? 'varying vec3 vZvL;' : 'varying vec3 vZvW;\n' + DYN)).replace('#include <aomap_fragment>', model ? ('reflectedLight.indirectDiffuse=vZvL+zvGlow;' + GAIN) : ('reflectedLight.indirectDiffuse+=zvGlow+zvDyn(vZvW);' + GAIN));
  };
  m.customProgramCacheKey = () => model ? 'zvmodell' : 'zvfest'; return m;
}
function make(name, extra = {}) {
  const d = info(name), P = { map: texture(name), ...extra }; if (d.opacity) { P.transparent = true; P.opacity = d.opacity; P.depthWrite = !d.add; }
  const m = new THREE.MeshBasicMaterial(P); m.name = name; m.userData.glow = { value: new THREE.Color(1, 1, 1).multiplyScalar(d.glow ?? 0) }; return m;
}
export function material(name, { lightMap = null, tint = null } = {}) {
  const k = `${name}|${tint ?? ''}|${lightMap?.uuid ?? ''}`; let m = mats.get(k);
  if (!m) { m = zv(make(name, lightMap ? { lightMap, lightMapIntensity: RANGE * Math.PI } : {}), false); if (tint != null) m.color.set(tint); mats.set(k, m); } return m;
}
// eigene Kopie eines Materials samt eigenem Leuchten und Licht (Uniforms dürfen nicht über clone laufen)
export function own(m) { const u = m.userData; m.userData = {}; const c = m.clone(); m.userData = u; c.userData = { glow: { value: u.glow?.value.clone() ?? new THREE.Color(0) } }; return zv(c, !m.lightMap); }
export function brightness(k) { for (const m of mats.values()) if (m.lightMap) m.lightMapIntensity = RANGE * Math.PI * k; }
// Lightmap-Materialien des alten Levels freigeben
export function dropLightMaps() { for (const [k, m] of mats) if (m.lightMap) { m.lightMap.dispose(); m.dispose(); mats.delete(k); } }

export const lit = src => zv(typeof src === 'string' ? make(src) : src, true);
export function tick(dt) { for (const n of ['wasser', 'maya']) { const t = tex.get(n); if (t) { t.offset.x = (t.offset.x + dt * .03) % 1; t.offset.y = (t.offset.y + dt * .02) % 1; } } }
