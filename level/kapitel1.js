// Kapitel 1 – Himalaya: Die Höhle des Herzens. Grundrisse und Lösungen: docs/KAPITEL1.md
import { Bau } from './bau.js';
import dialoge, { hinweise, lehren } from './dialoge.js';

const W = new Bau();
const ZONEN = [];
// Zone: Bereich (Welt) und was von dort sichtbar ist
const zone = (id, region, sicht = []) => ZONEN.push({ id, region, sicht: [id, ...sicht] });

// ======================================================== 1 Schneepass
{
  const b = W.in('pass', [0, 0, 0]);
  zone('pass', b.r(-40, 40, -40, 60, 12, -50), ['pass2']); zone('pass2', b.r(-40, 40, -40, 60, -50, -100), ['pass']);
  b.box(-7, 7, -9, 0, 7, -14, 'schnee'); b.box(-9, 9, -9, 7, 7, 10, 'fels');                    // Ankunft
  b.box(-4, 4, -9, 0, -15.8, -22, 'schnee'); b.box(-4, 4, -10, -.3, -24.6, -36, 'schnee');       // 1,8 und 2,6 m Lücke
  b.box(-5, 5, -10, 1.5, -36, -46, 'schnee');                                                     // Kante 1,8 m
  // Bergflanke links, rechts offene Weite
  for (const [z0, z1, x, h] of [[7, -9, -8, 9], [-9, -24, -5.5, 6.5], [-24, -37, -6, 10], [-37, -47, -5, 13]]) b.box(x - 9, x, -12, h, z0, z1, 'fels');
  b.box(-19, -9, 4, 17, 4, -20, 'fels', { rot: [0, .2, 0] }); b.box(-20, -10, 6, 21, -22, -44, 'fels', { rot: [0, -.15, 0] });
  b.box(5.4, 6.6, -.4, 1.1, 3, -4, 'fels', { rot: [0, .15, 0] }); b.box(4, 5.2, -10, 1.6, -25, -31, 'fels');
  b.baum(-5.4, 0, 2.5, 7); b.baum(-5.2, 0, -9.5, 5.6, 1); b.baum(5.8, 0, -10.4, 4, 2); b.baum(5, 0, -5.6, 5.5, .4, 'b_tot'); b.brocken(4.4, 5.6, -.3, .7, -11.6, -12.8, 1.8, 'r_schneefels', .5);
  b.prop('p_fahnen', 0, 1.5, -40.6, 9.6); b.prop('r_schneefels', -3.2, -.35, -26.4, 1.5); b.prop('r_felswand', 7.6, -10, -34.6, 12, { rot: [0, -.5, 0] });
  b.feuer(-3, 0, -12.6); b.feuer(3.2, -.3, -34.6); b.feuer(-3.9, 1.5, -44.6);
  // Wand 3,2 m; der Tritt trägt nur einmal
  b.box(2.6, 3.8, 1.5, 3.1, -44.8, -46, 'fels', { id: 'p_tritt', moving: true });
  b.raetsel({ type: 'bruechig', id: 'pass_tritt', group: 'r_pass', brush: 'p_tritt', pos: b.p(3.2, 2.3, -45.4), delay: 1.6, back: 8, oben: b.r(-5, 5, 4.2, 9, -45.9, -96) });
  b.raetsel({ type: 'zone', id: 'pass_oben', group: 'r_pass', region: b.r(-5, 5, 4.2, 9, -46, -96) });
  b.raetsel({ type: 'gruppe', id: 'r_pass', solvedWhen: 'pass_oben' });

  const c = W.in('pass2', [0, 0, 0]);
  c.box(-5, 5, -10, 4.7, -46, -62, 'schnee'); c.box(-14, -5, -12, 15, -47, -58, 'fels'); c.box(-13, -6, -12, 11, -58, -63, 'fels', { rot: [0, .3, 0] });
  c.feuer(-3.8, 4.7, -60.8); c.feuer(3.8, 4.7, -60.8); c.brocken(2.8, 4.6, 4.5, 6, -49, -51, 2.5, 'r_fels_gross', .5); c.prop('p_fahnen', 0, 4.7, -61.2, 9.4);
  for (let i = 0; i < 8; i++) c.box(-1.8, 1.8, 4.2, 4.7, -62 - i * 2.5, -64.5 - i * 2.5, 'tempelstein', { id: 'p_br' + i, moving: true });
  c.box(-9, 9, -12, 4.7, -82, -92, 'tempelstein'); c.box(-9, 9, 4.7, 16, -90, -92, 'relief'); c.box(-6, 6, 16, 19, -90, -92, 'relief');
  c.prop('p_tor_voegel', 0, 4.7, -89.6, 9.2); c.box(-2, 2, 4.7, 10.1, -89.9, -90.1, 'gold');
  c.saeule(-6.5, -87.5, 4.7, 8, 1.1); c.saeule(6.5, -87.5, 4.7, 8, 1.1); c.prop('p_vogelstatue_isst', -4.8, 4.7, -84.8, 2.4); c.prop('p_vogelstatue', 4.8, 4.7, -84.8, 2.6, { rot: [0, Math.PI, 0] });
  c.box(-22, -9, -12, 24, -80, -96, 'fels'); c.box(9, 24, -12, 21, -82, -96, 'fels'); c.prop('r_felswand', 16, 0, -82, 15);

  b.rast(0, 0, 0, [-7, 7, -.4, 1.5, 7, -14]); b.rast(0, 0, -18.5, [-4, 4, -.4, 1.5, -15.8, -22]); b.rast(0, -.3, -28, [-4, 4, -.7, 1, -24.6, -36]);
  b.rast(0, 1.5, -39, [-5, 5, 1.1, 2.6, -36, -46]); b.rast(0, 4.7, -52, [-5, 5, 4.3, 6, -46, -62]);
  b.trigger({ id: 't_p1', region: b.r(-7, 7, -1, 4, 1, -8), do: [['say', 'pass_01', 'pass_02']] });
  b.trigger({ id: 't_p2', region: b.r(-5, 5, 4.2, 9, -46.2, -62), who: 0, do: [['say', 'pass_03']], unless: 'r_pass' }); b.trigger({ id: 't_p2b', region: b.r(-5, 5, 4.2, 9, -46.2, -62), who: 1, do: [['say', 'pass_08']], unless: 'r_pass' });
  b.trigger({ id: 't_p3', abschnitt: 'pass', nach: 'zug:0', do: [['say', 'pass_05']] }); b.trigger({ id: 't_p3b', abschnitt: 'pass', nach: 'zug:1', do: [['say', 'pass_09']] });
  b.trigger({ id: 't_p4', region: b.r(-5, 5, 4.2, 9, -56, -62), do: [['say', 'pass_06']] });
  b.trigger({ id: 't_sturz', region: b.r(-9, 9, 3, 12, -67, -92), who: 'both', do: [['szene', 'einsturz']] });
}

