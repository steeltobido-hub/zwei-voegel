// Der Weltenbaum als kleines Pixelbild: Titel, Portal und Sammlung nutzen denselben Baum. Reines 2D, ein Aufruf malt ein Bild.
const zufall = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const misch = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), rgb = (c) => `rgb(${c.map((v) => Math.round(v)).join()})`;
const HIMMEL = [[0, [10, 13, 30]], [0.45, [38, 38, 74]], [0.7, [122, 74, 88]], [0.84, [222, 138, 84]], [1, [250, 204, 130]]];
const himmel = (t) => { for (let i = 1; i < HIMMEL.length; i++) if (t <= HIMMEL[i][0]) { const [a, x] = HIMMEL[i - 1], [b, y] = HIMMEL[i]; return misch(x, y, (t - a) / (b - a)); } return HIMMEL.at(-1)[1]; };

/** Äste in Einheitsmaß: Fuß (0,0), y nach oben, Höhe etwa 1 */
let AESTE = null;
function aeste() {
  if (AESTE) return AESTE; const r = zufall(41), A = [];
  (function ast(x, y, w, l, d, n) {
    const x2 = x + Math.sin(w) * l, y2 = y + Math.cos(w) * l; A.push({ x, y, x2, y2, d, n });
    if (n >= 6) return; const k = n === 0 ? 4 : r() < 0.35 ? 3 : 2;
    for (let i = 0; i < k; i++) { const f = k === 1 ? 0 : i / (k - 1) * 2 - 1; ast(x2, y2, w * 0.75 + f * (0.5 + r() * 0.28) + (r() - 0.5) * 0.25, l * (0.7 + r() * 0.14), d * 0.62, n + 1); }
  })(0, 0, 0.03, 0.3, 0.058, 0);
  return (AESTE = A);
}

function vogel(g, x, y, s, farbe, hell, dreh) {
  const P = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](Math.round(x + a * s * dreh), Math.round(y - b * s))); g.closePath(); g.fill(); };
  P([[-9, -1], [-3, 3], [3, 7], [6, 7], [7, 3], [4, 0], [0, -1]], farbe); P([[3, 7], [4, 10], [7, 10], [8, 8], [6, 6]], farbe); P([[8, 9], [10, 8], [8, 7.6]], '#f3d9a0'); P([[-5, 1.4], [0, 5], [4, 4], [1, 1]], hell);
}

