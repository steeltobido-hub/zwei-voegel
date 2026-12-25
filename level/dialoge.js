// Zeilen von Tārā und Arun. WEISHEIT vertont sie nach id; Dauer im Spiel richtet sich nach Textlänge oder Ton.
const z = (id, who, text) => ({ id, who, text });
export default [
  // 1 Schneepass
  z('pass_01', 'tara', 'Drei Tage bergauf, wegen eines Baums, der seine Blätter verliert.'),
  z('pass_02', 'arun', 'Da drüben fängt die Spur an. Hinter einer sehr alten Brücke.'),
  z('pass_03', 'tara', 'Hoch komme ich. Aber der Tritt hält nur einmal.'),
  z('pass_05', 'arun', 'Danke. Beim nächsten Berg ziehe ich.'),
  z('pass_06', 'tara', 'Zwei Vögel über dem Tor. Einer isst, einer schaut zu.'),
  z('pass_07', 'arun', 'Hat die Brücke gerade geseufzt?'),
  z('pass_08', 'arun', 'Ich bin oben. Der Tritt leider nicht mehr.'),
  z('pass_09', 'tara', 'Danke. Am nächsten Berg ziehe ich dich.'),
  // 2 Tor
  z('tor_01', 'tara', 'Arun? Alles noch dran?'),
  z('tor_02', 'arun', 'Alles dran. Ich bin drüben. Weich gefallen, hart gelandet.'),
  z('tor_03', 'tara', 'Eine Trommel. Der Stein summt mit, wenn ich sie halte.'),
  z('tor_04', 'arun', 'Eine Lampe. Bei dir drüben glitzert etwas, wenn ich leuchte.'),
  z('tor_05', 'tara', 'Ich stehe auf deinem Licht. Bitte jetzt nicht niesen.'),
  z('tor_06', 'arun', 'Mich trägt es nicht. Nur dich.'),
  z('tor_07', 'tara', 'Dich trägt mein Stein, mich lässt er fallen. Unverschämt.'),
  z('tor_08', 'arun', 'Von hier oben sehe ich die ganze Brücke. Spiel weiter!'),
  z('tor_09', 'tara', 'Moment. Du hältst mich, und ich halte dich?'),
  z('tor_10', 'arun', 'Genau. Nicht drüber nachdenken, laufen.'),
  z('tor_11', 'tara', 'Zwei Platten, zwei Vögel. Such dir einen aus.'),
  z('tor_12', 'tara', 'Nur geliehen. Versprochen.'),
  // 3 Schlucht
  z('schl_01', 'arun', 'Das ist hoch.'),
  z('schl_02', 'tara', 'Das ist nur viele Male ein bisschen hoch.'),
  z('schl_03', 'tara', 'Wandere mit dem Licht, dann wandere ich mit den Händen.'),
  z('schl_04', 'arun', 'Hier ist alles Eis. Ich komme nicht an den Platz mit der Aussicht.'),
  z('schl_05', 'tara', 'Geh einen Schritt zurück. Jetzt wird es laut.'),
  z('schl_06', 'arun', 'Jetzt sehe ich deine Wand. Die ist schlimmer als meine.'),
  z('schl_07', 'tara', 'Oben! Sag etwas Feierliches.'),
  z('schl_08', 'arun', 'Meine Knie zittern.'),
  // 4 Tempel
  z('temp_01', 'arun', 'Fünf Ringe über der Tür. Und drei offene Räume.'),
  z('temp_02', 'tara', 'Fünf, eine in der anderen: Körper, Atem, Geist, Verstehen, Freude. Später sagte man Hüllen.'),
  z('temp_03', 'arun', 'Fangen wir mit etwas Leichtem an. Zum Beispiel mit dem schweren Stein.'),
  z('anna_01', 'tara', 'Wenn ich draufstehe, glimmt der Ring. Gehe ich weg, ist er aus.'),
  z('anna_02', 'arun', 'Ich könnte stehen bleiben. So drei, vier Jahre.'),
  z('anna_03', 'tara', 'Um ihn nach da zu schieben, müsste ich dort drüben stehen.'),
  z('anna_04', 'arun', 'Der Körper wäre erledigt. Meiner auch bald.'),
  z('prana_01', 'tara', 'Die Glocken schlafen. Ich klopfe, und keine antwortet.'),
  z('prana_02', 'arun', 'Im Licht wachen sie auf. Und sie haben Punkte.'),
  z('prana_03', 'tara', 'Du hast die ganze Zeit die Luft angehalten, oder?'),
  z('manas_01', 'arun', 'Der goldene Kristall mag mein Licht nicht. Zu direkt vielleicht.'),
  z('manas_02', 'tara', 'Ich kann die Spiegel drehen. Sehen, wohin, musst du.'),
  z('manas_03', 'arun', 'So sieht es nachts um drei in meinem Kopf aus.'),
  z('vij_01', 'tara', 'Drei Ringe. Hörst du? Die Mitte ist aufgewacht.'),
  z('vij_03', 'tara', 'Halt das Licht. Ich gehe den goldenen Weg.'),
  z('vij_04', 'arun', 'Vier. Beim fünften sehe ich kein Rätsel.'),
  z('vij_05', 'tara', 'Dann stehen wir eben ratlos davor. Aber zusammen.'),
  // 5 Flucht
  z('flucht_01', 'arun', 'Die Tür war der Schlussstein, oder? Sag, dass sie das nicht war.'),
  z('flucht_02', 'tara', 'Schau nicht nach hinten.'),
  z('flucht_03', 'arun', 'Ich habe nach hinten geschaut!'),
  z('flucht_04', 'arun', 'Eis! Tārā, die Trommel!'),
  z('flucht_05', 'tara', 'Sie klemmt im Bogen. Erst ich, dann du!'),
  z('flucht_06', 'arun', 'Heb die Platte, ich bin dicht hinter dir!'),
  z('flucht_07', 'tara', 'Sie steckt fest. Atmen. Wir leben.'),
  // 6 Herz
  z('herz_01', 'arun', 'Hörst du das?'),
  z('herz_02', 'tara', 'Nein. Gar nichts.'),
  z('herz_03', 'arun', 'Ja. Genau das.'),
  z('herz_04', 'tara', 'Dein Licht und mein Ton. Diesmal ohne Ziel.'),
  z('herz_05', 'arun', 'War der Raum vorhin nicht ganz klein?'),
  z('herz_06', 'tara', 'Er ist es noch. Komm, setz dich zu mir.'),
  z('ende_01', 'tara', 'Riechst du das? Regen. Und Blüten.'),
  z('ende_02', 'arun', 'Der Ast ist grün. Und ich trage noch Wintersocken.'),
  // Aus den gestuften Hinweisen gesprochen
  z('hin_pass', 'arun', 'Einer kommt über den Tritt hinauf. Und schaut dann hoffentlich zurück.'),
  z('hin_tor_b', 'arun', 'Von oben würde ich über die Mauer sehen.'),
  z('hin_tor_c', 'tara', 'Zwei Platten vor dem Tor. Allein sieht das albern aus.'),
  z('hin_schl_1', 'tara', 'Über mir glitzert die Wand.'),
  z('hin_schl_2', 'arun', 'Der zweite Griff liegt weiter rechts. Ich gehe mit dem Licht mit.'),
  z('hin_schl_3', 'arun', 'Hinter dem Eis könnte ich um die Ecke schauen.'),
  z('hin_schl_4', 'tara', 'Der Stein am Steg summt schon.'),
  z('hin_anna', 'arun', 'Der Block bleibt an dem Riegel hängen. Der Kristall dort hinten gehört dazu.'),
  z('hin_prana', 'tara', 'Eine hängt im Korb. Da sieht man nur von oben hinein.'),
  z('hin_manas', 'arun', 'Vom ersten Spiegel zum zweiten, vom zweiten zum Kristall.'),
  z('hin_vij', 'tara', 'Unten der Block, oben der Spiegel, in der Mitte die Glocke.'),
  z('hin_herz', 'arun', 'Der Lotos und die Schale. Vielleicht beide zugleich.'),
];

