---
status: draft
---
# Viagem no tempo: regras visuais

Aprovado pelo Rafael em 2026-12-25, a partir do arquivo "Viagem no tempo" no Penpot. O texto e as medidas de cada tela estão em `mockups/atos.json`.

## Navegação
- Sete telas. A rolagem (ou o gesto vertical) troca o ato e pode ser desfeita rolando para cima. Rolar depois da Era moderna recomeça a viagem: as luzes das cidades correm para o peito da pessoa, ela acende e vira um ponto de luz no preto, o Big Bang explode dali e o site volta ao Cosmos, sem passar pela tela de clique.
- Só se muda de tela quando a animação atual termina. Rolagem, setas, clique, gesto e botões feitos antes disso são ignorados, sem fila, e os controles ficam apagados até o fim.
- Cada ato tem três marcos, menos o Cosmos, que tem dois (Galáxia e Sistema Solar). Setas, teclado, gesto lateral, clique no nome ou clique em um lado da tela trocam o marco: metade direita avança, metade esquerda volta.
- Os marcos seguem a ordem do tempo. Rolar para frente chega ao marco mais antigo do ato, e rolar para trás chega ao mais recente.
- No Sistema Solar, os planetas ficam espalhados e girando nas órbitas. A ordem pela distância do Sol vale para a barra de navegação e para as setas. O Sol e cada planeta abrem a própria tela, com o nome no título e uma curiosidade. Lá, as setas passam de um astro para outro. Rolar para qualquer lado, Esc ou "Voltar ao Sistema Solar" voltam para o Sistema Solar, nunca para outro ato.
- Em Terra e Lua, a Lua também abre a própria tela, no mesmo esquema. Como é o único astro ali, não há setas: rolar, Esc ou "Voltar para Terra e Lua" fecham a tela.
- O convite da abertura mostra um cursor ou um dedo, conforme a última entrada usada, clicando no ponto de luz: a cada clique abrem um anel e raios. Sem texto. A frase "Clique (ou Toque) para dar início ao tempo" só entra depois de 15 segundos parado na tela, contados do fim da animação.

## Efeitos
- As mesmas partículas formam todas as figuras. Cada passagem entre atos é um acontecimento próprio: Big Bang (Abertura para Cosmos), disco de poeira que vira planeta (Terra: a galáxia se enrola e se inclina, o miolo claro vira a semente do planeta, a poeira se junta em arcos de brasa que caem nele em espiral, e o que sobra do disco é o anel da Terra de lava; sem pedras), hélice de DNA (Vida), queda do meteoro que vira a primeira fogueira (Humanidade), construção em blocos (Civilização) e montagem da locomotiva (Era moderna): as peças dela aparecem separadas, as rodas chegam rolando nos trilhos e cada parte se encaixa em ordem, até sair a primeira fumaça. Quem volta de outro marco da Era moderna passa antes pela locomotiva, que se desmonta. Abrir um planeta é um mergulho da câmera até ele. Entre marcos, as partículas correm como areia.
- Tela "Hoje": uma pessoa de moletom, de costas num morro, diante da Terra à noite. As cidades caem onde o mapa noturno da NASA mostra luz ([Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/), arquivo em `ferramentas/fotos/BlackMarble_2016_01deg.jpg`). Fios de luz ligam cidades entre si e chegam ao peito dela, e a luz corre por eles sem parar.
- Som: cada marco e cada astro tem trilha própria, gerada na hora com Web Audio, sem arquivos (`src/som`). Todas têm ré no centro e a mesma melodia curta, tocada pelo instrumento da época: sinos no Cosmos, trompa na Terra de lava, kalimba na primeira vida, flauta na água e no fogo, vozes na caverna, cordas nas pirâmides e no farol, alaúde na imprensa, trompa na locomotiva, piano na Lua de 1969 e tudo junto em "Hoje". No Sistema Solar, cada nota volta no ritmo de uma órbita. Os sons das passagens usam a escala da tela de chegada e caem no instante da animação.
- Botão de som: alto-falante em linha fina, no mesmo traço das setas. Ligado, as ondas abrem e fecham com o volume da música; desligado, viram um xis.
- A queda do meteoro dura 10 segundos. Ele cruza o céu por trás do T-Rex e some além do horizonte. Há um silêncio, o clarão recorta o T-Rex em silhueta e só depois chegam o som e a onda de poeira, que o desfaz da cabeça para a cauda. A cinza cai no escuro e as brasas que sobram se juntam e acendem a fogueira.
- O meteoro cai sempre no marco dos dinossauros, 66 milhões de anos atrás. Quem rola de Vida para Humanidade a partir de um marco anterior passa antes pelos dinossauros.
- O cursor abre o fundo e mostra a imagem escondida em qualquer ponto da tela, inclusive atrás da figura central. Em cima da figura, os grãos também se espalham e ficam mais transparentes por onde o cursor passa. Vale para todos os marcos de todos os atos.
- Cada marco e cada astro tem a própria imagem escondida, uma foto ou pintura do assunto da tela. No Sistema Solar não há imagem escondida: o cursor só move os grãos.
- As fotos ficam em `ferramentas/fotos/` e os recortes saem de `ferramentas/fotos.py`. O crédito aparece no topo de cada tela (campo `foto` em `src/dados/atos.js`). Atrás do texto, a foto escurece para não atrapalhar a leitura.

