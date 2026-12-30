/* Esercizi: testi, difficoltà e posa 3D.
   Sistema: x avanti, y alto, z lato proprio (+ = verso l'esterno), metri e gradi.
   posa(t, w): t = 0 partenza, 1 = punto chiave; w = fase grezza 0..1 della ripetizione.
   p bacino, a inclinazione busto (0 in piedi, 90 prono, -90 supino), c petto, r rollio, n testa,
   h/hs mano assoluta/relativa alla spalla, e gomito, f/fs caviglia assoluta/relativa all'anca, k ginocchio, ft piede, hd dita */
const mx = (a, b, t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t;
const D = Math.PI / 180, sn = d => Math.sin(d * D), cs = d => Math.cos(d * D), TAU = Math.PI * 2;
const BAR = 2.35;

const stand = (o = {}) => ({ p: [0, .965, 0], a: 0, hs: [.05, -.52, .09], e: [-1, 0, .3], f: [0, .08, .11], k: [1, 0, .1], ft: 0, ...o });

/* corpo teso dai piedi (o ginocchia) alle spalle */
function push({ sy, hx = 0, hz = .25, hy = .05, ax = -1.29, ay = .17, ft = -78, z = 0, e = [-1, .15, .8], hd = 0, more = {} }) {
  const th = Math.asin((sy - ay) / 1.35) / D, d = [cs(th), sn(th)];
  return { p: [ax + d[0] * .9, ay + d[1] * .9, z], a: 90 - th, n: -14, h: [hx, hy, hz], e, hd, f: [ax, ay, .08], k: [0, -1, 0], ft, ...more };
}
function kneePush(sy) {
  const kx = -.88, ky = .06, th = Math.asin((sy - ky) / .93) / D, d = [cs(th), sn(th)];
  return { p: [kx + d[0] * .48, ky + d[1] * .48, 0], a: 90 - th, n: -14, h: [0, .05, .25], e: [-1, .15, .8], hd: 0, f: [kx - .34, ky + .25, .08], k: [.2, -1, 0], ft: 150 };
}
/* appeso: posizione delle spalle rispetto alla sbarra */
function hang({ sx = 0, sy = 1.75, a = 0, hz = .27, e = [0, -1, .9], fs = [-.12, -.84, .0], k = [1, 0, 0], ft = -70, hy = BAR - .07, n = 0, more = {} }) {
  return { p: [sx - .45 * sn(a), sy - .45 * cs(a), 0], a, n, h: [0, hy, hz], e, fs, k, ft, hd: 90, ...more };
}
const squatP = (t, o = {}) => ({ p: [mx(0, -.23, t), mx(.965, .46, t), 0], a: mx(0, 40, t), n: mx(0, -22, t), hs: mx([.05, -.52, .09], [.5, .0, -.04], t), e: [-.2, -1, .5], f: [0, .08, .19], k: [1, 0, .35], ft: 0, ...o });
const quad = (o = {}) => ({ p: [0, .53, 0], a: 88, n: -10, h: [.45, .05, .19], e: [-1, 0, .3], hd: 0, f: [-.42, .06, .1], k: [1, -1, 0], ft: 180, ...o });
const supine = (o = {}) => ({ p: [0, .11, 0], a: -90, n: 6, h: [.02, .05, .3], e: [0, -.3, 1], hd: 0, fs: [.85, -.03, 0], k: [0, 1, 0], ft: 70, ...o });
const keys = (ks, w) => { // [[tempo, posa]...]: il mix lo fa il motore
  let i = 0; while (i < ks.length - 2 && w > ks[i + 1][0]) i++;
  const [t0, A] = ks[i], [t1, B] = ks[i + 1]; let u = Math.min(1, Math.max(0, (w - t0) / (t1 - t0))); u = u * u * (3 - 2 * u);
  return { mix: [A, B, u] };
};

/* campi: n nome, fam famiglia, d difficoltà, m muscoli principali, s secondari, eq attrezzo richiesto, set attrezzi in scena,
   no zone da evitare, tp tempo [andata, tenuta, ritorno, pausa], up la prima fase è salita, kind reps|hold|cyc,
   alt alterna i lati, uni un lato per volta, x moltiplicatore ripetizioni, bw quota di peso corporeo mossa, imp impatto */
/* personaggi: corpo, capelli e colori di partenza */
const CHARS = {
  luna: { n: 'Luna', f: 1, hair: 'coda', hc: '#4a1d14', skin: 1, kit: 0, band: 1 },
  vera: { n: 'Vera', f: 1, hair: 'ricci', hc: '#1d0f0c', skin: 4, kit: 1, band: 1 },
  nina: { n: 'Nina', f: 1, hair: 'caschetto', hc: '#b5481f', skin: 0, kit: 2, band: 0 },
  elio: { n: 'Elio', hair: 'corti', hc: '#3a1420', skin: 1, kit: 0, band: 1 },
  bruno: { n: 'Bruno', hair: 'rasati', hc: '#1d0f0c', skin: 4, kit: 3, band: 0, beard: 1 },
  dario: { n: 'Dario', hair: 'mossi', hc: '#2c1a12', skin: 2, kit: 2, band: 0, beard: 1 }
};
const SKINS = [['Chiara', '#f8dfd0'], ['Rosata', '#efcdb6'], ['Olivastra', '#d9a883'], ['Bruna', '#a9714e'], ['Scura', '#70442f']];
const KITS = [['Corallo', '#5b1530', '#ff5a36'], ['Sole', '#4a2140', '#ffd84a'], ['Mare', '#124a5e', '#5cc8d8'], ['Notte', '#1e1a2c', '#fff1e6']];
const EX = {
  /* ---------- spinta ---------- */
  wallpush: { n: 'Push-up al muro', fam: 'push', d: 1, m: ['petto'], s: ['tricipiti', 'spalle'], tp: [2, .3, 1.3, .2], bw: .25, x: 1.3, set: [['wall', .22]],
    c: ['Corpo in una linea sola, dalla testa ai talloni', 'Porta il petto verso il muro, gomiti a 45°'], er: 'Spingere il bacino indietro mentre scendi.', yaw: 24,
    pose: t => { const th = mx(80, 66, t), ax = -.56; return { p: [ax + .9 * cs(th), .08 + .9 * sn(th), 0], a: 90 - th, h: [.17, 1.28, .24], e: [-.3, -1, .7], hd: 90, f: [ax, .08, .08], k: [1, 0, 0], ft: 0 }; } },
  incline: { n: 'Push-up inclinato', fam: 'push', d: 2, m: ['petto'], s: ['tricipiti', 'spalle', 'addome'], tp: [2, .3, 1.2, .2], bw: .45, eq: 'panca', no: ['polsi'], set: [['bench', .06]],
    c: ['Mani al bordo, poco più larghe delle spalle', 'Glutei e addome attivi per tutto il movimento'], er: 'Lasciar cadere la testa in avanti.', pose: t => push({ sy: mx(1.03, .68, t), hy: .5, ax: -1.13, hx: -.02 }) },
  kneepush: { n: 'Push-up sulle ginocchia', fam: 'push', d: 2.5, m: ['petto'], s: ['tricipiti', 'spalle'], tp: [2, .3, 1.2, .2], bw: .5, no: ['polsi'],
    c: ['Linea dritta dalle ginocchia alla testa', 'Scendi col petto tra le mani'], er: 'Piegarsi sui fianchi invece che sui gomiti.', pose: t => kneePush(mx(.58, .2, t)) },
  pushup: { n: 'Push-up', fam: 'push', d: 4, m: ['petto'], s: ['tricipiti', 'spalle', 'addome'], tp: [1.8, .2, 1.1, .2], bw: .64, no: ['polsi'],
    c: ['Mani sotto le spalle, dita aperte', 'Gomiti a 45°, non a T', 'In alto spingi via il pavimento'], er: 'Bacino che cede: stringi i glutei.', pose: t => push({ sy: mx(.6, .19, t), hx: -.02 }) },
  diamond: { n: 'Push-up a diamante', fam: 'push', d: 5.5, m: ['tricipiti', 'petto'], s: ['spalle', 'addome'], tp: [2, .2, 1.2, .2], bw: .64, x: .8, no: ['polsi', 'gomiti'],
    c: ['Pollici e indici a formare un rombo', 'Gomiti vicini al corpo'], er: 'Aprire i gomiti verso l’esterno.', pose: t => push({ sy: mx(.58, .21, t), hz: .06, hx: 0, e: [-1, .1, .55] }) },
  decline: { n: 'Push-up declinato', fam: 'push', d: 6, m: ['petto', 'spalle'], s: ['tricipiti', 'addome'], tp: [2, .2, 1.2, .2], bw: .72, x: .8, eq: 'panca', no: ['polsi', 'spalle'], set: [['bench', -1.38]],
    c: ['Piedi sulla panca, mani a terra', 'Addome duro: niente schiena arcuata'], er: 'Guardare avanti e schiacciare il collo.', pose: t => push({ sy: mx(.6, .2, t), ay: .6, ax: -1.3 }) },
  pseudo: { n: 'Push-up in planche lean', fam: 'push', d: 7.5, m: ['spalle', 'petto'], s: ['tricipiti', 'addome'], tp: [2.2, .3, 1.4, .3], bw: .72, x: .6, no: ['polsi', 'spalle'],
    c: ['Spalle ben oltre le mani', 'Scapole spinte in fuori in alto'], er: 'Perdere l’inclinazione quando sali.', pose: t => push({ sy: mx(.55, .2, t), hx: -.24, hz: .24 }) },
  archer: { n: 'Push-up dell’arciere', fam: 'push', d: 7, m: ['petto', 'tricipiti'], s: ['spalle', 'addome'], tp: [2.2, .3, 1.4, .3], bw: .7, x: .6, alt: 1, no: ['polsi', 'spalle', 'gomiti'], yaw: -48,
    c: ['Mani molto larghe', 'Scendi su un braccio, l’altro resta teso'], er: 'Ruotare il busto per aiutarti.', pose: t => push({ sy: mx(.47, .2, t), hz: .46, z: .2 * t, e: [-.6, .4, 1] }) },

  /* ---------- spinta verticale ---------- */
  benchdip: { n: 'Dip su panca', fam: 'vpush', d: 2.5, m: ['tricipiti'], s: ['spalle', 'petto'], tp: [2, .2, 1.2, .2], bw: .45, eq: 'panca', no: ['spalle', 'polsi'], set: [['bench', -.3]],
    c: ['Schiena vicina alla panca', 'Scendi finché le braccia sono parallele al suolo'], er: 'Spalle che salgono alle orecchie.', pose: t => ({ p: [mx(.09, .11, t), mx(.61, .34, t), 0], a: 2, h: [-.1, .5, .21], e: [-1, 0, .1], hd: 0, f: [.8, .08, .1], k: [0, 1, 0], ft: 30 }) },
  pike: { n: 'Pike push-up', fam: 'vpush', d: 4, m: ['spalle'], s: ['tricipiti', 'petto'], tp: [2, .2, 1.2, .2], bw: .5, x: .8, no: ['polsi', 'spalle'],
    c: ['Bacino alto, corpo a V rovesciata', 'Porta la testa davanti alle mani, a triangolo'], er: 'Trasformarlo in un push-up normale.', pose: t => ({ p: [mx(-.3, -.06, t), mx(.96, .81, t), 0], a: mx(140, 149, t), n: -12, h: [.08, .05, .23], e: [-1, .2, .7], hd: 0, f: [-.56, .15, .1], k: [1, 0, 0], ft: -55 }) },
  dips: { n: 'Dip alle parallele', fam: 'vpush', d: 6, m: ['petto', 'tricipiti'], s: ['spalle'], tp: [2, .2, 1.2, .3], bw: .95, x: .8, eq: 'parallele', no: ['spalle', 'gomiti'], set: [['pbars', 0]],
    c: ['Spalle basse e lontane dalle orecchie', 'Busto appena inclinato, gomiti indietro'], er: 'Scendere troppo e perdere le spalle.', pose: t => { const sx = mx(0, .13, t), sy = mx(1.66, 1.36, t), a = mx(4, 24, t); return { p: [sx - .45 * sn(a), sy - .45 * cs(a), 0], a, n: -10, h: [0, 1.12, .27], e: [-1, 0, .1], hd: -90, fs: [-.22, -.68, 0], k: [1, 0, 0], ft: -110 }; } },
  handstand: { n: 'Verticale al muro', fam: 'vpush', d: 7, kind: 'hold', hold: 20, m: ['spalle'], s: ['tricipiti', 'addome', 'avambracci'], bw: 1, no: ['polsi', 'spalle', 'schiena'], set: [['wall', -.26, 180]],
    c: ['Pancia verso il muro, solo le punte toccano', 'Spingi il suolo: spalle alle orecchie', 'Costole chiuse, glutei stretti'], er: 'Schiena a banana.', pose: () => ({ p: [-.02, 1.06, 0], a: 179, n: -6, h: [.02, .05, .23], e: [1, 0, .3], hd: 0, f: [-.11, 1.93, .07], k: [-1, 0, 0], ft: 100 }) },

  /* ---------- tirata ---------- */
  angel: { n: 'Angelo a terra', fam: 'pull', d: 1, m: ['dorso'], s: ['spalle', 'lombari'], tp: [2, .4, 2, .2], up: 1, x: 1.1, yaw: -35,
    c: ['Prono, petto appena staccato', 'Braccia tese che disegnano un arco fino ai fianchi'], er: 'Spingere con la schiena invece che con le scapole.',
    pose: t => { const g = mx(12, 172, t); return { p: [0, .11, 0], a: 88, c: 74, n: -12, hs: [.52 * cs(g), -.02, .52 * sn(g) * .95 + .02], e: [0, 1, .2], fs: [-.86, .04, .03], k: [0, -1, 0], ft: 185 }; } },
  superman: { n: 'Superman', fam: 'pull', d: 2, m: ['lombari', 'dorso'], s: ['glutei', 'spalle'], tp: [1.5, 1.2, 1.5, .2], up: 1, no: ['schiena'],
    c: ['Solleva insieme braccia, petto e gambe', 'Sguardo a terra, collo lungo'], er: 'Strappare verso l’alto.', pose: t => ({ p: [0, .11, 0], a: mx(90, 82, t), c: mx(90, 64, t), n: mx(0, -8, t), hs: [.52, mx(-.03, .12, t), .06], e: [0, 1, .2], fs: [mx(-.86, -.83, t), mx(-.03, .22, t), .03], k: [0, -1, 0], ft: 180 }) },
  row: { n: 'Rematore australiano', fam: 'pull', d: 3, m: ['dorso'], s: ['bicipiti', 'spalle', 'addome'], tp: [1.2, .5, 2, .2], up: 1, bw: .6, eq: 'sbarra bassa', set: [['lowbar', 0]],
    c: ['Corpo teso come una tavola, talloni a terra', 'Tira la sbarra al petto e stringi le scapole'], er: 'Bacino che cade.', yaw: 28,
    pose: t => { const sy = mx(.37, .77, t), ax = 1.31, th = Math.asin((sy - .1) / 1.35) / D; return { p: [ax - .9 * cs(th), .1 + .9 * sn(th), 0], a: th - 90, n: 10, h: [0, .88, .26], e: [.2, -1, .5], hd: 90, f: [ax, .1, .08], k: [0, 1, 0], ft: 70 }; } },
  scap: { n: 'Trazione scapolare', fam: 'pull', d: 3.5, m: ['dorso'], s: ['spalle', 'avambracci'], tp: [1, 1, 1.2, .3], up: 1, x: .9, bw: 1, eq: 'sbarra', no: ['spalle'], set: [['bar', 0]],
    c: ['Braccia tese: si muovono solo le scapole', 'Abbassa le spalle, il petto sale'], er: 'Piegare i gomiti.', pose: t => hang({ sy: mx(1.74, 1.81, t), a: mx(0, -10, t) }) },
  negative: { n: 'Trazione negativa', fam: 'pull', d: 4.5, m: ['dorso', 'bicipiti'], s: ['avambracci', 'addome'], tp: [4.5, .3, 1.5, .4], bw: 1, x: .5, eq: 'sbarra', no: ['gomiti'], set: [['bar', 0]],
    c: ['Parti in alto, con un saltello o una sedia', 'Scendi in quattro o cinque secondi, senza cedere'], er: 'Lasciarsi cadere a metà.', pose: t => EX.pullup.pose(1 - t) },
  chinup: { n: 'Trazione presa supina', fam: 'pull', d: 5.5, m: ['bicipiti', 'dorso'], s: ['avambracci', 'addome'], tp: [1.3, .3, 2, .4], up: 1, bw: 1, x: .7, eq: 'sbarra', no: ['gomiti'], set: [['bar', 0]],
    c: ['Palmi verso di te, larghezza spalle', 'Gomiti giù, verso i fianchi'], er: 'Fermarsi prima della distensione.', pose: t => hang({ sx: -.13 * t, sy: mx(1.75, 2.17, t), a: mx(0, -14, t), hz: .18, e: [.8, -1, .1], n: mx(0, -6, t), fs: [mx(-.06, .08, t), -.82, 0] }) },
  pullup: { n: 'Trazione alla sbarra', fam: 'pull', d: 6, m: ['dorso'], s: ['bicipiti', 'avambracci', 'addome'], tp: [1.3, .3, 2, .4], up: 1, bw: 1, x: .7, eq: 'sbarra', no: ['spalle', 'gomiti'], set: [['bar', 0]],
    c: ['Prima le scapole, poi le braccia', 'Porta il petto verso la sbarra', 'Scendi fino a braccia tese'], er: 'Scalciare per salire.', pose: t => hang({ sx: -.14 * t, sy: mx(1.75, 2.16, t), a: mx(0, -14, t), hz: mx(.29, .29, t), e: [.1, -1, .8], n: mx(0, -6, t), fs: [mx(-.1, .05, t), -.82, 0] }) },
  tucklever: { n: 'Front lever raccolto', fam: 'pull', d: 7.5, kind: 'hold', hold: 10, m: ['dorso', 'addome'], s: ['spalle', 'avambracci'], bw: 1, eq: 'sbarra', no: ['spalle', 'gomiti', 'schiena'], set: [['bar', 0]],
    c: ['Schiena parallela al suolo', 'Braccia tese, spingi la sbarra verso i fianchi'], er: 'Piegare i gomiti per tenere la posizione.', yaw: 25, pose: () => ({ p: [.12, 1.86, 0], a: -90, n: 12, h: [0, BAR - .07, .24], e: [0, 1, .4], hd: 90, fs: [.16, .24, 0], k: [-1, .7, 0], ft: 20 }) },
  frontlever: { n: 'Front lever', fam: 'pull', d: 9.5, kind: 'hold', hold: 6, m: ['dorso', 'addome'], s: ['spalle', 'glutei'], bw: 1, eq: 'sbarra', no: ['spalle', 'gomiti', 'schiena'], set: [['bar', 0]],
    c: ['Corpo in una linea, parallelo al suolo', 'Glutei e quadricipiti contratti'], er: 'Bacino che scende: torna alla versione raccolta.', yaw: 25, pose: () => ({ p: [.12, 1.86, 0], a: -90, n: 10, h: [0, BAR - .07, .24], e: [0, 1, .4], hd: 90, fs: [.86, .0, -.03], k: [0, 1, 0], ft: 10 }) },
  muscleup: { n: 'Muscle-up', fam: 'pull', d: 9, m: ['dorso', 'petto'], s: ['tricipiti', 'bicipiti', 'addome'], tp: [2.6, .5, 2.6, .6], up: 1, bw: 1, x: .35, eq: 'sbarra', no: ['spalle', 'gomiti', 'polsi'], set: [['bar', 0]],
    c: ['Trazione esplosiva, sbarra allo sterno', 'Petto avanti sopra la sbarra, poi spingi'], er: 'Passare un gomito alla volta.', yaw: -20,
    pose: t => { const A = hang({ sx: -.04, sy: 1.75 }), B = hang({ sx: -.33, sy: 2.18, a: -22, e: [-.2, -1, .6], fs: [.2, -.8, 0] }), C = hang({ sx: .1, sy: 2.62, a: 38, e: [-1, .5, .3], hy: BAR + .03, fs: [.1, -.82, 0] }), E = hang({ sx: .05, sy: 2.93, a: 6, e: [-1, 0, .2], hy: BAR + .06, fs: [.02, -.85, 0] }); return keys([[0, A], [.45, B], [.72, C], [1, E]], t); } },
  deadhang: { n: 'Appesi alla sbarra', fam: 'grip', d: 1.5, kind: 'hold', hold: 25, m: ['avambracci'], s: ['dorso', 'spalle'], bw: 1, eq: 'sbarra', no: ['spalle'], set: [['bar', 0]],
    c: ['Presa piena, spalle attive', 'Respira lento'], er: 'Collo incassato tra le spalle.', pose: t => hang({ sy: 1.755 + .01 * t, a: -2 }) },

  /* ---------- gambe ---------- */
  boxsquat: { n: 'Squat alla sedia', fam: 'legs', d: 1, m: ['quadricipiti', 'glutei'], s: ['femorali'], tp: [2, .4, 1.4, .2], bw: .7, set: [['bench', -.48]],
    c: ['Spingi il bacino indietro e sfiora la sedia', 'Risali premendo con tutto il piede'], er: 'Lasciarsi cadere sulla seduta.', pose: t => squatP(t * .82, { p: [mx(0, -.29, t), mx(.965, .57, t), 0] }) },
  squat: { n: 'Squat', fam: 'legs', d: 2.5, m: ['quadricipiti', 'glutei'], s: ['femorali', 'addome'], tp: [1.8, .2, 1.2, .2], bw: .7, x: 1.3,
    c: ['Piedi larghi come le spalle', 'Ginocchia in linea con le punte', 'Petto alto fino in fondo'], er: 'Talloni che si staccano.', pose: t => squatP(t) },
  lunge: { n: 'Affondo indietro', fam: 'legs', d: 3.5, m: ['quadricipiti', 'glutei'], s: ['femorali', 'polpacci'], tp: [1.6, .2, 1.2, .2], bw: .75, x: 1.2, alt: 1, no: ['ginocchia'],
    c: ['Passo lungo all’indietro', 'Il ginocchio dietro sfiora terra'], er: 'Spingere con la gamba dietro.', pose: t => ({ p: [mx(0, -.32, t), mx(.965, .57, t), 0], a: mx(0, 8, t), hs: mx([.05, -.52, .09], [.2, -.38, -.1], t), e: [-1, -.4, .6], R: { f: [mx(0, -.78, t), .08 + .12 * t + .12 * Math.sin(Math.PI * t), .1], ft: -62 * t, k: [1, 0, 0] }, L: { f: [0, .08, .1], ft: 0, k: [1, 0, 0] } }) },
  bulgarian: { n: 'Squat bulgaro', fam: 'legs', d: 5, m: ['quadricipiti', 'glutei'], s: ['femorali', 'addome'], tp: [2, .2, 1.3, .2], bw: .8, x: .8, uni: 1, eq: 'panca', no: ['ginocchia'], set: [['bench', -.82]],
    c: ['Collo del piede sulla panca', 'Scendi dritto, il peso è davanti'], er: 'Piede davanti troppo vicino.', pose: t => ({ p: [mx(-.17, -.27, t), mx(.93, .6, t), 0], a: mx(4, 16, t), hs: [.18, -.4, -.02], e: [-1, -.3, .7], R: { f: [-.8, .53, .09], ft: -165, k: [1, -.6, 0] }, L: { f: [.1, .08, .1], ft: 0, k: [1, 0, 0] } }) },
  cossack: { n: 'Squat cosacco', fam: 'legs', d: 5.5, m: ['quadricipiti', 'glutei'], s: ['femorali'], tp: [2, .3, 1.5, .2], bw: .75, x: .8, alt: 1, no: ['ginocchia'], yaw: -72,
    c: ['Gambe molto larghe', 'Scendi su un lato, l’altra gamba resta tesa'], er: 'Tallone che si alza sul lato piegato.', pose: t => ({ p: [mx(0, -.2, t), mx(.84, .45, t), .4 * t], a: mx(0, 38, t), n: -18 * t, hs: mx([.1, -.4, -.1], [.46, -.04, -.12], t), e: [-.2, -1, .5], R: { f: [0, .08, .47], k: [1, 0, .5], ft: 0 }, L: { f: [0, .08, .47], k: [1, 0, 0], ft: mx(0, 55, t) } }) },
  jumpsquat: { n: 'Squat con salto', fam: 'legs', d: 5, kind: 'reps', cyc: 1, m: ['quadricipiti', 'glutei'], s: ['polpacci'], tp: [1.9, 0, 0, 0], bw: .8, x: 1, imp: 1, no: ['ginocchia', 'caviglie', 'schiena'],
    c: ['Atterra morbido, sulle punte e poi talloni', 'Il salto parte dalle anche'], er: 'Ginocchia che cadono in dentro.', pose: (t, w) => { const J = squatP(0, { p: [0, 1.26, 0], f: [0, .37, .15], ft: -50, hs: [-.1, -.5, .16] }), T = squatP(0, { p: [0, 1.03, 0], f: [0, .15, .17], ft: -38 }), B = squatP(.8); return keys([[0, squatP(0)], [.38, B], [.55, T], [.68, J], [.81, T], [.9, squatP(.35)], [1, squatP(0)]], w); } },
  pistol: { n: 'Pistol squat', fam: 'legs', d: 8, m: ['quadricipiti', 'glutei'], s: ['femorali', 'addome', 'polpacci'], tp: [2.4, .3, 1.6, .3], bw: .9, x: .5, uni: 1, no: ['ginocchia', 'caviglie'],
    c: ['Gamba libera tesa in avanti', 'Braccia avanti a fare contrappeso'], er: 'Tallone che si stacca in fondo.', pose: t => ({ p: [mx(0, -.21, t), mx(.965, .4, t), -.05], a: mx(0, 44, t), n: -24 * t, hs: mx([.35, -.36, 0], [.52, .04, -.02], t), e: [-.2, -1, .5], R: { fs: mx([.3, -.76, -.02], [.84, .06, -.02], t), k: [0, 1, 0], ft: 45 }, L: { f: [0, .08, .05], k: [1, 0, .1], ft: 0 } }) },
  wallsit: { n: 'Sedia al muro', fam: 'legs2', d: 2, kind: 'hold', hold: 30, m: ['quadricipiti'], s: ['glutei', 'polpacci'], bw: .7, no: ['ginocchia'], set: [['wall', -.3, 180]],
    c: ['Schiena piatta contro il muro', 'Ginocchia a 90°, peso sui talloni'], er: 'Appoggiare le mani sulle cosce.', pose: () => ({ p: [-.17, .54, 0], a: 0, hs: [.06, -.5, .1], e: [-1, 0, .3], f: [.28, .08, .12], k: [1, 1, 0], ft: 0 }) },
  calf: { n: 'Calf raise', fam: 'legs2', d: 1.5, m: ['polpacci'], s: [], tp: [1, .8, 1.6, .2], up: 1, bw: 1, x: 1.6, no: ['caviglie'],
    c: ['Sali sull’avampiede, fino in cima', 'Un attimo fermo, poi scendi lento'], er: 'Rimbalzare in basso.', pose: t => stand({ p: [.02 * t, .965 + .09 * t, 0], f: [0, .08 + .09 * t, .1], ft: -38 * t }) },
  bridge: { n: 'Ponte glutei', fam: 'hinge', d: 1.5, m: ['glutei'], s: ['femorali', 'lombari'], tp: [1.2, 1, 1.6, .2], up: 1, bw: .5, x: 1.3, yaw: 25,
    c: ['Piedi vicini ai glutei', 'Sali spingendo coi talloni, stringi in cima'], er: 'Inarcare la schiena invece di usare i glutei.', pose: t => bridgeP(t) },
  slbridge: { n: 'Ponte a una gamba', fam: 'hinge', d: 4, m: ['glutei', 'femorali'], s: ['lombari', 'addome'], tp: [1.2, 1, 1.8, .2], up: 1, bw: .6, uni: 1, yaw: 25,
    c: ['Una gamba tesa, bacino in piano', 'Spingi dal tallone a terra'], er: 'Bacino che ruota.', pose: t => { const o = bridgeP(t); return { ...o, R: { fs: mx([.72, .42, 0], [.77, .32, 0], t), k: [0, 1, 0], ft: 60 }, L: { f: o.f, k: o.k, ft: 0 } }; } },
  goodmorning: { n: 'Cerniera d’anca', fam: 'hinge', d: 2.5, m: ['femorali'], s: ['glutei', 'lombari'], tp: [2, .3, 1.4, .2], bw: .4, x: 1.2, no: ['schiena'],
    c: ['Bacino indietro, schiena lunga', 'Fermati quando senti tirare dietro le cosce'], er: 'Arrotondare la schiena.', pose: t => stand({ p: [mx(0, -.2, t), mx(.965, .9, t), 0], a: mx(0, 72, t), n: -20 * t, hs: mx([.05, -.5, .04], [-.02, -.4, .06], t), h: null, k: [1, 0, 0] }) },
  slrdl: { n: 'Stacco a una gamba', fam: 'hinge', d: 5, m: ['femorali', 'glutei'], s: ['lombari', 'polpacci'], tp: [2.2, .4, 1.6, .2], bw: .6, x: .8, uni: 1, no: ['schiena', 'caviglie'],
    c: ['Busto e gamba formano una T', 'Ginocchio d’appoggio morbido'], er: 'Aprire l’anca verso l’esterno.', pose: t => ({ p: [mx(0, -.06, t), mx(.965, .92, t), -.05], a: mx(0, 80, t), n: -14 * t, hs: mx([.05, -.52, .09], [.06, -.5, 0], t), e: [-1, 0, .3], R: { fs: mx([0, -.85, 0], [-.85, -.02, -.02], t), k: [.2, -1, 0], ft: mx(-10, -100, t) }, L: { f: [0, .08, .05], k: [1, 0, 0], ft: 0 } }) },

  /* ---------- core ---------- */
  deadbug: { n: 'Dead bug', fam: 'core', d: 1, m: ['addome'], s: ['obliqui'], tp: [1.8, .4, 1.6, .2], alt: 1, x: 1.1, yaw: 25,
    c: ['Zona lombare incollata a terra', 'Allunga braccio e gamba opposti, espirando'], er: 'Staccare la schiena.', pose: t => supine({ e: [0, 0, 1], R: { hs: [0, .53, -.02], fs: mx([.42, .42, 0], [.84, .05, 0], t), k: [-.4, 1, 0], ft: mx(20, 60, t), hd: null }, L: { hs: mx([0, .53, -.02], [-.52, .06, 0], t), fs: [.42, .42, 0], k: [-.4, 1, 0], ft: 20, hd: null }, hd: null, h: null }) },
  plank: { n: 'Plank', fam: 'coreS', d: 1.5, kind: 'hold', hold: 30, m: ['addome'], s: ['spalle', 'glutei'], bw: .6,
    c: ['Gomiti sotto le spalle', 'Bacino in linea, glutei stretti', 'Tira i gomiti verso i piedi'], er: 'Bacino troppo alto o che crolla.', pose: () => { const o = push({ sy: .36 }); return { ...o, h: [.26, .05, .17], e: [-.4, -1, 0], hd: 0 }; } },
  sideplank: { n: 'Plank laterale', fam: 'coreS', d: 2.5, kind: 'hold', hold: 40, uni: 1, m: ['obliqui'], s: ['spalle', 'glutei'], bw: .6, no: ['spalle'], yaw: 160,
    c: ['Gomito sotto la spalla', 'Spingi il fianco verso l’alto'], er: 'Petto che ruota a terra.', pose: () => { const th = 17, ax = -1.29, ay = .1, d = [cs(th), sn(th)]; const sx = ax + 1.35 * d[0]; return { p: [ax + .9 * d[0], ay + .9 * d[1], 0], a: 90 - th, r: 90, R: { h: [sx + .06, .05, -.25], e: [0, -1, .2], hd: [0, 0, -1], f: [ax, .07, 0], k: [0, 0, -1], ft: [.1, .1, -1] }, L: { hs: [-.02, .53, 0], e: [0, 0, 1], f: [ax + .02, .17, 0], k: [0, 0, 1], ft: [.1, .1, 1] } }; } },
  hollow: { n: 'Hollow hold', fam: 'coreS', d: 4.5, kind: 'hold', hold: 25, m: ['addome'], s: ['quadricipiti'], no: ['schiena'], yaw: 25,
    c: ['Lombari schiacciati a terra', 'Più scendi con le gambe, più è duro'], er: 'Arco sotto la schiena: alza le gambe.', pose: () => supine({ a: -84, c: -60, n: 4, h: null, hd: null, hs: [-.46, .24, -.04], e: [0, 0, 1], fs: [.82, .24, -.05], ft: 40 }) },
  legraise: { n: 'Alzate di gambe', fam: 'core', d: 3, m: ['addome'], s: ['quadricipiti'], tp: [1.4, .3, 2.2, .2], up: 1, no: ['schiena'], yaw: 25,
    c: ['Mani lungo i fianchi, schiena a terra', 'Scendi lento e fermati prima del suolo'], er: 'Slancio nella salita.', pose: t => { const g = mx(6, 86, t); return supine({ fs: [.85 * cs(g), .85 * sn(g), -.05], ft: g + 60 }); } },
  birddog: { n: 'Bird dog', fam: 'core', d: 1.2, m: ['lombari', 'addome'], s: ['glutei', 'spalle'], tp: [1.6, 1, 1.4, .2], up: 1, alt: 1,
    c: ['Braccio e gamba opposti in linea', 'Bacino fermo, come con un bicchiere sopra'], er: 'Alzare troppo la gamba.', pose: t => { const o = quad(); return { ...o, R: { h: o.h, f: mx([-.42, .06, .1], [-.86, .53, .08], t), k: [1, -1, 0], ft: 180, hd: 0 }, L: { h: mx([.45, .05, .19], [.98, .58, .17], t), f: o.f, k: o.k, ft: 180, hd: 0 } }; } },
  climber: { n: 'Mountain climber', fam: 'core', d: 3.2, kind: 'time', cyc: 1, hold: 30, m: ['addome'], s: ['spalle', 'quadricipiti'], tp: [.9, 0, 0, 0], imp: 0, no: ['polsi'],
    c: ['Spalle sopra le mani', 'Ginocchia veloci, bacino basso'], er: 'Rimbalzare con i fianchi.', pose: (t, w) => { const o = push({ sy: .6, hx: -.02 }), s = (1 - Math.cos(w * TAU)) / 2; const leg = q => ({ h: o.h, hd: 0, f: [mx(-1.29, -.62, q), .17 + .07 * Math.sin(Math.PI * q), .08], k: [.4, -1, 0], ft: -75 }); return { ...o, R: leg(s), L: leg(1 - s) }; } },
  hangknee: { n: 'Ginocchia al petto in sospensione', fam: 'core', d: 4.5, m: ['addome'], s: ['avambracci', 'quadricipiti'], tp: [1.2, .4, 1.8, .3], up: 1, bw: 1, x: .9, eq: 'sbarra', no: ['spalle'], set: [['bar', 0]],
    c: ['Porta le ginocchia oltre l’altezza delle anche', 'Niente oscillazioni'], er: 'Usare lo slancio.', pose: t => hang({ a: mx(0, -16, t), sx: -.03 * t, fs: mx([-.05, -.85, 0], [.3, -.16, 0], t), k: [1, .6, 0], ft: mx(-60, -30, t) }) },
  hangleg: { n: 'Gambe tese alla sbarra', fam: 'core', d: 6.5, m: ['addome'], s: ['avambracci', 'quadricipiti'], tp: [1.4, .4, 2, .3], up: 1, bw: 1, x: .7, eq: 'sbarra', no: ['spalle', 'schiena'], set: [['bar', 0]],
    c: ['Gambe tese fino all’orizzontale o oltre', 'Ruota il bacino verso di te'], er: 'Dondolare.', pose: t => { const g = mx(-92, 12, t); return hang({ a: mx(0, -18, t), sx: -.05 * t, fs: [.85 * cs(g), .85 * sn(g), -.04], ft: g + 30 }); } },
  tucksit: { n: 'L-sit raccolto', fam: 'coreS', d: 5, kind: 'hold', hold: 15, m: ['addome', 'tricipiti'], s: ['spalle', 'quadricipiti'], bw: 1, no: ['polsi'], set: [['mini', 0]],
    c: ['Braccia tese, spalle basse', 'Ginocchia al petto, piedi staccati'], er: 'Spalle alle orecchie.', pose: () => ({ p: [.02, .4, 0], a: -4, h: [0, .3, .23], e: [-1, 0, .2], hd: -90, fs: [.34, -.1, 0], k: [.5, 1, 0], ft: -10 }) },
  lsit: { n: 'L-sit', fam: 'coreS', d: 7, kind: 'hold', hold: 12, m: ['addome', 'quadricipiti'], s: ['tricipiti', 'spalle'], bw: 1, no: ['polsi'], set: [['mini', 0]],
    c: ['Gambe tese e parallele al suolo', 'Spingi forte verso il basso'], er: 'Ginocchia che si piegano.', pose: () => ({ p: [.0, .42, 0], a: -5, h: [.02, .3, .23], e: [-1, 0, .2], hd: -90, fs: [.85, .03, -.05], k: [0, 1, 0], ft: 25 }) },

  /* ---------- condizionamento e riscaldamento ---------- */
  jack: { n: 'Jumping jack', fam: 'cond', d: 1.5, kind: 'time', cyc: 1, hold: 35, m: ['polpacci', 'spalle'], s: ['quadricipiti'], tp: [1.05, 0, 0, 0], imp: 1, no: ['ginocchia', 'caviglie'], yaw: -72,
    c: ['Atterra morbido', 'Braccia fino sopra la testa'], er: 'Atterrare sui talloni.', pose: (t, w) => { const s = (1 - Math.cos(w * TAU)) / 2, g = mx(-80, 74, s), j = .07 * Math.abs(Math.sin(w * TAU)); return { p: [0, .955 - .05 * s + j, 0], a: 0, hs: [.03, .53 * sn(g), .53 * cs(g)], e: [0, 0, 1], f: [0, .08 + j, mx(.08, .38, s)], k: [1, 0, .3], ft: -200 * j }; } },
  highknees: { n: 'Corsa a ginocchia alte', fam: 'cond', d: 2.5, kind: 'time', cyc: 1, hold: 30, m: ['quadricipiti', 'polpacci'], s: ['addome'], tp: [.8, 0, 0, 0], imp: 1, no: ['ginocchia', 'caviglie', 'schiena'],
    c: ['Ginocchia all’altezza delle anche', 'Leggero, sull’avampiede'], er: 'Buttare il busto indietro.', pose: (t, w) => { const q = Math.max(0, Math.sin(w * TAU)), r = Math.max(0, -Math.sin(w * TAU)); const L = (u, v) => ({ fs: mx([0, -.85, 0], [.3, -.4, 0], u), k: [1, .3, 0], ft: mx(-12, -30, u), hs: [mx(-.16, .3, v), mx(-.3, -.14, v), .06], e: [-1, -.8, .3] }); return { p: [0, .97 + .05 * Math.abs(Math.sin(w * TAU)), 0], a: 4, R: L(q, r), L: L(r, q) }; } },
  march: { n: 'Marcia sul posto', fam: 'cond', d: 1, kind: 'time', cyc: 1, hold: 40, m: ['quadricipiti'], s: ['addome', 'polpacci'], tp: [1.5, 0, 0, 0],
    c: ['Ginocchia su, busto alto', 'Braccia che accompagnano'], er: 'Trascinare i piedi.', pose: (t, w) => { const o = EX.highknees.pose(0, w); o.p = [0, .965, 0]; return o; } },
  burpee: { n: 'Burpee', fam: 'cond', d: 5, kind: 'reps', cyc: 1, m: ['petto', 'quadricipiti'], s: ['spalle', 'addome', 'polpacci'], tp: [3.4, 0, 0, 0], bw: 1, x: .9, imp: 1, no: ['polsi', 'ginocchia', 'spalle', 'schiena', 'caviglie'],
    c: ['Mani a terra, poi gambe indietro', 'Chiudi con un salto e braccia in alto'], er: 'Bacino che crolla nel plank.', pose: (t, w) => { const S = stand({ p: [-.35, .965, 0], f: [-.35, .08, .13] }), Q = { p: [-.42, .4, 0], a: 62, n: -20, h: [.05, .05, .22], e: [-1, 0, .4], hd: 0, f: [-.35, .1, .15], k: [1, 0, .5], ft: -12 }, P = push({ sy: .6, hx: .05, ax: -1.25 }), B = push({ sy: .2, hx: .05, ax: -1.25 }), J = stand({ p: [-.35, 1.2, 0], hs: [.08, .53, .04], f: [-.35, .31, .1], ft: -50 }); return keys([[0, S], [.17, Q], [.3, P], [.42, B], [.54, P], [.68, Q], [.84, J], [1, S]], w); } },
  armcircles: { n: 'Cerchi con le braccia', fam: 'warm', kind: 'time', cyc: 1, hold: 30, m: ['spalle'], s: ['dorso'], tp: [2, 0, 0, 0],
    c: ['Cerchi ampi, spalle rilassate'], er: 'Inarcare la schiena.', pose: (t, w) => { const g = 270 + w * 360; return stand({ hs: [.52 * cs(g), .52 * sn(g), .09], e: [0, 0, 1] }); } },
  catcow: { n: 'Gatto e mucca', fam: 'warm', kind: 'time', cyc: 1, hold: 35, m: ['lombari', 'dorso'], s: ['addome'], tp: [4.5, 0, 0, 0],
    c: ['Inspira e apri il petto, espira e inarca', 'Una vertebra alla volta'], er: 'Muovere solo il collo.', pose: (t, w) => { const s = Math.sin(w * TAU); return quad({ p: [0, .53 - .01 * s, 0], a: 90 - 24 * s, c: 88 + 24 * s, n: 22 * s - 6 }); } },
  inchworm: { n: 'Inchworm', fam: 'warm', kind: 'time', cyc: 1, hold: 40, m: ['femorali', 'spalle'], s: ['addome'], tp: [6, 0, 0, 0], no: ['polsi', 'schiena'],
    c: ['Cammina con le mani fino al plank', 'Gambe più tese che puoi'], er: 'Correre con le mani.', pose: (t, w) => { const S = stand({ p: [-1.05, .965, 0], f: [-1.05, .08, .09] }), F = { p: [-1.15, .9, 0], a: 138, c: 158, n: 0, h: [-.76, .05, .17], e: [0, 0, 1], hd: 0, f: [-1.05, .08, .09], k: [1, 0, 0], ft: 0 }, M = { p: [-.86, .8, 0], a: 128, n: -8, h: [-.33, .05, .19], e: [-.4, 0, 1], hd: 0, f: [-1.12, .12, .09], k: [1, 0, 0], ft: -40 }, P = push({ sy: .59, hx: .0, ax: -1.2, more: { ft: -75 } }); return keys([[0, S], [.17, F], [.33, M], [.48, P], [.56, P], [.7, M], [.85, F], [1, S]], w); } },
  hipopen: { n: 'Squat profondo con respiro', fam: 'warm', kind: 'time', hold: 30, m: ['quadricipiti', 'glutei'], s: ['lombari'], no: ['ginocchia'],
    c: ['Gomiti che aprono le ginocchia', 'Talloni a terra, petto alto'], er: 'Collassare in avanti.', pose: t => squatP(1, { p: [-.2, .42 + .02 * t, 0], a: 24, n: -8, hs: [.3, -.12, -.17], e: [.2, -1, .8], f: [0, .08, .24], k: [1, 0, .7] }) },

  /* ---------- defaticamento ---------- */
  child: { n: 'Posizione del bambino', fam: 'cool', kind: 'time', hold: 40, m: ['dorso', 'lombari'], s: ['spalle'], no: ['ginocchia'],
    c: ['Glutei verso i talloni', 'Allunga le mani, respira nella schiena'], er: '', pose: t => ({ p: [-.3, .27, 0], a: 96, c: 104, n: 6, hs: [.5, -.12 - .01 * t, .02], e: [0, 0, 1], hd: 0, f: [-.45, .07, .1], k: [1, .1, .4], ft: 180 }) },
  cobra: { n: 'Cobra', fam: 'cool', kind: 'time', hold: 30, m: ['addome'], s: ['petto', 'lombari'], no: ['schiena', 'polsi'],
    c: ['Bacino a terra, spalle basse', 'Allunga il petto in avanti e in alto'], er: '', pose: t => ({ p: [0, .11, 0], a: 72, c: 34 - 3 * t, n: -10, h: [.42, .05, .24], e: [-1, .2, .3], hd: 0, fs: [-.86, -.02, .02], k: [0, -1, 0], ft: 182 }) },
  fold: { n: 'Flessione in avanti', fam: 'cool', kind: 'time', hold: 35, m: ['femorali'], s: ['lombari', 'polpacci'], no: ['schiena'],
    c: ['Ginocchia morbide', 'Lascia pesare la testa'], er: '', pose: t => stand({ p: [-.1, .94, 0], a: 128, c: 160 + 3 * t, n: 10, h: [.13, .2 - .02 * t, .12], hs: null, e: [0, 0, 1], hd: -90 }) },
  quadst: { n: 'Allungamento quadricipiti', fam: 'cool', kind: 'time', hold: 40, uni: 1, m: ['quadricipiti'], s: [], no: ['ginocchia'],
    c: ['Ginocchia vicine, bacino in avanti', 'Se serve, appoggiati a qualcosa'], er: '', pose: () => ({ p: [0, .965, 0], a: 0, R: { fs: [-.2, -.2, 0], k: [.2, -1, 0], ft: -160, hs: [-.2, -.5, -.02], e: [-1, 0, .5] }, L: { f: [0, .08, .06], k: [1, 0, 0], ft: 0, hs: [.3, -.05, .42], e: [0, -1, .3] } }) },
  hipflex: { n: 'Affondo basso', fam: 'cool', kind: 'time', hold: 40, uni: 1, m: ['quadricipiti', 'glutei'], s: ['addome'], no: ['ginocchia'],
    c: ['Bacino che scivola avanti', 'Senti tirare davanti all’anca'], er: '', pose: () => ({ p: [.02, .5, 0], a: -4, hs: [.24, -.3, -.12], e: [-1, -.2, .7], R: { f: [-.62, .07, .09], k: [0, -1, 0], ft: 180 }, L: { f: [.46, .08, .1], k: [1, 1, 0], ft: 0 } }) },
  chestopen: { n: 'Apertura del petto', fam: 'cool', kind: 'time', hold: 30, m: ['petto', 'spalle'], s: [],
    c: ['Braccia indietro, sterno in alto', 'Respira profondo'], er: '', pose: t => stand({ a: -3, c: -12 - 3 * t, n: -8, hs: [-.3 - .02 * t, -.32, .26], e: [0, 0, 1] }) },

  /* ---------- pose di scena ---------- */
  idle: { n: '', fam: 'x', kind: 'time', m: [], s: [], tp: [4, 0, 0, 0], cyc: 1, yaw: -58, pose: (t, w) => { const s = Math.sin(w * TAU); return stand({ p: [0, .962 + .003 * s, .02], c: -2 + s, hs: [.12, -.36, .13], e: [-.6, 0, 1], R: { hs: [.05, -.39, -.0], e: [-.4, 0, 1], f: [.02, .08, .13], k: [1, 0, .2], ft: 0 }, L: { hs: [.05, -.39, -.0], e: [-.4, 0, 1], f: [-.02, .08, .13], k: [1, 0, .2], ft: 0 } }); } },
  wave: { n: '', fam: 'x', kind: 'time', m: [], s: [], tp: [1.1, 0, 0, 0], cyc: 1, yaw: -66, pose: (t, w) => stand({ p: [0, .965, .02], R: { hs: [.12, .42, .24 + .13 * Math.sin(w * TAU)], e: [0, -.5, 1], f: [.02, .08, .12], k: [1, 0, .1], ft: 0 }, L: { hs: [.05, -.39, 0], e: [-.4, 0, 1], f: [0, .08, .12], k: [1, 0, .1], ft: 0 } }) },
  cheer: { n: '', fam: 'x', kind: 'time', m: [], s: [], tp: [1.3, 0, 0, 0], cyc: 1, yaw: -66, pose: (t, w) => { const j = Math.max(0, Math.sin(w * TAU)) * .2, q = Math.max(0, -Math.sin(w * TAU)); return stand({ p: [0, .965 + j - .09 * q, 0], n: -10, hs: [.08, .5 - .1 * q, .2], e: [0, -.4, 1], f: [0, .08 + j * .95, .14 + j * .3], k: [1, 0, .3], ft: -j * 220 }); } }
};
function bridgeP(t) {
  const ph = Math.asin((.11 + .25 * t - .1) / .46) / D;
  return { p: [-.45 + .46 * cs(ph), .1 + .46 * sn(ph), 0], a: -90 - ph, n: ph, h: [-.02, .05, .3], e: [0, -.3, 1], hd: 0, f: [.42, .08, .12], k: [0, 1, .1], ft: 0 };
}
for (const [id, e] of Object.entries(EX)) { e.id = id; e.kind = e.kind || 'reps'; e.tp = e.tp || [4, 0, 0, 0]; e.x = e.x || 1; e.no = e.no || []; e.set = e.set || []; e.len = e.tp[0] + e.tp[1] + e.tp[2] + e.tp[3]; }

/* dalla durata trascorsa alla fase della ripetizione */
function phase(e, time) {
  const L = e.len, i = Math.floor(time / L), s = time - i * L, w = s / L, ez = x => x * x * (3 - 2 * x), [a, b, c] = e.tp;
  if (e.cyc) return { i, w, t: w, ph: 0 };
  if (e.kind !== 'reps') return { i, w, t: (1 - Math.cos(w * TAU)) / 2, ph: 1 };
  if (s < a) return { i, w, t: ez(s / a), ph: 0 };
  if (s < a + b) return { i, w, t: 1, ph: 1 };
  if (s < a + b + c) return { i, w, t: 1 - ez((s - a - b) / c), ph: 2 };
  return { i, w, t: 0, ph: 3 };
}
if (typeof module !== 'undefined') module.exports = { EX, phase };
