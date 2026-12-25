// Testlevel: kleiner Spielplatz mit allem, was Spieler und Kräfte brauchen (?level=test).
// size ist immer die Hüllbox [x,y,z]; pos die Mitte. wedge = Rampe, die nach -z ansteigt (mit rot drehen). cyl steht entlang y.
// rot = [x,y,z] in Radiant (oder eine Zahl = nur um y). hidden = unsichtbar und ohne Kollision, bis handle.setEnabled(true).
// Laufrichtung ist -z. Abschnitte: start, sprung, kante, klettern, kraefte (?section=<id>).
export default {
  id: 'test', name: 'Übungsplatz',
  sky: { sun: [-0.55, 0.5, 0.45], sunColor: 0xffd9a8, sunIntensity: 1.25, ambient: 0.7, top: 0x2f62a8, horizon: 0xf3cfa8, ground: 0x8794a8, fog: 0xc9d3e2, fogNear: 20, fogFar: 130 },
  brushes: [
    // 1 Start: Schneefläche mit Rampe, Stufen, Kisten
    { shape: 'box', pos: [0, -1, 0], size: [18, 2, 20], mat: 'schnee' },
    { shape: 'box', pos: [-9.5, 1.5, 0], size: [1, 5, 20], mat: 'fels' },
    { shape: 'box', pos: [9.5, 1.5, 0], size: [1, 5, 20], mat: 'fels' },
    { shape: 'box', pos: [0, 1.5, 10.5], size: [20, 5, 1], mat: 'tempelstein' },
    { shape: 'wedge', pos: [-6, 0.75, 2], size: [3, 1.5, 4], mat: 'fels' },
    { shape: 'box', pos: [-6, 0.75, -1.5], size: [3, 1.5, 3], mat: 'tempelstein' },
    { shape: 'box', pos: [6, 0.15, 3], size: [3, 0.3, 1], mat: 'tempelstein' },
    { shape: 'box', pos: [6, 0.3, 2], size: [3, 0.6, 1], mat: 'tempelstein' },
    { shape: 'box', pos: [6, 0.45, 1], size: [3, 0.9, 1], mat: 'tempelstein' },
    { shape: 'cyl', pos: [6, 2, -4], size: [1.2, 4, 1.2], mat: 'relief' },
    { shape: 'box', pos: [0, 0.5, -4], size: [1, 1, 1], mat: 'holz' },
    // 2 Sprung: Lücke 3 m, danach 3,6 m
    { shape: 'box', pos: [0, -1, -17], size: [10, 2, 8], mat: 'tempelstein' },
    { shape: 'box', pos: [0, -1, -27.6], size: [10, 2, 6], mat: 'eis' },
    // 3 Kante: 2,2 m hoch (allein erreichbar), rechts 3,2 m (nur mit Hilfe von oben)
    { shape: 'box', pos: [-2.5, 0.1, -34.6], size: [5, 4.2, 8], mat: 'fels' },
    { shape: 'box', pos: [2.5, 0.6, -34.6], size: [5, 5.2, 8], mat: 'relief' },
    // 4 Klettern: Griffwand 6 m ab der Terrasse (2,2 m)
    { shape: 'box', pos: [0, 0.6, -42.6], size: [10, 5.2, 8], mat: 'boden' },
    { id: 'wand', shape: 'box', pos: [0, 5.7, -48.6], size: [10, 7, 4], mat: 'fels' },
    { id: 'griffe', shape: 'box', pos: [-2, 6.1, -46.5], size: [2.4, 5.9, 0.2], mat: 'holz', climb: true },
    // Versteckte Griffe: erst im Licht da, nur für Tārā
    { id: 'griffe_licht', shape: 'box', pos: [2, 6.1, -46.5], size: [2.4, 5.9, 0.2], mat: 'maya', climb: true, only: 0, hidden: true, tag: 'licht' },
    // 5 Kräfte: Abgrund mit Lichtbrücke (nur Tārā) und Resonanzstein (hebt Arun)
    { shape: 'box', pos: [0, 8.2, -54.6], size: [14, 2, 8], mat: 'boden' },
    { id: 'bruecke', shape: 'box', pos: [-3.5, 9.05, -62.6], size: [2, 0.3, 8], mat: 'maya', only: 0, hidden: true, tag: 'licht' },
    { id: 'resonanz', shape: 'cyl', pos: [3.5, 6.2, -60.6], size: [2.6, 1, 2.6], mat: 'relief', moving: true, tag: 'klang' },
    { shape: 'box', pos: [0, 8.2, -70.6], size: [14, 2, 8], mat: 'tempelstein' },
    { id: 'spiegel', shape: 'cyl', pos: [0, 10.2, -69], size: [0.8, 2, 0.8], mat: 'kristall', moving: true, tag: 'licht' },
    { id: 'aufzug', shape: 'box', pos: [5, 9, -73.2], size: [2, 0.4, 2], mat: 'gold', moving: true },
  ],
  props: [
    { model: 'p_diya', pos: [2, 0, -6], size: 0.5 },
    { model: 'p_saeule', pos: [-4, 0, -16], size: 4, solid: 'box' },
    { model: 'p_saeule', pos: [4, 0, -16], size: 4, solid: 'box' },
    { model: 'r_fels_gross', pos: [-7.2, 0, 6], size: 3, solid: 'hull' },
    { model: 'b_deodar', pos: [7.2, 0, 7], size: 6 },
    { model: 'p_statue_deva', pos: [0, 9.2, -73.4], size: 3, solid: 'box' },
  ],
  lights: [{ pos: [2, 0.8, -6], color: 0xffa050, intensity: 1.6, distance: 8, flicker: true }],
  sections: [
    { id: 'start', spawn: [[-1.5, 0.05, 6, 0], [1.5, 0.05, 6, 0]] },
    { id: 'sprung', spawn: [[-1, 0.05, -8, 0], [1, 0.05, -8, 0]] },
    { id: 'kante', spawn: [[-1.5, 0.05, -27, 0], [1.5, 0.05, -27, 0]] },
    { id: 'klettern', spawn: [[-2, 3.25, -42, 0], [2, 3.25, -42, 0]] },
    { id: 'kraefte', spawn: [[-3.5, 9.25, -54, 0], [3.5, 9.25, -54, 0]] },
  ],
  puzzles: [], triggers: [],
};
