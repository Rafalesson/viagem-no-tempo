// O som da viagem: a trilha da tela atual, a troca suave entre trilhas e o som das passagens.
import { Mesa, Banda, nota } from './instrumentos.js';
import { trilhaDe } from './trilhas.js';
import { passagem } from './passagens.js';

const VOLUME = .85, ADIANTE = 1.4, SURGE = 1.3;   // segundos: quanto se agenda antes e o ritmo em que a trilha nova entra

/** Trilha em andamento: a cada compasso, agenda o próximo. */
export class Trilha {
  constructor(mesa, figura, inicio) {
    Object.assign(this, { figura, inicio, k: 0, som: trilhaDe(figura), banda: new Banda(mesa) }); const { lugar = [], volume } = this.som;
    this.banda.silencio(); this.banda.volume(volume, inicio, SURGE); for (const [tipo, vol] of lugar) this.banda.lugar(tipo, vol, inicio);
  }
  agendar(ate) {
    const { compasso: T, raizes, modo, toca } = this.som;
    for (; this.inicio + this.k * T < ate; this.k++) { const t0 = this.inicio + this.k * T + .02; toca(this.banda, { k: this.k, T, r: raizes[this.k % raizes.length], t: x => t0 + x * T, n: (g, o) => nota(modo, g, o) }) }
  }
}

export class Som {
  constructor() { this.ligado = true; this.trilha = null }

  // o navegador só libera áudio depois de um gesto da pessoa
  iniciar() {
    if (this.mesa) return; const c = new AudioContext(); this.mesa = new Mesa(c); this.mesa.saida.gain.value = this.ligado ? VOLUME : 0;
    setInterval(() => this.trilha?.agendar(c.currentTime + ADIANTE), 300);
    document.addEventListener('visibilitychange', () => document.hidden ? c.suspend() : c.resume());
  }
  /** Volume do que está tocando agora, de 0 a 1, para o ícone acompanhar a música. */
  nivel() {
    if (!this.mesa) return 0; if (!this.medidor) { this.medidor = this.mesa.c.createAnalyser(); this.amostras = new Float32Array(this.medidor.fftSize); this.mesa.saida.connect(this.medidor) }
    this.medidor.getFloatTimeDomainData(this.amostras); let soma = 0; for (const x of this.amostras) soma += x * x;
    return Math.min(1, Math.max(0, (10 * Math.log10(soma / this.amostras.length + 1e-9) + 42) / 24));
  }
  alternar() { this.ligado = !this.ligado; const c = this.mesa?.c; if (c) this.mesa.saida.gain.setTargetAtTime(this.ligado ? VOLUME : 0, c.currentTime, .15); return this.ligado }

  /** Troca para a trilha da figura, que entra depois de `espera` segundos; a antiga desce no ritmo `some`. */
  tocar(figura, { espera = 0, some = .7 } = {}) {
    if (!this.mesa || trilhaDe(figura) === this.trilha?.som) return; const agora = this.mesa.c.currentTime, velha = this.trilha;
    if (velha) { velha.banda.volume(0, agora, some); setTimeout(() => velha.banda.encerrar(), some * 9000) }
    this.trilha = new Trilha(this.mesa, figura, agora + espera);
  }
  /** O som da animação que leva até a figura e, no fim dela, a trilha de lá. */
  viajar(figura, evento, dados) {
    if (!this.mesa) return; const t = this.mesa.c.currentTime + .02, banda = new Banda(this.mesa);
    this.tocar(figura, passagem(banda, evento, { ...dados, t, modo: trilhaDe(figura).modo })); setTimeout(() => banda.encerrar(), (dados.dur + 9) * 1000);
  }
}