| Tela | Imagem | Crédito e licença |
|---|---|---|
| Galáxia | [Primeiro campo profundo do Webb](https://esawebb.org/images/webb-first-deep-field), contraste e saturação ajustados | NASA, ESA, CSA, STScI |
| Sol | [Erupção de 20/06/2013](https://images.nasa.gov/details/GSFC_20171208_Archive_e001435), ultravioleta em cor artificial | NASA/Goddard/SDO |
| Mercúrio | [Bacia Caloris](https://images.nasa.gov/details/GSFC_20171208_Archive_e000764), cores realçadas | NASA/Johns Hopkins APL/Carnegie Institution |
| Vênus | [Mapa de radar da Magellan](https://images.nasa.gov/details/PIA00104), cor artificial | NASA/JPL |
| Terra | [Blue Marble](https://images.nasa.gov/details/PIA18033) | NASA/Suomi NPP/VIIRS |
| Marte | [Mosaico global](https://images.nasa.gov/details/PIA00407) | NASA/JPL/USGS |
| Júpiter | [Retrato da Cassini](https://images.nasa.gov/details/PIA04866), brilho +10% | NASA/JPL/Space Science Institute |
| Saturno | [Saturno contra a luz do Sol](https://images.nasa.gov/details/PIA17172), brilho +35% | NASA/JPL-Caltech/SSI |
| Urano | [Urano pelo Webb](https://esawebb.org/images/weic2310a/) | NASA, ESA, CSA, STScI, J. DePasquale (STScI) |
| Netuno | [Netuno pela Voyager 2](https://images.nasa.gov/details/PIA01492), brilho +10% | NASA/JPL |
| Lua | [Face visível](https://images.nasa.gov/details/PIA14011), mosaico da sonda LRO | NASA/GSFC/Arizona State University |
| Planeta de lava | [Erupção de Grindavík, Islândia, 2023](https://commons.wikimedia.org/wiki/File:2023_Grindavik_eruption.jpg) | Halldór Björnsson, Icelandic Met Office, uso livre com crédito |
| Terra e Lua | [Terra vista da órbita da Lua](https://www.lroc.asu.edu/images/895), recorte, brilho +5% | NASA/Goddard/Arizona State University |
| Primeira vida | [Grand Prismatic Spring](https://commons.wikimedia.org/wiki/File:Aerial_image_of_Grand_Prismatic_Spring_(view_from_the_south).jpg): as cores vêm de micróbios | Carsten Steger, CC BY-SA 4.0 |
| Explosão cambriana | [Fóssil de Paradoxides, trilobita do Cambriano](https://commons.wikimedia.org/wiki/File:Paradoxides_minor_fossil_trilobite_(Jince_Formation,_Middle_Cambrian;_Jince_area,_Bohemia,_Czech_Republic)_2_(15269684002).jpg), brilho +10% | James St. John, CC BY 2.0 |
| Saída da água | [Reconstrução do Tiktaalik em Varsóvia](https://commons.wikimedia.org/wiki/File:Tiktaalik_Warsaw1.jpg), brilho +40% | Shalom, CC BY-SA 3.0 |
| Dinossauros | [Crânio de T. rex em Newcastle](https://commons.wikimedia.org/wiki/File:Newcastle_Tyrannosaurus_rex_(14).JPG), saturação reduzida | Storye book, CC BY-SA 4.0 |
| Domínio do fogo | [Fogueira](https://commons.wikimedia.org/wiki/File:Campfire_Flames.jpg) | Free Nature Stock, CC0 |
| Arte rupestre | [Cueva de las Manos, Argentina](https://commons.wikimedia.org/wiki/File:Cueva_de_las_Manos_(6811931046).jpg), mais recente que a mão da Indonésia citada na tela | Pablo A. Gimenez, CC BY-SA 2.0 |
| Agricultura | [Campo de trigo ao pôr do sol](https://commons.wikimedia.org/wiki/File:Sunset-over-the-wheat-field-featured.jpg) | Dreamy Pixel, CC BY 4.0 |
| Pirâmides | [Pirâmides de Gizé com o sol baixo](https://unsplash.com/photos/kiP7_nP4w3Y), brilho +15%; no celular, céu e chão alongados | Andreea Munteanu, licença Unsplash |
| Farol de Alexandria | [Pintura do farol](https://commons.wikimedia.org/wiki/File:Pharos-Alexandria-William-Harold-Oakley.jpg), brilho +10% | William Harold Oakley, domínio público |
| Imprensa | [Página do Gênesis na Bíblia de Gutenberg](https://commons.wikimedia.org/wiki/File:Gutenberg_Bible_B42_Genesis.JPG), brilho -15% | Reprodução de Jossi, domínio público |
| Máquina a vapor | [Locomotiva 99 6101 no Harz](https://commons.wikimedia.org/wiki/File:99_6101_mit_Sonderzug_in_Drei_Annen_Hohne.jpg), modelo posterior ao de 1804, recortada e com tons claros reduzidos | Markus Trienke, CC BY-SA 2.0 |
| Lua em 1969 | [Aldrin e a bandeira](https://images.nasa.gov/details/as11-40-5875), brilho +15% | NASA, Apollo 11 |
| Hoje | [Cidades à noite e aurora](https://images.nasa.gov/details/iss029e012564), brilho +15% | NASA, Estação Espacial Internacional |

- As imagens CC BY-SA pedem crédito, e versões modificadas delas devem manter a mesma licença.
- No celular, a área do texto não se abre.

## Aparência
- Fonte Archivo, pesos 300 (título), 400 (texto) e 500 (marco e ano).
- Cores do texto: osso `#EDE8DF` e apagado `#C6C0B5`. A cor da cena vem das partículas.
- Unidade `--u`: 1 px do mockup, 1440x900 deitado e 390x844 em pé.

## Onde fica no código
| Parte | Arquivo |
|---|---|
| Textos, anos e ordem dos atos | `src/dados/atos.js` |
| Física, transições e revelação | `src/palco/shaders.js` |
| Carregamento e quadros | `src/palco/Palco.js` |
| Desenho das figuras | `ferramentas/render.mjs` (gerar com `npm run figuras`) |

## Fontes das datas conferidas
- Planeta de lava, 4,54 bilhões de anos: https://pubs.usgs.gov/gip/geotime/age.html
- Terra e Lua, 4,4 bilhões: data da água mais antiga, pelos zircões de Jack Hills, ainda em debate. https://earthobservatory.nasa.gov/features/Zircon. A Lua se formou por volta de 4,5 bilhões: https://science.nasa.gov/moon/formation
- Primeira vida, cerca de 3,5 bilhões: https://www.livescience.com/earliest-signs-of-life-on-earth.html
- Sistema Solar, cerca de 4,6 bilhões: https://www.livescience.com/space/planets/how-old-is-planet-earth
- Galáxia: 13,4 bilhões corresponde às galáxias mais antigas vistas pelo Webb, não à Via Láctea.
- Explosão cambriana, 520 milhões: trilobitas a partir de uns 521 milhões. https://www.nature.com/articles/s42003-022-04146-6
- Saída da água, 375 milhões: https://evolution.berkeley.edu/evolibrary/news/060501_tiktaalik
- Fim dos dinossauros, 66 milhões: https://www.nhm.ac.uk/discover/dinosaur-extinction
- Fogo, cerca de 400 mil anos: https://www.ucl.ac.uk/news/2025/dec/british-discovery-shows-humans-made-fire-350000-earlier-thought
- Arte rupestre, pelo menos 67.800 anos: https://www.yahoo.com/news/articles/faded-hand-shape-indonesian-cave-162859430.html
- Agricultura, de 11.500 a 10.000 anos, conforme o sítio: https://www.journals.uchicago.edu/doi/10.1086/658367
- Grande Pirâmide: https://wikipedia.com/wiki/Great_Pyramid
- Farol de Alexandria: https://www.history.com/articles/lighthouse-alexandria
- Bíblia de Gutenberg, 1455: https://www.loc.gov/exhibits/bibles/interactives/gutenberg/index.html
- Locomotiva a vapor, 1804: https://museum.wales/blog/2189/Birth-of-the-Railway-Locomotive/
- Domínio dos dinossauros, cerca de 135 milhões de anos entre as duas extinções: https://wikiwand.com/EN/Triassic–Jurassic_extinction_event
- Primeiro satélite em 1957 e Lua em 1969: https://www.cbsnews.com/news/apollo-11-moon-landing-space-race-timeline/
- Sem fonte conferida ainda: o hidrogênio do Big Bang.

## Fontes das curiosidades dos astros
Páginas de fatos da NASA (os 8 minutos da luz do Sol estão na página de Vênus): [Sol](https://science.nasa.gov/sun/facts/), [Mercúrio](https://science.nasa.gov/mercury/facts/), [Vênus](https://science.nasa.gov/venus/venus-facts/), [Terra](https://science.nasa.gov/earth/facts/), [Lua](https://science.nasa.gov/moon/facts/), [Marte](https://science.nasa.gov/mars/facts/), [Júpiter](https://science.nasa.gov/jupiter/jupiter-facts/), [Saturno](https://science.nasa.gov/saturn/facts/), [Urano](https://science.nasa.gov/uranus/facts/), [Netuno](https://science.nasa.gov/neptune/neptune-facts/).
