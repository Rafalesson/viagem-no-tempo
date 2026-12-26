// Uma trilha por marco e por astro. Todas têm ré no centro e a mesma melodia curta, tocada pelo instrumento de cada época,
// como as partículas, que são sempre as mesmas e mudam de forma.
// `compasso` em segundos; `raizes` são os graus dos acordes, um por compasso; `lugar` são os sons contínuos; `volume` iguala as trilhas entre si.
// `toca` recebe a banda e o compasso: k (número), t (parte do compasso, de 0 a 1, para instante), T (duração), r (raiz) e n(grau, oitava).

const sorte = p => Math.random() < p, um = l => l[Math.random() * l.length | 0];
const pulsos = (n, f) => { for (let i = 0; i < n; i++) f(i, i / n) };

// a melodia da viagem: grau, em que parte do compasso começa e quanto dura. As duas metades são pergunta e resposta
const PERGUNTA = [[0, 0, .18], [4, .19, .18], [5, .375, .12], [4, .5, .18], [2, .69, .14], [1, .845, .15]];
const RESPOSTA = [[0, 0, .18], [4, .19, .18], [6, .375, .12], [5, .5, .12], [4, .625, .18], [7, .82, .18]];
const melodia = ({ k, t, T, n }, cada, oitava, tocar) => { const v = k % (cada * 2); if (v % cada) return; for (const [g, x, d] of v ? RESPOSTA : PERGUNTA) tocar(n(g, oitava), t(x), d * T, x) };
const triade = (r, n, o = 0) => [n(r, o), n(r + 4, o), n(r + 7, o), n(r + 9, o)];