// ======================================================== 2 Tor der zwei Vögel
{
  const b = W.in('tor', [0, -6, -120]);
  zone('tor', b.r(-20, 20, -40, 40, 10, -58), ['gang_a']);
  b.box(-15, -12, -14, 13, 6, -58, 'eis'); b.box(12, 15, -14, 13, 6, -58, 'eis'); b.box(-12, 12, -14, 13, 4, 6, 'fels');
  b.box(-12, -4, -14, 0, 4, -14, 'schnee'); b.box(4, 12, -14, 0, 4, -16, 'schnee');
  b.box(-12, -4, -14, 0, -21, -34, 'schnee'); b.box(4, 12, -14, 3.4, -16, -34, 'fels');
  b.box(-11, 11, 9, 11, -3, -5.5, 'eis', { rot: [0, .1, .06] }); b.box(-12, 12, 10, 12, -24, -27, 'eis', { rot: [0, -.12, -.05] });
  for (const [x, z, h] of [[-1.6, -9, 5], [1.2, -19, 3], [-.6, -29, 7]]) b.box(x - .7, x + .7, -14, h, z - .7, z + .7, 'eis', { rot: [0, z, 0] });   // Eisnadeln in der Kluft
  // Sockel mit den Kräften
  for (const [x, m, id, s] of [[-8, 'p_damaru', 'x_trommel', .75], [8, 'p_lampe', 'x_lampe', 1]]) { b.zyl(x, -3, 0, .9, 1.1, 'relief'); b.prop(m, x, .9, -3, s, { id }); b.licht(x, 2.4, -3, x < 0 ? 0xff7a3c : 0x7fb8ff, 9, 9); }
  // A: jeder trägt den anderen einmal
  b.maya('t_br_a', 'r_tor_a', -9, -7, -.3, 0, -13.8, -21.2); b.stein('t_st_a', 'r_tor_a', 8, -14.6, .15, 3.4);
  b.raetsel({ type: 'zone', id: 'tor_a0', group: 'r_tor_a', who: 0, latch: true, region: b.r(-12, -4, -.4, 2, -21, -34) });
  b.raetsel({ type: 'zone', id: 'tor_a1', group: 'r_tor_a', who: 1, latch: true, region: b.r(4.6, 12, 3, 5, -16, -34) });
  b.raetsel({ type: 'gruppe', id: 'r_tor_a', solvedWhen: ['tor_a0', 'tor_a1'] });
  // B: Sichtmauer, beide tragen sich zugleich
  b.box(4, 4.6, -14, 6.9, -16, -37.5, 'relief', { tag: 'glatt' }); b.box(4, 4.6, -14, 11, -37.5, -42, 'relief');
  b.maya('t_br_b', 'r_tor_b', -6, -4, -.3, 0, -33.8, -42.2); b.stein('t_st_b', 'r_tor_b', 6, -35.3, 3.4, 8);
  b.box(-12, 12, -14, 0, -42, -58, 'tempelstein');
  b.box(4.6, 8, 0, 11, -42, -42.6, 'relief'); b.box(8, 12, 9.4, 11, -42, -42.6, 'relief'); b.box(8, 12, 3.4, 9.4, -42.1, -42.5, 'holz', { id: 't_gitter', moving: true });
  b.box(7, 12, 0, 3.4, -42.6, -46, 'tempelstein'); b.rampe(7, 12, -46, -52, 3.4, 0, 'tempelstein'); b.box(7, 12, 0, 3.4, -42, -42.6, 'tempelstein');
  b.box(8.2, 11.8, -8.5, -8, -33.9, -42.1, 'tempelstein', { id: 't_steg', moving: true });
  // Zaun vor der Insel: lässt sehen, aber niemanden von der Sichtmauer herüberspringen (sonst käme Arun ohne Tārā ans Ziel)
  b.box(-3, 4, 0, 11, -42, -42.3, 'holz', { tag: 'glatt', visible: false });
  for (let i = 0; i < 6; i++) b.box(-3 + i * 1.36, -2.8 + i * 1.36, 0, 9 + (i % 2) * .5, -42.05, -42.25, 'holz', { solid: false }); for (const y of [1, 4.6, 8.2]) b.box(-3, 4, y, y + .22, -42, -42.3, 'holz', { solid: false });
  b.platte('t_pl', 'r_tor_b', -5, 0, -45, 2.6, 2.6, { latch: true, who: 0 });
  b.tor('t_steg_t', 'r_tor_b', [{ id: 't_steg', to: b.p(10, 3.15, -38) }, { id: 't_gitter', to: b.p(10, 12.6, -42.3) }], 't_pl_p', { dauer: 2.5 });
  b.raetsel({ type: 'gruppe', id: 'r_tor_b', solvedWhen: 't_pl_p' });
  // C: zwei Platten, ein Tor
  b.platte('t_v0', 'r_tor_c', -4.5, 0, -53.5, 2.4, 2.4); b.platte('t_v1', 'r_tor_c', 4.5, 0, -53.5, 2.4, 2.4);
  b.wandZ(-12, 12, 0, 13, -56, -58, -2.5, 2.5, 0, 5, 'relief'); b.box(-2.5, 2.5, 0, 5, -56.6, -57.4, 'gold', { id: 't_tor', moving: true });
  b.tor('t_tor_t', 'r_tor_c', [{ id: 't_tor', to: b.p(0, 7.6, -57) }], ['t_v0_p', 't_v1_p'], { dauer: 2 });
  b.raetsel({ type: 'gruppe', id: 'r_tor_c', solvedWhen: 't_tor_t' });
  b.prop('p_statue_deva', -9, 0, -54.5, 3.5); b.prop('p_statue_deva', 9.5, 0, -54.5, 3.5); b.feuer(-5.8, 0, -55.2); b.feuer(5.8, 0, -55.2); b.prop('p_tor_voegel', 0, 0, -56, 11.4);
  b.prop('p_eiszapfen', -8, 6.2, -4, 3); b.prop('p_eiszapfen', 7, 5.7, -4.2, 3.4, { rot: [0, 2, 0] }); b.prop('p_eiszapfen', -7.5, 6.9, -25.5, 3.4); b.prop('p_relief', -8.2, 3, -55.95, 5.4); b.prop('p_relief', 8.4, 3, -55.95, 5.4); b.feuer(-10.8, 0, -32.5); b.feuer(10.8, 3.4, -32.5);

  b.rast(-8, 0, 0, [-12, -4, -.4, 1.5, 4, -14], { who: 0 }); b.rast(8, 0, 0, [4, 12, -.4, 1.5, 4, -13], { who: 1 });
  b.rast(-8, 0, -25, [-12, -4, -.4, 1.5, -21, -34], { who: 0 }); b.rast(9, 3.4, -20, [4.6, 12, 3, 4.6, -16, -34], { who: 1 });
  b.rast(-3, 0, -49, [-12, 6.9, -.4, 1.5, -42, -56]); b.rast(9.5, 3.4, -44.4, [7, 12, 3, 5, -42, -46]);
  b.trigger({ id: 't_t0', region: b.r(-12, 12, -1, 4, 4, -10), who: 'both', do: [['say', 'tor_01', 'tor_02']] });
  b.trigger({ id: 't_t1', region: b.r(-9.6, -6.4, -1, 3, -1.4, -4.6), who: 0, do: [['kraft', 0, 'x_trommel'], ['say', 'tor_12']] }); b.trigger({ id: 't_t1b', nach: 't_st_a_k:summt', do: [['say', 'tor_03']] });
  b.trigger({ id: 't_t2', region: b.r(6.4, 9.6, -1, 3, -1.4, -4.6), who: 1, do: [['kraft', 1, 'x_lampe']] }); b.trigger({ id: 't_t2b', when: 't_br_a_l', do: [['say', 'tor_04']] });
  b.trigger({ id: 't_t3', region: b.r(-9, -7, -.5, 2, -15.5, -20), who: 0, do: [['say', 'tor_05', 'tor_06']] });
  b.trigger({ id: 't_t4', nach: 'resonanz:eigen', do: [['say', 'tor_07']] });
  b.trigger({ id: 't_t5', region: b.r(4.6, 7.4, 6.5, 12, -34, -36.6), who: 1, do: [['say', 'tor_08']] }); b.trigger({ id: 't_t5b', when: ['t_br_b_l', '!t_pl_p'], do: [['say', 'tor_09', 'tor_10']] });
  b.trigger({ id: 't_t6', when: { any: ['t_v0_p', 't_v1_p'] }, do: [['say', 'tor_11']] });

  const g = W.in('gang_a', b.o);
  zone('gang_a', g.r(-14, 14, -6, 10, -58, -68), ['tor', 'schlucht']);
  g.raum(-2.5, 2.5, -58, -64, 0, 4.5, 'nso', 'fels'); g.raum(-2.5, 10.5, -64, -68, 0, 4.5, 'ns', 'fels'); g.box(2.5, 11.5, -1, 4.5, -63, -64, 'fels'); g.box(-3.5, 5.5, -1, 4.5, -67.95, -68.5, 'fels'); g.licht(4, 3.6, -66);
}