/** opt: mitte 0..1 (Lage), wuchs 0..1 (so viel vom Baum ist grün), blaetter (Zahl eigener Worte, golden), portal 0..1, t (Sekunden, bewegt nur Funken) */
export function maleBaum(c, { mitte = 0.5, wuchs = null, blaetter = 0, portal = 0, t = 0 } = {}) {
  const g = c.getContext('2d'), W = c.width, H = c.height, r = zufall(7), cx = Math.round(W * mitte), boden = Math.round(H * 0.87), M = H * 0.8;
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < H; y += 2) { g.fillStyle = rgb(himmel(Math.min(1, y / boden)).map((v) => Math.round(v / 6) * 6)); g.fillRect(0, y, W, 2); }
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H * 0.5, h = r(); g.fillStyle = `rgba(240,240,255,${(0.75 - y / H) * h})`; g.fillRect(x | 0, y | 0, 1, 1); }
  // Sonne hinter dem Stamm, kantige Berge
  g.fillStyle = 'rgba(255,214,140,.35)'; vieleck(g, cx, boden - H * 0.1, H * 0.2, 12); g.fillStyle = '#ffe2a4'; vieleck(g, cx, boden - H * 0.1, H * 0.13, 12);
  for (const [h, f, f2, s] of [[0.3, '#6b5578', '#d9b7a8', 3], [0.19, '#3a3452', '#8d7590', 11]]) {
    const q = zufall(s); let x = -20; while (x < W + 20) { const b = 40 + q() * 60, k = H * h * (0.55 + q() * 0.6), m = x + b * (0.4 + q() * 0.2); dreieck(g, x - 14, boden, m, boden - k, x + b + 14, boden, f); dreieck(g, m, boden - k, m + b * 0.13, boden - k * 0.66, m - b * 0.12, boden - k * 0.72, f2); x += b * 0.72; }
  }
  g.fillStyle = '#171523'; g.fillRect(0, boden, W, H - boden); dreieck(g, cx - W * 0.4, boden + 3, cx, boden - H * 0.05, cx + W * 0.4, boden + 3, '#171523');
  if (portal > 0) { const R = H * 0.135 * portal, py = boden - H * 0.14; g.fillStyle = `rgba(170,235,160,${0.25 * portal})`; vieleck(g, cx, py, R * 1.5, 10); g.fillStyle = `rgba(214,255,196,${0.5 + 0.4 * portal})`; vieleck(g, cx, py, R, 10); }
  // Stamm (öffnet sich fürs Portal) und Äste
  const A = aeste(), px = (x) => cx + x * M, py = (y) => boden - y * M;
  for (const a of A) {
    const d1 = Math.max(0.6, a.d * M / 2), d2 = Math.max(0.5, a.d * 0.66 * M / 2), x = px(a.x), y = py(a.y), u = px(a.x2), v = py(a.y2), l = Math.hypot(u - x, v - y) || 1, nx = -(v - y) / l, ny = (u - x) / l;
    if (a.n === 0) {
      for (const s of [-1, 1]) {
        g.fillStyle = s < 0 ? '#2b2130' : '#3d2c35'; g.beginPath();
        if (portal > 0.02) {                                               // zwei Wurzelbögen fassen das Portal
          const R = H * 0.135 * portal, my = boden - H * 0.14, dick = d1 * 1.15; g.moveTo(x + s * (d1 * 2.6 + R * 0.5), y + 3);
          for (let i = 0; i <= 6; i++) { const w = -0.9 + i / 6 * 2.1; g.lineTo(x + s * Math.cos(w) * (R + dick), my - Math.sin(w) * (R + dick)); }
          g.lineTo(u + s * d2 * 1.3, v); g.lineTo(u, v); g.lineTo(x, my - R - 1);
          for (let i = 6; i >= 0; i--) { const w = -0.9 + i / 6 * 2.4; g.lineTo(x + s * Math.cos(w) * R, my - Math.sin(w) * R); }
          g.lineTo(x + s * R * 0.75, y + 3);
        } else { g.moveTo(x + s * d1 * 2.6, y + 3); g.lineTo(x + s * d1 * 0.9, y - M * 0.12); g.lineTo(u + s * d2 * 1.2, v); g.lineTo(u, v - 2); g.lineTo(x, y + 3); }
        g.closePath(); g.fill();
      }
      continue;
    }
    if (a.n > 4) { g.strokeStyle = '#2b2130'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); continue; }
    g.fillStyle = '#2b2130'; g.beginPath(); g.moveTo(x + nx * d1, y + ny * d1); g.lineTo(u + nx * d2, v + ny * d2); g.lineTo(u - nx * d2, v - ny * d2); g.lineTo(x - nx * d1, y - ny * d1); g.closePath(); g.fill();
  }
  // Laub: kahl bis auf gewachsene Äste; eigene Worte als goldene Blätter
  const S = A.filter((a) => a.n === 6), gruen = wuchs ?? Math.min(1, 0.22 + blaetter * 0.06), q = zufall(23);
  S.forEach((a, i) => { const k = (i * 0.618034) % 1; if (k > gruen) return; const x = px(a.x2) | 0, y = py(a.y2) | 0, s = 2 + (q() * 2 | 0); g.fillStyle = ['#4d6b3c', '#6f8f4a', '#8fae5c', '#3c5538'][i % 4]; g.fillRect(x - 1, y - 1, s + 1, s); g.fillRect(x, y - 2, s - 1, s + 1); });
  for (let i = 0; i < Math.min(blaetter, S.length); i++) { const a = S[(i * 37 + 11) % S.length], x = px(a.x2) | 0, y = py(a.y2) | 0; g.fillStyle = '#ffdf8a'; g.fillRect(x - 1, y, 5, 2); g.fillRect(x, y - 1, 3, 4); }
  // Die zwei Vögel auf demselben Ast
  const V = A.filter((a) => a.n === 2).sort((a, b) => b.x2 - a.x2)[0], f = H / 216; if (V) { const x = px(V.x * 0.45 + V.x2 * 0.55), y = py(V.y * 0.45 + V.y2 * 0.55); vogel(g, x - 12 * f, y - 1, f * 1.15, '#d8642c', '#ffa552', 1); vogel(g, x + 17 * f, y - 3 * f, f * 1.15, '#4a5fb8', '#8ea4f5', -1); }
  if (portal > 0) { g.fillStyle = '#e9ffd8'; for (let i = 0; i < 24; i++) { const k = (t * 0.12 + i * 0.618) % 1, w = i * 2.4 + t * 0.3, R = H * (0.05 + k * 0.4) * portal; g.globalAlpha = (1 - k) * portal; g.fillRect((cx + Math.cos(w) * R * 0.8) | 0, (boden - H * 0.14 - Math.sin(w) * R * 0.5 - k * H * 0.25) | 0, 2, 2); } g.globalAlpha = 1; }
}
function vieleck(g, x, y, r, n) { g.beginPath(); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2; g[i ? 'lineTo' : 'moveTo'](Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r)); } g.closePath(); g.fill(); }
function dreieck(g, a, b, c, d, e, f, farbe) { g.fillStyle = farbe; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); g.fill(); }

/** Einer der zwei Vögel als kleines Zeichen (Leinwand 24 x 18): 0 Tārā, 1 Arun */
export function maleVogel(c, i) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); vogel(g, 12, 14, 1.15, i ? '#4a5fb8' : '#d8642c', i ? '#8ea4f5' : '#ffa552', i ? -1 : 1); }