const TRILHAS = {
  // antes do tempo: só o ré, muito fundo, e um ponto de luz de vez em quando
  abertura: { modo: 'jonio', compasso: 9, raizes: [0], volume: .48, toca(b, { k, t, T, n }) {
    b.manto([n(0, -1), n(0, 0), n(4, 0)], t(0), T, { vol: .07, corte: 260 }); if (k % 2) b.sino(n(um([7, 11, 14]), 2), t(.5), { vol: .018, cauda: 6, eco: .4 });
  } },

  /* ---------- Cosmos ---------- */
  cosmos: { modo: 'lidio', compasso: 13, raizes: [0, 4, 5, 1], volume: .57, lugar: [['vento', .02]], toca(b, m) {
    const { k, t, T, n, r } = m; b.manto(triade(r, n), t(0), T, { vol: .045, corte: 900 }); b.baixo(n(r, r > 3 ? -1 : 0), t(0), T * .8, { vol: .07 });
    if (k % 2) b.coro([n(r + 4, 1), n(r + 7, 1)], t(.1), T * .8, { vol: .03, vogal: 'u' }); melodia(m, 2, 2, (f, q) => b.sino(f, q, { vol: .055, cauda: 6 }));
    pulsos(5, () => sorte(.6) && b.sino(n(um([7, 9, 11, 13, 14]) + r, 3), t(Math.random()), { vol: .010, cauda: 3, razao: 5.02, eco: .5 }));
  } },
  // cada planeta é uma nota que volta no tempo da própria órbita, os de dentro mais depressa
  'cosmos-solar': { modo: 'lidio', compasso: 12, raizes: [0, 1, 0, 5], volume: .64, toca(b, { t, T, n, r }) {
    b.manto(triade(r, n), t(0), T, { vol: .040, corte: 1000 }); b.baixo(n(0, 0), t(0), T * .8, { vol: .08 });
    [[14, 1.5], [11, 2.5], [9, 3], [7, 4], [6, 6], [4, 8], [2, 10], [0, 12]].forEach(([g, volta], i) => { for (let q = Math.ceil(t(0) / volta) * volta; q < t(1); q += volta) b.sino(n(g, 2), q + i * .11, { vol: .030 + i * .003, cauda: 2.2 + i * .5, razao: 2, indice: .9, pan: Math.sin(q * .7 + i) * .8, eco: .2 }) });
  } },

  /* ---------- Terra ---------- */
  terra: { modo: 'frigio', compasso: 9, raizes: [0, 1, 0, 0], volume: .38, lugar: [['rugido', .30], ['lava', .16]], toca(b, m) {
    const { k, t, T, n, r } = m; b.manto([n(r, -1), n(r + 4, -1), n(r, 0), n(r + 2, 0)], t(0), T, { vol: .09, corte: 380 }); b.coro([n(r, 0), n(r + 4, 0)], t(.15), T * .7, { vol: .05, vogal: 'o' });
    b.tambor(t(0), { f: n(0, -1) * 1.5, vol: .42, cauda: 1.6 }); b.tambor(t(.5), { f: n(4, -1), vol: .24, cauda: 1.2 }); if (k % 2) b.tambor(t(.875), { f: n(4, -1), vol: .18 }); melodia(m, 2, 1, (f, q, d) => b.trompa(f, q, d, { vol: .055, corte: 620 }));
  } },
  'terra-lua': { modo: 'eolio', compasso: 9.6, raizes: [0, 5, 2, 6], volume: .61, lugar: [['mar', .07]], toca(b, m) {
    const { t, T, n, r } = m, sobe = [0, 4, 7, 9, 11, 14, 11, 9]; b.manto(triade(r - (r > 4 ? 7 : 0), n, 1), t(0), T, { vol: .032, corte: 1000 }); b.baixo(n(r - (r > 4 ? 7 : 0), 0), t(0), T * .7, { vol: .08 });
    pulsos(16, (i, x) => b.corda(n(r - 7 + sobe[i % 8], 1), t(x), { vol: .06 + (i % 8 ? 0 : .03), brilho: .25, sala: .5 })); melodia(m, 2, 2, (f, q) => b.piano(f, q, { vol: .13 }));
  } },
  'terra-vida': { modo: 'dorico', compasso: 8, raizes: [0, 3], volume: .72, lugar: [['bolhas', .05], ['mar', .03]], toca(b, m) {
    const { t, T, n, r } = m; b.manto(triade(r, n), t(0), T, { vol: .035, corte: 620 }); b.baixo(n(r, 0), t(0), T * .6, { vol: .08 });
    pulsos(16, (i, x) => sorte(.42) && b.kalimba(n(um([0, 1, 2, 4, 5, 7]) + r, um([1, 2])), t(x) + Math.random() * .05, { vol: .055, eco: .4, cauda: 1.1 })); melodia(m, 2, 2, (f, q) => b.kalimba(f, q, { vol: .10, cauda: 2.2, eco: .35 }));
  } },

  /* ---------- Vida ---------- */
  'vida-cambriana': { modo: 'mixolidio', compasso: 4.9, raizes: [0, 6, 3, 0], volume: .76, lugar: [['bolhas', .04], ['mar', .02]], toca(b, m) {
    const { t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto(triade(base, n, 1), t(0), T, { vol: .022, corte: 800, ataque: 1 }); pulsos(14, (i, x) => { const g = [0, , 4, , 7, 4, , 2, , 5, 4, , 1, 2][i]; if (g !== undefined) b.kalimba(n(base + g, 1), t(x), { vol: i ? .07 : .10, cauda: 1, pan: i % 2 ? .4 : -.4 }); b.toque(t(x), { f: 6500, vol: i % 7 ? .010 : .022, cauda: .05, pan: .3 }) });
    for (const x of [0, 4 / 14, 8 / 14]) b.corda(n(base, 0), t(x), { vol: .13, brilho: .3, cauda: 1.4, pan: 0 }); melodia(m, 2, 2, (f, q, d) => b.flauta(f, q, d, { vol: .040 }));
  } },
  'vida-agua': { modo: 'dorico', compasso: 9.6, raizes: [0, 6, 3, 4], volume: .58, lugar: [['mar', .09], ['vento', .015]], toca(b, m) {
    const { t, T, n, r } = m, base = r > 3 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .040, corte: 700 }); for (const [x, g] of [[0, 0], [.25, 4], [.375, 7], [.5, 9], [.75, 7]]) b.corda(n(base + g, 1), t(x), { vol: .09, brilho: .3 }); melodia(m, 1, 1, (f, q, d) => b.flauta(f, q, d * .96, { vol: .055, sala: .7 }));
  } },
  vida: { modo: 'eolio', compasso: 7.2, raizes: [0, 5, 0, 6], volume: .53, lugar: [['insetos', .035], ['vento', .02], ['rugido', .10]], toca(b, m) {
    const { k, t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto([n(base, 0), n(base + 4, 0), n(base + 7, 0)], t(0), T, { vol: .060, corte: 520, ataque: 1.2 });
    for (const [x, g, v] of [[0, 0, .44], [.1875, 0, .22], [.375, 4, .26], [.5, 0, .36], [.6875, 4, .22], [.8125, 2, .18]]) b.tambor(t(x), { f: n(g, 0) * (g ? 1 : 1), vol: v, cauda: .9, pan: g ? .3 : -.1 }); if (k % 2) pulsos(3, i => b.toque(t(.9 + i * .03), { f: 900, q: 6, vol: .06, cauda: .08, pan: -.4 })); melodia(m, 2, 1, (f, q, d) => b.trompa(f, q, d, { vol: .075, corte: 1000 }));
  } },

  /* ---------- Humanidade ---------- */
  'humanidade-fogo': { modo: 'eolio', compasso: 6, raizes: [0, 0, 6, 0], volume: .70, lugar: [['fogo', .16], ['insetos', .012]], toca(b, m) {
    const { t, T, n, r } = m; b.manto([n(r - (r ? 7 : 0), 0), n(r - (r ? 7 : 0) + 4, 0)], t(0), T, { vol: .040, corte: 480 }); for (const [x, v, f] of [[0, .34, 73], [.25, .14, 110], [.375, .20, 73], [.5, .28, 73], [.75, .16, 110], [.875, .10, 110]]) b.tambor(t(x), { f, vol: v, cauda: .55, pele: .5 });
    for (const x of [.125, .625, .6875]) b.toque(t(x), { f: 1700, q: 8, vol: .05, cauda: .06, pan: .5 }); melodia(m, 2, 2, (f, q, d) => b.flauta(f, q, d, { vol: .055, sopro: .6, sala: .5 }));
  } },
  // a caverna responde a cada som
  humanidade: { modo: 'dorico', compasso: 11, raizes: [0, 0, 3, 0], volume: .54, lugar: [['rugido', .06]], toca(b, m) {
    const { t, T, n, r } = m; b.manto([n(r, 0), n(r + 4, 0)], t(0), T, { vol: .045, corte: 420 }); pulsos(4, (i, x) => { b.tambor(t(x), { f: 62, vol: .20, cauda: .5, pele: .1, sala: .6 }); b.tambor(t(x) + .32, { f: 58, vol: .12, cauda: .5, pele: .1, sala: .6 }) });
    pulsos(5, () => sorte(.7) && b.kalimba(n(um([7, 9, 11, 14]), 2), t(Math.random()), { vol: .022, cauda: .5, sala: 1.2, eco: .8 })); melodia(m, 1, 1, (f, q, d) => b.coro([f], q, d, { vol: .075, vogal: 'a', ataque: .35, solta: 1.6, sala: 1 }));
  } },
  'humanidade-trigo': { modo: 'jonio', compasso: 6.4, raizes: [0, 3, 0, 4], volume: .76, lugar: [['vento', .025]], toca(b, m) {
    const { t, T, n, r } = m; b.manto(triade(r, n, 0), t(0), T, { vol: .026, corte: 800 }); pulsos(8, (i, x) => { b.corda(n(r + [0, 4, 7, 9, 11, 9, 7, 4][i], 1), t(x), { vol: i ? .09 : .13, brilho: .45 }); b.toque(t(x), { f: 5200, vol: i % 2 ? .020 : .009, cauda: .10, ataque: .03, pan: -.3 }) });
    b.tambor(t(0), { f: 73, vol: .16 }); b.tambor(t(.625), { f: 98, vol: .10 }); melodia(m, 2, 2, (f, q, d) => b.flauta(f, q, d, { vol: .045, sopro: .25 }));
  } },

  /* ---------- Civilização ---------- */
  'civilizacao-piramides': { modo: 'hijaz', compasso: 7.2, raizes: [0, 1, 0, 0], volume: .64, lugar: [['vento', .045]], toca(b, m) {
    const { k, t, T, n, r } = m; b.manto([n(r, -1), n(r + 4, -1), n(r + 7, -1)], t(0), T, { vol: .060, corte: 520 }); b.coro([n(r, 0)], t(0), T, { vol: .025, vogal: 'o' });
    for (const [x, som] of [[0, 'dum'], [.125, 'tek'], [.375, 'tek'], [.5, 'dum'], [.75, 'tek']]) som === 'dum' ? b.tambor(t(x), { f: 73, vol: .28, cauda: .8 }) : b.toque(t(x), { f: 2100, q: 3, vol: .055, cauda: .09, pan: .25 });
    if (k % 4 === 3) b.tambor(t(.94), { f: 41, vol: .30, cauda: 1.4, pele: .6 }); pulsos(8, (i, x) => sorte(.45) && b.corda(n(r + um([0, 1, 2, 4]), 1), t(x), { vol: .06, brilho: .7, cauda: 1.6, pan: -.35 })); melodia(m, 2, 1, (f, q, d) => { b.corda(f, q, { vol: .20, brilho: .75, cauda: 2.2 }); b.corda(f, q + Math.min(.22, d * .5), { vol: .10, brilho: .75, cauda: 2 }) });
  } },
  civilizacao: { modo: 'dorico', compasso: 8.8, raizes: [0, 3, 6, 0], volume: .65, lugar: [['mar', .10], ['fogo', .025]], toca(b, m) {
    const { k, t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .042, corte: 780 }); pulsos(12, (i, x) => b.corda(n(base + [0, 4, 7, 9, 7, 4][i % 6], 1), t(x), { vol: i % 6 ? .07 : .11, brilho: .5 }));
    if (k % 4 === 0) b.trompa(n(0, 0), t(.05), T * .35, { vol: .10, corte: 420, sala: 1.1, pan: -.5 }); melodia(m, 2, 2, (f, q) => b.corda(f, q, { vol: .17, brilho: .55, sala: .6, eco: .2 }));
  } },
  // alaúde na oficina e a prensa marcando o tempo
  'civilizacao-imprensa': { modo: 'dorico', compasso: 5.6, raizes: [0, 6, 0, 4, 2, 6, 0, 4], volume: .96, toca(b, m) {
    const { t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto(triade(base, n, 1), t(0), T, { vol: .018, corte: 900, ataque: 1.4 }); b.corda(n(base, 0), t(0), { vol: .20, brilho: .5, cauda: 2.6, pan: -.1 }); b.corda(n(base + 4, 0), t(.5), { vol: .14, brilho: .5, cauda: 2.4, pan: -.1 });
    pulsos(12, (i, x) => i % 6 && b.corda(n(base + [0, 7, 9, 11, 9, 7][i % 6], 1), t(x), { vol: .085, brilho: .8, cauda: 1.8, pan: .2 })); b.toque(t(.25), { f: 420, q: 3, vol: .20, cauda: .10, pan: -.3 }); b.toque(t(.75), { f: 1500, q: 5, vol: .06, cauda: .05, pan: -.3 }); b.tambor(t(.76), { f: 58, vol: .16, cauda: .35, pele: .5, pan: -.3 }); melodia(m, 2, 2, (f, q) => b.corda(f, q, { vol: .17, brilho: .85, cauda: 2.4, pan: .1 }));
  } },

  /* ---------- Era moderna ---------- */
  'moderna-vapor': { modo: 'dorico', compasso: 4.8, raizes: [0, 0, 3, 0, 2, 6, 0, 0], volume: .55, lugar: [['rugido', .08]], toca(b, m) {
    const { k, t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .040, corte: 760, ataque: 1 }); pulsos(16, (i, x) => { b.toque(t(x), { f: i % 4 ? 620 : 420, q: .8, vol: i % 4 ? .045 : .12, cauda: i % 4 ? .13 : .22, ataque: .015, pan: -.2 }); b.corda(n(base + [0, 7, 4, 7][i % 4], 0), t(x), { vol: i % 4 ? .075 : .13, brilho: .45, cauda: .7, sala: .15, pan: .25 }) });
    for (const x of [0, .5]) b.tambor(t(x), { f: 73, vol: .24, cauda: .4 }); for (const x of [.25, .75]) b.sino(n(7, 3), t(x), { vol: .012, cauda: .35, razao: 2.76, indice: 3, sala: .3, eco: 0 }); melodia(m, 2, 1, (f, q, d) => b.trompa(f, q, d, { vol: .065, corte: 1300 })); if (k % 8 === 7) for (const g of [7, 9, 11]) b.flauta(n(g, 2), t(.55), T * .3, { vol: .016, sopro: 1.6, sala: 1, pan: .4 });
  } },
  // quase nada em volta: piano, rádio e muito espaço
  'moderna-lua': { modo: 'jonio', compasso: 10.5, raizes: [0, 5, 3, 4], volume: .46, lugar: [['radio', .012]], toca(b, m) {
    const { k, t, T, n, r } = m, base = r > 3 ? r - 7 : r; b.manto(triade(base, n, 1), t(0), T, { vol: .034, corte: 1000, ataque: 3.4 }); b.baixo(n(base, 0), t(0), T * .6, { vol: .06 }); for (const [x, g] of [[.08, 0], [.12, 4], [.16, 9]]) b.piano(n(base + g, 1), t(x), { vol: .09, sala: .7 });
    if (k % 3 === 2) b.sino(n(9, 4), t(.93), { vol: .010, cauda: .28, indice: 0, sala: .2, eco: .3, pan: .5 }); melodia(m, 1, 2, (f, q) => b.piano(f, q, { vol: .15, sala: .8, eco: .2 }));
  } },
  // todo mundo junto: a melodia da viagem com piano, vozes, sinos e um pulso
  moderna: { modo: 'jonio', compasso: 7.68, raizes: [0, 4, 5, 3], volume: .48, toca(b, m) {
    const { k, t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .042, corte: 1300 }); b.baixo(n(base, 0), t(0), T * .9, { vol: .10 }); pulsos(16, (i, x) => b.kalimba(n(base + [0, 4, 7, 9, 11, 9, 7, 4][i % 8], 2), t(x), { vol: .026 + (i % 4 ? 0 : .012), cauda: .8, eco: .35, pan: Math.sin(i * .8) * .6 }));
    for (const [x, g] of [[0, 0], [.125, 4], [.25, 7], [.5, 9], [.75, 7]]) b.piano(n(base + g, 1), t(x), { vol: .09 }); if (k % 4 > 1) b.coro([n(base + 7, 1), n(base + 9, 1), n(base + 11, 1)], t(0), T * .85, { vol: .030, vogal: 'a' });
    for (const x of [0, .5]) b.tambor(t(x), { f: 73, vol: .14, cauda: .5, pele: .1 }); melodia(m, 2, 2, (f, q) => { b.piano(f, q, { vol: .18 }); b.sino(f * 2, q, { vol: .014, cauda: 3 }) });
  } },

  /* ---------- astros ---------- */
  'planeta-sol': { modo: 'jonio', compasso: 10, raizes: [0, 3], volume: .40, lugar: [['rugido', .12]], toca(b, m) { const { t, T, n, r } = m; b.manto([...triade(r, n), n(r + 11, 0)], t(0), T, { vol: .050, corte: 1700 }); b.coro([n(r + 7, 1), n(r + 9, 1)], t(0), T * .8, { vol: .030 }); melodia(m, 2, 1, (f, q, d) => b.trompa(f, q, d, { vol: .075, corte: 1700 })) } },
  'planeta-mercurio': { modo: 'lidio', compasso: 4, raizes: [0, 1], volume: 1.09, toca(b, m) { const { t, T, n, r } = m; b.manto(triade(r, n, 1), t(0), T, { vol: .022, corte: 1100, ataque: 1 }); pulsos(16, (i, x) => b.kalimba(n(r + [0, 4, 7, 11, 9, 7, 4, 2][i % 8], 2), t(x), { vol: .050, cauda: .6, pan: Math.sin(i * .39) * .8 })); melodia(m, 2, 2, (f, q) => b.sino(f, q, { vol: .045, cauda: 2.5 })) } },
  'planeta-venus': { modo: 'frigio', compasso: 11, raizes: [0, 1], volume: .38, lugar: [['vento', .06], ['rugido', .16]], toca(b, m) { const { t, T, n, r } = m; b.manto([n(r, -1), n(r + 4, -1), n(r + 7, -1), n(r + 9, -1)], t(0), T, { vol: .085, corte: 480 }); b.coro([n(r, 0), n(r + 2, 0)], t(.2), T * .6, { vol: .045, vogal: 'o' }); melodia(m, 2, 1, (f, q, d) => b.coro([f], q, d, { vol: .045, vogal: 'u', ataque: .5 })) } },
  'planeta-terra': { modo: 'jonio', compasso: 9, raizes: [0, 3, 5, 4], volume: .57, lugar: [['mar', .06], ['vento', .012]], toca(b, m) { const { t, T, n, r } = m, base = r > 3 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .040, corte: 1100 }); b.baixo(n(base, 0), t(0), T * .7, { vol: .07 }); pulsos(8, (i, x) => b.corda(n(base + [0, 4, 7, 9, 11, 9, 7, 4][i], 1), t(x), { vol: .06, brilho: .3 })); melodia(m, 2, 2, (f, q) => b.piano(f, q, { vol: .16 })) } },
  'planeta-marte': { modo: 'hijaz', compasso: 8, raizes: [0, 1], volume: .64, lugar: [['vento', .07]], toca(b, m) { const { t, T, n, r } = m; b.manto([n(r, -1), n(r + 4, -1), n(r, 0)], t(0), T, { vol: .060, corte: 460 }); for (const [x, v] of [[0, .26], [.375, .14], [.5, .20]]) b.tambor(t(x), { vol: v, sala: .5 }); melodia(m, 2, 1, (f, q) => b.corda(f, q, { vol: .19, brilho: .6, sala: .6, eco: .2 })) } },
  'planeta-jupiter': { modo: 'mixolidio', compasso: 9, raizes: [0, 6, 3, 0], volume: .42, lugar: [['rugido', .16], ['vento', .025]], toca(b, m) { const { t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto([n(base, -1), ...triade(base, n)], t(0), T, { vol: .050, corte: 820 }); b.tambor(t(0), { f: 55, vol: .30, cauda: 1.6, sala: .6 }); melodia(m, 1, 1, (f, q, d) => { b.trompa(f, q, d, { vol: .070, corte: 1200 }); b.trompa(f / 2, q, d, { vol: .045, corte: 700 }) }) } },
  // o arpejo dá voltas de um lado para o outro, como os anéis
  'planeta-saturno': { modo: 'lidio', compasso: 9.6, raizes: [0, 1, 5, 4], volume: .79, toca(b, m) { const { t, T, n, r } = m, base = r > 3 ? r - 7 : r; b.manto(triade(base, n, 0), t(0), T, { vol: .040, corte: 900 }); pulsos(24, (i, x) => b.sino(n(base + [0, 4, 7, 9, 11, 14][i % 6], 2), t(x), { vol: .020, cauda: 1.8, razao: 2, indice: .8, pan: Math.sin(i * Math.PI / 6) * .9 })); melodia(m, 2, 2, (f, q) => b.sino(f, q, { vol: .055 })) } },
  'planeta-urano': { modo: 'lidio', compasso: 7.5, raizes: [0, 1, 0, 4], volume: .76, lugar: [['vento', .02]], toca(b, m) { const { t, T, n, r } = m; b.manto(triade(r, n, 0), t(0), T, { vol: .036, corte: 760 }); pulsos(3, (i, x) => b.sino(n(r + [0, 4, 9][i], 1), t(x), { vol: .040, cauda: 3.4, razao: 1.41, indice: .7, pan: i - 1 })); melodia(m, 2, 2, (f, q, d) => b.coro([f], q, d, { vol: .040, vogal: 'u', ataque: .4 })) } },
  'planeta-netuno': { modo: 'eolio', compasso: 11, raizes: [0, 5, 3, 0], volume: .48, lugar: [['vento', .07], ['mar', .05]], toca(b, m) { const { t, T, n, r } = m, base = r > 4 ? r - 7 : r; b.manto([n(base, 0), n(base + 4, 0), n(base + 8, 0), n(base + 9, 0)], t(0), T, { vol: .060, corte: 620 }); b.baixo(n(base, 0), t(0), T * .8, { vol: .08 }); melodia(m, 1, 2, (f, q) => b.sino(f, q, { vol: .040, cauda: 6, razao: 1.5, eco: .4 })) } },
  'planeta-lua': { modo: 'jonio', compasso: 11, raizes: [0, 5], volume: .43, toca(b, m) { const { t, T, n, r } = m, base = r ? r - 7 : 0; b.manto([n(base + 7, 0), n(base + 11, 0), n(base + 16, 0)], t(0), T, { vol: .036, corte: 760, ataque: 3.6 }); melodia(m, 1, 2, (f, q) => b.piano(f, q, { vol: .14, sala: .9, eco: .25 })) } },
};

/** `figura` é o id da figura na tela; as duas aberturas, de mouse e de toque, dividem a mesma trilha. */
export const trilhaDe = figura => TRILHAS[figura.startsWith('abertura') ? 'abertura' : figura];
export const IDS = Object.keys(TRILHAS);
