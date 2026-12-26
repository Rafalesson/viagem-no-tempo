import * as THREE from 'three';
import gsap from 'gsap';
import FIGURAS from '../dados/figuras.json';
import { TELA_VS, SIMULA_FS, GRAOS_VS, GRAOS_FS, POEIRA_VS, RASTRO_FS, REDUZ_FS, AMPLIA_FS, FINAL_FS } from './shaders.js';
import { criarMontagem, prepararMontagem, ENCAIXES, IMPACTO_FINAL, ONDA } from './acontecimentos.js';

const COMPOSICAO = { desktop: { w: 1440, h: 900, lado: [512, 512] }, celular: { w: 390, h: 844, lado: [512, 256] } };
export const ESTOURO = { 1: .15, 2: IMPACTO_FINAL, 4: ONDA };    // instante do estouro de cada acontecimento, igual ao dos shaders
const GIRO = { cosmos: .035, 'cosmos-solar': .07, terra: .045, 'planeta-saturno': .05, 'planeta-urano': .03 };
const semSegredo = id => id === 'cosmos-solar'; // aqui o cursor só move os grãos
// calibração do brilho dos grãos soltos, comparada com os mockups aprovados
const LUZ = { 'abertura-mouse': .4, 'abertura-toque': .4, 'terra-vida-desktop': .5, 'terra-vida-celular': .42, 'cosmos-celular': .62, 'cosmos-desktop': .85,
  'vida-desktop': .8, 'humanidade-desktop': .5, 'humanidade-fogo-desktop': .72, 'moderna-desktop': .68, 'moderna-lua-desktop': .72,
  'humanidade-celular': .62, 'humanidade-fogo-celular': .85, 'civilizacao-imprensa-celular': .8, 'moderna-celular': .75, 'moderna-lua-celular': .8, 'cosmos-solar-celular': .6, 'planeta-saturno-desktop': .5, 'planeta-saturno-celular': .5 };
const TINTA = { abertura: [.5, .45, .38], cosmos: [.62, .72, 1.1], terra: [1.1, .55, .26], vida: [.6, .95, .6], humanidade: [1.1, .7, .34], civilizacao: [1, .72, .38], moderna: [.62, .8, 1.1] };
// ponto de onde sai a luz da figura: o fogo do farol, a ponta da pirâmide, o papel na prensa
const PONTO_DE_LUZ = { civilizacao: [0, 1.42], 'civilizacao-piramides': [0, .52], 'civilizacao-imprensa': [-.2, .3] };
export const EVENTO = { AREIA: 0, BIG_BANG: 1, ACRECAO: 2, HELICE: 3, IMPACTO: 4, CONSTRUCAO: 5, MONTAGEM: 6, MERGULHO: 7 };
const NIVEIS = 5, EIXO_PADRAO = [.15, .97, .2], EIXO_X = new THREE.Vector3(1, 0, 0), EIXO_Y = new THREE.Vector3(0, 1, 0);

const material = (vs, fs, uniforms, extra = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...extra });
const u = value => ({ value });
const alvo = (w, h, extra = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...extra });
const semCor = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t };

const proximoQuadro = () => new Promise(ok => document.hidden ? setTimeout(ok) : requestAnimationFrame(() => ok()));

