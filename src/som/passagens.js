// O som de cada passagem, no instante exato da animação e afinado com a tela de chegada.
import { EVENTO, ESTOURO } from '../palco/Palco.js';
import { FUSOES, ENCAIXES, MONTADA, QUEDA, ONDA } from '../palco/acontecimentos.js';
import { nota } from './instrumentos.js';

const SUAVES = [0, 1, 2, 4, 5];   // cinco graus que combinam entre si em qualquer ordem
const suave = i => SUAVES[((i % 5) + 5) % 5] + 7 * Math.floor(i / 5);

// tudo é sugado para um ponto e, na ida, explode num acorde aberto
function recolher(b, t, espera, forca, volta, silencio = 0) {
  const dur = espera - silencio, ida = [[0, 140], [1, 2600]], sobe = [[0, .0], [.6, .03 * forca], [1, .13 * forca]];
  if (volta) return b.sopro(t, dur, { freqs: [[0, 2600], [1, 140]], vols: [[.05, .10 * forca], [.5, .04 * forca], [1, 0]], q: 1.2 });
  b.sopro(t, dur, { freqs: ida, vols: sobe, q: 1.3 }); b.escorrega([[36.7, 73.4], [55, 110], [73.4, 146.8]], t, dur, { vol: .06 * forca });
}
function explodir(b, q, forca, n, graus = [0, 4, 7, 9, 11]) { b.estouro(q, forca); b.manto(graus.map(g => n(g, 0)), q + .05, 1.6, { vol: .075 * forca, corte: 2400, ataque: .25, solta: 5, sala: .8 }) }

