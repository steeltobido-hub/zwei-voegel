// Baukasten für Kapitel: alles in örtlichen Koordinaten eines Ursprungs, Kästen über Grenzen statt Mitte+Größe.
const rund = v => Math.round(v * 1000) / 1000;
export class Bau {
  constructor(o = [0, 0, 0], zone = null, ziel = { brushes: [], props: [], lights: [], puzzles: [], triggers: [], rast: [] }) { this.o = o; this.zone = zone; this.z = ziel; }
  in(zone, o = this.o) { return new Bau(o, zone, this.z); }
  p(x, y, z) { return [rund(this.o[0] + x), rund(this.o[1] + y), rund(this.o[2] + z)]; }
  // Bereich [x0,y0,z0,x1,y1,z1], Reihenfolge der Grenzen egal
  r(x0, x1, y0, y1, z0, z1) { const a = this.p(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)), b = this.p(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)); return [...a, ...b]; }
  push(d) { d.zone = this.zone; this.z.brushes.push(d); return d; }
  box(x0, x1, y0, y1, z0, z1, mat, opt) {
    return this.push({ shape: 'box', pos: this.p((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), size: [rund(Math.abs(x1 - x0)), rund(Math.abs(y1 - y0)), rund(Math.abs(z1 - z0))], mat, ...opt });
  }
  // Rampe von (z0, y0) nach (z1, y1), z1 < z0; steigend oder fallend
  rampe(x0, x1, z0, z1, y0, y1, mat, opt) {
    const lo = Math.min(y0, y1), hi = Math.max(y0, y1), d = { shape: 'wedge', pos: this.p((x0 + x1) / 2, (lo + hi) / 2, (z0 + z1) / 2), size: [Math.abs(x1 - x0), rund(hi - lo), rund(z0 - z1)], mat, ...opt };
    if (y1 < y0) d.rot = [0, Math.PI, 0];
    return this.push(d);
  }
  zyl(x, z, y0, y1, dm, mat, opt) { return this.push({ shape: 'cyl', pos: this.p(x, (y0 + y1) / 2, z), size: [dm, rund(y1 - y0), dm], mat, ...opt }); }
  // Kollider wie früher (unsichtbar), Aussehen p_saeule; ab 10 m zwei übereinander
  saeule(x, z, y0, h, dm = 1, mat = 'tempelstein') {
    const u = { visible: false }, n = h > 10 ? 2 : 1;
    this.box(x - dm * .8, x + dm * .8, y0, y0 + .4, z - dm * .8, z + dm * .8, mat, u); this.zyl(x, z, y0 + .4, y0 + h - .5, dm, mat, u);
    this.box(x - dm * .85, x + dm * .85, y0 + h - .5, y0 + h, z - dm * .85, z + dm * .85, mat, u);
    for (let i = 0; i < n; i++) this.prop('p_saeule', x, y0 + i * h / n, z, h / n);
  }
  // Felsbrocken: unsichtbarer Quader als Kollider, davor das Modell (Breite b)
  brocken(x0, x1, y0, y1, z0, z1, b, model = 'r_fels_gross', dreh = 0) { this.box(x0, x1, y0, y1, z0, z1, 'fels', { visible: false, rot: [0, dreh, 0] }); this.prop(model, (x0 + x1) / 2, y0, (z0 + z1) / 2, b, { rot: [0, dreh, 0] }); }
  // Wand quer zum Weg (Ebene z) mit Öffnung ox0..ox1 bis Höhe oh
  wandZ(x0, x1, y0, y1, z0, z1, ox0, ox1, oy, oh, mat) {
    this.box(x0, ox0, y0, y1, z0, z1, mat); this.box(ox1, x1, y0, y1, z0, z1, mat); this.box(ox0, ox1, oy + oh, y1, z0, z1, mat); if (oy > y0) this.box(ox0, ox1, y0, oy, z0, z1, mat);
  }
  // Wand längs (Ebene x) mit Öffnungen [[z0,z1],…] von vorn (großes z) nach hinten
  wandX(x0, x1, y0, y1, z0, z1, off, oh, mat) {
    let z = z0; for (const [a, b] of off) { if (a < z) this.box(x0, x1, y0, y1, z, a, mat); this.box(x0, x1, y0 + oh, y1, a, b, mat); z = b; }
    if (z > z1) this.box(x0, x1, y0, y1, z, z1, mat);
  }
  // Torbogen: zwei Pfeiler, Sturz, zwei schräge Ecken
  bogen(x, z, y0, w, h, t = 1, mat = 'relief') {
    this.box(x - w / 2 - .9, x - w / 2, y0, y0 + h, z - t / 2, z + t / 2, mat, { solid: false }); this.box(x + w / 2, x + w / 2 + .9, y0, y0 + h, z - t / 2, z + t / 2, mat, { solid: false });
    this.box(x - w / 2 - 1.2, x + w / 2 + 1.2, y0 + h, y0 + h + .8, z - t / 2 - .1, z + t / 2 + .1, mat, { solid: false });
    for (const s of [-1, 1]) this.box(x + s * (w / 2 - .35) - .8, x + s * (w / 2 - .35) + .8, y0 + h - .75, y0 + h - .35, z - t / 2 + .1, z + t / 2 - .1, mat, { solid: false, rot: [0, 0, -s * .8] });
  }
  // Raum/Gang: Boden, Decke, Wände. auf: offene Seiten aus 'n'(-z) 's'(+z) 'w'(-x) 'o'(+x)
  raum(x0, x1, z0, z1, y, h, auf, mat = 'fels', boden = 'boden') {
    this.box(x0, x1, y - 1, y, z0, z1, boden); this.box(x0 - 1, x1 + 1, y + h, y + h + 1, z0, z1, mat);
    if (!auf.includes('w')) this.box(x0 - 1, x0, y - 1, y + h, z0, z1, mat);
    if (!auf.includes('o')) this.box(x1, x1 + 1, y - 1, y + h, z0, z1, mat);
    if (!auf.includes('n')) this.box(x0 - 1, x1 + 1, y - 1, y + h, z1 - 1, z1, mat);
    if (!auf.includes('s')) this.box(x0 - 1, x1 + 1, y - 1, y + h, z0, z0 + 1, mat);
  }
  prop(model, x, y, z, size, opt) { this.z.props.push({ model, pos: this.p(x, y, z), size, zone: this.zone, ...opt }); }
  licht(x, y, z, color = 0xffa050, intensity = 6, distance = 10, opt) { this.z.lights.push({ pos: this.p(x, y, z), color, intensity, distance, zone: this.zone, ...opt }); }
  // Feuerschale = Wegweiser
  feuer(x, y, z, s = 1) {
    const u = { visible: false }; this.zyl(x, z, y + .14, y + .7 * s, .24 * s, 'relief', { sides: 6, ...u }); this.zyl(x, z, y + .7 * s, y + .95 * s, .8 * s, 'gold', { sides: 8, ...u }); this.prop('p_brazier', x, y, z, 1.25 * s);
    let f = this.z.puzzles.find(d => d.type === 'flammen' && d.zone === this.zone); if (!f) f = this.raetsel({ type: 'flammen', orte: [] });
    f.orte.push([...this.p(x, y + .9 * s, z), s]); this.licht(x, y + s + .5, z, 0xff9a48, 8, 12);
  }
  baum(x, y, z, h, drehung = 0, model = 'b_deodar') { this.prop(model, x, y, z, h, { rot: [0, drehung, 0] }); }
  // Aussehen eines Rätselkörpers: der Brush `id` bleibt unsichtbar der Kollider, die Requisite `id_v` folgt ihm (Puzzles.move/glow)
  bild(id, model, x, y, z, size, opt) { this.prop(model, x, y, z, size, { id: id + '_v', ...opt }); }
  raetsel(d) { d.zone = this.zone; this.z.puzzles.push(d); return d; }
  // Rastpunkt: wer den Bereich auf festem Boden berührt, kehrt nach einem Sturz hierher zurück
  rast(x, y, z, bereich, opt) { this.z.rast.push({ pos: this.p(x, y + .05, z), yaw: 0, region: bereich ? this.r(...bereich) : this.r(x - 3, x + 3, y - .4, y + 1.2, z - 3, z + 3), tiefe: 6, ...opt }); }
  trigger(d) { this.z.triggers.push(d); return d; }

  // ---- Rätselteile mit passendem Brush ----
  maya(id, group, x0, x1, y0, y1, z0, z1, opt = {}) {
    const { climb, ...rest } = opt, b = this.box(x0, x1, y0, y1, z0, z1, 'maya', { id, only: 0, hidden: true, tag: 'licht', ...(climb ? { climb: true } : {}) });
    return this.raetsel({ type: 'maya', id: id + '_l', group, brushes: [id], pos: b.pos, ...rest });
  }
  stein(id, group, x, z, top0, top1, dm = 2.4, opt = {}) {
    this.zyl(x, z, top0 - .5, top0, dm, 'relief', { id, moving: true, tag: 'klang', visible: false }); this.bild(id, 'p_resonanzstein', x, top0 - dm / 2, z, dm);
    return this.raetsel({ type: 'resonanz', id: id + '_k', group, brush: id, from: this.p(x, top0 - .25, z), to: this.p(x, top1 - .25, z), r: 4, passagier: true, ...opt });
  }
  kristall(id, group, x, y, z, opt = {}) {
    this.zyl(x, z, y - .55, y + .55, .8, 'kristall', { id, tag: 'licht', visible: false }); this.bild(id, 'r_kristall', x, y - .55, z, 1.2);
    return this.raetsel({ type: 'licht', id: id + '_l', group, brush: id, pos: this.p(x, y, z), ...opt });
  }
  // y: Mitte der Scheibe, boden: worauf der Fuß steht
  spiegel(id, group, x, y, z, dirs, opt = {}, boden = 0) {
    this.bild(id, 'p_spiegel', x, boden, z, rund((y - boden) / .59)); this.zyl(x, z, boden, y - .65, .5, 'gold', { visible: false });
    this.zyl(x, z, y - .6, y + .6, .9, 'kristall', { id, tag: 'drehspiegel', visible: false });
    return this.raetsel({ type: 'spiegel', id: id + '_s', group, brush: id, pos: this.p(x, y, z), dirs, ...opt });
  }
  platte(id, group, x, y, z, w, l, opt = {}) {
    this.box(x - w / 2, x + w / 2, y, y + .06, z - l / 2, z + l / 2, 'gold', { id });
    return this.raetsel({ type: 'platte', id: id + '_p', group, brush: id, pos: this.p(x, y, z), size: [w, l], ...opt });
  }
  tor(id, group, brushes, when, opt = {}) { return this.raetsel({ type: 'tor', id, group, brushes, when, latch: true, ...opt }); }
}