// ======================================================== 3 Gletscherschlucht
{
  const b = W.in('schlucht', [8, -6, -190]);
  zone('schlucht', b.r(-14, 14, -10, 45, 2, -20), ['gang_a', 'gang_b']);
  b.box(-8, 8, -1, 0, 0, -18, 'schnee'); b.wandZ(-10, 10, -1, 28, 2, 0, -2.5, 2.5, 0, 4.5, 'fels');
  b.box(-10, -8, -1, 28, 0, -20, 'eis'); b.box(8, 10, -1, 28, 0, -20, 'eis'); b.wandZ(-8, 8, -1, 28, -18, -20, 4, 7, 15, 3.6, 'fels');
  b.box(-8, 8, 24, 26, -2, -4, 'eis', { rot: [0, .15, .1] }); b.brocken(-7.8, -5, -.2, 2.6, -1, -3.4, 3.8, 'r_fels_gross', .4); b.brocken(5.4, 8, -.2, 3.4, -1.2, -3.8, 4.2, 'r_fels_gross', .3); b.prop('p_eiszapfen', -3, 19.8, -3, 4.6); b.prop('p_eiszapfen', 3.4, 20.6, -3, 3.8, { rot: [0, 1, 0] });
  // 1 zeigen
  b.box(-8, -3, 0, 5, -13, -18, 'fels'); b.box(3, 8, 0, 5, -13, -18, 'fels');
  b.maya('s_g1', 'r_schl_1', -6.5, -4.5, .3, 4.85, -12.8, -13, { climb: true }); b.stein('s_st1', 'r_schl_1', 5.5, -11.6, .15, 5);
  b.raetsel({ type: 'zone', id: 's_z1a', group: 'r_schl_1', who: 0, latch: true, region: b.r(-8, -3, 4.6, 6.5, -13, -18) });
  b.raetsel({ type: 'zone', id: 's_z1b', group: 'r_schl_1', who: 1, latch: true, region: b.r(3, 8, 4.6, 6.5, -13, -18) });
  b.raetsel({ type: 'gruppe', id: 'r_schl_1', solvedWhen: ['s_z1a', 's_z1b'] });
  // 2 üben: das Licht wandert; der Stein endet unter der Kante
  b.box(-8, -3, 5, 10, -15.6, -18, 'fels'); b.box(3, 8, 5, 10, -15.6, -18, 'fels');
  b.maya('s_g2a', 'r_schl_2', -7.6, -5.4, 5.2, 8.2, -15.4, -15.6, { climb: true }); b.maya('s_g2b', 'r_schl_2', -5.6, -3.4, 7, 9.85, -15.4, -15.6, { climb: true });
  b.stein('s_st2', 'r_schl_2', 5.5, -14.3, 5.15, 8.1, 2.2);
  b.raetsel({ type: 'zone', id: 's_z2a', group: 'r_schl_2', who: 0, latch: true, region: b.r(-8, -3, 9.6, 11.5, -15.6, -18) });
  b.raetsel({ type: 'zone', id: 's_z2b', group: 'r_schl_2', who: 1, latch: true, region: b.r(3, 8, 9.6, 11.5, -15.6, -18) });
  b.raetsel({ type: 'gruppe', id: 'r_schl_2', solvedWhen: ['s_z2a', 's_z2b'] });
  // 3 umdrehen: Eis vor dem Aussichtsplatz, Griffe um die Ecke
  b.box(-1, 3, 9, 10, -16, -18, 'tempelstein'); const eis = b.box(2.9, 3.3, 10, 14, -13, -18, 'eis', { id: 's_eis', moving: true });
  b.raetsel({ type: 'eis', id: 's_eis_e', group: 'r_schl_3', brush: 's_eis', pos: eis.pos, r: 2 });
  b.box(-8, -5.5, 10, 15, -15.6, -18, 'fels');
  b.maya('s_g3', 'r_schl_3', -5.5, -5.3, 10.2, 14.85, -16, -17.6, { climb: true, nah: 8.8 });
  b.raetsel({ type: 'zone', id: 's_z3', group: 'r_schl_3', who: 0, latch: true, region: b.r(-8, -5.5, 14.6, 16.5, -15.6, -18) });
  b.raetsel({ type: 'gruppe', id: 'r_schl_3', solvedWhen: 's_z3' });
  // 4 verbinden
  b.box(3, 8, 14, 15, -14, -18, 'tempelstein'); b.stein('s_st4', 'r_schl_4', 1, -14.7, 10, 15.1);
  b.maya('s_br4', 'r_schl_4', -5.6, 3.1, 14.7, 15, -16, -17.6);
  b.raetsel({ type: 'zone', id: 's_z4', group: 'r_schl_4', who: 'both', latch: true, region: b.r(3, 8, 14.6, 17, -14, -20) });
  b.raetsel({ type: 'gruppe', id: 'r_schl_4', solvedWhen: 's_z4' });
  b.prop('p_tor', 5.5, 15, -17.7, 6); b.feuer(3.6, 15, -16.2, .8); b.feuer(7.5, 5, -13.6, .8); b.feuer(-7.4, 5, -13.6, .8); b.feuer(-7.4, 0, -11.5); b.feuer(7.5, 10, -16, .8); b.licht(4, 6, -6, 0xa8ccff, 14, 18); b.licht(-2, 13, -8, 0xa8ccff, 16, 20); b.licht(1, 20, -10, 0xffd8a8, 14, 18);

  b.rast(0, 0, -3, [-8, 8, -.4, 1.5, 0, -13]);
  for (const [w, x, z, y, r] of [[0, -4, -14.2, 5, [-8, -3, 4.6, 6, -13, -18]], [1, 3.7, -14.2, 5, [3, 8, 4.6, 6, -13, -18]], [0, -4.3, -17, 10, [-8, -3, 9.6, 11, -15.6, -18]], [1, 6, -17, 10, [3.4, 8, 9.6, 11, -15.6, -18]],
    [0, -6.7, -17, 15, [-8, -5.5, 14.6, 16, -15.6, -18]], [1, 1, -17, 10, [-1, 2.8, 9.6, 11, -16, -18]], [null, 5.5, -16.5, 15, [3, 8, 14.6, 16, -14, -20]]]) b.rast(x, y, z, r, { who: w, tiefe: 3.6 });
  b.trigger({ id: 't_s0', region: b.r(-8, 8, -1, 4, 0, -10), who: 'both', do: [['say', 'schl_01', 'schl_02']] });
  b.trigger({ id: 't_s1', when: 's_g2b_l', do: [['say', 'schl_03']] });
  b.trigger({ id: 't_s2', region: b.r(3, 8, 9.6, 12, -15.6, -18), who: 1, unless: 's_eis_e', do: [['say', 'schl_04']] });
  b.trigger({ id: 't_s3', region: b.r(-1, 2.8, 9.6, 12, -16, -18), who: 1, unless: 's_z3', do: [['say', 'schl_06']] });
  b.trigger({ id: 't_s4', when: 'r_schl_4', do: [['say', 'schl_07', 'schl_08']] });

  const g = W.in('gang_b', b.o);
  zone('gang_b', g.r(1, 22, 12, 22, -20, -31), ['schlucht', 'halle']);
  g.raum(4, 7, -20, -25, 15, 4.5, 'ns', 'fels', 'tempelstein'); g.raum(4, 16, -25, -29, 15, 4.5, 'ns', 'relief', 'tempelstein'); g.box(7, 17, 14, 19.5, -24, -25, 'relief'); g.box(3, 10, 14, 19.5, -28.95, -29.5, 'relief'); g.licht(10, 18.4, -27);
}