// Gestufte Hinweise: je Rätselgruppe die Schritte in Reihenfolge. Es gilt der erste, dessen `bis` noch nicht erfüllt ist.
// blick (45 s) lenkt nur den Blick, naechst (90 s) nennt den nächsten Schritt, loesung (150 s) löst genau diesen Schritt.
// Werte: Text (an: 0 Tārā, 1 Arun, null beide) oder die id einer gesprochenen Zeile. {0:power} = Taste von Tārā, {1:power} = von Arun.
const an = (...ids) => P => ids.every(i => P.state(i)), k = (id, n) => P => P.get(id).k >= n || P.get(id).on, laeutet = n => P => P.get('p_glocken').n >= n || P.state('p_glocken');
const s = (wer, bis, blick, naechst, loesung, zeiten) => ({ an: wer, bis, blick, naechst, loesung, ...(zeiten ? { zeiten } : {}) });
export const hinweise = {
  r_pass: [
    s(null, P => P.ctx.players.every(p => p.pos.z < -36), 'Die Feuerschalen zeigen den Weg.', 'Mit Anlauf über die Lücken. Wer fällt, kommt gleich zurück.', 'Kurz vor der Kante springen (Tārā {0:jump}, Arun {1:jump}). An der Wand ebenso, dann nach vorn hochziehen.'),
    s(null, P => P.ctx.players.some(p => p.pos.y > 4.2), 'Die Wand ist zu hoch für einen Sprung. Rechts steht ein Stein.', 'hin_pass', 'Eine Person springt auf den Stein rechts und von dort an die Kante. Er trägt nur einmal.'),
    s(null, an('r_pass'), 'Eine Person ist oben, eine unten. Die Wand ist zu hoch für eine, nicht für zwei.', 'Wer oben steht, kann eine Hand reichen.', 'Oben an die Kante stellen und Benutzen halten (Tārā {0:use}, Arun {1:use}). Unten direkt darunter springen.'),
  ],
  r_tor_a: [
    s(1, an('tor_a0'), 'Drüben über Tārās Lücke schimmert etwas.', 'Der Schimmer hat die Farbe deiner Lampe.', 'Halte {1:power} und ziele auf den Staub über der Lücke, bis Tārā drüben ist.'),
    s(0, an('tor_a1'), 'Vor Aruns Wand liegt ein Stein mit einem Ring.', 'Der Ring hat die Farbe deiner Trommel.', 'Arun stellt sich auf den Stein. Halte {0:power}, bis er oben ist.'),
  ],
  r_tor_b: [
    s(0, P => P.ctx.players[1].pos.y > 0, 'hin_tor_b', 'Auch hinten bei Arun liegt ein Stein mit Ring.', 'Arun stellt sich auf den hinteren Stein. Halte {0:power}.'),
    s(null, an('t_pl_p'), 'Von dort oben sieht Arun den Staub über der Lücke.', 'Tārā, spiel weiter. Auch beim Gehen.', 'Arun leuchtet von oben auf den Staub. Tārā hält {0:power} und geht dabei hinüber zur goldenen Platte.'),
  ],
  r_tor_c: [s(null, an('r_tor_c'), 'Vor dem Tor liegt Gold im Boden.', 'hin_tor_c', 'Jede Person stellt sich auf eine der beiden goldenen Platten.')],
  r_schl_1: [
    s(1, an('s_z1a'), 'hin_schl_1', 'Im Licht wird der Schimmer an der linken Wand zu Griffen.', 'Halte {1:power} auf die linke Wand, bis Tārā oben ist.'),
    s(0, an('s_z1b'), 'Rechts unten liegt ein Stein mit Ring.', 'Der Stein trägt Arun, solange du spielst.', 'Arun stellt sich auf den Stein. Halte {0:power}.'),
  ],
  r_schl_2: [
    s(1, an('s_z2a'), 'An der Wand über Tārā schimmern zwei Stellen.', 'hin_schl_2', 'Erst auf den linken Griff leuchten. Ist Tārā oben daran, langsam nach rechts schwenken.'),
    s(0, an('s_z2b'), 'Auch bei Arun liegt wieder ein Stein.', 'Der Stein endet unter der Kante. Das letzte Stück geht mit den Armen.', 'Halte {0:power}, solange Arun auf dem Stein steht. Oben springt er an die Kante.'),
  ],
  r_schl_3: [
    s(0, an('s_eis_e'), 'hin_schl_3', 'schl_05', 'Tippe {0:power} nah am Eis.'),
    s(1, an('s_z3'), 'Der mittlere Steg ist jetzt frei.', 'Vom mittleren Steg aus siehst du um die Ecke.', 'Geh auf den Steg und leuchte links um die Ecke, bis Tārā oben ist.'),
  ],
  r_schl_4: [
    s(0, P => P.ctx.players[1].pos.y > 8.5 || P.state('s_br4_l'), 'hin_schl_4', 'Der Stein trägt Arun bis zum Ausgang.', 'Arun stellt sich auf den Stein am Steg. Halte {0:power}.'),
    s(1, an('r_schl_4'), 'Zwischen Tārā und dir schimmert Staub.', 'Tārā fehlt noch eine Brücke.', 'Leuchte auf den Staub, bis Tārā drüben ist.'),
  ],
  r_anna: [
    s(null, k('a_gew', 1), 'Ein Block, eine goldene Rille und etwas, das quer liegt.', 'hin_anna', 'Arun leuchtet auf den Kristall, der Riegel sinkt. Tārā stellt sich so, dass der Block zwischen ihr und dem Riegel liegt, und tippt {0:power}.'),
    s(0, k('a_gew', 2), 'Die Rille geht noch weiter.', 'Dein Puls schiebt den Block von dir weg.', 'Stell dich auf dieselbe Seite wie eben, dicht hinter den Block, und tippe {0:power}.'),
    s(null, an('r_anna'), 'Jetzt muss der Block um die Ecke. Von wo aus?', 'Im Abgrund steht eine Insel, genau gegenüber der Platte.', 'Arun leuchtet auf den Staub zur Insel. Tārā geht hinüber und tippt dort {0:power}.'),
  ],
  r_prana: [
    s(1, laeutet(1), 'Wie sehen die Glocken im Licht deiner Lampe aus?', 'Eine wache Glocke zeigt Punkte. Lange wach bleibt sie nicht.', 'Leuchte auf die Glocke mit einem Punkt. Tārā steht schon darunter und tippt {0:power}.'),
    s(1, laeutet(2), 'hin_prana', 'In der Mitte liegt ein Stein. Von oben sieht man in den Korb.', 'Tārā hebt dich mit dem Ton. Leuchte in den Korb, dann tippt sie dicht unter ihm {0:power}.'),
    s(1, laeutet(3), 'Zwei haben geläutet. Wer hat drei Punkte?', 'Eine Glocke, die unten hängt, ist noch still.', 'Leuchte auf die Glocke mit drei Punkten, Tārā tippt darunter {0:power}.'),
    s(0, an('r_prana'), 'Die letzte Glocke steckt im Eis.', 'Eis verträgt keinen lauten Puls.', 'Tippe {0:power} nah am Eis. Arun weckt die Glocke, dann tippst du noch einmal.'),
  ],
  r_manas: [
    s(0, an('m_1_s'), 'Über dem Spiegel steht ein kleiner Pfeil.', 'Dein Puls dreht den Spiegel, neben dem du stehst.', 'Tippe neben dem ersten Spiegel {0:power}, bis der Pfeil zur Insel zeigt.'),
    s(null, an('m_2_s'), 'Auf der Insel steht noch ein Spiegel.', 'Am Rand vor der Insel schimmert Staub.', 'Arun leuchtet auf den Staub. Tārā geht hinüber und tippt {0:power}, bis der Pfeil zur Nische zeigt.'),
    s(null, an('r_manas'), 'hin_manas', 'Der erste Spiegel glüht eine Weile nach. Zeit genug für den Riegel.', 'Tārā hält auf der Insel {0:power}. Arun leuchtet dicht vor dem ersten Spiegel, läuft zum Kristall auf dem Sockel hinten und leuchtet dort.'),
  ],
  r_vij: [
    s(0, an('v_platte_p'), 'hin_vij', 'Der Block gehört auf die goldene Platte am Ende der Rille.', 'Stell dich links neben den Block und tippe {0:power}. Danach stell dich davor und schiebe ihn nach hinten.'),
    s(null, P => P.ctx.players[1].pos.y > 13.5 || P.state('v_br_l'), 'Der Spiegel hängt oben auf der rechten Galerie.', 'Vor der rechten Galerie liegt ein Stein mit Ring.', 'Arun stellt sich auf den Stein, Tārā hält {0:power}.'),
    s(0, an('v_br_l'), 'Der Spiegel zeigt noch am Lotos vorbei.', 'Der Spiegel hört dich nur, wenn du unten dicht an der rechten Galerie stehst.', 'Arun leuchtet aus der Nähe auf den Spiegel. Tippe unter ihm {0:power}, bis der Strahl zum Lotos zeigt.'),
    s(0, an('r_vij'), 'Links ist eine Treppe aus dem Boden gestiegen.', 'Die goldene Brücke hält, solange Arun leuchtet.', 'Arun bleibt am Spiegel. Geh links die Treppe hinauf, über die Brücke und tippe unter der Glocke {0:power}.'),
  ],
  r_herz: [s(null, an('r_herz'), 'herz_04', 'hin_herz', 'Arun hält das Licht auf den Kristall im Lotos, Tārā den Ton bei der Schale. Drei Sekunden zugleich.', [30, 75, 130])],
};

