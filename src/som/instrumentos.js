// Instrumentos gerados na hora com Web Audio, sem arquivos de áudio.
// `Mesa` é o que todos dividem (volume geral, sala com reverberação, eco). `Banda` toca uma trilha ou os efeitos de uma passagem.

// Tudo gira em torno de ré: trilhas vizinhas têm sempre a mesma nota central, e a troca de tela nunca desafina.
const RE = 73.416;
export const MODOS = {
  lidio: [0, 2, 4, 6, 7, 9, 11], jonio: [0, 2, 4, 5, 7, 9, 11], mixolidio: [0, 2, 4, 5, 7, 9, 10], dorico: [0, 2, 3, 5, 7, 9, 10],
  eolio: [0, 2, 3, 5, 7, 8, 10], frigio: [0, 1, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10],
};
/** Frequência de um grau da escala (0 é ré, 7 é o ré de cima), a partir da oitava pedida. */
export const nota = (modo, grau, oitava = 0) => RE * 2 ** ((MODOS[modo][((grau % 7) + 7) % 7] + 12 * Math.floor(grau / 7)) / 12 + oitava);

const acaso = (a, b) => a + Math.random() * (b - a);

export class Mesa {
  constructor(c) {
    this.c = c; this.guardados = new Map();
    const grave = c.createBiquadFilter(), corpo = c.createBiquadFilter(), ar = c.createBiquadFilter(), cola = c.createDynamicsCompressor(), teto = c.createDynamicsCompressor();
    this.saida = c.createGain(); grave.type = 'highpass'; grave.frequency.value = 32;
    // menos peso embaixo e mais brilho: caixa de notebook e de celular quase não toca graves
    corpo.type = 'lowshelf'; corpo.frequency.value = 170; corpo.gain.value = -7; ar.type = 'highshelf'; ar.frequency.value = 1800; ar.gain.value = 5;
    cola.threshold.value = -20; cola.ratio.value = 2.2; cola.attack.value = .02; cola.release.value = .35; cola.knee.value = 14;
    teto.threshold.value = -5; teto.ratio.value = 20; teto.attack.value = .002; teto.release.value = .12; teto.knee.value = 0;
    this.saida.connect(grave).connect(corpo).connect(ar).connect(cola).connect(teto).connect(c.destination);
    this.branco = this.#ruido(6, (r, i, e) => r); let m = 0; this.marrom = this.#ruido(8, r => (m = (m + .02 * r) / 1.02) * 3.2);
    this.sala = c.createConvolver(); this.sala.buffer = this.#sala(4.6); this.sala.connect(this.saida);
    // eco de um lado para o outro, cada volta mais abafada
    this.eco = c.createGain(); const e = c.createDelay(2), d = c.createDelay(2), f = c.createBiquadFilter(), volta = c.createGain(), pe = c.createStereoPanner(), pd = c.createStereoPanner();
    e.delayTime.value = d.delayTime.value = .47; f.type = 'lowpass'; f.frequency.value = 2200; volta.gain.value = .42; pe.pan.value = -.7; pd.pan.value = .7;
    this.eco.connect(e).connect(f).connect(d).connect(volta).connect(e); f.connect(pe).connect(this.saida); d.connect(pd).connect(this.saida); pe.connect(this.sala);
  }

  #ruido(seg, f) { const c = this.c, b = c.createBuffer(1, c.sampleRate * seg, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(Math.random() * 2 - 1); return b }
  // o rabo do som vai escurecendo, como num lugar grande de pedra
  #sala(seg) {
    const c = this.c, sr = c.sampleRate, b = c.createBuffer(2, sr * seg, sr);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = sr * .018 | 0; i < d.length; i++) { const x = i / d.length; y += (.62 * (1 - x) ** 2 + .05) * (Math.random() * 2 - 1 - y); d[i] = y * 10 ** (-3 * x) * Math.min(1, x * 40) } }
    return b;
  }
  /** Som calculado uma vez e reaproveitado. */
  guardar(chave, seg, preencher) {
    let b = this.guardados.get(chave); if (b) return b; const sr = this.c.sampleRate; b = this.c.createBuffer(1, Math.ceil(sr * seg), sr); preencher(b.getChannelData(0), sr); this.guardados.set(chave, b); return b;
  }
}

