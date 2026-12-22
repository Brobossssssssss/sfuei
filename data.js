/* Dati del prototipo: eventi veri di un weekend, più due pin degli utenti di esempio. */
const SF = (() => {
  const H = 3600e3, M = 60e3, now = Date.now();
  const day = (off, h, m = 0) => { const d = new Date(now); d.setDate(d.getDate() + off); d.setHours(h, m, 0, 0); return +d; };
  const CATS = {
    musica: { n: 'Musica', i: 'microphone-2' }, cultura: { n: 'Cultura', i: 'masks-theater' }, feste: { n: 'Feste', i: 'confetti' },
    cibo: { n: 'Cibo', i: 'tools-kitchen-2' }, sport: { n: 'Sport', i: 'run' }, incontri: { n: 'Incontri', i: 'users-group' },
    poi: { n: 'Posti', i: 'map-pin-star' }, utenti: { n: 'Dagli utenti', i: 'speakerphone' }
  };
  // Eventi veri dal 22 dicembre 2026 al 10 gennaio 2027, raccolti a mano: riepilogo di Diario FVG del 17/12 (righe r, s, t, f)
  // e i siti di chi organizza (righe e, pl, fl, sy; fonte in SRC1). Conferme in SRC2. Le righe finite si tolgono a ogni aggiornamento;
  // nelle mappe CROWD, PRICE, SRC1 e SRC2 possono restare id di eventi già tolti: non danno fastidio.
  // [id, categoria, titolo, inizio, fine, luogo, lat, lon, descrizione, quanti ci vanno, utente, indirizzo, genere, note]
  // note: 'o' = orario di fine non indicato dalla fonte (stimato solo per far scadere il pin), 't' = orario da verificare
  const U = undefined, at = (d, h, m = 0) => +new Date(2026, 11, d, h, m);
  const SRC = { n: 'Diario FVG, 17 dicembre', u: 'https://www.diariofvg.it/2026/12/17/cosa-fare-friuli-venezia-giulia-weekend-18-20-dicembre-2026/' };
  // Presenze di esempio: servono solo a mostrare la gerarchia dei pin (più gente, pin più grande).
  const CROWD = { r1: 64, r2: 18, r3: 27, r4: 40, r5: 96, r6: 52, r7: 33, r8: 118, r9: 12, r10: 45, r11: 142, r12: 88, r13: 110, r14: 9, r15: 131, r16: 37, r17: 22, r18: 58, r19: 29, r20: 14, r21: 31, r22: 26, r23: 48, r24: 73, r25: 55, r26: 34, r27: 19, r28: 41, r29: 36, r30: 92, r31: 21, r32: 11, r33: 47, r34: 66, r35: 8, r36: 13, r37: 10, r38: 24, r39: 30, r40: 28, r41: 150, r42: 39, r43: 44, r44: 57, r45: 16, r46: 62, r47: 35, r48: 104, r49: 49, r50: 20, s19: 38, s20: 51, s21: 17, s22: 12, s23: 15, t19: 42, t20: 33, t21: 9, t22: 7, t23: 11, f21: 6, f22: 5, f23: 8 };
  // Prezzo: 'f' gratis, 'p' a pagamento, 's' tutto esaurito; secondo elemento = nota.
  // Solo dove una fonte lo dice: se manca, l'app mostra "Prezzo non indicato".
  const P = (code, ids, note) => Object.fromEntries(ids.split(' ').map(id => [id, [code, note]]));
  const PRICE = { ...P('f', 'r10 r18 r20 r28 r35 r37 r50 s19 s20 s21 s22 s23'), ...P('f', 'r23', 'su prenotazione'),
    ...P('p', 'r8 r11 r15 r30 r48'), ...P('p', 'r41', '7 €'), ...P('p', 'r46 r47', '6 €, ridotto 4 €'), ...P('s', 'r4 r13'),
    ...P('p', 'e1', '17 €, ridotto 14 €'), ...P('p', 'e2', '7 €, ridotto 5 €'), ...P('p', 'e3', '10 €, ridotto 7 €'), ...P('p', 'e4', '30 €, ridotto 24 €'), ...P('p', 'e5', '18 €, ridotto 15 €'),
    ...P('p', 'e6 e10 e11 e17'), ...P('p', 'e7', 'platea 25 €, galleria 22 €'), ...P('p', 'e8', '20 €, ridotto 17 €'), ...P('p', 'e9', '18 €, ridotto 16 €'),
    ...P('p', 'e15 e24', '7 €, biglietto solo online'), ...P('p', 'e18', '7 €, più l’ingresso al museo'), ...P('p', 'e27', '7 €, ingresso al museo gratuito'), ...P('f', 'e14'), ...P('f', 'e16', 'fino a esaurimento dei posti'),
    ...P('f', 'e28 e30 e31 e32 e33 e34 e35 e36 e37 e38 e39 e40 e41 e42 e43 e44 e45 e46 e47 e48 e49 e50 e51 e52 e53 e54 e55 fl28 fl33 fl34 fl35'), ...P('p', 'e29', '6 €, gratis sotto i 14 anni'), ...P('p', 'e56 e57 e58 e59 pl26 pl27 pl28 pl29 pl30 pl31 pl33 pl34 pl35 pl36 pl37', 'compreso nel biglietto del museo'), ...P('p', 'e60', '8 €, prenotazione obbligatoria'), ...P('p', 'e67 sy27 sy28 sy29'), ...P('p', 'e69', '22 €, ridotto 18 €'), ...P('p', 'e70', 'platea 25 €, galleria 21 €'), ...P('p', 'e71', 'da 16 € a 22 €'), ...P('p', 'e72 e73', '6 €, quattro ingressi 20 €'), ...P('p', 'e74', '5 €'), ...P('p', 'e75', '17 €, ridotto 14 €') };
  // Eventi ritrovati anche su una seconda fonte.
  const S2 = (n, u, ids) => Object.fromEntries(ids.split(' ').map(id => [id, { n, u }]));
  const SRC2 = { ...S2('Teatro Nuovo Giovanni da Udine', 'https://www.teatroudine.it/', 'r6 r49'), ...S2('mentelocale.it', 'https://www.mentelocale.it/trieste/140244-notre-dame-de-paris.htm', 'r8 r15 r30 r48'),
    ...S2('mentelocale.it', 'https://www.mentelocale.it/gorizia/137137-giusy-ferreri-orchestra-sinfonica-naonis-pordenone.htm', 'r11'), ...S2('Songkick', 'https://songkick.com/venues/4630906-auditorium-comunale-di-precenicco', 'r12'),
    ...S2('SiViaggia', 'https://siviaggia.it/notizie/natale-friuli-venezia-giulia-2026/610780/', 'r24 r46 r47 r50 s19 s20 s21 s22 s23 t19 t20 t21 t22 t23 f21 f22 f23'), ...S2('FriulEventi', 'https://www.friuleventi.it/concerti-friuli-venezia-giulia', 'r4 r43 r44 r45'),
    ...S2('ERT FVG', 'https://ertfvg.it/calendario/', 'r32'), ...S2('ERT FVG', 'https://ertfvg.it/spettacoli/toren/', 'e6'),
    ...S2('Euritmica', 'https://www.euritmica.it/eventi/neri-per-caso-natale-per-caso/', 'e4'), ...S2('Euritmica', 'https://www.euritmica.it/eventi/fvg-orchestra-concerto-di-capodanno/', 'e5'),
    ...S2('Il Tacco di Bacco', 'https://iltaccodibacco.it/friuliveneziagiulia/concerti/', 'e11') };
  // Fonte principale per riga (eventi aggiunti il 19/12 dai siti di chi li organizza o li ospita).
  const S1 = (n, u, ids) => Object.fromEntries(ids.split(' ').map(id => [id, { n, u }]));
  const SRC1 = { ...S1('Teatro Pasolini, Cervignano', 'https://www.teatropasolini.it/eventi/', 'e1 e2 e3 e4 e5'),
    ...S1('Teatro Comunale di Monfalcone', 'https://www.teatromonfalcone.it/eventi/toren/', 'e6'),
    ...S1('ERT FVG', 'https://ertfvg.it/spettacoli/la-cena-dei-cretini-2/', 'e7'), ...S1('ERT FVG', 'https://ertfvg.it/spettacoli/sawa-sawa/', 'e8 e9'),
    ...S1('Teatro Verdi di Trieste', 'https://www.teatroverdi-trieste.com/it/spettacoli/6-concerto-3/', 'e10'), ...S1('Teatro Verdi di Trieste', 'https://www.teatroverdi-trieste.com/it/spettacoli/concerto-di-fine-anno-2/', 'e11'),
    ...S1('Trieste Cultura, Comune di Trieste', 'https://www.triestecultura.it/', 'e12 e13 e14 e15 e16 e17 e18 e19 e20 e21 e22 e23 e24 e25 e26 e27'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-il-cinema-e-supereroine-supergirl/', 'e28'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-valvasone-un-castello-da-favola-con-ortoteatro-2/', 'e29'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-rigolato-ortoteatro-presenta-schiaccianoci-e-il-re-dei-topi/', 'e30'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-poffabro-animazione-e-la-fantasmagorica-macchina-e-lenigma-di-natale-con-ortoteatro/', 'e31'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-il-cinema-e-animazione-zootropolis-2/', 'e32'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-pordenone-che-natale-in-citta-arca-di-noe-in-natale-con-le-renne/', 'e33'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-forni-di-sopra-compagnia-walter-broggini-presenta-piru-e-il-cavaliere-di-mezzotacco/', 'e34'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-gospelive-con-nathan-mitchell-the-voices-of-inspiration/', 'e35'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-sappada-compagnia-arca-di-noe-presenta-moffola-e-ciaspola/', 'e36'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-fanna-compagnia-laprisogni-presenta-jingles-bells-e-a-seguire-in-punta-di-dita/', 'e37'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-pordenone-ortoteatro-presenta-sette-paia-di-scarpe-di-ferro/', 'e38'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-prata-di-pordenone-cinema-con-zootropolis-2/', 'e39'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-clauzetto-ortoteatro-presenta-la-tombola-dei-libri/', 'e40'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-coltelleria-einstein-presenta-diavolo-rosso/', 'e41'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-pordenone-compagnia-walter-broggini-presenta-piru-e-il-cavaliere-di-mezzotacco/', 'e42'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-miky-martina-in-concerto-tra-folk-e-radici/', 'e43'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-il-cinema-e-divertimento-minions-monsters/', 'e44'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-fanna-il-fabbricante-di-stupore-e-laboratorio-artistico-con-ortoteatro/', 'e45'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-paluzza-compagnia-laprisogni-presenta-hansel-e-gretel-nel-bosco-di-citta/', 'e46'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-nicola-zille-presenta-il-suo-ultimo-libro-luomo-sbagliato/', 'e47'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-marco-baz-bazzoni/', 'e48'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-cavasso-nuovo-ortoteatro-presenta-la-tombola-dei-libri/', 'e49'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-gianluca-impastato-in-sogno-o-son-single/', 'e50'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-tavagnacco-ortoteatro-presenta-a-spasso-con-la-befana/', 'e51'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-majano-compagnia-laprisogni-presenta-hansel-e-gretel-nel-bosco-di-citta/', 'e52'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-concerto-natale-in-musica/', 'e53'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-forni-avoltri-ortoteatro-presenta-storie-dei-cieli-del-mondo/', 'e54'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-il-cinema-e-spaziale-super-mario-galaxy-il-film/', 'e55'),
    ...S1('Immaginario Scientifico', 'https://www.immaginarioscientifico.it/natale-a-modo-mio/', 'e56'),
    ...S1('Immaginario Scientifico', 'https://www.immaginarioscientifico.it/la-musica-prende-forma-approfondiamo-il-suono/', 'e57'),
    ...S1('Immaginario Scientifico', 'https://www.immaginarioscientifico.it/al-museo-per-la-befana/', 'e58 e59'),
    ...S1('Parco Dolomiti Friulane', 'https://www.parcodolomitifriulane.it/evento/presepi-e-magia-a-poffabro-2/', 'e60'),
    ...S1('Teatro Stabile Sloveno', 'https://www.teaterssg.com/event/kje-je-primadona/?lang=it', 'e61 e62'),
    ...S1('Teatro Stabile Sloveno', 'https://www.teaterssg.com/event/zile/?lang=it', 'e63'),
    ...S1('Teatro Stabile Sloveno', 'https://www.teaterssg.com/event/zmaga/?lang=it', 'e64'),
    ...S1('La Contrada, Teatro Stabile di Trieste', 'https://www.contrada.it/', 'e65 e66'),
    ...S1('Teatro Nuovo Giovanni da Udine', 'https://www.teatroudine.it/evento/strauss-festival-orchester-wien-9/', 'e67'),
    ...S1('Teatro Nuovo Giovanni da Udine', 'https://www.teatroudine.it/evento/guido-barbujani-il-dna/', 'e68'),
    ...S1('ERT FVG', 'https://ertfvg.it/spettacoli/falstaff-larte-di-farla-franca/', 'e69 e70 e71'),
    ...S1('ERT FVG', 'https://ertfvg.it/spettacoli/la-di-che-lis-pantianis-a-son-sparidis/', 'e72'),
    ...S1('ERT FVG', 'https://ertfvg.it/spettacoli/sorpresa/', 'e73'),
    ...S1('Teatro Pasolini, Cervignano', 'https://www.teatropasolini.it/evento/dorita-cosasenti/', 'e74'),
    ...S1('Teatro Pasolini, Cervignano', 'https://www.teatropasolini.it/evento/roberto-latini-manuela-kustermann-antigone/', 'e75'),
    ...S1('Teatro Comunale di Monfalcone', 'https://www.teatromonfalcone.it/eventi/gege-telesforo-jazz-radio/', 'e76'),
    ...S1('Immaginario Scientifico', 'https://www.immaginarioscientifico.it/planetario-speciale-il-cielo-di-natale/', 'pl26 pl27 pl28 pl29 pl30 pl31 pl33 pl34 pl35 pl36 pl37'),
    ...S1('Ortoteatro', 'https://www.ortoteatro.it/evento/a-piancavallo-fantalibro-il-cantico-delle-creature/', 'fl28 fl33 fl34 fl35'),
    ...S1('Teatro Nuovo Giovanni da Udine', 'https://www.teatroudine.it/evento/shen-yun-la-cina-prima-del-comunismo/2026-12-27/', 'sy27 sy28 sy29') };
  // Adatti ai bambini secondo la fonte (rassegne per famiglie, età indicata, museo della scienza).
  const KIDS = new Set('e28 e29 e30 e31 e32 e33 e34 e36 e37 e38 e39 e40 e42 e44 e45 e46 e49 e51 e52 e54 e55 e56 e57 e58 e59 e72 e73 e74 pl26 pl27 pl28 pl29 pl30 pl31 pl33 pl34 pl35 pl36 pl37 fl28 fl33 fl34 fl35'.split(' '));
  const OWN = { r43: 1, r44: 1, r45: 1, r48: 1, r49: 1, r46: 1, r47: 1, r50: 1 };   // presi solo dalla seconda fonte
  const rows = [

    ['r48', 'cultura', 'Notre Dame de Paris', at(22, 20, 30), at(22, 23), 'Politeama Rossetti, Trieste', 45.6535, 13.7870, 'Ultima replica del musical con le musiche di Riccardo Cocciante.', 0, U, 'Largo Giorgio Gaber 1, Trieste', 'Musical', 'o'],
    ['r49', 'cultura', 'Circo d’Inverno', at(23, 17), at(23, 20), 'Teatro Nuovo Giovanni da Udine', 46.0668, 13.2445, 'Spettacolo di circo ospitato a teatro, dalle 17.', 0, U, 'Via Trento 4, Udine', 'Circo', 'o'],
    ['r50', 'incontri', 'Trenino natalizio Gorizia–Nova Gorica', at(24, 10), at(24, 19), 'Piazza Vittoria, Gorizia', 45.9440, 13.6225, 'Trenino gratuito a cavallo del confine, con fermate nelle due città.', 0, U, 'Piazza della Vittoria, Gorizia', U, 't'],
    ...[22, 23].map(d => ['s' + d, 'cultura', 'Presepe di sabbia', at(d, 10), at(d, 18), 'Spiaggia, Lignano Sabbiadoro', 45.6880, 13.1400, 'Ventitreesima edizione: diciotto sculture di sabbia sul tema del viaggio. Aperto fino al 10 gennaio.', 0, U, 'Lungomare Trieste (ufficio spiaggia 6), Lignano Sabbiadoro', 'Mostra']),
    ...[22, 23].map(d => ['t' + d, 'cultura', 'Sutrio paese presepe', at(d, 15), at(d, 20), 'Borgo di Sutrio', 46.5120, 12.9930, 'Presepi in legno tra cortili e portici; al tramonto le facciate si accendono con il videomapping. Fino al 6 gennaio.', 0, U, 'Via Roma, Sutrio', 'Tradizione', 't']),
    ...[22, 23].map(d => ['f' + d, 'cultura', 'Poffabro, presepe fra i presepi', at(d, 10), at(d, 20), 'Borgo di Poffabro', 46.2167, 12.7075, 'Presepi tra le case di pietra e le scale esterne del borgo. Fino al 10 gennaio.', 0, U, 'Poffabro, Frisanco', 'Tradizione', 't']),

    // Aggiunti il 19/12/2026 dai siti di chi organizza o ospita l'evento (fonte in SRC1, conferme in SRC2).
    // Posizioni da OpenStreetMap; per e8 ed e9 è il punto della via, non l'edificio. at(32…) = gennaio 2027.
    ['e3', 'cultura', 'Nadâl – Stupor Mundi, Teatro Incerto', at(22, 20, 45), at(22, 23), 'Teatro Pasolini, Cervignano', 45.8226, 13.3342, 'Commedia tragicomica con tre interpreti su un presepe vivente e il consumismo delle feste.', 0, U, 'Piazza Indipendenza 34, Cervignano del Friuli', 'Teatro'],
    ['e4', 'musica', 'Neri per Caso, Natale per caso', at(29, 20, 45), at(29, 23), 'Teatro Pasolini, Cervignano', 45.8226, 13.3342, 'Concerto a cappella con i classici di Natale. Recupera la data del 12 dicembre.', 0, U, 'Piazza Indipendenza 34, Cervignano del Friuli', 'Concerto'],
    ['e5', 'musica', 'FVG Orchestra, Concerto di Capodanno', at(32, 16), at(32, 18), 'Teatro Pasolini, Cervignano', 45.8226, 13.3342, 'Dirige Romolo Gessi: repertorio viennese, brani natalizi e operetta.', 0, U, 'Piazza Indipendenza 34, Cervignano del Friuli', 'Classica'],
    ['e9', 'cultura', 'Sawa Sawa, Mosaico Errante', at(22, 20, 45), at(22, 22, 15), 'Teatro Clabassi, Sedegliano', 46.0130, 12.9763, 'Circo-teatro acrobatico tra immaginario urbano e tradizioni africane: salti, piramidi umane e fuoco.', 0, U, 'Via XXIV Maggio 6, Sedegliano', 'Circo', 'o'],
    ['e10', 'musica', 'Ives, Britten e la Sinfonia fantastica', at(23, 20), at(23, 22), 'Teatro Verdi, Trieste', 45.6509, 13.7685, 'Sesto concerto della stagione sinfonica. Dirige Will Humburg, con il tenore Massimo Giordano e il corno di Andrea Mancini.', 0, U, 'Riva Tre Novembre 1, Trieste', 'Classica', 'o'],
    ['e11', 'musica', 'Concerto di Fine Anno', at(31, 18), at(31, 20), 'Teatro Verdi, Trieste', 45.6509, 13.7685, 'Dirige Enrico Calesso, con il soprano Meghan Picerno e il baritono Paulo Szot: Gershwin, Bernstein e grandi musical.', 0, U, 'Riva Tre Novembre 1, Trieste', 'Classica', 'o'],
    ['e21', 'musica', 'Un pianoforte sotto il vischio', at(22, 20, 30), at(22, 22), 'Sala Luttazzi, Magazzino 26, Trieste', 45.6653, 13.7624, 'Classici di Natale riarrangiati con pianoforte e la voce di Alex Vincenti, insieme a due scuole di danza.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Concerto', 'o'],
    ['e22', 'musica', 'Sar… Doni de Nadal', at(23, 18), at(23, 19, 30), 'Sala Luttazzi, Magazzino 26, Trieste', 45.6653, 13.7624, 'Concerto di Natale scherzoso dei triestini Sardoni Barcolani Vivi, per grandi e piccoli.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Concerto', 'o'],
    ['e23', 'cultura', 'Istria, cuore arcano', at(26, 18), at(26, 19, 30), 'Sala Luttazzi, Magazzino 26, Trieste', 45.6653, 13.7624, 'Quattro cortometraggi di Maria Bruna Raimondi su miti e leggende dell’Istria e della Venezia Giulia.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Cinema', 'o'],
    ['e24', 'cultura', 'Risiera di San Sabba, visita guidata', at(27, 11), at(27, 12, 30), 'Risiera di San Sabba, Trieste', 45.6209, 13.7893, 'Visita con una guida del museo in tutti gli spazi del monumento nazionale. Posti limitati.', 0, U, 'Via Giovanni Palatucci 5, Trieste', 'Visita', 'o'],
    ['e25', 'musica', 'Passeggeri del tempo', at(27, 17, 30), at(27, 19), 'Sala Luttazzi, Magazzino 26, Trieste', 45.6653, 13.7624, 'Gli Swing eXcetera raccontano in musica le canzoni dagli anni Trenta agli Ottanta.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Concerto', 'o'],
    ['e26', 'cultura', 'La materia dei sogni', at(28, 20, 45), at(28, 22, 15), 'Sala Luttazzi, Magazzino 26, Trieste', 45.6653, 13.7624, 'Visioni dalla Tempesta di Shakespeare: Arianna Addonizio sola in scena, regia di Silvia Lorusso Del Linz.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Teatro', 'o'],
    ['e27', 'cultura', 'Alla scoperta del Batiscafo Trieste', at(34, 11), at(34, 12), 'Museo de Henriquez, Trieste', 45.6404, 13.8012, 'Visita alla nuova sezione con la riproduzione in scala reale del batiscafo di Piccard e Walsh. Su prenotazione; la scheda indica l’ingresso da via dei Tominz 4.', 0, U, 'Via Cumano 22, Trieste', 'Visita'],

    // Aggiunti il 22/12/2026 (24 dicembre – 10 gennaio): Ortoteatro, Immaginario Scientifico, Parco Dolomiti Friulane, Teatro Stabile Sloveno,
    // La Contrada, Teatro Nuovo di Udine, ERT FVG, Teatro Pasolini, Teatro di Monfalcone. at(32…) = 1 gennaio 2027, at(41…) = 10 gennaio.
    // Posizione sulla via e non sull'edificio: Forni di Sopra, Fanna, Cavasso Nuovo, Piancavallo.
    ['e28', 'cultura', 'Supergirl, cinema a Piancavallo', at(26, 20, 45), at(26, 22, 45), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Proiezione del film, dentro la rassegna Il cinema è… a cura del Comune di Aviano.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Cinema', 'o'],
    ['e29', 'cultura', 'Un castello da favola', at(27, 10, 30), at(27, 12), 'Castello di Valvasone', 45.9960, 12.8654, 'Visita guidata al castello con una storia di Natale sulle renne e laboratorio finale, dai 5 anni. Secondo turno alle 15:30.', 0, U, 'Piazza Castello, Valvasone', 'Per bambini', 'o'],
    ['e30', 'cultura', 'Schiaccianoci e il re dei topi', at(27, 16), at(27, 17), 'Sala polifunzionale, Rigolato', 46.5498, 12.8538, 'La fiaba raccontata da Fabio Scaramucci con oggetti e videoproiezioni, dai 3 anni.', 0, U, 'Via della Repubblica 59, Rigolato', 'Teatro ragazzi', 'o'],
    ['e31', 'cultura', 'La fantasmagorica macchina e l’enigma di Natale', at(27, 16), at(27, 17, 30), 'Borgo di Poffabro', 46.2167, 12.7075, 'Animazione di strada e poi spettacolo con pupazzi e burattini di Giorgio Rizzi e Roberto Scala.', 0, U, 'Poffabro, Frisanco', 'Teatro ragazzi', 'o'],
    ['e32', 'cultura', 'Zootropolis 2, cinema a Piancavallo', at(27, 17, 30), at(27, 19, 20), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Proiezione del film d’animazione, dentro la rassegna Il cinema è…', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Cinema', 'o'],
    ['e33', 'cultura', 'Natale con le renne', at(28, 17), at(28, 18), 'Biblioteca civica, Pordenone', 45.9586, 12.6607, 'Pupazzi e ombre della compagnia Arca di Noè con le renne Moffola e Ciaspola, dai 3 anni. Sala Teresina Degan.', 0, U, 'Piazzale XX Settembre, Pordenone', 'Teatro ragazzi', 'o'],
    ['e34', 'cultura', 'Pirù e il cavaliere di Mezzotacco', at(28, 20, 30), at(28, 21, 30), 'Teatro Ciasa dai Fornés, Forni di Sopra', 46.4279, 12.5636, 'Burattini a guanto della compagnia Walter Broggini: Pirù contro il cavaliere Teodoro.', 0, U, 'Via Nazionale 262, Forni di Sopra', 'Teatro ragazzi', 'o'],
    ['e35', 'musica', 'GospeLive, Nathan Mitchell & The Voices of Inspiration', at(28, 21), at(28, 22, 30), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Gospel e spiritual con il cantante statunitense, un quintetto e il gruppo vocale. Senza prenotazione, fino a esaurimento dei posti.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Gospel', 'o'],
    ['e36', 'cultura', 'Moffola e Ciaspola', at(29, 15), at(29, 16), 'Piazza Hoffe, Sappada', 46.5685, 12.6948, 'Attori e musica dal vivo della compagnia Arca di Noè: due renne rimaste a casa la vigilia di Natale. Se piove o nevica ci si sposta nella Sala Convegni di Cima Sappada.', 0, U, 'Borgata Hoffe, Sappada', 'Teatro ragazzi', 'o'],
    ['e37', 'cultura', 'Jingle Bells e In punta di dita', at(29, 15), at(29, 16, 30), 'Sala Eldorado, Fanna', 46.1827, 12.7433, 'Farsa di Natale con i burattini della compagnia L’Aprisogni, poi laboratorio di burattini da dito.', 0, U, 'Via Maniago 2, Fanna', 'Teatro ragazzi', 'o'],
    ['e38', 'cultura', 'Sette paia di scarpe di ferro', at(29, 17), at(29, 18), 'Biblioteca civica, Pordenone', 45.9586, 12.6607, 'Fabio Scaramucci racconta una fiaba friulana con canzoni popolari e oggetti, dai 5 anni. Sala Teresina Degan.', 0, U, 'Piazzale XX Settembre, Pordenone', 'Teatro ragazzi', 'o'],
    ['e39', 'cultura', 'Zootropolis 2, cinema a Prata', at(29, 20, 30), at(29, 22, 20), 'Teatro Pileo, Prata di Pordenone', 45.8924, 12.5940, 'Proiezione del film d’animazione al Teatro Pileo.', 0, U, 'Via Cesare Battisti 53, Prata di Pordenone', 'Cinema', 'o'],
    ['e40', 'cultura', 'La tombola dei libri', at(29, 20, 30), at(29, 21, 45), 'Sala consiliare, Clauzetto', 46.2300, 12.9172, 'Tombola con le storie di Fabio Scaramucci: chi vince porta a casa dei libri. Dai 6 anni, le cartelle non si pagano.', 0, U, 'Via Giacomo Fabricio 10, Clauzetto', 'Per bambini', 'o'],
    ['e41', 'cultura', 'Diavolo Rosso', at(29, 20, 45), at(29, 22), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Monologo di Giorgio Boccassi sul ciclista Giovanni Gerbi, raccontato dal nipote. Compagnia Coltelleria Einstein.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Teatro', 'o'],
    ['e42', 'cultura', 'Pirù e il cavaliere di Mezzotacco', at(30, 17), at(30, 18), 'Biblioteca civica, Pordenone', 45.9586, 12.6607, 'Burattini a guanto della compagnia Walter Broggini, dai 5 anni. Sala Teresina Degan.', 0, U, 'Piazzale XX Settembre, Pordenone', 'Teatro ragazzi', 'o'],
    ['e43', 'musica', 'Miky Martina, tra folk e radici', at(30, 20, 45), at(30, 22, 15), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Il cantautore friulano con chitarra, armonica e racconti di montagna.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Folk', 'o'],
    ['e44', 'cultura', 'Minions & Monsters, cinema a Piancavallo', at(32, 17, 30), at(32, 19, 10), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Proiezione del film d’animazione per tutta la famiglia.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Cinema', 'o'],
    ['e45', 'cultura', 'Il fabbricante di stupore', at(33, 15), at(33, 16, 30), 'Sala Eldorado, Fanna', 46.1827, 12.7433, 'Letture di Natale con Lucia Roman e laboratorio di costruzione con Mastro Mauro.', 0, U, 'Via Maniago 2, Fanna', 'Per bambini', 'o'],
    ['e46', 'cultura', 'Hansel e Gretel nel bosco di città', at(33, 16, 30), at(33, 17, 30), 'Sala San Giacomo, Paluzza', 46.5280, 13.0151, 'Narratrice e burattini della compagnia L’Aprisogni: due gemelli si perdono di notte in città.', 0, U, 'Via Roma 40, Paluzza', 'Teatro ragazzi', 'o'],
    ['e47', 'incontri', 'Nicola Zille presenta L’uomo sbagliato', at(33, 18, 30), at(33, 19, 30), 'InfoPoint, Piancavallo', 46.1065, 12.5151, 'L’autore racconta il suo giallo in dialogo con Orazio Cantiello.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Letteratura', 'o'],
    ['e48', 'cultura', 'Marco Baz Bazzoni', at(33, 20, 45), at(33, 22, 15), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Comicità e musica dal vivo.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Stand-up', 'o'],
    ['e49', 'cultura', 'La tombola dei libri', at(34, 16, 30), at(34, 17, 45), 'Sala Operaia, Cavasso Nuovo', 46.1938, 12.7686, 'Tombola con le storie di Fabio Scaramucci: chi vince porta a casa dei libri. Dai 6 anni.', 0, U, 'Piazza Plebiscito 8, Cavasso Nuovo', 'Per bambini', 'o'],
    ['e50', 'cultura', 'Gianluca Impastato, Sogno o son single?', at(34, 20, 45), at(34, 22, 15), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Spettacolo comico con Marzio Rossi su coppie e single.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Stand-up', 'o'],
    ['e51', 'cultura', 'A spasso con la Befana', at(35, 17), at(35, 18), 'Biblioteca comunale, Feletto Umberto', 46.1010, 13.2125, 'Letture animate con Fabio Scaramucci: la Befana senza scarpe cerca calzature nuove tra i personaggi delle fiabe.', 0, U, 'Via Mazzini 9, Feletto Umberto (Tavagnacco)', 'Per bambini', 'o'],
    ['e52', 'cultura', 'Hansel e Gretel nel bosco di città', at(35, 17), at(35, 18), 'Auditorium comunale, Majano', 46.1870, 13.0680, 'Narratrice e burattini della compagnia L’Aprisogni: due gemelli si perdono di notte in città.', 0, U, 'Via Zorutti 14, Majano', 'Teatro ragazzi', 'o'],
    ['e53', 'musica', 'Natale in musica', at(35, 20, 45), at(35, 22, 15), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Chiara Lo Presti e la sua band con brani dagli anni Venti ai Settanta.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Concerto', 'o'],
    ['e54', 'cultura', 'Storie dei cieli del mondo', at(36, 17, 30), at(36, 18, 30), 'Sala Cinema Teatro, Forni Avoltri', 46.5848, 12.7783, 'Fabio Scaramucci racconta costellazioni e storie del cielo di paesi diversi, con musiche e luci.', 0, U, 'Corso Italia 22, Forni Avoltri', 'Teatro ragazzi', 'o'],
    ['e55', 'cultura', 'Super Mario Galaxy, cinema a Piancavallo', at(36, 20, 45), at(36, 22, 25), 'Sala Convegni, Piancavallo', 46.1065, 12.5151, 'Proiezione del film d’animazione.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Cinema', 'o'],
    ['e56', 'cultura', 'Natale… a modo mio!', at(27, 11), at(27, 17), 'Immaginario Scientifico, Pordenone', 45.9681, 12.6868, 'Laboratorio con led, fili e batterie per costruire un oggetto di Natale. Due turni, alle 11:00 e alle 16:00, senza prenotazione.', 0, U, 'Via Vittorio Veneto 31, Pordenone (Torre)', 'Scienza', 'o'],
    ['e57', 'cultura', 'La musica prende forma', at(34, 11), at(34, 17), 'Immaginario Scientifico, Trieste', 45.6653, 13.7624, 'Intervallo di scienza sul suono e la risonanza, a partire dalla campana vibrante. Alle 11:00 e alle 16:00, senza prenotazione.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Scienza', 'o'],
    ['e58', 'cultura', 'Befane in volo', at(37, 11), at(37, 17), 'Immaginario Scientifico, Trieste', 45.6653, 13.7624, 'Laboratorio per costruire piccole Befane con fili metallici e cartone. Alle 11:00 e alle 16:00, senza prenotazione.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Scienza', 'o'],
    ['e59', 'cultura', 'La Befana e i falò', at(37, 11), at(37, 17), 'Immaginario Scientifico, Pordenone', 45.9681, 12.6868, 'Attività sul fuoco: luce, fumo e colori. Alle 11:00 e alle 16:00, senza prenotazione.', 0, U, 'Via Vittorio Veneto 31, Pordenone (Torre)', 'Scienza', 'o'],
    ['e60', 'cultura', 'Presepi e magia a Poffabro', at(35, 15), at(35, 17, 30), 'Centro visite di Poffabro', 46.2167, 12.7075, 'Camminata facile di 5 km con la guida Andrea Favret tra i presepi del borgo. Ritrovo alle 14:30, scarpe da trekking obbligatorie.', 0, U, 'Piazza di Poffabro, Frisanco', 'Visita'],
    ['e61', 'cultura', 'Kje je primadona? (Dov’è la primadonna?)', at(27, 16), at(27, 18), 'Teatro Stabile Sloveno, Trieste', 45.6441, 13.7853, 'La commedia di Ken Ludwig nella produzione del Teatro Stabile Sloveno, in sala principale.', 0, U, 'Via Petronio 4, Trieste', 'Teatro', 'o'],
    ['e62', 'cultura', 'Kje je primadona? (Dov’è la primadonna?)', at(28, 20), at(28, 22), 'Teatro Stabile Sloveno, Trieste', 45.6441, 13.7853, 'La commedia di Ken Ludwig nella produzione del Teatro Stabile Sloveno, in sala principale.', 0, U, 'Via Petronio 4, Trieste', 'Teatro', 'o'],
    ['e63', 'cultura', 'Žile (Vene)', at(35, 20), at(35, 21, 40), 'Teatro Stabile Sloveno, Trieste', 45.6441, 13.7853, 'Il testo di Lisa Wentz nella produzione del Teatro Stabile Sloveno, nel ridotto.', 0, U, 'Via Petronio 4, Trieste', 'Teatro', 'o'],
    ['e64', 'cultura', 'Zmaga (Vittoria)', at(39, 20), at(39, 21, 40), 'Teatro Stabile Sloveno, Trieste', 45.6441, 13.7853, 'Il testo di Cristina Clemente e Marc Angelet nella produzione del Teatro Stabile Sloveno, nel ridotto.', 0, U, 'Via Petronio 4, Trieste', 'Teatro', 'o'],
    ['e65', 'cultura', 'Tre sedie, ovvero la scenografia', at(31, 21, 30), at(31, 23, 30), 'Teatro Bobbio, Trieste', 45.6420, 13.7870, 'Lo spettacolo di Capodanno della Contrada.', 0, U, 'Via del Ghirlandaio 12, Trieste', 'Teatro', 'o'],
    ['e66', 'cultura', 'Prima Facie', at(41, 20, 30), at(41, 22, 10), 'Teatro Bobbio, Trieste', 45.6420, 13.7870, 'In cartellone nella stagione della Contrada.', 0, U, 'Via del Ghirlandaio 12, Trieste', 'Teatro', 'o'],
    ['e67', 'musica', 'Strauss Festival Orchester Wien', at(31, 18), at(31, 20), 'Teatro Nuovo Giovanni da Udine', 46.0668, 13.2445, 'Concerto di San Silvestro: valzer, polke e arie d’operetta con il tenore Pablo Cameselle e Shira Epstein, violino e direzione.', 0, U, 'Via Trento 4, Udine', 'Classica', 'o'],
    ['e68', 'incontri', 'Guido Barbujani, Il DNA', at(41, 11), at(41, 12, 30), 'Teatro Nuovo Giovanni da Udine', 46.0668, 13.2445, 'Dal ciclo Lezioni di storia e di scienze.', 0, U, 'Via Trento 4, Udine', 'Conferenza', 'o'],
    ['e69', 'cultura', 'Falstaff, con Emilio Solfrizzi', at(38, 20, 45), at(38, 22, 45), 'Teatro Candoni, Tolmezzo', 46.4021, 13.0068, 'Scritto e diretto da Davide Sacco, da Shakespeare e Molière. Compagnia Molière.', 0, U, 'Via XXV Aprile, Tolmezzo', 'Teatro', 'o'],
    ['e70', 'cultura', 'Falstaff, con Emilio Solfrizzi', at(39, 20, 45), at(39, 22, 45), 'Teatro Zancanaro, Sacile', 45.9555, 12.5048, 'Scritto e diretto da Davide Sacco, da Shakespeare e Molière. Compagnia Molière.', 0, U, 'Viale Zancanaro 26, Sacile', 'Teatro', 'o'],
    ['e71', 'cultura', 'Falstaff, con Emilio Solfrizzi', at(40, 20, 45), at(40, 22, 45), 'Teatro Odeon, Latisana', 45.7770, 12.9969, 'Scritto e diretto da Davide Sacco, da Shakespeare e Molière. Compagnia Molière.', 0, U, 'Via Vendramin 72, Latisana', 'Teatro', 'o'],
    ['e72', 'cultura', 'La dì che lis Pantianis a son sparidis', at(41, 17), at(41, 17, 45), 'Teatro Candoni, Tolmezzo', 46.4021, 13.0068, 'Teatro in lingua friulana del Teatri Stabil Furlan, dai 5 anni. Dura 45 minuti.', 0, U, 'Via XXV Aprile, Tolmezzo', 'Teatro ragazzi'],
    ['e73', 'cultura', 'Sorpresa!', at(41, 17, 30), at(41, 18, 30), 'Teatro Verdi, Muggia', 45.6020, 13.7678, 'Mimo e clownerie senza parole, dai 3 anni. Teatroperdavvero e Accademia Perduta Romagna Teatri.', 0, U, 'Via San Giovanni 4, Muggia', 'Teatro ragazzi', 'o'],
    ['e74', 'cultura', 'Dorita CosaSenti', at(37, 17), at(37, 18), 'Teatro Pasolini, Cervignano', 45.8226, 13.3342, 'Teatro d’attrice con oggetti sulle emozioni, dai 3 anni. Rassegna Teatro a merenda.', 0, U, 'Piazza Indipendenza 34, Cervignano del Friuli', 'Teatro ragazzi'],
    ['e75', 'cultura', 'Antigone, Roberto Latini e Manuela Kustermann', at(41, 20, 45), at(41, 23), 'Teatro Pasolini, Cervignano', 45.8226, 13.3342, 'L’Antigone di Anouilh con la regia di Roberto Latini.', 0, U, 'Piazza Indipendenza 34, Cervignano del Friuli', 'Teatro'],
    ['e76', 'musica', 'Gegè Telesforo, Jazz Radio', at(39, 20, 45), at(39, 22, 30), 'Teatro Comunale, Monfalcone', 45.8096, 13.5343, 'Quintetto jazz con pianoforte, tromba, sax contralto, basso e batteria.', 0, U, 'Corso del Popolo 20, Monfalcone', 'Jazz', 'o'],
    ...[26, 27, 28, 29, 30, 33, 34, 35, 36, 37].map(d => ['pl' + d, 'cultura', 'Planetario speciale, il cielo di Natale', at(d, 10), at(d, 18), 'Immaginario Scientifico, Trieste', 45.6653, 13.7624, 'Versione di Natale del planetario: uno spettacolo ogni dieci minuti circa durante l’apertura del museo, senza prenotazione. Fino al 6 gennaio.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Scienza']),
    ['pl31', 'cultura', 'Planetario speciale, il cielo di Natale', at(31, 10), at(31, 14), 'Immaginario Scientifico, Trieste', 45.6653, 13.7624, 'Versione di Natale del planetario: uno spettacolo ogni dieci minuti circa. Oggi il museo chiude alle 14.', 0, U, 'Magazzino 26, Porto Vecchio, Trieste', 'Scienza'],
    ...[28, 33, 34, 35].map(d => ['fl' + d, 'cultura', 'FantaLibro, Il cantico delle creature', at(d, 17), at(d, 18, 30), 'InfoPoint, Piancavallo', 46.1065, 12.5151, 'Fiabe, racconti, laboratori e giochi sull’ambiente ispirati a san Francesco, per bambini e famiglie.', 0, U, 'Piazzale Della Puppa, Piancavallo (Aviano)', 'Per bambini', 'o']),
    ...[27, 28, 29].map(d => ['sy' + d, 'cultura', 'Shen Yun', at(d, 20), at(d, 22, 30), 'Teatro Nuovo Giovanni da Udine', 46.0668, 13.2445, 'Danza classica cinese con orchestra dal vivo. Evento ospitato, organizza l’associazione Il Ponte.', 0, U, 'Via Trento 4, Udine', 'Danza', 'o']),

    ['u1', 'utenti', 'Calcetto, ci manca uno', now - 40 * M, now + 25 * M, 'Parco Moretti, Udine', 46.0660, 13.2190, 'Campo 2, portate scarpe da ginnastica.', 3, 'marta.ud', 'Via Mentana, Udine', 'Sport', U, 'sport'],
    ['u2', 'utenti', 'Chitarre in piazza', now - H, now + 3 * H, 'Piazza della Borsa, Trieste', 45.6510, 13.7700, 'Tre ragazzi che suonano cover, cappello a terra. Bravi.', 11, 'luca_ts', 'Piazza della Borsa, Trieste', 'Musica', U, 'musica'],
    ['u3', 'utenti', 'Grigliata aperta a tutti', now - 30 * M, now + 4 * H, 'Parco del Cormor, Udine', 46.0830, 13.2030, 'Portate qualcosa da mettere sulla griglia, la carbonella c’è.', 24, 'gio.friul', 'Via Cormor Alto, Udine', 'Cibo', U, 'cibo'],
    ['u4', 'utenti', 'Festa in casa dello studente', now + 4 * H, now + 9 * H, 'Viale Ungheria, Udine', 46.0590, 13.2420, 'Porta da bere. Musica fino a tardi, vicini avvisati.', 61, 'ele.uniud', 'Viale Ungheria, Udine', 'Festa', U, 'feste']
  ];
  const EVENTS = rows.map(([id, c, t, s, e, p, la, lo, d, g, user, a, tag, f, k]) => ({ id, c, t, s, e, p, ll: [lo, la], d, g: g || CROWD[id] || 0, user, a, tag, f, k, demo: !!user, price: PRICE[id], kids: KIDS.has(id), src1: SRC1[id], src2: SRC2[id], own: !!(OWN[id] || /^[stf]\d/.test(id)) }));
  const NOTES = {
    u1: [['marta.ud', 'Siamo in nove, basta uno e si gioca.']],
    u2: [['luca_ts', 'Adesso fanno i Beatles.']]
  };
  const TOWNS = { ME: [13.2350, 46.0631] };
  /* note lasciate sulla mappa: esempi inventati (demo), restano finché sono ritenute utili */
  const D = 24 * H;
  const MARKS = [
    { id: 'n1', t: 'Dal colle del castello il tramonto sulle montagne è uno spettacolo.', ll: [13.2362, 46.0649], u: 'marta.ud', up: 14, dn: 1, at: now - 9 * D, demo: true },
    { id: 'n2', t: 'Molo al tramonto: vale la passeggiata fino in fondo.', ll: [13.7622, 45.6518], u: 'luca_ts', up: 22, dn: 0, at: now - 20 * D, demo: true },
    { id: 'n3', t: 'Giro dei bastioni a piedi, meglio la mattina presto.', ll: [13.3052, 45.9093], u: 'giovi', up: 5, dn: 1, at: now - 4 * D, demo: true },
    { id: 'n4', t: 'Sotto questi portici si sta bene anche quando piove.', ll: [13.2338, 46.0622], u: 'ele', up: 1, dn: 0, at: now - 1 * D, demo: true },
    { id: 'n5', t: 'Qui quando tira la bora tenetevi il cappello.', ll: [13.7702, 45.6497], u: 'bora74', up: 7, dn: 2, at: now - 30 * D, demo: true },
    { id: 'n6', t: 'boh', ll: [13.2281, 46.0598], u: 'anonimo', up: 0, dn: 2, at: now - 2 * D, demo: true }
  ];
  return { H, M, day, CATS, EVENTS, NOTES, TOWNS, SRC, MARKS };
})();
