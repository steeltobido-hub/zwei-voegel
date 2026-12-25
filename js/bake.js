// Flächen und vorab berechnetes Licht wie bei GoldSrc: jede Brushfläche ist ein ebenes Vieleck mit eigenem Stück Lightmap.
// Reines JavaScript ohne three: läuft im Browser (js/world.js) und in Node (tools/bake_light.mjs) mit demselben Ergebnis.
//   buildFaces(level) -> {faces, w, h, hash}     layout ist nur vom Level abhängig, deshalb passt die gespeicherte Lightmap
//   bake(level, built, {quality, propBoxes}) -> {rgb:Float32Array, drop:[Flächennummern], props:[[ar,ag,ab,sonne]…]}
//   encode(rgb) -> Uint8Array RGB in sRGB, 255 = Licht 2.0 (RANGE)
// Helligkeit: 1 = Textur unverändert. sky.sunIntensity (Standard 1.25), sky.ambient (Himmelslicht, Standard .75), lights[].intensity 1..2 mit Reichweite distance.
export const RANGE = 2, LUX = .5, MAXLUX = 40;
export const TILE = { schnee: 4, eis: 4, fels: 4, tempelstein: 3, relief: 3, gold: 2, holz: 2, boden: 4, kristall: 2, wasser: 4, maya: 2 };
const ALBEDO = { schnee: [.85, .88, .95], eis: [.55, .7, .8], fels: [.38, .35, .32], tempelstein: [.5, .43, .34], relief: [.5, .42, .32], gold: [.7, .5, .2], holz: [.38, .25, .15], boden: [.42, .38, .32], kristall: [.5, .7, .85], wasser: [.15, .3, .35], maya: [.4, .5, .9] };
export const SKY = { sun: [-.5, .45, -.35], sunColor: 0xffe0b8, sunIntensity: 1.25, top: 0x2f62a8, horizon: 0xe8c8a8, ground: 0x6d7480, ambient: .75, min: 0x181a22, fog: 0xc4cede, fogNear: 20, fogFar: 140, stars: 0, clouds: .5, mountains: 1, map: null };
// Früher wurden Lichtstärken in PBR-Einheiten angegeben (Sonne 3-5, Lampen 5-10): solche Werte werden umgerechnet.
export const skyOf = l => { const S = { ...SKY, ...l.sky }; if (S.sunIntensity > 2.5) S.sunIntensity /= 3.2; S.map ??= S.name ?? null; return S; };
export const lampOf = l => { const i = l.intensity ?? 1.2; return { p: l.pos, c: lin(l.color ?? 0xffc080).map(v => v * (i > 3 ? i / 6 : i)), d: l.distance ?? 8 }; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lin = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
// Drehung wie THREE.Euler('YXZ'): Ry * Rx * Rz
export function rotM(r) {
  const [x, y, z] = Array.isArray(r) ? r : [0, r ?? 0, 0], a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  return [c * e + d * f * b, e * d * b - c * f, a * d, a * f, a * e, -b, c * f * b - d * e, d * f + c * e * b, a * c];
}
export const mul = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
function hullPolys(P) {                                // konvexe Hülle weniger Punkte: jede Stützebene ein Vieleck
  const out = [], seen = new Set();
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) {
    let n = cross(sub(P[j], P[i]), sub(P[k], P[i])); if (len(n) < 1e-6) continue; n = norm(n); let d = dot(n, P[i]), pos = 0, neg = 0;
    for (const p of P) { const t = dot(n, p) - d; if (t > 1e-4) pos++; else if (t < -1e-4) neg++; } if (pos && neg) continue; if (pos) { n = n.map(v => -v); d = -d; }
    const key = [...n, d].map(v => Math.round(v * 500)).join(); if (seen.has(key)) continue; seen.add(key);
    const q = P.filter(p => Math.abs(dot(n, p) - d) < 1e-4), c = q.reduce((a, p) => add(a, p, 1 / q.length), [0, 0, 0]), u = norm(sub(q[0], c)), v = cross(n, u);
    out.push(q.map(p => { const e = sub(p, c); return [Math.atan2(dot(e, v), dot(e, u)), p]; }).sort((a, b) => a[0] - b[0]).map(e => e[1]));
  }
  return out;
}
/** Vielecke eines Brushs um den Ursprung, gegen den Uhrzeigersinn von außen gesehen */
export function polys(d) {
  const [sx, sy, sz] = d.size ?? [1, 1, 1], x = sx / 2, y = sy / 2, z = sz / 2;
  if (d.shape === 'mesh') return d.faces ? d.faces.map(f => f.map(i => d.verts[i])) : hullPolys(d.verts);
  if (d.shape === 'wedge') return [[[-x, -y, z], [x, -y, z], [x, y, -z], [-x, y, -z]], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]], [[x, -y, z], [x, -y, -z], [x, y, -z]], [[-x, -y, -z], [-x, -y, z], [-x, y, -z]]];
  if (d.shape === 'cyl') {
    const n = d.sides ?? (sx > 3 ? 16 : sx > 1 ? 12 : 8), r = Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI; return [Math.cos(a) * x, -Math.sin(a) * z]; }), o = [];
    for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; o.push([[a[0], -y, a[1]], [b[0], -y, b[1]], [b[0], y, b[1]], [a[0], y, a[1]]]); }
    o.push(r.map(p => [p[0], y, p[1]]), r.map(p => [p[0], -y, p[1]]).reverse()); return o;
  }
  return [[[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]], [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]], [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]]];
}
export const isBaked = d => !d.moving && !d.hidden && d.mat !== 'maya' && d.visible !== false;
export function uvOf(p, n, t, side, d) {              // weltfeste Textur-UV
  const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]);
  if (d?.shape === 'cyl' && ay < .5) { const r = d.size[0] / 2, k = Math.max(1, Math.round(2 * Math.PI * r / t)); return [side * k, p[1] / t]; }
  return ay >= ax && ay >= az ? [p[0] / t, -p[2] / t * Math.sign(n[1])] : ax > az ? [-p[2] * Math.sign(n[0]) / t, p[1] / t] : [p[0] * Math.sign(n[2]) / t, p[1] / t];
}
/** Flächen eines Brushs in Weltlage */
export function brushFaces(d, bi = 0) {
  const m = rotM(d.rot), pos = d.pos ?? [0, 0, 0], t = d.tile ?? TILE[d.mat] ?? 4, all = polys(d), ns = all.length - 2;
  return all.map((poly, fi) => { const pts = poly.map(p => add(mul(m, p), pos)); let n = [0, 0, 0]; for (let k = 1; k < pts.length - 1; k++) n = add(n, cross(sub(pts[k], pts[0]), sub(pts[k + 1], pts[0]))); n = norm(n);
    const uv = pts.map((p, k) => uvOf(p, n, t, (fi + (k === 1 || k === 2 ? 1 : 0)) / ns, d)); return { b: bi, d, pts, n, uv }; });
}
function hashOf(level) { const s = JSON.stringify([level.brushes, level.lights ?? [], level.props ?? [], level.sky ?? {}, LUX, MAXLUX, 4]); let a = 0x811c9dc5, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
export function buildFaces(level) {
  const faces = []; (level.brushes ?? []).forEach((d, i) => { if (isBaked(d)) faces.push(...brushFaces(d, i)); });
  for (const f of faces) {
    const n = f.n; f.U = Math.abs(n[1]) > .99 ? [1, 0, 0] : norm(cross([0, 1, 0], n)); f.V = cross(n, f.U); const u = f.pts.map(p => dot(p, f.U)), v = f.pts.map(p => dot(p, f.V));
    f.u0 = Math.min(...u); f.v0 = Math.min(...v); f.uw = Math.max(...u) - f.u0; f.vh = Math.max(...v) - f.v0; f.k = dot(f.pts[0], n);
    f.c = Math.min(MAXLUX, Math.max(2, Math.ceil(f.uw / LUX) + 1)); f.r = Math.min(MAXLUX, Math.max(2, Math.ceil(f.vh / LUX) + 1));
  }
  // Regale packen; 1 Luxel Rand gegen Übersprechen
  const order = faces.map((_, i) => i).sort((a, b) => faces[b].r - faces[a].r || faces[b].c - faces[a].c || a - b), area = faces.reduce((s, f) => s + (f.c + 2) * (f.r + 2), 0);
  let w = 128; while (w * w < area * 1.1) w *= 2; let h;
  for (;;) { let x = 0, y = 0, row = 0; for (const i of order) { const f = faces[i], c = f.c + 2, r = f.r + 2; if (x + c > w) { x = 0; y += row; row = 0; } f.x = x + 1; f.y = y + 1; x += c; row = Math.max(row, r); } h = 64; while (h < y + row) h *= 2; if (h <= 2 * w || w >= 2048) break; w *= 2; }
  for (const f of faces) f.luv = f.pts.map(p => [(f.x + .5 + (dot(p, f.U) - f.u0) / (f.uw || 1) * (f.c - 1)) / w, (f.y + .5 + (dot(p, f.V) - f.v0) / (f.vh || 1) * (f.r - 1)) / h]);
  return { faces, w, h, hash: hashOf(level) };
}

// ---------------------------------------------------------------- Strahlen: konvexe Körper in einem Kugelbaum aus Quadern
function convex(d) {
  if (d.shape === 'mesh' && d.faces) return null;      // offene Netze werfen keinen Schatten
  const F = brushFaces(d), P = F.flatMap(f => f.pts), lo = [0, 1, 2].map(k => Math.min(...P.map(p => p[k]))), hi = [0, 1, 2].map(k => Math.max(...P.map(p => p[k])));
  return { pl: F.map(f => [f.n[0], f.n[1], f.n[2], dot(f.n, f.pts[0])]), lo, hi, mat: d.mat };
}
export class Tracer {
  constructor(solids) { this.root = this._build(solids.filter(Boolean)); }
  _build(s) { if (!s.length) return null; const lo = [0, 1, 2].map(k => Math.min(...s.map(o => o.lo[k]))), hi = [0, 1, 2].map(k => Math.max(...s.map(o => o.hi[k]))); if (s.length <= 3) return { lo, hi, s }; const e = sub(hi, lo), k = e.indexOf(Math.max(...e)); s = s.slice().sort((a, b) => a.lo[k] + a.hi[k] - b.lo[k] - b.hi[k]); const m = s.length >> 1; return { lo, hi, a: this._build(s.slice(0, m)), b: this._build(s.slice(m)) }; }
  inside(p, eps = .004) { const st = [this.root]; while (st.length) { const q = st.pop(); if (!q || p[0] < q.lo[0] || p[1] < q.lo[1] || p[2] < q.lo[2] || p[0] > q.hi[0] || p[1] > q.hi[1] || p[2] > q.hi[2]) continue; if (q.s) { for (const o of q.s) if (o.pl.every(l => l[0] * p[0] + l[1] * p[1] + l[2] * p[2] < l[3] - eps)) return true; } else st.push(q.a, q.b); } return false; }
  /** nächster Treffer oder (any) irgendeiner: {t, o, n} | null */
  hit(p, d, max = 400, any = false) {
    let best = max, res = null; const st = this.st ??= []; st.length = 0; if (this.root) st.push(this.root);
    while (st.length) {
      const q = st.pop(); let a = 0, b = best;
      for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (p[k] < q.lo[k] || p[k] > q.hi[k]) { b = -1; break; } continue; } let t0 = (q.lo[k] - p[k]) / d[k], t1 = (q.hi[k] - p[k]) / d[k]; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; } if (t0 > a) a = t0; if (t1 < b) b = t1; if (a > b) break; }
      if (a > b) continue; if (!q.s) { st.push(q.a, q.b); continue; }
      for (const o of q.s) { let i = 1e-4, e = best, n = null; for (const l of o.pl) { const v = l[0] * d[0] + l[1] * d[1] + l[2] * d[2], s = l[3] - l[0] * p[0] - l[1] * p[1] - l[2] * p[2]; if (Math.abs(v) < 1e-9) { if (s < 0) { e = -1; break; } continue; } const t = s / v; if (v < 0) { if (t > i) { i = t; n = l; } } else if (t < e) e = t; if (i > e) break; } if (i > e || !n) continue; if (any) return { t: i, o, n }; best = i; res = { t: i, o, n }; }
    }
    return res;
  }
}
const HEMI = n => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + .5) / n), a = i * 2.39996323; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
export function lighter(level, tracer, { sky = 0, sunRays = 1, bounce = false } = {}) {
  const S = skyOf(level), sd = norm(S.sun), sc = lin(S.sunColor).map(v => v * S.sunIntensity), top = lin(S.top), hor = lin(S.horizon), gr = lin(S.ground), min = lin(S.min), hemi = HEMI(sky);
  const avg = (top[0] + top[1] + top[2] + hor[0] + hor[1] + hor[2]) / 6 || 1, sk = S.ambient / avg * .8;
  const skyCol = d => { const k = d[1] > 0 ? 1 - Math.exp(-d[1] * 2.5) : 0, g = d[1] < 0 ? Math.min(1, -d[1] * 4) : 0; return [0, 1, 2].map(i => { const a = hor[i] + (top[i] - hor[i]) * k; return (a * .6 + avg * .4) * sk * (1 - g) + gr[i] * S.ambient * g; }); };
  const [s1, s2] = [norm(cross(sd, [.3, .9, .1])), 0], s3 = cross(sd, s1), lamps = (level.lights ?? []).filter(l => l.bake !== false).map(lampOf);
  const direct = (p, n, k) => { const o = [0, 0, 0]; const c = n ? dot(n, sd) : .7;
    if (c > 0 && S.sunIntensity > 0) { let v = 0; for (let i = 0; i < k; i++) { const a = i * 2.4, r = k > 1 ? .018 * Math.sqrt(i / k) : 0; if (!tracer.hit(p, norm(add(add(sd, s1, Math.cos(a) * r), s3, Math.sin(a) * r)), 500, true)) v++; } v = v / k * c; for (let i = 0; i < 3; i++) o[i] += sc[i] * v; }
    for (const l of lamps) { const e = sub(l.p, p), q = len(e); if (q >= l.d) continue; const u = norm(e), c2 = n ? dot(n, u) * .8 + .2 : .8; if (c2 <= 0 || tracer.hit(p, u, q - .15, true)) continue; const f = (1 - q / l.d) ** 2 * c2; for (let i = 0; i < 3; i++) o[i] += l.c[i] * f; } return o; };
  const ambient = (N, p, seed = 0) => {
    const U = norm(Math.abs(N[1]) > .9 ? cross([1, 0, 0], N) : cross([0, 1, 0], N)), W = cross(N, U), ca = Math.cos(seed), sa = Math.sin(seed), s = [0, 0, 0];
    for (const h of hemi) { const a = h[0] * ca - h[1] * sa, b = h[0] * sa + h[1] * ca, d = [U[0] * a + W[0] * b + N[0] * h[2], U[1] * a + W[1] * b + N[1] * h[2], U[2] * a + W[2] * b + N[2] * h[2]], t = tracer.hit(p, d, 300, !bounce); if (!t) { const c = skyCol(d); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; } else if (bounce) { const n2 = [t.n[0], t.n[1], t.n[2]], c = direct(add(add(p, d, t.t), n2, .03), n2, 1), A = ALBEDO[t.o.mat] ?? ALBEDO.fels; for (let i = 0; i < 3; i++) s[i] += (c[i] + min[i] * 2) * A[i]; } }
    return s.map((v, i) => Math.max(v / hemi.length, min[i])); };
  const at = (p, n, seed = 0) => { const o = direct(p, n, sunRays), a = ambient(n, p, seed); return o.map((v, i) => v + a[i]); };
  return { at, ambient, direct, skyCol, sunDir: sd };
}
export function makeTracer(level, boxes = []) { return new Tracer([...(level.brushes ?? []).filter(d => isBaked(d) && d.mat !== 'wasser' && d.shadow !== false).map(convex), ...boxes.map(convex)]); }
// Mindesthelligkeit für Modelle, Farbton bleibt: Am Fernseher säuft Dunkles ab
export function hell(c, min = .36) { const l = c[0] * .3 + c[1] * .59 + c[2] * .11; if (l >= min) return c; const f = l > .02 ? min / l : 0, k = .5; return c.map(v => f ? v * f * k + min * (1 - k) : min); }
export function bake(level, built, { sky = 6, sunRays = 1, bounce = false, propBoxes = [], step = 2, from = 0, to = Infinity } = {}) {
  const { faces, w, h } = built, T = makeTracer(level, propBoxes), S = makeTracer(level), L = lighter(level, T, { sky, sunRays, bounce }), rgb = new Float32Array(w * h * 3), drop = [];
  // Himmelslicht ändert sich weich: nur jeder step-te Luxel wird gerechnet, dazwischen interpoliert. Sonne und Lampen für jeden.
  faces.forEach((f, fi) => {
    if (fi < from || fi >= to) return;
    const N = f.c * f.r, ok = new Uint8Array(N), v = new Float32Array(N * 3); let any = false;
    const pad = (k, n, e) => { const m = Math.min(.06, e / 2); return Math.min(e - m, Math.max(m, k / (n - 1) * e)); };
    const at = (i, j) => { const u = f.u0 + pad(i, f.c, f.uw), q = f.v0 + pad(j, f.r, f.vh), k = f.k + .03; return [f.U[0] * u + f.V[0] * q + f.n[0] * k, f.U[1] * u + f.V[1] * q + f.n[1] * k, f.U[2] * u + f.V[2] * q + f.n[2] * k]; };
    const pts = new Array(N); for (let j = 0; j < f.r; j++) for (let i = 0; i < f.c; i++) { const p = at(i, j); if (S.inside(p)) continue; any = true; ok[j * f.c + i] = 1; pts[j * f.c + i] = p; }
    if (any) {
      const amb = new Map(), grid = (n) => { const g = []; for (let k = 0; k < n - 1; k += step) g.push(k); g.push(n - 1); return g; }, gx = grid(f.c), gy = grid(f.r);
      gy.forEach((j, b) => gx.forEach((i, a) => { const p = pts[j * f.c + i]; if (p) amb.set(b * 99 + a, L.ambient(f.n, p, (i * 7 + j * 13) % 16 * .39)); }));
      for (let j = 0; j < f.r; j++) for (let i = 0; i < f.c; i++) { const o = j * f.c + i, p = pts[o]; if (!p) continue; const c = L.direct(p, f.n, sunRays), a = Math.min(gx.length - 2, i / step | 0), b = Math.min(gy.length - 2, j / step | 0), x = (i - gx[a]) / (gx[a + 1] - gx[a]), y = (j - gy[b]) / (gy[b + 1] - gy[b]); let w = 0, s = [0, 0, 0];
        for (const [da, db, k] of [[0, 0, (1 - x) * (1 - y)], [1, 0, x * (1 - y)], [0, 1, (1 - x) * y], [1, 1, x * y]]) { const q = k > 1e-6 && amb.get((b + db) * 99 + a + da); if (q) { w += k; for (let m = 0; m < 3; m++) s[m] += q[m] * k; } }
        if (w < .01) { s = L.ambient(f.n, p); w = 1; } for (let m = 0; m < 3; m++) v[o * 3 + m] = c[m] + s[m] / w; }
    }
    if (!any) { drop.push(fi); return; }
    for (let g = 0; g < 48 && ok.includes(0); g++) { const was = ok.slice(); for (let j = 0; j < f.r; j++) for (let i = 0; i < f.c; i++) { const o = j * f.c + i; if (was[o]) continue; let n = 0, s = [0, 0, 0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, q = y * f.c + x; if (x < 0 || y < 0 || x >= f.c || y >= f.r || !was[q]) continue; n++; for (let k = 0; k < 3; k++) s[k] += v[q * 3 + k]; } if (n) { ok[o] = 1; for (let k = 0; k < 3; k++) v[o * 3 + k] = s[k] / n; } } }
    for (let j = -1; j <= f.r; j++) for (let i = -1; i <= f.c; i++) { const a = (Math.max(0, Math.min(f.r - 1, j)) * f.c + Math.max(0, Math.min(f.c - 1, i))) * 3, b = ((f.y + j) * w + f.x + i) * 3; rgb[b] = v[a]; rgb[b + 1] = v[a + 1]; rgb[b + 2] = v[a + 2]; }
  });
  if (from > 0) return { rgb, drop, props: [] };
  const E = lighter(level, S, { sky: Math.max(sky, 6), sunRays: 1, bounce }), r3 = v => Math.round(v * 1000) / 1000;
  // Requisiten: Licht dort messen, wo man sie sieht: rundum in Blickrichtung nach außen, vorne (+z) doppelt, dazu von oben; nichts hinter Wänden.
  const D = lighter({ ...level, sky: { ...(level.sky ?? {}), sunIntensity: 0 } }, S), props = (level.props ?? []).map(d => {
    const g = d.size ?? 1, r = d.rot ?? 0, w = Array.isArray(r) ? r[1] : +r || 0, m = add(d.pos, [0, Math.max(.4, g * .4), 0]), o = Math.min(1.6, g * .35), s = [0, 0, 0]; let n = 0, sonne = 0, N = 0;
    for (const [x, z, y, k] of [[0, 1, 0, 2], [0, 1, .3, 2], [1, 0, 0, 1], [-1, 0, 0, 1], [0, -1, 0, 1], [0, 0, .5, 1]]) {
      const v = [x * Math.cos(w) + z * Math.sin(w), 0, -x * Math.sin(w) + z * Math.cos(w)], q = add(add(m, v, o), [0, y * g, 0]), e = sub(q, m), l = len(e); if (S.inside(q) || S.hit(m, norm(e), l, true)) continue;
      const nn = x || z ? v : [0, 1, 0], c = D.direct(q, nn, 1), a = E.ambient(nn, q); for (let i = 0; i < 3; i++) s[i] += (c[i] + a[i]) * k; n += k; N++; if (!S.hit(q, E.sunDir, 500, true)) sonne++; }
    if (!n) { const a = E.ambient([0, 1, 0], m); for (let i = 0; i < 3; i++) s[i] = a[i]; n = 1; }
    return [...hell(s.map(v => v / n)).map(r3), r3(N ? sonne / N : 0)]; });
  return { rgb, drop, props };
}
export function encode(rgb) { const o = new Uint8Array(rgb.length); for (let i = 0; i < o.length; i++) { const v = Math.min(1, rgb[i] / RANGE); o[i] = Math.round((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255); } return o; }
