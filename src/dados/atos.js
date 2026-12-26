import { EVENTO } from '../palco/Palco.js';

export const INICIO_DO_TEMPO = 13_800_000_000;

// Telas abertas ao clicar no Sol ou num planeta, na ordem das órbitas (a mesma de `planetas` em figuras.json).
const ASTROS = [
  { nome: 'Sol', figura: 'planeta-sol', foto: 'NASA/Goddard/SDO', titulo: 'A nossa estrela', texto: 'O Sol é uma estrela. Dentro dele caberiam 1,3 milhão de Terras, e a luz que sai de lá demora 8 minutos para chegar até nós.' },
  { nome: 'Mercúrio', figura: 'planeta-mercurio', foto: 'NASA/Johns Hopkins APL/Carnegie Institution', titulo: 'O menor planeta', texto: 'É o menor planeta e o que fica mais perto do Sol. Dá uma volta completa em só 88 dias, enquanto a Terra leva 365.' },
  { nome: 'Vênus', figura: 'planeta-venus', foto: 'NASA/JPL', titulo: 'O planeta mais quente', texto: 'O ar de Vênus é tão grosso que o calor não consegue sair. O chão chega a 467 °C, quente o bastante para derreter chumbo.' },
  { nome: 'Terra', figura: 'planeta-terra', foto: 'NASA/Suomi NPP/VIIRS', titulo: 'A nossa casa', texto: 'É o único lugar onde sabemos que existe vida. A água dos oceanos cobre 71% da superfície.' },
  { nome: 'Marte', figura: 'planeta-marte', foto: 'NASA/JPL/USGS', titulo: 'O planeta vermelho', texto: 'Marte é vermelho porque o chão tem ferro enferrujado. Lá fica o maior vulcão do Sistema Solar, o Monte Olimpo.' },
  { nome: 'Júpiter', figura: 'planeta-jupiter', foto: 'NASA/JPL/Space Science Institute', titulo: 'O maior planeta', texto: 'Júpiter é 11 vezes mais largo que a Terra. A mancha vermelha é uma tempestade maior que o nosso planeta inteiro.' },
  { nome: 'Saturno', figura: 'planeta-saturno', foto: 'NASA/JPL-Caltech/SSI', titulo: 'O planeta dos anéis', texto: 'Os anéis são feitos de pedaços de gelo e rocha. Alguns são do tamanho de um grão de poeira, outros do tamanho de uma casa.' },
  { nome: 'Urano', figura: 'planeta-urano', foto: 'NASA, ESA, CSA, STScI, J. DePasquale (STScI)', titulo: 'O planeta deitado', texto: 'Urano gira tombado de lado, como uma bola rolando em volta do Sol. O inverno lá dura 21 anos.' },
  { nome: 'Netuno', figura: 'planeta-netuno', foto: 'NASA/JPL', titulo: 'O mais longe do Sol', texto: 'Netuno é escuro e gelado. Tem os ventos mais fortes do Sistema Solar, que chegam a 2.000 km/h.' },
];

// Aberta ao clicar na Lua, em Terra e Lua.
const LUA = { nome: 'Lua', figura: 'planeta-lua', foto: 'NASA/GSFC/Arizona State University', titulo: 'A companheira da Terra', texto: 'A Lua mostra sempre o mesmo lado para nós. Ela parece perto, mas no espaço entre a Terra e a Lua caberiam 30 planetas como o nosso.' };