const SONS = {
  [EVENTO.AREIA](b, { t, dur, n, sentido }) {
    b.sopro(t, dur, { freqs: [[0, 700], [.45, 3000], [1, 500]], vols: [[.4, .045], [1, 0]], q: .8, pan: [.6 * sentido, -.6 * sentido] });
    for (let i = 0; i < 9; i++) b.corda(n(suave(sentido > 0 ? i : 8 - i), 2), t + dur * (.10 + .07 * i), { vol: .045 + .004 * i, brilho: .4, cauda: 1.8, sala: .6, pan: sentido * (.6 - .15 * i) });
  },
  [EVENTO.MERGULHO](b, { t, dur, n, volta }) {
    b.sopro(t, dur, { tipo: 'lowpass', freqs: volta ? [[0, 1300], [1, 140]] : [[0, 160], [.6, 1600], [1, 300]], vols: [[.5, .10], [1, 0]], q: 1 });
    const pares = [[n(0, 0), n(4, 0)], [n(4, 0), n(7, 0)], [n(0, 1), n(4, 1)]]; b.escorrega(volta ? pares.map(([x, y]) => [y, x]) : pares, t, dur * .8, { vol: .035, cresce: !volta, corte: volta ? [1500, 300] : [300, 1500] }); if (!volta) for (const g of [7, 11, 14]) b.sino(n(g, 1), t + dur * .8 + g * .01, { vol: .035 });
  },
  [EVENTO.BIG_BANG](b, { t, dur, n, volta, preludio }) {
    const espera = volta ? dur : preludio || dur * ESTOURO[EVENTO.BIG_BANG]; recolher(b, t, espera, 1, volta);
    // as luzes das cidades correm cada vez mais depressa para um ponto só
    if (preludio) for (let i = 0; i < 34; i++) { const x = 1 - (1 - i / 34) ** 1.7; b.sino(n(suave(4 + i % 9), 2), t + preludio * .95 * x, { vol: .016 + .012 * x, cauda: 1.1, pan: (i % 2 ? 1 : -1) * (1 - x) * .9 }) }
    if (!volta) explodir(b, t + espera, 1, n);
  },
  // a poeira gira cada vez mais perto, e cada grumo que cai sobe um degrau
  [EVENTO.ACRECAO](b, { t, dur, n, volta }) {
    const fim = dur * ESTOURO[EVENTO.ACRECAO]; b.sopro(t, volta ? dur : fim, { freqs: volta ? [[0, 900], [1, 260]] : [[0, 260], [1, 1300]], vols: volta ? [[.2, .09], [1, 0]] : [[.4, .05], [.95, .10], [1, 0]], q: 1.6, gira: .55 });
    if (!volta) b.escorrega([[36.7, 73.4], [55, 110]], t, fim, { vol: .05, corte: [140, 900] });
    FUSOES.slice(0, -1).forEach((x, i) => { const q = t + dur * (volta ? 1 - x : x); b.tambor(q, { f: n([0, 4, 7, 11][i], 0), vol: .30, cauda: 1.1, sala: .6 }); b.sino(n([0, 4, 7, 11][i], 1), q, { vol: .030, cauda: 2, razao: 1.41 }) }); if (!volta) explodir(b, t + fim, .7, n, [0, 4, 7]);
  },
  // duas fitas do DNA: uma de cada lado, uma nota de cada vez
  [EVENTO.HELICE](b, { t, dur, n, volta }) {
    b.sopro(t, dur, { freqs: [[0, 500], [.5, 1800], [1, 500]], vols: [[.4, .03], [1, 0]] });
    for (let i = 0; i < 22; i++) { const x = volta ? 21 - i : i, q = t + dur * (.06 + .80 * i / 22), pan = Math.sin(i * .7) * .8; b.kalimba(n(suave(x >> 1), 1), q, { vol: .075, pan }); b.corda(n(suave((x >> 1) + 2), 2), q + dur * .018, { vol: .050, pan: -pan, cauda: 1.8 }) }
  },
  // luz primeiro, silêncio, e o som chega junto com a onda
  [EVENTO.IMPACTO](b, { t, dur, n, volta }) {
    if (volta) return recolher(b, t, dur, 1, true); recolher(b, t, dur * ONDA, 1, false, dur * (ONDA - QUEDA)); b.escorrega([[1174, 220], [1244, 233]], t, dur * QUEDA, { vol: .022, corte: [2600, 900] }); explodir(b, t + dur * ONDA, 1, n, [0, 4, 7]);
  },
  [EVENTO.CONSTRUCAO](b, { t, dur, n, volta }) {
    b.sopro(t, dur, { freqs: [[0, 300], [1, 700]], vols: [[.4, .03], [1, 0]] });
    for (let i = 0; i < 12; i++) { const g = suave(volta ? 11 - i : i), q = t + .3 + i * dur / 15; b.tambor(q, { f: n(g, 0), vol: .22, cauda: .45, pele: .9, pan: (i % 2 ? .3 : -.3) }); b.toque(q, { f: 900, q: 2, vol: .10, cauda: .06 }); b.corda(n(g, 1), q, { vol: .07, brilho: .6, cauda: 1.5 }) }
  },
  // cada peça bate na própria nota; pronta, a máquina solta quatro baforadas
  [EVENTO.MONTAGEM](b, { t, dur, n, volta }) {
    b.sopro(t, dur, { tipo: 'lowpass', freqs: [[0, 160], [1, 420]], vols: [[.4, .07], [1, 0]] });
    [...ENCAIXES].sort((x, y) => x - y).forEach((x, i) => { const q = t + dur * (volta ? 1 - x : x), f = n(suave(i), 1); b.sino(f, q, { vol: .055, cauda: .9, razao: 2.76, indice: 2.6, sala: .5, eco: 0 }); b.toque(q, { f: 2600, q: 2, vol: .11, cauda: .05 }); b.tambor(q, { f: n(0, 0), vol: i > 3 && i < 9 ? .26 : .12, cauda: .35 }) });
    [0, .05, .095, .135].forEach(x => b.toque(t + dur * (volta ? 1 - MONTADA - x : MONTADA + x), { f: 420, q: .7, vol: .28, cauda: .34, ataque: .02, sala: .4 }));
  },
};

// parte da passagem em que a trilha nova entra
const CHEGA = { [EVENTO.AREIA]: .35, [EVENTO.MERGULHO]: .35, [EVENTO.BIG_BANG]: .35, [EVENTO.ACRECAO]: .80, [EVENTO.HELICE]: .60, [EVENTO.IMPACTO]: .62, [EVENTO.CONSTRUCAO]: .60, [EVENTO.MONTAGEM]: .80 };

/** Agenda o som da passagem. Devolve em quantos segundos a trilha nova entra e em que ritmo a antiga some. */
export function passagem(banda, evento, { t, dur, sentido = 1, volta = false, preludio = 0, modo }) {
  SONS[evento](banda, { t, dur, sentido, volta, preludio, n: (g, o) => nota(modo, g, o) });
  const espera = preludio ? preludio + 1.5 : dur * (volta ? Math.min(.5, CHEGA[evento]) : CHEGA[evento]);
  // a antiga acompanha as passagens que começam baixinho; antes do meteoro e do Big Bang ela precisa dar lugar ao silêncio
  return { espera, some: !volta && (evento === EVENTO.IMPACTO || evento === EVENTO.BIG_BANG) ? .8 : Math.max(.7, espera * .3) };
}