// ======================================================== 4 Tempel der fünf Hüllen
{
  const b = W.in('halle', [21, 9, -221]);
  zone('halle', b.r(-17, 17, -8, 20, 2, -45.5), ['gang_b', 'anna', 'prana', 'manas', 'flucht1']);
  b.box(-16, 16, -7, 0, 0, -45.5, 'boden'); b.box(-18, 18, 14, 15, 2, -46, 'tempelstein');
  b.wandZ(-18, 18, -1, 14, 2, 0, -3, 3, 0, 4.5, 'tempelstein'); b.wandZ(-18, 18, -1, 14, -44, -45.5, -2.5, 2.5, 0, 5.5, 'tempelstein');
  b.wandX(-18, -16, 0, 14, 0, -44, [[-8, -14], [-31, -35]], 5, 'tempelstein'); b.wandX(16, 18, 0, 14, 0, -44, [[-9, -15]], 5, 'tempelstein');
  for (const z of [-4, -40]) for (const x of [-14, 14]) b.saeule(x, z, 0, 14, 1.4); for (const x of [-7, 7]) for (const z of [-5, -41]) b.saeule(x, z, 0, 14, 1.2, 'relief');
  b.prop('p_tor', 0, 0, -.6, 11.6); b.prop('p_relief', 0, 4.7, -.12, 4.2, { rot: [0, Math.PI, 0] }); b.prop('p_relief', 15.9, 6, -22, 5, { rot: [0, -Math.PI / 2, 0] }); b.prop('p_relief', -15.9, 1.6, -20, 5, { rot: [0, Math.PI / 2, 0] }); b.bogen(0, -43.6, 0, 5, 5.5, .8);
  b.feuer(-4.4, 0, -42.5); b.feuer(4.4, 0, -42.5); b.feuer(-15, 0, -16); b.feuer(15, 0, -7.4); b.feuer(-15, 0, -36.6); b.licht(0, 12, -22, 0xbfd8ff, 22, 30); b.licht(12, 10, -30, 0xffc890, 14, 20); b.licht(-11, 10, -26, 0xffc890, 14, 20); b.licht(0, 6, -14, 0xffd8a8, 14, 18); b.licht(-8, 5, -36, 0xffc890, 10, 14); b.licht(8, 5, -36, 0xffc890, 10, 14); b.licht(0, 6, -5, 0xffc890, 9, 14);
  // Tür der fünf Ringe
  b.box(-2.5, 2.5, 0, 5.5, -44.3, -45.2, 'gold', { id: 'd_tuer', moving: true });
  b.raetsel({ type: 'flag', id: 'w_vogel', group: 'r_tuer' }); b.tor('d_tuer_t', 'r_tuer', [{ id: 'd_tuer', to: b.p(0, 8.4, -44.75) }], 'w_vogel', { dauer: 3 });
  b.raetsel({ type: 'gruppe', id: 'r_tuer', solvedWhen: 'd_tuer_t' });
  b.raetsel({ type: 'ringe', pos: b.p(0, 9.6, -43.9), r: 2.6, of: ['r_anna', 'r_prana', 'r_manas', 'r_vij', 'w_vogel'], touch: { r_anna: 'a_platte_p' } });
  b.box(-3, 3, 6.8, 12.4, -43.95, -44, 'relief', { solid: false });

  // Vijñāna: die Mitte
  const drei = ['r_anna', 'r_prana', 'r_manas'];
  b.box(-3, 3, 0, 4.4, -19, -25, 'tempelstein'); b.box(-3.3, 3.3, 4.4, 5, -18.7, -25.3, 'tempelstein'); b.prop('b_lotus', 0, 5, -20.4, 1.6);
  b.zyl(0, -22, 7.2, 8.8, 1.5, 'gold', { id: 'v_gl', moving: true, visible: false }); b.bild('v_gl', 'p_glocke', 0, 7.1, -22, 1.8); b.box(-.08, .08, 8.8, 14, -21.92, -22.08, 'holz', { solid: false });
  b.raetsel({ type: 'glocke', id: 'v_glocke', group: 'r_vij', brush: 'v_gl', pos: b.p(0, 8, -22), reach: 4.2, when: drei });
  b.box(-13, -9, 0, 5, -20, -30, 'tempelstein'); b.rampe(-13, -9, -8, -20, -5.3, -.3, 'tempelstein', { id: 'v_treppe', moving: true });
  b.box(-13.2, -8.8, 0, .04, -7.8, -20, 'relief', { solid: false });
  b.box(10.5, 16, 0, 5, -17, -36, 'tempelstein'); b.box(10.5, 10.8, 5, 6.1, -17, -26.5, 'relief'); b.box(10.5, 10.8, 5, 6.1, -29.6, -36, 'relief');
  b.stein('v_st', 'r_vij', 9.2, -28, .15, 5);
  b.spiegel('v_m', 'r_vij', 15, 6.6, -22, [[0, 0, 1], [-1, 0, 1], [-21, -1.55, 0], [-1, 0, -1]], { ziel: 2, reach: 8.5, nah: 7 }, 5);
  b.maya('v_br', 'r_vij', -9.1, -3.2, 4.7, 5, -21, -23, { gold: true, r: 1.2, linger: 3 });
  b.box(-4.8, -3.2, 0, 1.6, -29.2, -30.8, 'relief', { id: 'v_w', moving: true }); b.box(-4.4, .4, 0, .04, -29.6, -30.4, 'gold', { solid: false }); b.box(-.4, .4, 0, .04, -30.4, -36, 'gold', { solid: false });
  b.raetsel({ type: 'gewicht', id: 'v_gew', group: 'r_vij', brush: 'v_w', stops: [b.p(-4, .8, -30), b.p(0, .8, -30), b.p(0, .8, -36)], links: [[0, 1], [1, 2]], ziel: 2, when: drei });
  b.platte('v_platte', 'r_vij', 0, 0, -36, 2.4, 2.4, { nur: 'gewicht' });
  b.tor('v_treppe_t', 'r_vij', [{ id: 'v_treppe', to: b.p(-11, 2.5, -14) }], [...drei, 'v_platte_p'], { dauer: 3, latch: false });
  b.raetsel({ type: 'gruppe', id: 'r_vij', solvedWhen: 'v_glocke' });
  b.rast(0, 0, -6, [-16, 16, -.4, 1.5, 0, -44], { tiefe: 9 }); b.rast(-11, 5, -25, [-13, -9, 4.6, 6.4, -20, -30], { who: 0 });
  b.trigger({ id: 't_h0', region: b.r(-15, 15, -1, 4, -1, -12), who: 'both', do: [['say', 'temp_01', 'temp_02', 'temp_03']] });
  b.trigger({ id: 't_h1', when: drei, do: [['say', 'vij_01']] }); b.trigger({ id: 't_h2', when: [...drei, 'v_br_l'], do: [['say', 'vij_03']] });
  b.trigger({ id: 't_h3', when: 'r_vij', do: [['say', 'vij_04', 'vij_05']] });
  b.trigger({ id: 't_h4', region: b.r(-5, 5, -.5, 3, -37.6, -44), who: 'both', needs: 'r_vij', do: [['weisheit', 'vogel', 'w_vogel']] });

  // Anna: Gewicht
  const a = W.in('anna', b.o); zone('anna', a.r(-38, -17, -14, 14, 0, -28.4), ['halle']);
  a.box(-36, -18, 9, 10, -2, -27, 'fels'); a.box(-38, -18, -12, 9, 0, -2, 'fels'); a.box(-38, -18, -12, 9, -27, -28.4, 'fels'); a.box(-38, -36, -12, 9, -2, -27, 'fels');
  a.box(-36, -18, -12, 0, -2, -10, 'boden'); a.box(-25, -18, -12, 0, -10, -27, 'boden'); a.box(-34, -31.5, -12, 0, -16.5, -19.5, 'tempelstein');
  a.box(-24.4, -23.6, 0, .04, -5, -18.4, 'gold', { solid: false }); a.box(-23.6, -19, 0, .04, -17.6, -18.4, 'gold', { solid: false });
  a.box(-24.8, -23.2, 0, 1.6, -5.2, -6.8, 'relief', { id: 'a_w', moving: true }); a.box(-25.2, -22.8, 0, .6, -8.8, -9.2, 'eis', { id: 'a_riegel', moving: true });
  a.zyl(-34, -4, 0, 1.6, 1, 'relief'); a.kristall('a_kr', 'r_anna', -34, 2.2, -4, { linger: 4 });
  a.tor('a_riegel_t', 'r_anna', [{ id: 'a_riegel', to: a.p(-24, -.4, -9) }], 'a_kr_l', { latch: false, dauer: .6 });
  a.raetsel({ type: 'gewicht', id: 'a_gew', group: 'r_anna', brush: 'a_w', stops: [a.p(-24, .8, -6), a.p(-24, .8, -12), a.p(-24, .8, -18), a.p(-19.7, .8, -18)], links: [[0, 1], [1, 2], [2, 3]], needs: { '0-1': 'a_riegel_t' }, ziel: 3 });
  a.platte('a_platte', 'r_anna', -19.7, 0, -18, 2.4, 2.4, { nur: 'gewicht' }); a.maya('a_br', 'r_anna', -33.8, -31.8, -.3, 0, -9.8, -16.7);
  a.raetsel({ type: 'gruppe', id: 'r_anna', solvedWhen: 'a_platte_p' });
  a.feuer(-19, 0, -25.5); a.licht(-28, 7, -10, 0xffc890, 16, 20); a.licht(-22, 6, -20, 0xffb070, 12, 14); a.rast(-22, 0, -4, [-36, -18, -.4, 1.5, -2, -27]);
  a.trigger({ id: 't_a0', region: a.r(-21, -18.4, -.5, 2, -16.7, -19.3), who: 'any', unless: 'r_anna', nach: 'a_platte_p:verlassen1', do: [['say', 'anna_01']] }); a.trigger({ id: 't_a0b', nach: 'a_platte_p:verlassen2', unless: 'r_anna', do: [['say', 'anna_02']] });
  a.trigger({ id: 't_a1', nach: 'a_gew:quer2', unless: 'r_anna', do: [['say', 'anna_03']] }); a.trigger({ id: 't_a2', when: 'r_anna', do: [['say', 'anna_04']] });

  // Prāṇa: Glocken
  const c = W.in('prana', b.o); zone('prana', c.r(17, 38, -2, 14, 0, -28), ['halle']);
  c.box(18, 36, -1, 0, -2, -26, 'boden'); c.box(16, 18, -1, 0, -9, -15, 'boden'); c.box(18, 38, 10, 11, 0, -28, 'fels'); c.box(18, 38, -1, 10, 0, -2, 'fels'); c.box(18, 38, -1, 10, -26, -28, 'fels'); c.box(36, 38, -1, 10, -2, -26, 'fels');
  const G = [['p_g1', 22, 3, -6], ['p_g2', 33, 3, -6], ['p_g3', 33, 3, -21], ['p_g4', 22, 5.4, -22]];
  for (const [id, x, y, z] of G) { c.zyl(x, z, y - .6, y + .6, 1, 'gold', { id, tag: 'licht', visible: false }); c.bild(id, 'p_glocke', x, y - .65, z, 1.35); c.box(x - .06, x + .06, y + .6, 10, z - .06, z + .06, 'holz', { solid: false }); }
  c.box(20.6, 23.4, 4, 4.2, -20.6, -23.4, 'holz'); for (const [x0, x1, z0, z1] of [[20.6, 23.4, -20.6, -20.8], [20.6, 23.4, -23.2, -23.4], [20.6, 20.8, -20.8, -23.2], [23.2, 23.4, -20.8, -23.2]]) c.box(x0, x1, 4.2, 5.7, z0, z1, 'holz');
  const pe = c.box(31.8, 34.2, 0, 4.8, -19.8, -22.2, 'eis', { id: 'p_eis', moving: true }); c.raetsel({ type: 'eis', id: 'p_eis_e', group: 'r_prana', brush: 'p_eis', pos: pe.pos });
  c.stein('p_st', 'r_prana', 27, -14, .15, 6.4);
  c.raetsel({ type: 'glocken', id: 'p_glocken', group: 'r_prana', reach: 6, wach: 5, order: ['p_g2', 'p_g4', 'p_g1', 'p_g3'], bells: G.map(([id, x, y, z]) => ({ brush: id, pos: c.p(x, y, z), ...(id === 'p_g3' ? { frei: 'p_eis_e' } : {}) })) });
  c.raetsel({ type: 'gruppe', id: 'r_prana', solvedWhen: 'p_glocken' });
  c.feuer(19.4, 0, -24.6); c.licht(28, 8, -14, 0xbfd8ff, 18, 22); c.rast(21, 0, -12, [16, 36, -.4, 1.5, -2, -26], { tiefe: 9 });
  c.trigger({ id: 't_c0', nach: 'p_glocken:stumm', unless: 'r_prana', do: [['say', 'prana_01']] }); c.trigger({ id: 't_c0b', nach: 'p_glocken:wach', unless: 'r_prana', do: [['say', 'prana_02']] }); c.trigger({ id: 't_c1', when: 'r_prana', do: [['say', 'prana_03']] });

  // Manas: Spiegel
  const m = W.in('manas', b.o); zone('manas', m.r(-40, -17, -14, 14, -28.4, -48), ['halle']);
  m.box(-38, -18, 9, 10, -28.4, -46, 'fels'); m.box(-40, -18, -12, 9, -46, -47.5, 'fels'); m.box(-40, -38, -12, 9, -28.4, -46, 'fels'); m.box(-18, -16, -1, 14, -45.5, -47.5, 'fels');
  m.box(-38, -18, -12, 9, -28.4, -28.9, 'fels'); m.box(-26, -18, -12, 0, -28.4, -46, 'boden'); m.box(-35, -31.6, -12, 0, -31.4, -34.6, 'tempelstein'); m.box(-36, -31, -12, 0, -40.4, -45.5, 'tempelstein');
  m.box(-35.6, -34.8, 0, 3.4, -40.4, -45.5, 'relief'); m.box(-32.2, -31.4, 0, 3.4, -40.4, -45.5, 'relief'); m.box(-35.6, -31.4, 3.4, 7, -41.1, -45.5, 'relief'); m.box(-34.8, -32.2, 0, 3.4, -44.6, -45.5, 'relief');
  m.box(-34.8, -32.2, 0, 3.4, -40.5, -41, 'relief', { id: 'm_platte', moving: true, tag: 'klang' });
  m.raetsel({ type: 'resonanz', id: 'm_platte_k', group: 'r_manas', brush: 'm_platte', from: m.p(-33.5, 1.7, -40.75), to: m.p(-33.5, 5.1, -40.75), r: 3, up: 2.2, leer: 1 });
  const q = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  m.spiegel('m_1', 'r_manas', -21, 1.5, -33, q, { ziel: 3, start: 0, nah: 4.5, nach: 8 }); m.spiegel('m_2', 'r_manas', -33.5, 1.5, -33, q, { ziel: 2, start: 1 });
  m.zyl(-33.5, -43.4, 0, .95, .7, 'relief', { solid: false, sides: 8 }); m.kristall('m_kr', 'r_manas', -33.5, 1.5, -43.4, { gold: true, need: .8, latch: true }); m.maya('m_br', 'r_manas', -31.7, -25.9, -.3, 0, -32.1, -33.9);
  // Aruns Lauf: Der Spiegel glüht 8 s nach, der Kristall auf dem Sockel hinten senkt den Riegel im Strahl. Beide antworten nur aus der Nähe.
  m.zyl(-24.6, -44.4, 0, 1.6, 1, 'relief'); m.kristall('m_auge', 'r_manas', -24.6, 2.2, -44.4, { need: .4, linger: 4, nah: 4.5 }); m.box(-23.6, -23.2, 0, 2.8, -33.9, -32.1, 'eis', { id: 'm_riegel', moving: true });
  m.tor('m_riegel_t', 'r_manas', [{ id: 'm_riegel', to: m.p(-23.4, -1.45, -33) }], 'm_auge_l', { latch: false, dauer: .6 });
  m.raetsel({ type: 'gruppe', id: 'r_manas', solvedWhen: 'm_kr_l' });
  m.feuer(-19.2, 0, -44.6); m.licht(-26, 7, -38, 0xffc890, 16, 22); m.licht(-33, 6, -34, 0xbfd8ff, 10, 14); m.rast(-20, 0, -37, [-26, -18, -.4, 1.5, -28.4, -46]);
  m.trigger({ id: 't_m0', nach: 'm_kr_l:kalt', unless: 'r_manas', do: [['say', 'manas_01']] }); m.trigger({ id: 't_m0b', nach: 'm_1_s:dreh', unless: 'r_manas', do: [['say', 'manas_02']] }); m.trigger({ id: 't_m1', when: ['m_1_s', 'm_2_s'], unless: 'r_manas', do: [['say', 'manas_03']] });
}