// Os marcos seguem a ordem do tempo. Descendo, chega-se ao primeiro marco do ato; subindo, ao último. `evento` é como as partículas chegam no ato.
// `astros` são os corpos clicáveis do marco, na ordem de `planetas` em figuras.json; `dica` e `volta` são os textos de ida e de volta.
export const ATOS = [
  { nome: 'Abertura', marcos: [{ ano: INICIO_DO_TEMPO }] },
  {
    nome: 'Cosmos', evento: EVENTO.BIG_BANG, duracao: 6.4, marcos: [
      { nome: 'Galáxia', figura: 'cosmos', foto: 'NASA, ESA, CSA, STScI', ano: 13_400_000_000, texto: 'A gravidade reuniu as estrelas em espirais. Uma delas, a Via Láctea, vai ser a nossa casa.' },
      { nome: 'Sistema Solar', figura: 'cosmos-solar', ano: 4_600_000_000, texto: 'Uma nuvem de gás e poeira girou até formar o Sol. O que sobrou em volta virou planetas.', astros: ASTROS, dica: 'no Sol ou em um planeta', volta: 'Voltar ao Sistema Solar' },
    ],
  },
  {
    nome: 'Terra', evento: EVENTO.ACRECAO, duracao: 6.2, marcos: [
      { nome: 'Planeta de lava', figura: 'terra', foto: 'Halldór Björnsson, Icelandic Met Office', ano: 4_540_000_000, texto: 'Poeira e rocha colidem até virar um mundo. No começo, a superfície é um oceano de lava.' },
      { nome: 'Terra e Lua', figura: 'terra-lua', foto: 'NASA/Goddard/Arizona State University', ano: 4_400_000_000, texto: 'A batida de um corpo do tamanho de Marte formou a Lua. A crosta esfriou e a água começou a se juntar.', astros: [LUA], dica: 'na Lua', volta: 'Voltar para Terra e Lua' },
      { nome: 'Primeira vida', figura: 'terra-vida', foto: 'Carsten Steger, CC BY-SA 4.0', ano: 3_500_000_000, texto: 'Nos oceanos apareceram os primeiros micróbios. Por bilhões de anos, a vida toda coube em uma célula.' },
    ],
  },
  {
    nome: 'Vida', evento: EVENTO.HELICE, duracao: 6.6, marcos: [
      { nome: 'Explosão cambriana', figura: 'vida-cambriana', foto: 'James St. John, CC BY 2.0', ano: 520_000_000, texto: 'Olhos, patas e carapaças surgem nos mares. Os trilobitas se espalham pelo planeta inteiro.' },
      { nome: 'Saída da água', figura: 'vida-agua', foto: 'Shalom, CC BY-SA 3.0', ano: 375_000_000, texto: 'O Tiktaalik era um peixe com pescoço e nadadeiras fortes, capaz de se apoiar no fundo raso.' },
      { nome: 'Dinossauros', figura: 'vida', foto: 'Storye book, CC BY-SA 4.0', ano: 66_000_000, texto: 'Os dinossauros dominaram a terra firme por mais de 130 milhões de anos. Acabou com uma pedra vinda do céu.' },
    ],
  },
  {
    nome: 'Humanidade', evento: EVENTO.IMPACTO, duracao: 10, marcos: [
      { nome: 'Domínio do fogo', figura: 'humanidade-fogo', foto: 'Free Nature Stock, CC0', ano: 400_000, texto: 'O fogo cozinhou a comida, afastou as feras e deu à noite um lugar para contar histórias.' },
      { nome: 'Arte rupestre', figura: 'humanidade', foto: 'Cueva de las Manos, Argentina. Pablo A. Gimenez, CC BY-SA 2.0', ano: 67_800, texto: 'Alguém encostou a mão na rocha e soprou tinta em volta. O recado chegou até nós: eu estive aqui.' },
      { nome: 'Agricultura', figura: 'humanidade-trigo', foto: 'Dreamy Pixel, CC BY 4.0', ano: 10_000, texto: 'Quem plantou trigo precisou esperar a colheita. Ficar no mesmo lugar deu origem às aldeias.' },
    ],
  },
  {
    nome: 'Civilização', evento: EVENTO.CONSTRUCAO, duracao: 6.4, marcos: [
      { nome: 'Pirâmides', figura: 'civilizacao-piramides', foto: 'Andreea Munteanu, Unsplash', ano: 4_500, texto: 'A Grande Pirâmide de Gizé tem cerca de 2,3 milhões de blocos e foi erguida sem ferramentas de ferro.' },
      { nome: 'Farol de Alexandria', figura: 'civilizacao', foto: 'pintura de W. Harold Oakley', ano: 2_300, texto: 'O farol guiou navios com fogo por mais de mil anos, até os terremotos derrubarem a torre.' },
      { nome: 'Imprensa', figura: 'civilizacao-imprensa', foto: 'Bíblia de Gutenberg, reprodução de Jossi', ano: 570, texto: 'Gutenberg juntou tipos móveis de metal e uma prensa. Copiar um livro deixou de levar meses.' },
    ],
  },
  {
    nome: 'Era moderna', evento: EVENTO.MONTAGEM, duracao: 9, marcos: [
      { nome: 'Máquina a vapor', figura: 'moderna-vapor', foto: 'Markus Trienke, CC BY-SA 2.0', ano: 220, texto: 'Em 1804, no País de Gales, uma locomotiva a vapor puxou carga sobre trilhos pela primeira vez.' },
      { nome: 'Lua em 1969', figura: 'moderna-lua', foto: 'NASA, Apollo 11', ano: 57, texto: 'Doze anos depois do primeiro satélite, duas pessoas caminharam na Lua e voltaram para contar.' },
      { nome: 'Hoje', figura: 'moderna', foto: 'NASA, Estação Espacial', ano: 0, texto: 'O hidrogênio do seu corpo nasceu no Big Bang. A viagem inteira trouxe essas partículas até você.' },
    ],
  },
];

export const existe = ato => Boolean(ATOS[ato]?.marcos);
export const astrosDe = ({ ato, marco }) => ATOS[ato].marcos[marco].astros ?? [];
/** Telas que se alternam de lado: os astros, dentro de um deles, ou os marcos do ato. */
export const irmasDe = lugar => lugar.planeta !== undefined ? astrosDe(lugar) : ATOS[lugar.ato].marcos;
