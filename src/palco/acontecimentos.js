// Coreografia das passagens com hora marcada: a poeira que se junta e forma a Terra, o meteoro que vira a primeira fogueira e as peças da locomotiva que abre a Era moderna.
// Medidas em unidades da figura e tempo de 0 a 1. Os shaders leem estas tabelas e movem os grãos.
import { Vector4 } from 'three';

const vetores = n => Array.from({ length: n }, () => new Vector4());

// instante em que cada grumo de poeira do disco chega ao planeta, do mais perto ao mais longe; o último fecha a passagem
export const FUSOES = [.50, .565, .63, .69, .76];
export const IMPACTO_FINAL = FUSOES.at(-1);

// O meteoro some atrás do horizonte, há um silêncio, o clarão recorta a figura e só então a onda de poeira chega.
export const QUEDA = .30, CLARAO = .345, ONDA = .43;

// Peças da locomotiva na ordem em que o gerador as numera: instante do encaixe, de onde vem (para trás, para cima, para perto
// de quem vê, em unidades da figura), quanto vem inclinada e o clarão do encaixe. As rodas vêm rolando, então o ângulo é a distância pelo raio
const RODA = .33, RODINHA = .19;
const MONTAGEM = [
  [.40, [-1.15, 0, 0], 1.15 / RODINHA, .25], [.43, [-.75, 0, 0], .75 / RODA, .35], [.46, [.70, 0, 0], -.70 / RODA, .35], [.49, [1.15, 0, 0], -1.15 / RODA, .35],
  [.54, [0, .26, 0], 0, .55], [.60, [0, .62, 0], .10, .75], [.645, [-.75, .50, 0], -.16, .6], [.685, [.80, .46, 0], -.12, .7], [.72, [.80, .92, 0], .08, .4],
  [.745, [-.55, 0, .55], 0, .45], [.765, [0, -.02, .70], 0, .35], [.70, [.10, .84, 0], 0, .35], [.79, [-.12, .56, 0], .16, .55], [.82, [-.85, .60, 0], 0, .4],
];
export const PECAS = MONTAGEM.length + 2, MONTADA = .83;          // as duas últimas são a fumaça e o vapor, que só saem com a máquina pronta
export const ENCAIXES = MONTAGEM.map(([t]) => t);

export const criarMontagem = () => ({ rota: vetores(PECAS), centro: vetores(PECAS), clarao: vetores(PECAS) });

/** rota: deslocamento e instante do encaixe. centro: ponto em torno do qual a peça gira e o ângulo com que chega. */
export function prepararMontagem({ rota, centro, clarao }, figB, { pecas, eixos }) {
  pecas.forEach(([x, y, z], k) => {
    const [T, [ex, ey, ez], ang, forca] = MONTAGEM[k] || [MONTADA, [0, 0, 0], 0, 0], d = i => eixos[0][i] * ex + eixos[1][i] * ey + eixos[2][i] * ez;
    rota[k].set(d(0), d(1), d(2), T); centro[k].set(x, y, z, ang);
    const pers = 7 / (7 - z); clarao[k].set(figB.x + x * figB.z * pers, figB.y + y * figB.z * pers, T, forca);
  });
}