// ======================================================== 5 Flucht
{
  const o = [21, 9, -266.5], b1 = W.in('flucht1', o), b2 = W.in('flucht2', o), b3 = W.in('flucht3', o);
  zone('flucht1', b1.r(-6, 6, -12, 14, 0, -60), ['halle', 'flucht2']); zone('flucht2', b1.r(-6, 6, -20, 14, -60, -102), ['flucht1', 'flucht3']); zone('flucht3', b1.r(-14, 6, -26, 4, -102, -150), ['flucht2', 'herz']);
  // [Teil, z0, z1, y0, y1]
  let vor = 0; // Deckenhöhe des vorigen Teils: schließt die Stufe in der Decke
  for (const [b, z0, z1, y0, y1, loch] of [[b1, 0, -14, 0, 0], [b1, -14, -44, 0, -6], [b1, -44, -60, -6, -6], [b2, -60, -84, -6, -10], [b2, -84, -92, -10, -10], [b2, -92, -99, -10, -10, 1], [b2, -99, -102, -10, -10],
    [b3, -102, -123, -10, -15], [b3, -123, -127, -15, -15], [b3, -127, -129.2, -15, -15, 1], [b3, -129.2, -138.6, -15, -15]]) {
    if (!loch) { b.box(-3.2, 3.2, y1 - 8, y1, z0, z1, 'boden'); if (y1 < y0) b.rampe(-3.2, 3.2, z0, z1, y0, y1, 'boden'); }
    b.box(-4.2, -3.2, y1 - 8, y0 + 7, z0, z1, 'tempelstein'); b.box(3.2, 4.2, y1 - 8, y0 + 7, z0, z1, 'tempelstein'); b.box(-4.2, 4.2, y0 + 7, Math.max(vor, y0) + 8, z0, z1, 'tempelstein'); vor = y0;
    b.licht(0, y0 + 5.5, z0 - 2, 0xff9a48, 7, 13);
  }
  b1.box(-3.2, .2, -3.2, -1.7, -25.5, -26.5, 'relief'); b1.box(-.2, 3.2, -5.2, -3.7, -35.5, -36.5, 'relief'); b2.box(-3.2, 0, -8.9, -7.4, -71.5, -72.5, 'relief'); b3.box(0, 3.2, -13.1, -11.9, -112, -113, 'relief');
  const e = b1.box(-3.2, 3.2, -6, 1, -51.6, -52.4, 'eis', { id: 'f_eis', moving: true }); b1.raetsel({ type: 'eis', id: 'f_eis_e', group: 'r_flucht', brush: 'f_eis', pos: e.pos, r: 2 });
  b2.maya('f_br', 'r_flucht', -2.9, -1.1, -10.3, -10, -91.8, -99.2, { linger: 4 }); b2.stein('f_st', 'r_flucht', 1.6, -95.5, -14, -10, 2.4, { up: 2.6, linger: 1.2, passagier: false });
  b3.box(-3.2, 3.2, -15, -8, -138, -138.6, 'relief', { id: 'f_platte', moving: true, tag: 'klang' });
  b3.raetsel({ type: 'resonanz', id: 'f_platte_k', group: 'r_flucht', brush: 'f_platte', from: b3.p(0, -11.5, -138.3), to: b3.p(0, -8.1, -138.3), r: 5, up: 2.6, leer: .8, linger: 1.6 });
  // Kugel ohne Kollider, der Director prüft den Abstand
  const R = 2.9; b1.zyl(0, 6, 0, 2 * R, 2 * R, 'fels', { id: 'f_kugel', moving: true, solid: false, visible: false }); b1.bild('f_kugel', 'p_kugel', 0, .15, 6, 2 * R, { visible: false });
  b1.raetsel({ type: 'kugel', id: 'kugel', group: 'r_flucht', brush: 'f_kugel', r: R, path: [[2.9, 6], [2.9, -14], [-3.1, -44], [-3.1, -60], [-7.1, -84], [-7.1, -102], [-12.1, -123], [-12.1, -135]].map(([y, z]) => b1.p(0, y, z)) });
  b3.raetsel({ type: 'zone', id: 'f_durch', group: 'r_flucht', who: 'both', latch: true, region: b3.r(-14, 6, -16, -8, -139.2, -156) }); b3.raetsel({ type: 'gruppe', id: 'r_flucht', solvedWhen: 'f_durch' });
  b1.rast(0, 0, -6, [-3.2, 3.2, -.4, 1.5, 0, -14], { flucht: 0, tiefe: 9 }); b1.rast(0, -6, -57, [-3.2, 3.2, -6.4, -4.5, -53.5, -60], { flucht: 1, tiefe: 9 }); b2.rast(0, -10, -88, [-3.2, 3.2, -10.4, -8.5, -84, -92], { tiefe: 9 }); b2.rast(0, -10, -100.4, [-3.2, 3.2, -10.4, -8.5, -99, -102], { flucht: 2, tiefe: 9 }); b3.rast(0, -15, -131, [-3.2, 3.2, -15.4, -13.5, -129.2, -138]);
  b1.trigger({ id: 't_f0', region: b1.r(-3.2, 3.2, -1, 4, -1, -14), who: 'both', do: [['say', 'flucht_01'], ['kugel']] });
  b1.trigger({ id: 't_f1', region: b1.r(-3.2, 3.2, -8, 3, -20, -34), who: 'any', do: [['say', 'flucht_02', 'flucht_03']] }); b1.trigger({ id: 't_f2', region: b1.r(-3.2, 3.2, -8, 1, -40, -51), who: 'any', unless: 'f_eis_e', do: [['ruf', 'flucht_04']] });
  b2.trigger({ id: 't_f3', region: b2.r(-3.2, 3.2, -11, -4, -82, -92), who: 'both', do: [['ruf', 'flucht_05']] }); b3.trigger({ id: 't_f4', region: b3.r(-3.2, 3.2, -16, -9, -129.2, -138), who: 'any', do: [['ruf', 'flucht_06']] });
  b3.trigger({ id: 't_f5', when: 'r_flucht', do: [['szene', 'verkeilt'], ['say', 'flucht_07']] });
  // Stiller Knick zur Höhle
  b3.raum(-3.2, 3.2, -138.6, -142, -15, 5, 'ns', 'fels'); b3.raum(-12, 3.2, -142, -146, -15, 5, 'ns', 'fels'); b3.box(-13, -3.2, -16, -10, -141, -142, 'fels'); b3.box(-7, 4.2, -16, -10, -146, -147, 'fels'); b3.box(-13, -12, -16, -10, -146, -147, 'fels');
  b3.raum(-12, -7, -146, -151, -15, 5, 'ns', 'fels'); b3.licht(-4, -11, -144, 0x7fb8ff, 4, 9);
}

