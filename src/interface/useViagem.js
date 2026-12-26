import { useCallback, useEffect, useRef, useState } from 'react';
import { Palco, EVENTO, ESTOURO } from '../palco/Palco.js';
import { Som } from '../som/Som.js';
import { ATOS, INICIO_DO_TEMPO, existe, astrosDe, irmasDe } from '../dados/atos.js';

const ABERTURA = { ato: 0, marco: 0 }, AREIA_SEG = 2.5, MERGULHO_SEG = 3.4, PRELUDIO_SEG = 3, SAIDA_MS = 420;
const espera = ms => new Promise(ok => setTimeout(ok, ms));
export const emAnos = n => Math.round(n) ? `${Math.round(n).toLocaleString('pt-BR')} ${Math.round(n) === 1 ? 'ano' : 'anos'} atrás` : 'Agora';
const emPlaneta = l => l.planeta !== undefined;
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const entradaPorToque = () => !matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Estado da viagem: onde estamos, o que está escrito na tela e como ir de um lugar a outro. */
export function useViagem(canvasRef, anoRef) {
  const [lugar, setLugar] = useState(ABERTURA), [escrito, setEscrito] = useState(ABERTURA);
  const [fase, setFase] = useState('carregando'), [visivel, setVisivel] = useState({ ano: false, titulo: false, marco: false });
  const [toque, setToque] = useState(entradaPorToque), [som, setSom] = useState(true);
  const r = useRef({ lugar: ABERTURA, viajando: true, escala: null, toque: entradaPorToque(), som: new Som() }).current;

  const figuraDe = useCallback(l => l.ato ? irmasDe(l)[l.planeta ?? l.marco].figura : r.toque ? 'abertura-toque' : 'abertura-mouse', [r]);

  // baixa só o que está perto: os marcos deste ato e a chegada dos vizinhos
  const precarregar = useCallback(async lugar => {
    const { ato, planeta } = lugar, astros = astrosDe(lugar), n = astros.length, perto = planeta !== undefined ? [astros[(planeta + 1) % n], astros[(planeta + n - 1) % n]] : [(ATOS[ato + 1] ?? ATOS[1]).marcos[0], ...ATOS[ato].marcos, ATOS[ato - 1]?.marcos.at(-1)];
    for (const m of perto) if (m?.figura && r.palco && (r.lugar.ato === ato || r.lugar.ato === 0)) await r.palco.carregar(m.figura).catch(() => {}); // sem rede agora, tenta de novo na hora de ir
  }, [r]);

  const irPara = useCallback(async destino => {
    if (!r.palco || !existe(destino.ato)) return;
    if (r.viajando) return;   // só se muda de tela quando a animação atual termina; o que chega antes é ignorado
    const de = r.lugar, mesmoAto = de.ato === destino.ato; if (mesmoAto && de.marco === destino.marco && de.planeta === destino.planeta) return;
    // o meteoro cai no tempo dos dinossauros: quem sai de um marco anterior passa por eles primeiro
    const ultimo = ATOS[de.ato].marcos.length - 1;
    if (ATOS[destino.ato].evento === EVENTO.IMPACTO && de.ato === destino.ato - 1 && de.marco < ultimo) { irPara({ ato: de.ato, marco: ultimo }); r.escala = destino; return }
    // a locomotiva é a figura que se monta e desmonta: quem volta de outro marco da Era moderna passa por ela primeiro
    if (ATOS[de.ato].evento === EVENTO.MONTAGEM && destino.ato < de.ato && !destino.recomeco && de.marco) { irPara({ ato: de.ato, marco: 0 }); r.escala = destino; return }
    r.viajando = true; r.lugar = destino; setLugar(destino); setFase('viajando');
    // entrar ou sair da tela de um planeta é um mergulho; o título só fica parado entre marcos do mesmo ato
    const mergulho = mesmoAto && de.marco === destino.marco && emPlaneta(de) !== emPlaneta(destino), mesmoTitulo = mesmoAto && !emPlaneta(de) && !emPlaneta(destino);
    const voltar = mergulho ? emPlaneta(de) : destino.ato < de.ato && !destino.recomeco, ato = ATOS[destino.recomeco ? destino.ato : Math.max(de.ato, destino.ato)], evento = mergulho ? EVENTO.MERGULHO : mesmoAto ? EVENTO.AREIA : ato.evento;
    const preludio = destino.recomeco ? PRELUDIO_SEG : 0;   // no recomeço, as luzes do mundo se recolhem devagar antes do Big Bang
    const duracao = preludio ? preludio + ato.duracao * (1 - ESTOURO[evento]) : mergulho ? MERGULHO_SEG * (voltar ? .75 : 1) : mesmoAto ? AREIA_SEG : ato.duracao * (voltar ? .7 : 1), corte = mesmoAto ? .5 : voltar ? .55 : .6;
    const anoDe = destino.recomeco ? INICIO_DO_TEMPO : ATOS[de.ato].marcos[de.marco].ano, anoPara = ATOS[destino.ato].marcos[destino.marco].ano;
    const sentido = destino.sentido ?? (Math.sign(mesmoAto && emPlaneta(de) && emPlaneta(destino) ? destino.planeta - de.planeta : destino.marco - de.marco) || 1), comAno = destino.ato > 0 && !emPlaneta(destino);
    let entrou = false;
    const entrar = () => { if (entrou) return; entrou = true; setEscrito(destino); requestAnimationFrame(() => requestAnimationFrame(() => setVisivel({ ano: comAno, titulo: destino.ato > 0, marco: destino.ato > 0 }))) };
    try {
      setVisivel(v => ({ ano: v.ano && comAno, titulo: mesmoTitulo && v.titulo, marco: false }));
      if (de.ato) await espera(calmo() ? 0 : SAIDA_MS * .5);
      await r.palco.ir(figuraDe(destino), {
        evento, voltar, sentido, duracao, preludio, planeta: mergulho ? destino.planeta ?? de.planeta : undefined,
        aoComecar() {
          if (comAno) setVisivel(v => ({ ...v, ano: true }));
          r.som.viajar(figuraDe(destino), evento, { dur: duracao, sentido, volta: voltar, preludio });
        },
        aoAvancar(p) {
          const e = 1 - (1 - p) ** 3; if (anoRef.current) anoRef.current.textContent = emAnos(anoDe + (anoPara - anoDe) * e);
          if (p > corte) entrar();
        },
      });
      if (anoRef.current) anoRef.current.textContent = emAnos(anoPara);
      entrar(); setFase('parado'); precarregar(destino);
    } catch (e) { console.error(e); r.escala = null; r.lugar = de; setLugar(de); setEscrito(de); setVisivel({ ano: de.ato > 0 && !emPlaneta(de), titulo: de.ato > 0, marco: de.ato > 0 }); setFase('erro') }
    r.viajando = false;
    const f = r.escala; r.escala = null; if (f) irPara(f);
  }, [r, anoRef, figuraDe, precarregar]);

  const abrirPlaneta = useCallback(planeta => { r.som.iniciar(); const { ato, marco } = r.lugar; irPara({ ato, marco, planeta }) }, [irPara]);
  const sairDoPlaneta = useCallback(() => { const { ato, marco, planeta } = r.lugar; if (planeta !== undefined) irPara({ ato, marco }) }, [irPara]);
  // na tela de um astro, rolar para qualquer lado volta ao marco de onde ele foi aberto
  const mudarAto = useCallback(passo => { if (emPlaneta(r.lugar)) return sairDoPlaneta(); const a = r.lugar.ato + passo;
    if (a === ATOS.length) return irPara({ ato: 1, marco: 0, recomeco: true });   // depois da última tela o tempo recomeça no Big Bang
    if (existe(a)) irPara({ ato: a, marco: passo > 0 ? 0 : ATOS[a].marcos.length - 1 }) }, [irPara, sairDoPlaneta]);
  const mudarMarco = useCallback(passo => {
    const { ato, marco, planeta } = r.lugar, n = irmasDe(r.lugar).length; if (n < 2) return;
    irPara(planeta !== undefined ? { ato, marco, planeta: (planeta + passo + n) % n, sentido: passo } : { ato, marco: (marco + passo + n) % n, sentido: passo });
  }, [irPara]);
  const comecar = useCallback(() => { r.som.iniciar(); if (r.lugar.ato === 0) mudarAto(1) }, [r, mudarAto]);
  const alternarSom = useCallback(() => { r.som.iniciar(); setSom(r.som.alternar()); r.som.tocar(figuraDe(r.lugar)) }, [r, figuraDe]);

  const carregar = useCallback(async () => {
    setFase('carregando'); r.viajando = true;
    try {
      if (!r.palco) throw new Error('sem palco');
      await r.palco.mostrar(figuraDe(r.lugar)); await r.palco.carregar(ATOS[1].marcos[0].figura);
      r.viajando = false; setFase('parado');
      precarregar({ ato: 1, marco: 0 });
    } catch (e) { console.error(e); r.viajando = false; setFase(r.palco ? 'erro' : 'sem-video') }
  }, [r, figuraDe, precarregar]);

  useEffect(() => {
    try { r.palco = new Palco(canvasRef.current, { calmo: calmo() }) } catch (e) { console.error(e); r.palco = null }
    if (import.meta.env.DEV) window.__viagem = r;
    carregar();
    const medir = new ResizeObserver(() => { if (r.palco?.redimensionar() && !r.viajando) r.palco.mostrar(figuraDe(r.lugar)).catch(console.error) }); medir.observe(canvasRef.current);
    return () => { medir.disconnect(); r.palco?.destruir(); r.palco = null };
  }, []);

  // o convite acompanha a última entrada usada: mouse ou dedo
  const usarEntrada = useCallback(tipo => {
    const t = tipo === 'touch'; if (t === r.toque || tipo === 'pen') return; r.toque = t; setToque(t);
    if (r.lugar.ato === 0 && !r.viajando) r.palco?.mostrar(figuraDe(r.lugar)).catch(console.error);
  }, [r, figuraDe]);

  return { lugar, escrito, fase, visivel, toque, som, palco: r, irPara, mudarAto, mudarMarco, abrirPlaneta, sairDoPlaneta, comecar, alternarSom, carregar, usarEntrada };
}