// Grundgriffe: kurze Einblendung je Bildhälfte mit der eigenen Taste, bis es gelungen ist. Was an einem Ort hängt, geht vor.
// o: {p Figur, i Nummer, andere, P Rätsel, m {start, blick}, folgt: Kamera führt sich selbst}
const steht = p => p.state === 'ground', oben = p => p.pos.y > 4.2 && p.pos.z < -46, unten = p => p.pos.y < 3.4 && p.pos.z < -36;
export const lehren = {
  pass: [
    { text: '{use} an der Kante halten: Hand reichen', wo: o => oben(o.p) && unten(o.andere) && o.P.state('pass_tritt'), fertig: o => o.P.erlebt.has('zug:' + o.i) },
    { text: '{jump} unter der Hand: zugreifen', wo: o => unten(o.p) && oben(o.andere) && o.P.state('pass_tritt'), fertig: o => o.P.erlebt.has('zug:' + (1 - o.i)) },
    { text: '{jump}: mit Anlauf springen', wo: o => o.p.pos.z < -8 && o.p.pos.z > -15.8, fertig: o => o.p.pos.z < -15.8 && o.p.pos.z > -46 && steht(o.p) },
    { text: '{jump} an der Wand, dann {move} nach vorn: hochziehen', wo: o => o.p.pos.z < -31 && o.p.pos.z > -36.6 && o.p.pos.y < 1.2, fertig: o => o.p.pos.y > 1.4 && o.p.pos.z < -36 && steht(o.p) },
    { text: '{move}: laufen', wo: () => true, fertig: o => Math.hypot(o.p.pos.x - o.m.start.x, o.p.pos.z - o.m.start.z) > 2 },
    { text: '{look}: umsehen', wo: () => true, fertig: o => o.folgt || o.m.blick > 0.8 },
  ],
  schlucht: [
    { text: '{jump} an die leuchtenden Griffe, dann {move} nach oben: klettern', wo: o => o.i === 0 && o.P.state('s_g1_l') && o.p.pos.y < -2, fertig: o => o.i === 1 || o.p.mode === 'climb' || o.p.pos.y > -1.2 },
  ],
};