export class Palco {
  constructor(canvas, { calmo = false } = {}) {
    this.canvas = canvas; this.calmo = calmo;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.r.autoClear = false; this.r.setClearColor(0x000000, 0); this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    if (!this.r.extensions.has('EXT_color_buffer_float') && !this.r.extensions.has('EXT_color_buffer_half_float')) throw new Error('A placa de vídeo não aceita texturas de ponto flutuante');
    this.cam = new THREE.Camera(); this.cache = new Map(); this.atual = null; this.preto = semCor(0, 0, 0);
    this.mouse = new THREE.Vector2(9, 9); this.mouseAntes = new THREE.Vector2(9, 9); this.mouseV = new THREE.Vector2(); this.alvoBalanco = new THREE.Vector2(); this.forca = 0; this.eixoTmp = new THREE.Vector3(); this.pontoTmp = new THREE.Vector3();
    this.densidade = Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 2 : 1.5); this.lentos = 0;
    this.relogio = performance.now(); this.tempo = 0; this.press = 0;
    this.#montar(); this.redimensionar();
    this.#girar(); this.religar = () => this.#recuperar(); canvas.addEventListener('webglcontextrestored', this.religar);
  }
  #girar() { this.r.setAnimationLoop(() => this.#quadro()) }
  // a placa de vídeo reiniciou e perdeu as texturas: baixa tudo de novo antes de voltar a desenhar
  async #recuperar() {
    this.r.setAnimationLoop(null); this.geracao++; this.cache.clear();
    try { if (this.atual) await this.mostrar(this.atual.id); this.#girar() } catch (e) { console.error(e) }
  }

  get formato() { return this.canvas.clientWidth >= this.canvas.clientHeight ? 'desktop' : 'celular' }

  #montar() {
    this.montagem = criarMontagem();
    const b = this.base = { convidar: u(0), onda: u(1), pecaRota: u(this.montagem.rota), pecaCentro: u(this.montagem.centro), eixoRoda: u(new THREE.Vector3(0, 0, 1)), posA: u(null), posB: u(null), figA: u(new THREE.Vector4()), figB: u(new THREE.Vector4()), eixoA: u(new THREE.Vector3(0, 1, 0)), eixoB: u(new THREE.Vector3(0, 1, 0)), giroA: u(0), giroB: u(0), t: u(0), tipo: u(0), tempo: u(0), sentido: u(1), press: u(0), balanco: u(new THREE.Vector2()), origem: u(new THREE.Vector2()), partida: u(new THREE.Vector2()), foco: u(new THREE.Vector3()), razao: u(1) };
    const tela = this.tela = { tela: u(new THREE.Vector2()), desvio: u(new THREE.Vector2()), alturaPx: u(900) };
    this.uSim = { ...b, desl: u(null), vel: u(null), dt: u(0), raio: u(.1), forca: u(0), mouse: u(this.mouse), mouseV: u(this.mouseV) };
    this.uGraos = { ...b, ...tela, corA: u(null), corB: u(null), desl: u(null), passo: u(0), larguraTex: u(512), cobreA: u(1), cobreB: u(1), brilhoA: u(1), brilhoB: u(1) };
    this.uPoeira = { ...tela, tempo: b.tempo, balanco: b.balanco, brilho: u(0), tinta: u(new THREE.Vector3(1, 1, 1)) };
    this.uRastro = { ...tela, antes: u(null), figura: u(null), de: u(new THREE.Vector2(9, 9)), ate: u(new THREE.Vector2(9, 9)), dt: u(0), raio: u(.12), forca: u(0) };
    this.uReduz = { fonte: u(null), px: u(new THREE.Vector2()), limiar: u(0) };
    this.uAmplia = { fonte: u(null), soma: u(null), px: u(new THREE.Vector2()), peso: u(1) };
    this.uFinal = { ...tela, balanco: b.balanco, figA: b.figA, figB: b.figB, t: b.t, tipo: b.tipo, tempo: b.tempo, fundoA: u(this.preto), fundoB: u(this.preto), escondidaA: u(this.preto), escondidaB: u(this.preto), figura: u(null), brilho: u(null), rastro: u(null), origem: b.origem, partida: b.partida, foco: b.foco, razao: b.razao, clarao: u(this.montagem.clarao), proporcao: u(1.6), cobreFoto: u(1), expo: u(1.1), forcaBrilho: u(.4), celular: u(0), temA: u(0), temEscA: u(0), temEscB: u(0), semente: u(0) };

    this.cenaTela = new THREE.Scene(); const g = new THREE.BufferGeometry(); g.setDrawRange(0, 3);
    this.quad = new THREE.Mesh(g); this.quad.frustumCulled = false; this.cenaTela.add(this.quad);
    this.mSim = material(TELA_VS, SIMULA_FS, this.uSim); this.mRastro = material(TELA_VS, RASTRO_FS, this.uRastro);
    this.mReduz = material(TELA_VS, REDUZ_FS, this.uReduz); this.mAmplia = material(TELA_VS, AMPLIA_FS, this.uAmplia); this.mFinal = material(TELA_VS, FINAL_FS, this.uFinal);

    const soma = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true };
    const uSoltos = { ...this.uGraos, passo: u(1) };
    this.cenaFig = new THREE.Scene(); this.geoGraos = new THREE.BufferGeometry(); const gp = new THREE.BufferGeometry(); gp.setDrawRange(0, 1100);
    const pontos = (geo, mat, ordem) => { const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.renderOrder = ordem; this.cenaFig.add(p); return p };
    pontos(this.geoGraos, material(GRAOS_VS, GRAOS_FS, this.uGraos, { depthTest: true, depthWrite: true }), 0);
    pontos(this.geoGraos, material(GRAOS_VS, GRAOS_FS, uSoltos, { ...soma, depthTest: true }), 1);
    pontos(gp, material(POEIRA_VS, GRAOS_FS, this.uPoeira, { ...soma, depthTest: true }), 2);
  }

  #passar(mat, destino) { this.quad.material = mat; this.r.setRenderTarget(destino); this.r.render(this.cenaTela, this.cam) }

  #criarSimulacao() {
    const [w, h] = COMPOSICAO[this.formato].lado; this.sim?.forEach(a => a.dispose());
    this.sim = [0, 1].map(() => alvo(w, h, { count: 2, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    this.sim.forEach(a => { this.r.setRenderTarget(a); this.r.clear() });
    this.uGraos.larguraTex.value = w; this.geoGraos.setDrawRange(0, w * h);
  }

  redimensionar() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return false;
    const f = this.formato, mudou = f !== this.ultimoFormato, C = COMPOSICAO[f], prop = C.w / C.h; this.ultimoFormato = f;
    this.r.setPixelRatio(this.densidade); this.r.setSize(w, h, false);
    const W = this.canvas.width, H = this.canvas.height, rel = (w / h) / prop;
    this.tela.tela.value.set(W, H);
    // telas mais largas aproximam um pouco; mais estreitas afastam. O fundo se espelha para cobrir a sobra
    this.alturaPx = H * (rel < 1 ? Math.pow(rel, .55) : Math.pow(rel, .12)); this.tela.alturaPx.value = this.alturaPx;
    this.uFinal.proporcao.value = prop; this.uFinal.celular.value = f === 'celular' ? 1 : 0;
    this.desvioY = f === 'celular' ? (H - this.alturaPx) * .32 : 0;
    this.uFinal.cobreFoto.value = Math.max(1, (H + 2 * Math.abs(this.desvioY)) / this.alturaPx, W / this.alturaPx / prop);
    this.figura?.dispose(); this.figura = alvo(W, H, { depthBuffer: true, minFilter: THREE.LinearFilter });
    this.niveis?.forEach(n => { n.a.dispose(); n.b.dispose() }); this.niveis = [];
    for (let i = 1; i <= NIVEIS; i++) { const nw = Math.max(2, W >> i), nh = Math.max(2, H >> i); this.niveis.push({ a: alvo(nw, nh), b: alvo(nw, nh) }) }
    this.rastros?.forEach(a => a.dispose()); const rw = 360, rh = Math.round(360 * H / W); this.rastros = [0, 1].map(() => alvo(rw, rh)); this.rastros.forEach(a => { this.r.setRenderTarget(a); this.r.clear() });
    if (mudou) { this.#criarSimulacao(); this.geracao = (this.geracao || 0) + 1 }
    return mudou;
  }

  /* ---------- carregamento ---------- */
  chave(id) { return id.startsWith('abertura') ? id : `${id}-${this.formato}` }
  async carregar(id) {
    const f = this.formato, k = `${this.chave(id)}|${f}`; if (this.cache.has(k)) return this.cache.get(k);
    const p = this.#buscar(id, f); this.cache.set(k, p);
    try { return await p } catch (e) { this.cache.delete(k); throw e }
  }
  async #textura(url) {
    // ImageBitmap é descompactada fora do laço de desenho; já vem virada porque a placa não vira esse tipo de imagem
    const bitmap = await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).loadAsync(url);
    const t = new THREE.Texture(bitmap); t.flipY = false; t.needsUpdate = true; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; return t;
  }
  async #buscar(id, f) {
    const base = import.meta.env.BASE_URL, nome = this.chave(id), info = FIGURAS[nome], C = COMPOSICAO[f], [w, h] = C.lado, M = w * h, ato = id.split('-')[0], abertura = ato === 'abertura', segredo = !abertura && !semSegredo(id);
    const nuvem = fetch(`${base}figuras/${nome}.bin`).then(r => { if (!r.ok) throw new Error(`Figura ${nome}: ${r.status}`); return r.arrayBuffer() });
    const [buf, fundo, escondida] = await Promise.all([nuvem, abertura ? this.preto : this.#textura(`${base}fundos/${nome}.webp`), segredo ? this.#textura(`${base}fundos/${nome}-escondida.webp`) : null]);
    await proximoQuadro();
    const n = info.n, P = new Int16Array(buf, 0, n * 3), B = new Uint8Array(buf, n * 6), pos = new Float32Array(M * 4), cor = new Uint8Array(M * 4);
    for (let i = 0; i < M; i++) { const j = i % n; for (let a = 0; a < 3; a++) { pos[i * 4 + a] = P[j * 3 + a] * 8 / 32767; cor[i * 4 + a] = B[j * 5 + a] } pos[i * 4 + 3] = B[j * 5 + 4]; cor[i * 4 + 3] = B[j * 5 + 3] }
    const tex = (d, tipo) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, tipo); t.needsUpdate = true; return t };
    const T = { id, ato, info, pos: tex(pos, THREE.FloatType), cor: tex(cor, THREE.UnsignedByteType), fundo, escondida, brilho: (LUZ[nome] || 1) * Math.min(1, n / M) };
    // uma textura por quadro, para a animação não engasgar; a foto já enviada sai da memória do navegador
    for (const t of [T.pos, T.cor, ...(abertura ? [] : [fundo]), ...(segredo ? [escondida] : [])]) { await proximoQuadro(); this.r.initTexture(t); t.image.close?.() }
    return T;
  }

  /* ---------- transições ---------- */
  #encaixar(lado, T) {
    const s = lado, C = COMPOSICAO[this.formato], i = T.info; this[`fig${s}`] = T;
    this.base[`pos${s}`].value = T.pos; this.uGraos[`cor${s}`].value = T.cor; this.uGraos[`cobre${s}`].value = i.cobre; this.uGraos[`brilho${s}`].value = T.brilho;
    this.base[`fig${s}`].value.set((i.cx - .5) * C.w / C.h, .5 - i.cy, i.s, 0); this.base[`eixo${s}`].value.set(...(i.eixo || EIXO_PADRAO)).normalize();
    this.uFinal[`fundo${s}`].value = T.fundo; this.uFinal[`escondida${s}`].value = T.escondida || this.preto; this.uFinal[`temEsc${s}`].value = T.escondida ? 1 : 0;
    if (s === 'A') { this.uFinal.temA.value = T.ato === 'abertura' ? 0 : 1; this.base.convidar.value = 1 - this.uFinal.temA.value }
  }
  #assentar(T) { this.#encaixar('A', T); this.#encaixar('B', T); this.base.tipo.value = T.ato === 'abertura' ? 1 : 0; this.base.t.value = 0; this.atual = T }
  async mostrar(id) { this.#assentar(await this.carregar(id)) }
  /** Leva as partículas até outra figura. `voltar` toca o mesmo acontecimento de trás para frente. */
  // `preludio`: segundos até o estouro, quando o recolhimento antes dele é mais longo que o normal
  async ir(id, { evento = EVENTO.AREIA, voltar = false, sentido = 1, duracao, preludio, planeta, aoComecar, aoAvancar } = {}) {
    const g = this.geracao, T = await this.carregar(id), de = this.atual; if (g !== this.geracao) return this.mostrar(id);
    this.#encaixar(voltar ? 'A' : 'B', T); this.#encaixar(voltar ? 'B' : 'A', de);
    this.base.tipo.value = evento; this.base.sentido.value = sentido;
    const b = this.base; this.#centrar(evento); this.alvoMergulho = planeta;
    const q = ESTOURO[evento], antes = preludio / duracao, ritmo = preludio ? x => x < antes ? x / antes * q : q + (x - antes) / (1 - antes) * (1 - q) : evento === EVENTO.AREIA ? 'power1.inOut' : 'none';
    b.t.value = voltar ? 1 : 0; const alvoT = voltar ? 0 : 1; this.atual = T; aoComecar?.();
    await new Promise(ok => { this.animacao = gsap.to(b.t, { value: alvoT, duration: this.calmo ? .01 : duracao, ease: ritmo, onUpdate: () => aoAvancar?.(Math.abs(b.t.value - (voltar ? 1 : 0))), onComplete: ok }) });
    if (g !== this.geracao) return this.mostrar(id);
    this.#assentar(T);
  }

  // onde a luz do acontecimento nasce, medido a partir da figura de saída (A) ou de chegada (B)
  #centrar(evento) {
    const { figA, figB, origem, partida } = this.base, em = (v, f, x, y) => v.set(f.value.x + x * f.value.z, f.value.y + y * f.value.z);
    if (evento === EVENTO.BIG_BANG) em(origem.value, figA, 0, .22);
    else if (evento === EVENTO.IMPACTO) {
      const desk = this.formato === 'desktop'; // na tela dos dinossauros o asteroide já está no céu e o horizonte passa atrás das pernas; nas outras ele entra pelo canto
      if (this.figA.id === 'vida') { em(partida.value, figA, ...(desk ? [-1.89, 1.26] : [-.51, 1.84])); em(origem.value, figA, -.62, -.42) }
      else { partida.value.set(...(desk ? [-.62, .56] : [-.30, .54])); origem.value.set(0, -.10) }
    }
    else if (evento === EVENTO.ACRECAO) em(origem.value, figB, 0, 0);
    else if (evento === EVENTO.CONSTRUCAO) em(origem.value, figB, ...(PONTO_DE_LUZ[this.figB.id] || [0, 0]));
    else if (evento === EVENTO.MONTAGEM) { em(origem.value, figA, ...(PONTO_DE_LUZ[this.figA.id] || [0, 0])); const { info } = this.figB; for (const c of this.montagem.clarao) c.w = 0; if (info.pecas) { prepararMontagem(this.montagem, figB.value, info); this.base.eixoRoda.value.fromArray(info.eixos[2]) } }
    else em(origem.value, figB, 0, 0);
  }

  /* ---------- astros clicáveis ---------- */
  // lugar do planeta nesta hora, girando com as órbitas e com o balanço da câmera (o mesmo cálculo de `vivo` no shader)
  #lugarDoPlaneta(T, i, destino) {
    const { p } = T.info.planetas[i], bal = this.base.balanco.value;
    return destino.set(...p).applyAxisAngle(this.eixoTmp.set(...(T.info.eixo || EIXO_PADRAO)).normalize(), this.tempo * (GIRO[T.id] || 0)).applyAxisAngle(EIXO_Y, bal.x).applyAxisAngle(EIXO_X, bal.y).multiplyScalar(T.info.s);
  }
  /** Centro e raio do planeta `i` em pixels da página. */
  planetaNaTela(i) {
    const T = this.atual, c = this.canvas, d = this.r.getPixelRatio(), f = this.base.figA.value, v = this.#lugarDoPlaneta(T, i, this.pontoTmp), k = 7 * f.z / (7 * f.z - v.z), px = this.alturaPx / d;
    return { x: c.clientWidth / 2 + (f.x + v.x * k) * px, y: c.clientHeight / 2 - (f.y + v.y * k) * px - this.desvioY / d, r: T.info.planetas[i].r * f.z * k * px };
  }

  /* ---------- entrada ---------- */
  apontar(x, y) {
    const c = this.canvas, d = this.r.getPixelRatio(), p = [((x - c.clientWidth / 2) * d) / this.alturaPx, ((c.clientHeight / 2 - y) * d - this.desvioY) / this.alturaPx];
    if (this.mouse.x > 8) { this.mouse.set(...p); this.mouseAntes.set(...p) } else this.mouse.set(...p);
    this.alvoBalanco.set((x / c.clientWidth - .5) * .16, (y / c.clientHeight - .5) * .09);
  }
  soltar() { this.mouse.set(9, 9); this.mouseAntes.set(9, 9) }

  /* ---------- quadro ---------- */
  #quadro() {
    const agora = performance.now(), real = (agora - this.relogio) / 1000, dt = Math.min(real, 1 / 24); this.relogio = agora; if (!this.atual || !this.figura) return;
    this.#medir(real); this.tempo += dt; this.desenhar(dt);
  }
  #medir(real) {                    // perdeu fluidez por um segundo e meio: baixa a resolução interna
    if (document.hidden || !document.hasFocus() || real > .4) { this.lentos = 0; return }
    this.lentos = real > .024 ? this.lentos + real : Math.max(0, this.lentos - real * .5); this.media = (this.media ?? real) * .95 + real * .05;
    if (this.lentos > 1.5 && this.densidade > .7) { this.densidade = Math.max(.7, this.densidade * .8); this.lentos = 0; this.redimensionar() }
  }
  desenhar(dt) {
    const b = this.base, T = this.tempo, r = this.r;
    const v = this.mouseV.copy(this.mouse).sub(this.mouseAntes).divideScalar(Math.max(dt, .004)); if (this.mouse.x > 8) v.set(0, 0); v.clampLength(0, 3);
    const rap = Math.min(1, v.length() * 2.2); this.forca = Math.max(rap, this.forca * Math.exp(-dt * 9));
    const bal = b.balanco.value; bal.x += (this.alvoBalanco.x + .035 * Math.sin(T * .31) - bal.x) * Math.min(1, dt * 2.5); bal.y += (this.alvoBalanco.y + .02 * Math.cos(T * .23) - bal.y) * Math.min(1, dt * 2.5);
    b.tempo.value = T; b.giroA.value = T * (GIRO[this.figA.id] || 0); b.giroB.value = T * (GIRO[this.figB.id] || 0);
    const ciclo = (T % 2.2) / 2.2; b.press.value = this.calmo ? .6 : Math.exp(-Math.pow((ciclo - .5) * 7, 2)); b.onda.value = this.calmo ? .3 : Math.min(1, (ciclo + .5) % 1 * 1.7);

    if (b.tipo.value === EVENTO.MERGULHO && this.figA.info.planetas) {
      const A = this.figA, B = this.figB, i = this.alvoMergulho; this.#lugarDoPlaneta(A, i, b.foco.value); b.razao.value = A.info.planetas[i].r * A.info.s / B.info.s;
    }

    // tremor só no instante da explosão
    const q = ESTOURO[b.tipo.value], du = b.t.value - q, batidas = b.tipo.value === EVENTO.MONTAGEM ? ENCAIXES : [], menores = batidas.reduce((s, c) => b.t.value > c ? s + .22 * Math.exp((c - b.t.value) * 40) : s, 0);
    const tr = b.t.value > 0 && b.t.value < 1 && !this.calmo ? ((q && du > 0 ? Math.exp(-du * 14) : 0) + menores) * this.alturaPx * .010 : 0;
    this.tela.desvio.value.set((Math.random() - .5) * tr, this.desvioY + (Math.random() - .5) * tr);

    const [s0, s1] = this.sim; this.uSim.desl.value = s0.textures[0]; this.uSim.vel.value = s0.textures[1]; this.uSim.dt.value = dt; this.uSim.forca.value = this.forca; this.uSim.raio.value = this.formato === 'celular' ? .075 : .095;
    this.#passar(this.mSim, s1); this.sim.reverse(); this.uGraos.desl.value = s1.textures[0];

    const m = b.t.value, A = this.figA, B = this.figB, mx = (x, y) => x + (y - x) * m;
    this.uFinal.expo.value = mx(A.info.expo, B.info.expo); this.uFinal.forcaBrilho.value = mx(A.info.bloom, B.info.bloom) * .55;
    const ta = TINTA[A.ato] || TINTA.cosmos, tb = TINTA[B.ato] || TINTA.cosmos; this.uPoeira.tinta.value.set(mx(ta[0], tb[0]), mx(ta[1], tb[1]), mx(ta[2], tb[2])); this.uPoeira.brilho.value = mx(A.ato === 'abertura' ? 0 : 1, B.ato === 'abertura' ? 0 : 1);
    r.setRenderTarget(this.figura); r.clear(); r.render(this.cenaFig, this.cam);

    let fonte = this.figura; this.niveis.forEach((n, i) => { this.uReduz.fonte.value = fonte.texture; this.uReduz.px.value.set(1 / fonte.width, 1 / fonte.height); this.uReduz.limiar.value = i ? 0 : 1; this.#passar(this.mReduz, n.a); fonte = n.a });
    for (let i = NIVEIS - 2; i >= 0; i--) { this.uAmplia.fonte.value = fonte.texture; this.uAmplia.soma.value = this.niveis[i].a.texture; this.uAmplia.px.value.set(1 / fonte.width, 1 / fonte.height); this.#passar(this.mAmplia, this.niveis[i].b); fonte = this.niveis[i].b }

    const [r0, r1] = this.rastros, ur = this.uRastro; ur.antes.value = r0.texture; ur.figura.value = this.niveis[3].a.texture; ur.de.value.copy(this.mouseAntes); ur.ate.value.copy(this.mouse); ur.dt.value = dt; ur.forca.value = this.mouse.x > 8 ? 0 : Math.min(1, rap * 1.3); ur.raio.value = this.formato === 'celular' ? .085 : .125;
    this.#passar(this.mRastro, r1); this.rastros.reverse(); this.mouseAntes.copy(this.mouse);

    const uf = this.uFinal; uf.figura.value = this.figura.texture; uf.brilho.value = fonte.texture; uf.rastro.value = r1.texture; uf.semente.value = (T * 60 | 0) % 97;
    this.#passar(this.mFinal, null);
    this.aoDesenhar?.();
  }
  destruir() { this.canvas.removeEventListener('webglcontextrestored', this.religar); this.r.setAnimationLoop(null); this.animacao?.kill(); this.r.dispose() }
}