// ======================================================== 6 Höhle des Herzens
const HERZ = [11.5, -6, -417.5];
{
  const b = W.in('herz', HERZ); zone('herz', b.r(-60, 60, -30, 40, 1, -80), ['flucht3']);
  b.box(-2.5, 2.5, -1, 0, 0, -4, 'fels'); b.zyl(0, -16, -1, 0, 27, 'fels'); b.zyl(0, -16, 0, .3, 5, 'relief');
  const wand = [];
  for (let i = 0; i < 12; i++) {
    const w = Math.PI / 6 * i, x = Math.sin(w) * 13.6, z = -16 + Math.cos(w) * 13.6, id = 'h_w' + i;
    if (i === 0) { for (const s of [-1, 1]) { const d = b.box(s * 2.3, s * 4.2, -1, 9, z - .6, z + .6, 'fels', { id: id + (s < 0 ? 'a' : 'b'), moving: true }); wand.push({ id: d.id, to: b.p(s * 30, -14, z + 16) }); }
      const d = b.box(-2.3, 2.3, 4.6, 9, z - .6, z + .6, 'fels', { id: 'h_w0c', moving: true }); wand.push({ id: d.id, to: b.p(0, -20, z + 20) }); continue; }
    b.push({ id, shape: 'box', pos: b.p(x, 4, z), size: [7.6, 10, 1.2], rot: [0, w, 0], mat: 'fels', moving: true }); wand.push({ id, to: b.p(Math.sin(w) * 46, -16, -16 + Math.cos(w) * 46) });
  }
  b.zyl(0, -16, 9, 10, 28, 'fels', { id: 'h_dach', moving: true }); wand.push({ id: 'h_dach', to: b.p(0, 60, -16) });
  b.prop('b_lotus', 0, .3, -16, 3); b.zyl(0, -16, .3, 1.45, .5, 'relief', { solid: false, sides: 8 }); for (const w of [.9, 2.2, 4.1, 5.4]) b.prop('p_diya', Math.sin(w) * 11.6, 0, -16 + Math.cos(w) * 11.6, 2.4); b.prop('p_portal', 0, 0, -26, 5.7, { id: 'h_portal', visible: false }); b.kristall('h_kr', 'r_herz', 0, 2, -16, { need: .4, linger: .8 }); b.zyl(0, -11.6, 0, .9, 1.3, 'gold', { id: 'h_sch', visible: false }); b.bild('h_sch', 'p_glocke', 0, .95, -11.6, 1.3, { rot: [Math.PI, 0, 0] }); b.zyl(0, -11.6, .74, .78, .8, 'gold', { solid: false }); b.prop('p_kalasha', 1.7, .3, -17.2, .8);
  b.raetsel({ type: 'schale', id: 'h_schale', group: 'r_herz', brush: 'h_sch', pos: b.p(0, 1, -11.6), reach: 8, need: .4 });
  b.raetsel({ type: 'logik', id: 'h_eins', group: 'r_herz', when: ['h_kr_l', 'h_schale'], hold: 3, latch: true }); b.tor('h_weit', 'r_herz', wand, 'h_eins', { dauer: 9 });
  b.raetsel({ type: 'gruppe', id: 'r_herz', solvedWhen: 'h_eins' }); b.raetsel({ type: 'flag', id: 'w_herz', group: 'r_portal' }); b.raetsel({ type: 'gruppe', id: 'r_portal', solvedWhen: 'w_herz' });
  b.licht(0, 2.4, -16, 0xffc890, 7, 15); b.rast(0, 0, -6, [-14, 14, -.4, 1.5, 0, -30]);
  b.trigger({ id: 't_z0', region: b.r(-14, 14, -1, 3, -3, -30), who: 'both', still: 4, unless: 'r_herz', do: [['say', 'herz_01', 'herz_02', 'herz_03']] });
  b.trigger({ id: 't_z1', when: 'r_herz', do: [['szene', 'weite']] }); b.trigger({ id: 't_z1b', when: 'r_herz', unless: 'w_herz', still: 4, do: [['say', 'herz_05', 'herz_06']] });
  b.trigger({ id: 't_z2', region: b.r(-5, 5, -1, 3, -11, -21), who: 'both', needs: 'h_weit', do: [['weisheit', 'herz', 'w_herz']] }); b.trigger({ id: 't_z2b', when: 'w_herz', do: [['szene', 'portal']] });
  b.trigger({ id: 't_z3', region: b.r(-3, 3, -1, 4, -23.6, -28), who: 'both', needs: 'w_herz', do: [['szene', 'ende']] });
}