export class Banda {
  constructor(mesa) {
    const c = this.c = mesa.c; this.mesa = mesa; this.vias = [mesa.saida, mesa.sala, mesa.eco].map(destino => { const g = c.createGain(); g.connect(destino); return g }); this.continuos = [];
  }
  /** Leva o volume da banda até `v`, a partir do instante `t`. */
  volume(v, t, tau) { for (const { gain } of this.vias) { gain.cancelScheduledValues(t); gain.setTargetAtTime(v, t, tau) } }
  silencio() { for (const { gain } of this.vias) gain.value = 0 }
  encerrar() { for (const n of this.continuos) n.stop(); for (const g of this.vias) g.disconnect() }

  #sair(no, { pan = 0, sala = .3, eco = 0 } = {}) {
    const c = this.c, p = c.createStereoPanner(); p.pan.value = pan; no.connect(p); p.connect(this.vias[0]);
    [sala, eco].forEach((v, i) => { if (!v) return; const g = c.createGain(); g.gain.value = v; p.connect(g).connect(this.vias[i + 1]) }); return p;
  }
  #ganho(v = 0) { const g = this.c.createGain(); g.gain.value = v; return g }
  #filtro(tipo, freq, q = .7) { const f = this.c.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q; return f }
  #osc(tipo, freq, t, fim, detune = 0) { const o = this.c.createOscillator(); o.type = tipo; o.frequency.value = freq; o.detune.value = detune; o.start(t); o.stop(fim); return o }
  #fonte(buffer, t, fim, { repete = false, taxa = 1, de = 0 } = {}) { const n = this.c.createBufferSource(); n.buffer = buffer; n.loop = repete; n.playbackRate.value = taxa; n.start(t, de); if (fim) n.stop(fim); return n }
  #onda(param, freq, prof, t, fim) { const o = this.#osc('sine', freq, t, fim), g = this.#ganho(prof); o.connect(g).connect(param) }
  #envelope(param, t, dur, vol, ataque, solta) { const fim = t + dur; param.setValueAtTime(0, t); param.linearRampToValueAtTime(vol, t + ataque); param.setValueAtTime(vol, Math.max(t + ataque, fim - .01)); param.setTargetAtTime(0, Math.max(t + ataque, fim), solta / 4) }
  #percussivo(param, t, vol, cauda, ataque = .003) { param.setValueAtTime(0, t); param.linearRampToValueAtTime(vol, t + ataque); param.exponentialRampToValueAtTime(vol * .001, t + cauda) }

  /* ---------- sons longos ---------- */
  /** Cama de acorde: duas ondas quase iguais por nota, abafadas, que abrem devagar. */
  manto(freqs, t, dur, { vol = .05, corte = 800, tipo = 'sawtooth', ataque = 2.6, solta = 4, sala = .5 } = {}) {
    const fim = t + dur + solta * 1.4, f = this.#filtro('lowpass', corte * .55, .4), g = this.#ganho(); f.frequency.setValueAtTime(corte * .55, t); f.frequency.linearRampToValueAtTime(corte, t + dur * .55); f.frequency.linearRampToValueAtTime(corte * .5, t + dur + solta);
    this.#envelope(g.gain, t, dur, vol, ataque, solta); f.connect(g); this.#sair(g, { sala });
    freqs.forEach((q, i) => { const p = this.c.createStereoPanner(); p.pan.value = freqs.length > 1 ? (i / (freqs.length - 1) - .5) * 1.1 * (i % 2 ? 1 : -1) : 0; const v = this.#ganho(q > 300 ? .6 : 1); for (const d of [-5, 6]) this.#osc(tipo, q, t, fim, d + acaso(-1.5, 1.5)).connect(v); v.connect(p).connect(f) });
  }
  /** Vozes: a mesma onda passa por três ressonâncias, que formam a vogal. */
  coro(freqs, t, dur, { vol = .05, vogal = 'a', ataque = 1.6, solta = 3, sala = .8 } = {}) {
    const fim = t + dur + solta * 1.4, mistura = this.#ganho(1), g = this.#ganho(); this.#envelope(g.gain, t, dur, vol, ataque, solta);
    for (const [f, v] of { a: [[720, 1], [1150, .55], [2700, .12]], o: [[430, 1], [820, .5], [2500, .06]], u: [[320, 1], [700, .3], [2300, .04]] }[vogal]) { const b = this.#filtro('bandpass', f, 5), a = this.#ganho(v * 2.4); mistura.connect(b).connect(a).connect(g) }
    freqs.forEach(q => { for (const d of [-9, 0, 8]) { const o = this.#osc('sawtooth', q, t, fim, d); this.#onda(o.detune, acaso(4.4, 5.6), 9, t, fim); o.connect(mistura) } }); this.#sair(g, { sala, pan: acaso(-.2, .2) });
  }
  /** Metal grave e macio, que abre o som no ataque. */
  trompa(f, t, dur, { vol = .08, corte = 900, sala = .6, pan = 0 } = {}) {
    const fim = t + dur + 2.4, l = this.#filtro('lowpass', 180, .8), g = this.#ganho(); l.frequency.setValueAtTime(180, t); l.frequency.linearRampToValueAtTime(corte, t + Math.min(.5, dur * .5)); l.frequency.setTargetAtTime(corte * .4, t + dur * .6, .6);
    this.#envelope(g.gain, t, dur, vol, Math.min(.3, dur * .3), 1.6); for (const d of [-6, 5]) this.#osc('sawtooth', f, t, fim, d).connect(l); this.#osc('sine', f / 2, t, fim).connect(l); l.connect(g); this.#sair(g, { sala, pan });
  }
  flauta(f, t, dur, { vol = .06, sala = .5, eco = .12, pan = .15, sopro = .35 } = {}) {
    const fim = t + dur + 1, g = this.#ganho(), a = this.#ganho(.28), ar = this.#ganho(sopro), b = this.#filtro('bandpass', f * 2, 2.5), s = this.#osc('sine', f, t, fim), r = this.#osc('triangle', f, t, fim);
    for (const o of [s, r]) { o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .09); const v = this.#osc('sine', 5, t, fim), p = this.#ganho(); p.gain.setValueAtTime(0, t); p.gain.linearRampToValueAtTime(f * .007, t + Math.min(dur, .8)); v.connect(p).connect(o.frequency) }
    this.#envelope(g.gain, t, dur, vol, .09, .7); s.connect(g); r.connect(a).connect(g); this.#fonte(this.mesa.branco, t, fim, { repete: true, de: acaso(0, 5) }).connect(b).connect(ar).connect(g); this.#sair(g, { sala, eco, pan });
  }
  baixo(f, t, dur, { vol = .12 } = {}) { const fim = t + dur + 1, g = this.#ganho(), v = this.#ganho(.25); this.#envelope(g.gain, t, dur, vol, .03, .8); this.#osc('sine', f, t, fim).connect(g); this.#osc('triangle', f * 2, t, fim).connect(v).connect(g); this.#sair(g, { sala: .08 }) }

  /* ---------- notas que soam e morrem ---------- */
  /** Sino e vidro: uma onda balança a outra. `razao` quebrada soa metálica; inteira, cristalina. */
  sino(f, t, { vol = .05, cauda = 4.5, razao = 3.01, indice = 1.6, sala = .7, eco = .15, pan = acaso(-.6, .6) } = {}) {
    const fim = t + cauda + .1, g = this.#ganho(), m = this.#osc('sine', f * razao, t, fim), prof = this.#ganho(), o = this.#osc('sine', f, t, fim); if (indice) this.#percussivo(prof.gain, t, f * indice, cauda * .4); m.connect(prof).connect(o.frequency);
    this.#percussivo(g.gain, t, vol, cauda, .006); o.connect(g); this.#sair(g, { sala, eco, pan });
  }
  /** Lâmina de metal ou madeira tocada com o dedo. */
  kalimba(f, t, { vol = .09, cauda = 1.6, sala = .35, eco = .18, pan = acaso(-.5, .5) } = {}) {
    const fim = t + cauda + .05, g = this.#ganho(1); for (const [r, v, d] of [[1, 1, 1], [2.02, .12, .5], [6.27, .16, .09]]) { const a = this.#ganho(); this.#percussivo(a.gain, t, vol * v, cauda * d, .002); this.#osc('sine', f * r, t, fim).connect(a).connect(g) } this.#sair(g, { sala, eco, pan });
  }
  /** Corda dedilhada: um pedaço de ruído dá voltas e se alisa a cada uma, como numa corda de verdade. */
  corda(f, t, { vol = .16, brilho = .5, cauda = 3.2, sala = .35, eco = .06, pan = acaso(-.35, .35) } = {}) {
    const c = this.c, N = Math.floor(c.sampleRate / f - .5), b = this.mesa.guardar(`corda ${f.toFixed(1)} ${brilho} ${cauda}`, cauda, (d, sr) => {
      const anel = new Float32Array(N); let y = 0, media = 0; for (let i = 0; i < N * 2; i++) { y += (.08 + .9 * brilho) * (Math.random() * 2 - 1 - y); anel[i % N] = y } for (const v of anel) media += v / N;
      let topo = 0; for (let i = 0; i < N; i++) { anel[i] -= media; topo = Math.max(topo, Math.abs(anel[i])) } const perda = 10 ** (-3 / (f * cauda * .9));
      for (let i = 0, p = 0; i < d.length; i++) { const q = p + 1 === N ? 0 : p + 1; d[i] = anel[p] / topo * Math.min(1, (d.length - i) / (sr * .1)); anel[p] = perda * .5 * (anel[p] + anel[q]); p = q }
    }), g = this.#ganho(vol); this.#fonte(b, t, 0, { taxa: f * (N + .5) / c.sampleRate }).connect(g); this.#sair(g, { sala, eco, pan });
  }
  /** Piano com feltro: poucos harmônicos, os agudos somem primeiro. */
  piano(f, t, { vol = .16, sala = .45, eco = .05, pan } = {}) {
    const passo = Math.round(Math.log2(f / RE) * 3), base = RE * 2 ** (passo / 3), b = this.mesa.guardar(`piano ${passo}`, 4.5, (d, sr) => {
      for (let h = 1; h <= 9; h++) { const w = 2 * Math.PI * base * h * Math.sqrt(1 + .0004 * h * h) / sr; if (w > 2.6) break; const k = 2 * Math.cos(w), amp = h ** -1.75, cai = Math.exp(-(1.1 + .55 * h) * (base / 200) ** .35 / sr); let a = 0, z = Math.sin(w), e = amp; for (let i = 0; i < d.length; i++) { d[i] += a * e; const y = k * z - a; a = z; z = y; e *= cai } }
      let y = 0; for (let i = 0; i < d.length; i++) { const s = i / sr; if (s < .05) { y += .12 * (Math.random() * 2 - 1 - y); d[i] += y * .5 * Math.exp(-s * 90) } d[i] *= Math.min(1, s / .004) * Math.min(1, (d.length - i) / (sr * .3)) }
    }), g = this.#ganho(vol); this.#fonte(b, t, 0, { taxa: f / base }).connect(g); this.#sair(g, { sala, eco, pan: pan ?? Math.max(-.4, Math.min(.4, Math.log2(f / 294) * .25)) });
  }

  /* ---------- pancadas ---------- */
  tambor(t, { f = 73.4, vol = .3, cauda = .7, pele = .25, sala = .3, pan = 0 } = {}) {
    const fim = t + cauda + .05, o = this.#osc('sine', f, t, fim), g = this.#ganho(), n = this.#ganho(), l = this.#filtro('lowpass', 1100); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f, t + .06);
    this.#percussivo(g.gain, t, vol, cauda); this.#percussivo(n.gain, t, vol * pele, .09); o.connect(g); this.#fonte(this.mesa.branco, t, t + .12, { de: acaso(0, 5) }).connect(l).connect(n); const s = this.#ganho(1); g.connect(s); n.connect(s); this.#sair(s, { sala, pan });
  }
  /** Ruído curto: chocalho, madeira, pedra, baforada, conforme o tom e a duração. */
  toque(t, { f = 5000, q = 1.2, vol = .05, cauda = .07, ataque = .002, sala = .15, eco = 0, pan = 0 } = {}) {
    const g = this.#ganho(); this.#percussivo(g.gain, t, vol, cauda, ataque); this.#fonte(this.mesa.branco, t, t + cauda + .05, { repete: true, de: acaso(0, 5) }).connect(this.#filtro('bandpass', f, q)).connect(g); this.#sair(g, { sala, eco, pan });
  }

  /* ---------- varreduras e estouro, usados nas passagens ---------- */
  /** Ruído que muda de tom: `freqs` e `vols` são pontos [parte da duração, valor]. */
  sopro(t, dur, { freqs, vols, q = .9, tipo = 'bandpass', pan = [0, 0], sala = .4, gira = 0 }) {
    const f = this.#filtro(tipo, freqs[0][1], q), g = this.#ganho(); freqs.forEach(([x, v], i) => i ? f.frequency.exponentialRampToValueAtTime(v, t + dur * x) : f.frequency.setValueAtTime(v, t)); g.gain.setValueAtTime(0, t); vols.forEach(([x, v]) => g.gain.linearRampToValueAtTime(v, t + dur * x));
    this.#fonte(this.mesa.branco, t, t + dur + .05, { repete: true }).connect(f).connect(g); const p = this.#sair(g, { sala }); p.pan.setValueAtTime(pan[0], t); p.pan.linearRampToValueAtTime(pan[1], t + dur); if (gira) this.#onda(p.pan, gira, .8, t, t + dur);
  }
  /** Notas que escorregam de um tom a outro, crescendo ou sumindo. */
  escorrega(pares, t, dur, { vol = .05, cresce = true, corte = [300, 2400], sala = .5 } = {}) {
    const fim = t + dur, l = this.#filtro('lowpass', corte[0], .6), g = this.#ganho(); l.frequency.setValueAtTime(corte[0], t); l.frequency.exponentialRampToValueAtTime(corte[1], fim); g.gain.setValueAtTime(cresce ? .0001 : vol, t); g.gain.exponentialRampToValueAtTime(cresce ? vol : .0001, fim); g.gain.linearRampToValueAtTime(0, fim + .04);
    for (const [a, b] of pares) for (const d of [-7, 7]) { const o = this.#osc('sawtooth', a, t, fim + .06, d); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, fim); o.connect(l) } l.connect(g); this.#sair(g, { sala });
  }
  estouro(t, forca) {
    const o = this.#osc('sine', 110, t, t + 4.6), g = this.#ganho(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(RE / 2, t + .5); this.#percussivo(g.gain, t, .55 * forca, 4.5, .008); o.connect(g); this.#sair(g, { sala: .2 });
    this.sopro(t, 4, { tipo: 'lowpass', q: .5, freqs: [[0, 7000], [.6, 160], [1, 70]], vols: [[.004, .22 * forca], [.12, .11 * forca], [1, 0]], sala: .5 });
  }

  /* ---------- lugares: sons contínuos de cada tela ---------- */
  lugar(tipo, vol, t) {
    const c = this.c, g = this.#ganho(vol), ligar = (buffer, ...nos) => { const n = this.#fonte(buffer, t, 0, { repete: true, de: acaso(0, buffer.duration) }); this.continuos.push(n); nos.reduce((a, b) => a.connect(b), n).connect(g) }, balanca = (param, freq, prof) => { const o = c.createOscillator(), p = this.#ganho(prof); o.frequency.value = freq; o.connect(p).connect(param); o.start(t); this.continuos.push(o) }, { branco, marrom } = this.mesa;
    if (tipo === 'vento') { const f = this.#filtro('bandpass', 480, 1.4), a = this.#ganho(.6); balanca(f.frequency, .07, 210); balanca(f.frequency, .19, 90); balanca(a.gain, .11, .3); ligar(branco, f, a) }
    if (tipo === 'mar') for (const [f, h] of [[620, .105], [1500, .083]]) { const l = this.#filtro('lowpass', f), a = this.#ganho(.32); balanca(a.gain, h, .24); balanca(l.frequency, h, f * .35); ligar(branco, l, a) }
    if (tipo === 'rugido') { const l = this.#filtro('lowpass', 110), a = this.#ganho(1); balanca(a.gain, .13, .35); ligar(marrom, l, a) }
    if (tipo === 'radio') { const b = this.#filtro('bandpass', 1900, .9), a = this.#ganho(.5); balanca(a.gain, .23, .2); ligar(branco, b, a) }
    if (tipo === 'insetos') for (const [f, h] of [[4300, 11], [5200, 17]]) { const b = this.#filtro('bandpass', f, 14), a = this.#ganho(.5); balanca(a.gain, h, .45); balanca(a.gain, .09, .2); ligar(branco, b, a) }
    // estalos sobre um fundo que tremula
    if (tipo === 'fogo') { const b = this.mesa.guardar('fogo', 9, (d, sr) => { for (let k = 0; k < 150; k++) { const i = Math.random() * (d.length - sr * .05) | 0, v = Math.random() ** 3 * .9 + .05, n = sr * acaso(.002, .02); for (let j = 0; j < n * 3; j++) d[i + j] += (Math.random() * 2 - 1) * v * Math.exp(-j / n * 2.4) } }), l = this.#filtro('lowpass', 420), a = this.#ganho(.35); balanca(a.gain, 1.7, .08); balanca(a.gain, .6, .1); ligar(b, this.#filtro('highpass', 900)); ligar(marrom, l, a) }
    if (tipo === 'bolhas' || tipo === 'lava') { const grave = tipo === 'lava', b = this.mesa.guardar(tipo, 9, (d, sr) => { for (let k = 0; k < (grave ? 26 : 60); k++) { const i = Math.random() * (d.length - sr * .3) | 0, f = grave ? acaso(60, 170) : acaso(380, 1300), n = sr * (grave ? acaso(.08, .2) : acaso(.02, .07)), v = Math.random() * .5 + .1; let fase = 0; for (let j = 0; j < n; j++) { const x = j / n; fase += 2 * Math.PI * f * (1 + x * 1.3) / sr; d[i + j] += Math.sin(fase) * v * Math.sin(Math.PI * x) } } }); ligar(b) }
    this.#sair(g, { sala: .25 });
  }
}
