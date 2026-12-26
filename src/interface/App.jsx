import { useEffect, useRef, useState } from 'react';
import { ATOS, astrosDe, irmasDe } from '../dados/atos.js';
import { useViagem } from './useViagem.js';
import { useEntrada } from './useEntrada.js';

const ESPERA_MS = 15000;

const Seta = ({ para, ...p }) => (
  <button type="button" className={`seta ${para}`} {...p}><svg viewBox="0 0 36 16" aria-hidden="true"><path d="M1 8h33M27 1l7 7-7 7" /></svg></button>
);

const Letras = ({ children }) => <span aria-hidden="true">{[...children].map((l, i) => <span className="letra" key={i}><span style={{ '--i': i }}>{l === ' ' ? '\u00a0' : l}</span></span>)}</span>;

/** Um botão invisível sobre cada astro da tela, que acompanha a posição dele a cada quadro. */
function Planetas({ viagem: r, astros, abrir }) {
  const botoes = useRef([]);
  useEffect(() => {
    const p = r.palco; if (!p) return;
    p.aoDesenhar = () => { if (p.atual?.info.planetas) botoes.current.forEach((b, i) => { const { x, y, r } = p.planetaNaTela(i); b?.style.setProperty('--r', `${r}px`); if (b) b.style.transform = `translate(${x}px, ${y}px)` }) };
    p.aoDesenhar(); return () => { p.aoDesenhar = null };
  }, [r]);
  const buscar = pl => r.palco?.carregar(pl.figura).catch(() => {}); // adianta o arquivo; se falhar, o clique tenta de novo
  return <nav className="planetas" aria-label="Astros desta tela">{astros.map((pl, i) => <button type="button" key={pl.nome} ref={b => { botoes.current[i] = b }} onPointerEnter={() => buscar(pl)} onFocus={() => buscar(pl)} onClick={() => abrir(i)}><span>{pl.nome}</span></button>)}</nav>;
}

export function App() {
  const tela = useRef(null), ano = useRef(null), v = useViagem(tela, ano);
  useEntrada(v);
  const { lugar, escrito, fase, visivel } = v, planeta = astrosDe(escrito)[escrito.planeta], dentro = lugar.ato > 0;
  const marco = ATOS[escrito.ato].marcos[escrito.marco], nome = planeta?.nome ?? ATOS[escrito.ato].nome, noPlaneta = lugar.planeta !== undefined;
  const astros = astrosDe(lugar), onde = ATOS[lugar.ato].marcos[lugar.marco], atual = noPlaneta ? lugar.planeta : lugar.marco;
  // o ícone já diz o que fazer; o texto só entra para quem ficou parado na tela inicial
  const [demorou, setDemorou] = useState(false), esperando = !dentro && fase === 'parado';
  useEffect(() => { if (!esperando) return; const t = setTimeout(() => setDemorou(true), ESPERA_MS); return () => { clearTimeout(t); setDemorou(false) } }, [esperando]);
  const acao = `${v.toque ? 'Toque' : 'Clique'} para dar início ao tempo`, aviso = fase === 'carregando' ? 'Carregando' : fase === 'erro' ? 'Não carregou. Tentar de novo' : demorou && esperando ? acao : '';
  const itens = dentro ? irmasDe(lugar) : [], sozinho = itens.length < 2;

  return (
    <main className={dentro ? 'dentro' : 'fora'} data-viajando={fase === 'viajando' || undefined}>
      <canvas ref={tela} aria-hidden="true" />
      {!dentro && fase !== 'sem-video' && (
        <button type="button" className="convite" onClick={fase === 'erro' ? v.carregar : v.comecar} disabled={fase === 'carregando'} aria-label={aviso || acao}>
          {aviso && <span key={aviso}>{aviso}</span>}
        </button>
      )}
      {fase === 'sem-video' && <p className="aviso">Este navegador não conseguiu usar a placa de vídeo. Ative a aceleração gráfica ou abra em outro navegador.</p>}

      {astros.length > 0 && !noPlaneta && fase === 'parado' && <Planetas viagem={v.palco} astros={astros} abrir={v.abrirPlaneta} />}

      <header><span>Viagem no tempo{itens[atual]?.foto && <small key={itens[atual].figura}>Imagem de fundo: {itens[atual].foto}</small>}</span><button type="button" onClick={v.alternarSom} aria-pressed={v.som}>{v.som ? 'Som ligado' : 'Som desligado'}</button></header>

      <section className="texto" aria-live="polite">
        <h1 className={visivel.titulo ? 'visivel' : ''} data-tamanho={nome.length > 10 ? 'maior' : nome.length > 9 ? 'longo' : nome.length > 6 ? 'medio' : 'curto'} aria-label={nome}><Letras>{nome}</Letras></h1>
        <div className={`marco ${visivel.marco ? 'visivel' : ''}`}><h2>{planeta?.titulo ?? marco.nome}</h2><p>{planeta?.texto ?? marco.texto}</p>{!planeta && marco.dica && <p className="dica">{v.toque ? 'Toque' : 'Clique'} {marco.dica}.</p>}</div>
      </section>
      <p className={`ano ${visivel.ano ? 'visivel' : ''}`} ref={ano} />

      {noPlaneta && <button type="button" className="voltar" onClick={v.sairDoPlaneta}>{onde.volta}</button>}

      <nav className="marcos" aria-label={noPlaneta ? 'Sol e planetas' : 'Marcos deste ato'} inert={!dentro} hidden={dentro && sozinho}>
        <Seta para="antes" aria-label={noPlaneta ? 'Astro anterior' : 'Marco anterior'} onClick={() => v.mudarMarco(-1)} />
        {dentro && !noPlaneta && <p className="marco-atual" aria-hidden="true" key={`${lugar.ato}.${lugar.marco}`}>{onde.nome}</p>}
        <ul>{itens.map((m, i) => <li key={m.figura}><button type="button" aria-current={i === atual || undefined} onClick={() => noPlaneta ? v.abrirPlaneta(i) : v.irPara({ ato: lugar.ato, marco: i })}><span>{m.nome}</span></button></li>)}</ul>
        <Seta para="depois" aria-label={noPlaneta ? 'Próximo astro' : 'Próximo marco'} onClick={() => v.mudarMarco(1)} />
      </nav>
      <nav className="atos" aria-label="Atos" inert={!dentro}>
        {ATOS.map((a, i) => <button type="button" key={a.nome} aria-label={a.nome} aria-current={i === lugar.ato || undefined} onClick={() => v.irPara({ ato: i, marco: 0 })}><i /><span aria-hidden="true">{a.nome}</span></button>)}
      </nav>
      {dentro && fase === 'erro' && <p className="aviso">Essa parte não carregou. Confira a conexão e tente de novo.</p>}
    </main>
  );
}