// ======================================================== Ausblick: Dschungel (nur Kulisse)
{
  const b = W.in('dschungel', [0, -40, -900]); zone('dschungel', b.r(-150, 150, -20, 80, 120, -150));
  const g = (x0, x1, y0, y1, z0, z1, tint = 0x5f8f4a, rot) => b.box(x0, x1, y0, y1, z0, z1, 'boden', { solid: false, tint, ...(rot ? { rot } : {}) });
  g(-140, 140, -2, 0, 80, -140); for (const [x, z, w, h, r] of [[-55, -30, 60, 9, .2], [62, -46, 66, 13, -.3], [-20, -110, 90, 18, .1], [70, -118, 70, 24, .3], [-95, -90, 60, 20, -.2]]) g(x - w / 2, x + w / 2, 0, h, z + 16, z - 16, 0x4f8040, [0, r, 0]);
  b.box(-7, 5, 0, .1, 80, -60, 'wasser', { solid: false, rot: [0, .14, 0] });
  for (let i = 0; i < 7; i++) b.box(18 - i * -1.8, 44 - i * 1.8, i * 2.6, i * 2.6 + 2.6, -34 - i * 1.8, -60 + i * 1.8, 'tempelstein', { solid: false }); b.prop('p_mandapa', 31, 18.2, -47, 9);
  for (const s of [0, 1, 2, 3, 4, 5, 6]) b.box(28.5, 33.5, s * 2.6, s * 2.6 + 1.3, -33 - s * 1.8, -34.2 - s * 1.8, 'relief', { solid: false });
  for (let i = 0; i < 46; i++) { const x = ((i * 47) % 150) - 75, z = 40 - ((i * 29) % 130); if (Math.abs(x) > 9 && !(x > 12 && x < 50 && z < -26 && z > -68)) b.baum(x, 0, z, 8 + (i % 5) * 1.8, i, 'b_weltenbaum'); }
}

const o5 = z => -266.5 + z;
const s = (id, name, sub, spawn, extra) => ({ id, name, sub, spawn, ...extra });
const T = (o, x, y, z) => [o[0] + x, o[1] + y + .05, o[2] + z, 0];
const sicht = ids => [...new Set(ids.flatMap(i => ZONEN.find(z => z.id === i).sicht))];

export default {
  id: 'kapitel1', name: 'Himalaya – Die Höhle des Herzens',
  sky: { name: 'himalaya', min: 0x50545f, sun: [-.35, .3, -.8], sunColor: 0xffd2a0, sunIntensity: 3.6, top: 0x3a6cae, horizon: 0xf6cfa6, ground: 0x8c98aa, fog: 0xc6d2e4, fogNear: 30, fogFar: 160, fogDensity: .008, snow: .5 },
  brushes: W.z.brushes, props: W.z.props, lights: W.z.lights, puzzles: W.z.puzzles, triggers: W.z.triggers, rast: W.z.rast, zonen: ZONEN, dialoge, hinweise, lehren,
  sections: [
    s('pass', 'Schneepass', 'Wo der Weg aufhört, fängt der Gefährte an', [T([0, 0, 0], -1.3, 0, 3), T([0, 0, 0], 1.3, 0, 3)], { zones: sicht(['pass']), groups: ['r_pass'], music: 'pass', kraft: false }),
    s('tor', 'Tor der zwei Vögel', 'Was du trägst, trägt dich nicht', [T([0, -6, -120], -8, 0, 2), T([0, -6, -120], 8, 0, 2)], { zones: sicht(['tor']), groups: ['r_tor_a', 'r_tor_b', 'r_tor_c'], music: 'tor', kraft: false }),
    s('schlucht', 'Gletscherschlucht', 'Hand über Hand', [T([8, -6, -190], -1.5, 0, -2.5), T([8, -6, -190], 1.5, 0, -2.5)], { zones: sicht(['schlucht']), groups: ['r_schl_1', 'r_schl_2', 'r_schl_3', 'r_schl_4'], music: 'schlucht' }),
    s('tempel', 'Tempel der fünf Hüllen', 'Nach Taittirīya-Upaniṣad 2.1–2.5', [T([21, 9, -221], -1.5, 0, -3), T([21, 9, -221], 1.5, 0, -3)], { zones: sicht(['halle']), groups: ['r_anna', 'r_prana', 'r_manas', 'r_vij', 'r_tuer'], frei: ['r_anna', 'r_prana', 'r_manas'], music: 'tempel' }),
    s('flucht', 'Flucht', 'Lauft!', [T([21, 9, -266.5], -1.2, 0, -3), T([21, 9, -266.5], 1.2, 0, -3)], { zones: sicht(['flucht1']), groups: ['r_flucht'], music: 'flucht' }),
    s('herz', 'Höhle des Herzens', 'So weit wie draußen, so weit ist es drinnen', [T(HERZ, -1.2, 0, -4.2), T(HERZ, 1.2, 0, -4.2)], { zones: sicht(['herz']), groups: ['r_herz', 'r_portal'], music: 'herz', mood: { light: .42, fog: 0x141c30, fogNear: 14, fogFar: 60 } }),
  ],
  // Abschnittswechsel beim Hineinlaufen (beide)
  wechsel: [
    { nach: 'schlucht', region: [0, -7, -209, 16, 1, -190.5] }, { nach: 'tempel', region: [5, 8, -266, 37, 14, -221.5] },
    { nach: 'flucht', region: [17.8, 8, -281, 24.2, 13, -267.5] }, { nach: 'herz', region: [-3, -7, -448, 26, -1, -418.5] },
  ],
  flucht: { oben: o5(-80), eis: o5(-39), drueben: o5(-99), start: [o5(6), o5(-34), o5(-80)] }, // Weltwerte für z
  kulisse: { herz: HERZ, dschungel: [0, -40, -900] },
};
