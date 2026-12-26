// Gera as figuras de partículas (sem dependências; só a cena `moderna` pede python3 com Pillow, para ler o mapa noturno).
// Uso: node render.mjs <cena> <desktop|celular> <saida> [escala] [completo|fundo|mascara|nuvem]
// O modo nuvem grava as partículas da figura central para o site mover em tempo real.
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [, , SCENE, FORMAT, OUT, QS = '1', MODE = 'completo'] = process.argv;
const Q = +QS, desk = FORMAT === 'desktop';
const LW = desk ? 1440 : 390, LH = desk ? 900 : 844, K = (desk ? 1.5 : 2) * Q, W = Math.round(LW * K), H = Math.round(LH * K);

/* ---------- matemática ---------- */
let seed = 11; const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd());
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1103515245); return ((n ^ n >>> 16) >>> 0) / 4294967296 };
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = t => t * t * (3 - 2 * t), ss = (a, b, x) => sm(clamp((x - a) / (b - a), 0, 1));
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = sm(x - X), v = sm(y - Y), w = sm(z - Z); return mix(mix(mix(h3(X, Y, Z), h3(X + 1, Y, Z), u), mix(h3(X, Y + 1, Z), h3(X + 1, Y + 1, Z), u), v), mix(mix(h3(X, Y, Z + 1), h3(X + 1, Y, Z + 1), u), mix(h3(X, Y + 1, Z + 1), h3(X + 1, Y + 1, Z + 1), u), v), w) }
function fbm(x, y, z, o = 4) { let a = .5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 7.1; z = z * 2.03 + 3.7; a *= .5 } return s }
function ridge(x, y, z, o = 4) { let a = .55, s = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(2 * noise(x, y, z) - 1); s += a * n * n; x = x * 2.1 + 5.2; y = y * 2.1 + 9.4; z = z * 2.1 + 1.3; a *= .45 } return s }
const norm = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rot = (p, ax, ay, az = 0) => { let [x, y, z] = p, c = Math.cos(ay), s = Math.sin(ay);[x, z] = [x * c + z * s, -x * s + z * c]; c = Math.cos(ax); s = Math.sin(ax);[y, z] = [y * c - z * s, y * s + z * c]; c = Math.cos(az); s = Math.sin(az);[x, y] = [x * c - y * s, x * s + y * c]; return [x, y, z] };

/* ---------- lista de partículas ---------- */
let cap = 1 << 20, n = 0, A = new Float32Array(cap * 8);
// flag: 1 = superfície sólida (esconde o que está atrás), 0 = grão solto
// GRP: 0 fixa, 1 gira em torno do eixo da figura, 2 pulsa no convite, 3 corpo do ícone do convite, 4 em diante são as peças da locomotiva
let FIG = false, GRP = 0, G8 = new Uint8Array(cap); const CLOUD = MODE === 'nuvem', MK = MODE === 'mascara' || CLOUD, PLATE = MODE === 'fundo';
function add(p, c, size = 1, flag = 0) { if ((PLATE && FIG) || (MK && !FIG)) return; if (n >= cap) { cap *= 2; const B = new Float32Array(cap * 8); B.set(A); A = B; const C = new Uint8Array(cap); C.set(G8); G8 = C } G8[n] = GRP; const o = n++ * 8; A[o] = p[0]; A[o + 1] = p[1]; A[o + 2] = p[2]; A[o + 3] = c[0]; A[o + 4] = c[1]; A[o + 5] = c[2]; A[o + 6] = size; A[o + 7] = flag }
const D = 7, LUGARES = [], PECAS = []; // onde ficam o Sol e cada planeta, para o clique, e o centro de cada peça que se monta
// centro da figura e pixels por unidade, em coordenadas lógicas
const view = { x: desk ? LW * .64 : LW * .5, y: desk ? LH * .46 : LH * .36, s: desk ? 235 : 118 };
const halfW = () => LW / view.s, halfH = () => LH / view.s;

function stars(count, dim, tint = [.75, .86, 1]) {
  for (let i = 0; i < count; i++) { const z = -2 - rnd() * 14, k = (D - z) / D, x = (rnd() * LW - view.x) / view.s * k, ys = (view.y - rnd() * LH) / view.s, y = ys * k, b = ys < floorY ? 0 : (.12 + Math.pow(rnd(), 9) * 5) * dim, w = rnd(); add([x, y, z], [b * mix(tint[0], 1, w), b * mix(tint[1], .86, w), b * mix(tint[2], .68, w)], 1 + Math.pow(rnd(), 8) * 1.4) } }
function dust(count, col, spreadZ = 3) { for (let i = 0; i < count; i++) { const z = (rnd() - .35) * spreadZ * 1.6, k = (D - z) / D, x = (rnd() * LW - view.x) / view.s * k, y = (view.y - rnd() * LH) / view.s * k, b = Math.pow(rnd(), 3) * .8; add([x, y, z], col.map(c => c * b), .8 + rnd() * .9) } }

/* ---------- campos de distância ---------- */
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25 };
function cone(p, a, b, r1, r2) { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2]; const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t) }
function ell(p, c, r) { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]); return k0 < 1e-5 ? -Math.min(...r) : k0 * (k0 - 1) / k1 }
class Body {
  constructor() { this.P = []; this.cut = [] }
  c(a, b, r1, r2 = r1, k = .08, w = 1) { this.P.push({ f: p => cone(p, a, b, r1, r2), k, w: w * (Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + r1) * (r1 + r2), s: () => { const t = rnd(), d = norm([gauss(), gauss(), gauss()]), r = mix(r1, r2, t); return [0, 1, 2].map(i => mix(a[i], b[i], t) + d[i] * r) } }); return this }
  chain(pts, rs, k, w) { for (let i = 0; i < pts.length - 1; i++)this.c(pts[i], pts[i + 1], rs[i], rs[i + 1], k, w); return this }
  e(c, r, k = .1, w = 1) { this.P.push({ f: p => ell(p, c, r), k, w: w * 2 * (r[0] * r[1] + r[1] * r[2] + r[0] * r[2]), s: () => { const d = norm([gauss(), gauss(), gauss()]); return [0, 1, 2].map(i => c[i] + d[i] * r[i]) } }); return this }
  x(c, r) { this.cut.push({ c, r }); return this }
  d(p) { let d = 1e3; for (const q of this.P) d = smin(d, q.f(p), q.k); for (const { c, r } of this.cut) d = -smin(-d, ell(p, c, r), .03); return d }
  g(p) { const e = .004; return norm([this.d([p[0] + e, p[1], p[2]]) - this.d([p[0] - e, p[1], p[2]]), this.d([p[0], p[1] + e, p[2]]) - this.d([p[0], p[1] - e, p[2]]), this.d([p[0], p[1], p[2] + e]) - this.d([p[0], p[1], p[2] - e])]) }
  sample(count, cb) { const W = []; let t = 0; for (const q of this.P) W.push(t += q.w); let made = 0, tries = 0; while (made < count && tries++ < count * 4) { const u = rnd() * t; let i = 0; while (W[i] < u) i++; let p = this.P[i].s(); let d = this.d(p); if (Math.abs(d) > .16) continue; let g; for (let j = 0; j < 3; j++) { g = this.g(p); p = p.map((v, a) => v - g[a] * d); d = this.d(p); if (Math.abs(d) < .002) break } if (Math.abs(d) > .006) continue; cb(p, g); made++ } }
}
const wind = (p, t) => [Math.sin(p[1] * 2.1 + t) + Math.cos(p[2] * 1.7 + t * .7), Math.sin(p[2] * 2.3 + t) + Math.cos(p[0] * 1.9 + t), Math.sin(p[0] * 1.8 + t) + Math.cos(p[1] * 2.4 - t)];

/* ---------- cenas ---------- */
let bg = () => [0, 0, 0], bloom = .5, expo = 1.15, vig = .8, focus = 0, solidEps = .07, gain = 1, tilt = 0, floorY = -99;
// ponto do chão (plano y=h) que aparece na altura ys da tela
const ground = (xs, ys, h) => { const s = Math.sin(tilt), c = Math.cos(tilt), z = (D * h * c - ys * (D - h * s)) / (D * s - ys * c); return [xs * (D - h * s - z * c) / D, h, z] };
const scenes = {
  abertura() {
    view.x = LW / 2; view.y = LH * (desk ? .43 : .42); view.s = desk ? 300 : 230; vig = .2; bloom = .22; gain = .5; FIG = true;
    bg = (x, y) => { const r = Math.hypot(x, y); const g = .016 * Math.exp(-r * 1.8); return [g, g * .9, g * .75] };
    for (let i = 0; i < 5200; i++) { const r = .02 * Math.cbrt(rnd()), d = norm([gauss(), gauss(), gauss()]); add(d.map((v, a) => v * r + (a === 1 ? .22 : 0)), [1.5, 1.32, 1.02], 1.1) }
    for (let i = 0; i < 2600; i++) { const r = .02 + Math.pow(rnd(), 3) * .55, a = rnd() * 6.283, b = .5 * Math.exp(-r * 6); add([Math.cos(a) * r, .22 + Math.sin(a) * r, gauss() * .1], [b, b * .88, b * .7], .9) }
    const col = b => [b, b * .92, b * .8];
    if (desk) {
      // cursor clássico com a ponta na luz: contorno forte e miolo claro
      GRP = 3; const T = .30, V = [[0, 0], [0, -1], [.225, -.785], [.375, -1.13], [.52, -1.065], [.375, -.73], [.69, -.71]].map(([x, y]) => [x * T + .012, y * T + .205]);
      const lado = (x, y) => { let d = 1e3, dentro = false; for (let i = 0, j = V.length - 1; i < V.length; j = i++) { const [ax, ay] = V[i], [bx, by] = V[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey), 0, 1); d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t)); if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) dentro = !dentro } return dentro ? -d : d };
      const put = (test, count, b) => { let m = 0; while (m < count) { const x = rnd() * .24, y = .22 - rnd() * .37; if (test(lado(x, y))) { add([x + gauss() * .001, y + gauss() * .001, gauss() * .005], col(b * (.5 + rnd())), .95); m++ } } };
      put(d => Math.abs(d) < .0042, 11000, .50); put(d => d < -.004, 6000, .16);
    } else {
      // mão apontando: união de cápsulas, só o contorno
      GRP = 3; const cap2 = (x, y, ax, ay, bx, by, r) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - r };
      const parts = [[0, .115, 0, -.27, .046], [.094, -.115, .094, -.27, .046], [.184, -.135, .184, -.28, .044], [.268, -.17, .268, -.30, .041]];
      const hand = (x, y) => { let d = 1e3; for (const p of parts) d = Math.min(d, cap2(x, y, ...p)); d = smin(d, cap2(x, y, .055, -.36, .205, -.36, .105), .03); d = smin(d, cap2(x, y, -.125, -.235, .0, -.385, .042), .05); return d };
      let m = 0; while (m < 21000) { const x = -.22 + rnd() * .58, y = -.5 + rnd() * .7; if (Math.abs(hand(x, y)) < .0052 || (y > -.27 && y < -.17 && hand(x, y) < 0 && [.047, .139, .226].some(v => Math.abs(x - v) < .0026))) { add([x + gauss() * .001, y + gauss() * .001, gauss() * .005], col(.52 * (.5 + rnd())), .95); m++ } }
      for (let m = 0; m < 9000;) { const x = -.22 + rnd() * .58, y = -.5 + rnd() * .7; if (hand(x, y) < -.004) { add([x, y, gauss() * .005], col(.16 * (.4 + rnd())), .9); m++ } }
    }
    // o clique: um anel e raios que o site abre a partir da luz, só do lado livre do cursor ou do dedo
    GRP = 2; const [a0, a1] = desk ? [-.12, 4.45] : [-.55, 3.69], RAIOS = 7;
    for (let i = 0; i < 5200; i++) { const a = mix(a0, a1, rnd()), q = .105 + gauss() * .0016; add([Math.cos(a) * q, .22 + Math.sin(a) * q, 0], col(.75 * (.4 + rnd())), .95) }
    for (let i = 0; i < 4200; i++) { const a = mix(a0, a1, (Math.floor(rnd() * RAIOS) + .5) / RAIOS), q = .135 + rnd() * .055, l = gauss() * .0020; add([Math.cos(a) * q - Math.sin(a) * l, .22 + Math.sin(a) * q + Math.cos(a) * l, 0], col(.9 * (.4 + rnd())), .95) }
  },
  cosmos() {
    view.x = desk ? LW * .6 : LW * .5; view.y = desk ? LH * .43 : LH * .35; view.s = desk ? 226 : 82; bloom = .34; expo = 1.1; gain = desk ? .5 : .42;
    bg = (x, y) => { const a = fbm(x * .8 + 4, y * .8 + 2, 1, 5), b = fbm(x * 1.7 + 9 + a, y * 1.7, 4, 5), f = .3 + .9 * Math.exp(-(x * x + y * y) * .22); const v = ss(.35, .75, a), m = Math.pow(ss(.45, .8, b), 2); return [(.003 + .022 * v + .075 * m) * f, (.005 + .028 * v + .02 * m) * f, (.017 + .105 * v + .085 * m) * f] };
    stars(desk ? 5200 : 2300, 1);
    FIG = true; GRP = 1; for (let i = 0; i < 640000; i++) {
      const t = rnd(); let x, y, z, r, g, b, s = .95;
      if (t < .17) { const q = Math.pow(rnd(), 2) * .6, d = norm([gauss(), gauss(), gauss()]); x = d[0] * q; z = d[2] * q; y = d[1] * q * .6; const k = .32 * (1 - q); r = k; g = k * .75; b = k * .46 }
      else { const R = .26 + Math.pow(rnd(), .72) * 2.5, arm = Math.floor(rnd() * 2) + (rnd() < .22 ? .5 : 0), sp = (.12 + .1 * R) * gauss() * (t < .82 ? .6 : 1.9), a = arm * Math.PI + Math.log(R / .22) * 2.55 + sp / Math.max(R, .35) * 1.25, q = R + (fbm(Math.cos(a) * R * 2.2 + 9, Math.sin(a) * R * 2.2 + 4, 2) - .47) * .4; x = Math.cos(a) * q; z = Math.sin(a) * q; y = gauss() * .03 * (1.5 - q * .3); const nn = fbm(x * 6.2 + 20, z * 6.2 + 8, 1, 5), k = (.07 + .95 * Math.pow(ss(.27, .76, nn), 1.8)) * (1 - ss(1.8, 2.95, q)) * (t < .82 ? .42 : .2), w = ss(.2, 1.3, q); r = k * mix(1, .40, w); g = k * mix(.78, .6, w); b = k * mix(.52, 1.18, w); const v = rnd(); if (v < .016 && nn > .47 && q > .5) { r = 1.3; g = .24; b = .58; s = 1.5 } else if (v > .991) { r = .8; g = 1.1; b = 1.7; s = 1.4 } }
      add(rot([x, y, z], .98, .5, desk ? -.32 : -.5), [r, g, b], s)
    }
  },
  terra() {
    view.x = desk ? LW * .67 : LW * .5; view.y = desk ? LH * .46 : LH * .36; view.s = desk ? 232 : 112; bloom = .32; expo = 1.1; solidEps = .12; gain = desk ? .6 : .4;
    const R0 = 1.32, L = norm([-.75, .6, .5]);
    bg = (x, y) => { const a = fbm(x * .8 + 3, y * .8 + 8, 2, 5), v = ss(.36, .75, a), q = Math.hypot(x, y) / R0, r = Math.max(q - 1, 0) * R0, h = .32 * Math.exp(-r * 5.2) * (PLATE ? ss(.90, 1.02, q) : 1), s = Math.exp(-Math.hypot(x + (desk ? 4.4 : 2), y - 2.1) * .75) * (.4 + .9 * a);
      if (PLATE && q < 1.02) { // manto derretido, visto quando os grãos da crosta se espalham
        const w = fbm(x * 1.6 + 3, y * 1.6, 9, 4), m = ridge(x * 1.9 + w * 2.2 + 7, y * 1.9 - w * 1.6 + 4, q * 1.2, 5), c = (.06 + 1.15 * m ** 3) * (1.25 - .75 * q) * ss(1.02, .92, q), k = h * .75; return [.05 + c * 1.15 + k, .010 + c * c * .52 + c * .10 + h * .17, .004 + c ** 3 * .16 + h * .035] }
      return [.008 + .05 * v + h * .75 + .22 * s, .003 + .017 * v + h * .17 + .125 * s, .002 + .008 * v + h * .035 + .075 * s] };
    stars(desk ? 1500 : 700, .45, [1, .9, .8]);
    const N = 900000, hot = []; FIG = true;
    for (let i = 0; i < N; i++) {
      const y = 1 - 2 * (i + .5) / N, rr = Math.sqrt(1 - y * y), a = i * 2.39996323, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const p0 = rot([x, y, z], .24, .9, -.38); if (p0[2] < -.12) continue;
      const wx = fbm(x * 2 + 3, y * 2 + 8, z * 2 + 1, 3) * 1.1, cr = ridge(x * 1.75 + wx + 30, y * 1.75 + wx + 30, z * 1.75 + 30, 5), hg = fbm(x * 3.4 + 50, y * 3.4 + 50, z * 3.4 + 50, 6);
      const lava = ss(.66, .86, cr) * (.3 + .7 * ss(.3, .6, fbm(x * 1.3 + 70, y * 1.3 + 70, z * 1.3 + 70, 3))), pool = ss(.61, .70, fbm(x * 1.15 + 90, y * 1.15 + 90, z * 1.15 + 90, 5)), M = Math.max(lava, pool * (.42 + .58 * ss(.32, .75, ridge(x * 6 + 3, y * 6 + 3, z * 6 + 3, 3))));
      const e = .004, hx = fbm((x + e) * 3.4 + 50, y * 3.4 + 50, z * 3.4 + 50, 6) - hg, hy = fbm(x * 3.4 + 50, (y + e) * 3.4 + 50, z * 3.4 + 50, 6) - hg, hz = fbm(x * 3.4 + 50, y * 3.4 + 50, (z + e) * 3.4 + 50, 6) - hg, bn = rot(norm([x - hx / e * .16, y - hy / e * .16, z - hz / e * .16]), .24, .9, -.38);
      const dif = Math.max(dot(bn, L), 0), rim = Math.pow(1 - Math.max(p0[2], 0), 3), c = .05 + .3 * hg * hg; const q = R0 * (1 + (hg - .5) * .05 * (1 - M));
      const lit = [c * dif * 1.5 + rim * .11 + .006, c * dif * 1.28 + rim * .026 + .003, c * dif * 1.12 + rim * .008 + .003];
      add(p0.map(v => v * q), [mix(lit[0], .62 + M * M * .5, M), mix(lit[1], .09 + Math.pow(M, 4) * .36, M), mix(lit[2], .012 + Math.pow(M, 6) * .1, M)], 1.15, 1); if (M > .85 && rnd() < .02 && p0[2] < .75) hot.push(p0)
    }
    GRP = 1; for (let i = 0; i < 130000; i++) { const q = 1.72 + Math.pow(rnd(), 1.5) * 2, a = rnd() * 6.283, d = fbm(q * 7, 3, 1, 3), k = (.02 + .5 * d * d) * (1 - ss(2.7, 3.7, q)), f = rnd() < .02; add(rot([Math.cos(a) * q, gauss() * .016 * q, Math.sin(a) * q], .24, 0, -.38), f ? [1.2, .36, .07] : [k * 1.15, k * .82, k * .62], f ? 1.5 : .8 + rnd() * .8) }
    GRP = 0; for (let j = 0; j < 26 && hot.length; j++) { const o = hot[Math.floor(rnd() * hot.length)], t = norm([gauss() - o[1], gauss() + o[0], gauss()]), up = .07 + Math.pow(rnd(), 3) * .3; for (let i = 0; i < 700; i++) { const f = rnd(), b = (1 - f) * .75; add([0, 1, 2].map(a => o[a] * (R0 + 4 * f * (1 - f) * up) + t[a] * f * up * .9 + gauss() * .035 * (f + .25)), [b * 1.3, b * .36, b * .06], 1) } }
  },
  vida() {
    view.x = desk ? LW * .65 : LW * .53; view.y = desk ? LH * .47 : LH * .37; view.s = desk ? 250 : 98; bloom = .34; expo = 1.2; solidEps = .1; tilt = .10; floorY = -.35; gain = desk ? .55 : .42;
    const ast = desk ? [-2.05, 1.32, -.6] : [-.55, 1.95, -.6];
    bg = (x, y) => { const a = fbm(x * .7 + 1, y * 1.1 + 6, 3, 5), v = ss(.32, .75, a), g = Math.exp(-Math.abs(y + 1.1) * 1.3), s = Math.exp(-Math.hypot(x - ast[0], y - ast[1]) * 1.05); return [.004 + .014 * v + .035 * g * a + .42 * s * (.5 + a), .010 + .035 * v + .085 * g * a + .22 * s * (.5 + a), .008 + .024 * v + .058 * g * a + .085 * s * (.5 + a)] };
    stars(desk ? 900 : 420, .4, [.8, 1, .9]);
    const B = new Body();
    B.e([.28, 0, 0], [.46, .40, .30], .2).c([.2, 0, 0], [-.45, .2, 0], .39, .36, .2).e([-.48, .2, 0], [.38, .38, .29], .2);
    B.chain([[-.62, .34, 0], [-.92, .56, 0], [-1.05, .88, 0]], [.27, .215, .2], .16, 1.3);
    B.e([-1.13, 1.0, 0], [.23, .195, .165], .1, 2.4).c([-1.2, 1.0, 0], [-1.67, .93, 0], .15, .098, .08, 3).c([-1.3, 1.07, 0], [-1.6, 1.0, 0], .075, .05, .06, 2);
    B.c([-1.1, .85, 0], [-1.56, .655, 0], .088, .052, .05, 3);
    for (const s of [-1, 1]) { B.c([-1.18, 1.135, s * .1], [-1.32, 1.1, s * .085], .043, .03, .04, 4).x([-1.265, 1.045, s * .155], [.055, .04, .045]).x([-1.66, .985, s * .07], [.025, .018, .03]).x([-1.05, .985, s * .175], [.05, .07, .035]); for (let i = 0; i < 9; i++) { const x = -1.28 - i * .046, l = .055 + .035 * Math.sin(i * 1.7 + 1); B.c([x, .885 - i * .0035, s * (.085 - i * .0035)], [x + .012, .885 - l, s * (.08 - i * .0035)], .0145, .003, .008, 9) } for (let i = 0; i < 7; i++) { const x = -1.27 - i * .044; B.c([x, .795 - (i + 1) * .0165, s * .05], [x - .004, .85 - (i + 1) * .0165, s * .05], .011, .003, .008, 9) } }
    B.chain([[.5, .03, 0], [1.05, .10, 0], [1.6, .27, .03], [2.1, .40, .1], [2.55, .43, .18]], [.33, .22, .13, .065, .015], .16, 1.2);
    const leg = (z, h, k, a, f) => { B.c([h[0], h[1], z], [k[0], k[1], z * 1.15], .29, .165, .14).c([k[0], k[1], z * 1.15], [a[0], a[1], z * 1.1], .16, .078, .07, 1.3).c([a[0], a[1], z * 1.1], [f[0], f[1], z * 1.1], .08, .07, .05, 1.5); for (const t of [-.13, 0, .13]) { B.c([f[0], f[1] - .02, z * 1.1 + t * .4], [f[0] - .24, f[1] - .055, z * 1.1 + t], .058, .036, .05, 2).c([f[0] - .24, f[1] - .055, z * 1.1 + t], [f[0] - .325, f[1] - .085, z * 1.1 + t * 1.12], .024, .004, .015, 5) } };
    leg(.24, [.2, -.08], [-.14, -.56], [.2, -1.0], [.02, -1.33]); leg(-.24, [.3, -.08], [.3, -.62], [.72, -.93], [.66, -1.30]);
    for (const s of [-1, 1]) { B.chain([[-.66, .04, s * .23], [-.76, -.14, s * .28], [-.92, -.10, s * .27]], [.07, .046, .03], .05, 2); for (const t of [-.02, .02]) B.c([-.92, -.10, s * .27 + t], [-.985, -.15, s * .27 + t * 1.6], .014, .003, .01, 6) }
    const key = norm([-.72, .62, .42]), yaw = -.34; FIG = true;
    B.sample(Math.round(300000 * Math.min(1, Q * 1.2)), (p, g) => {
      const sk = fbm(p[0] * 13, p[1] * 13, p[2] * 13, 3), st = ss(.45, .62, fbm(p[0] * 4.5 + 5, p[1] * 1.6, 3, 3)) * ss(-.25, .35, p[1]), nb = norm(g.map((v, a) => v + (noise(p[0] * 34 + a * 9, p[1] * 34, p[2] * 34) - .5) * .75));
      const q = rot(p, .03, yaw), m = rot(nb, .03, yaw), dif = Math.max(dot(m, key), 0), back = Math.pow(Math.max(dot(m, norm([.75, .45, -.5])), 0), 1.4), rim = Math.pow(1 - Math.abs(m[2]), 2.6), al = .5 + .9 * sk - .42 * st;
      let c = [al * (dif * .62 + .012) + rim * .05 + back * .06, al * (dif * .47 + .026) + rim * .13 + back * .20, al * (dif * .27 + .02) + rim * .085 + back * .13];
      // a cauda se desfaz em grãos
      const er = ss(.9, 2.5, p[0]) * .75 + ss(.6, .75, fbm(p[0] * 3, p[1] * 3, 8, 3)) * .10; if (rnd() < er + .035) { const t = Math.pow(rnd(), 2.2) * (er > .1 ? 1.5 : .3), w = wind(p, 1); add([q[0] + t * (.75 + w[0] * .16), q[1] + t * (.28 + w[1] * .2), q[2] + w[2] * .15 * t], c.map(v => v * (1.5 - t * .6)), 1 + rnd() * .5) } else add([q[0], q[1], q[2]], c, 1.1, 1)
    });
    FIG = false; // chão, samambaias e névoa
    for (let i = 0; i < 230000; i++) { const [x, , z] = ground((rnd() * LW * 1.04 - view.x) / view.s, -.42 - rnd() * (LH * 1.03 - view.y) / view.s, -1.44), h = fbm(x * .9 + 5, z * .9, 1, 4), y = -1.44 + (h - .45) * .42, f = Math.exp(-Math.pow((x + .1) * .32, 2)), b = (.03 + .17 * Math.pow(fbm(x * 6, z * 6, 2, 3), 2)) * (.3 + f) * (1 - .8 * ss(.8, 4, z)); add([x, y, z], [b * .75, b * 1.15, b * .72], 1) }
    for (let j = 0; j < (desk ? 62 : 40); j++) { const x0 = (rnd() - .5) * 11, z0 = rnd() < .3 ? .9 + rnd() * 1.5 : -3.2 + rnd() * 2.7, sz = .28 + rnd() * .5, near = z0 > .5 ? .35 : 1; if (z0 > .5 && Math.abs(x0) < 1.4) continue; const y0 = -1.46 + (fbm(x0 * .9 + 5, z0 * .9, 1, 4) - .45) * .42; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + rnd(), l = sz * (.7 + rnd() * .5); for (let i = 0; i < 520; i++) { const t = Math.pow(rnd(), .7), side = (rnd() < .5 ? -1 : 1) * rnd() * .15 * Math.sin(Math.PI * Math.min(t * 1.05, 1)) * (Math.floor(t * 22) % 2 ? 1 : .35) * sz * 1.7, r = l * t, x = x0 + Math.cos(a) * r - Math.sin(a) * side, z = z0 + Math.sin(a) * r * .7 + Math.cos(a) * side, y = y0 + l * 1.25 * (t * 1.35 - t * t * 1.0), b = (.06 + .22 * t * rnd()) * near; add([x, y, z], [b * .6, b * 1.15, b * .58], 1) } } }
    FIG = true; GRP = 2; // asteroide e cauda de fogo: grupo próprio, para cair no impacto
    for (let i = 0; i < 42000; i++) { const t = Math.pow(rnd(), 1.7), sp = .012 + t * .13, b = Math.pow(1 - t, 1.6), d = desk ? [-1.5, .95] : [-1.0, .42]; add([ast[0] + d[0] * t * 1.5 + gauss() * sp, ast[1] + d[1] * t * 1.5 + gauss() * sp, ast[2] - t], [1.35 * b, (.95 - t * .7) * b, (.62 - t * .65) * b * .9], 1.1) }
    for (let i = 0; i < 9000; i++) { const d = norm([gauss(), gauss(), gauss()]), r = .062 * Math.cbrt(rnd()); add(d.map((v, a) => ast[a] + v * r), [2, 1.6, 1.05], 1.2) }
    FIG = false; GRP = 0; dust(desk ? 5200 : 2400, [.55, .8, .5]);
  },
  humanidade() {
    view.x = desk ? LW * .645 : LW * .5; view.y = desk ? LH * .47 : LH * .38; view.s = desk ? 262 : 134; bloom = .2; expo = 1.05; vig = .92; gain = .62;
    const c2 = (x, y, ax, ay, bx, by, r1, r2) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - ax - dx * t, y - ay - dy * t) - mix(r1, r2, t) };
    const hand = (x, y) => { let d = c2(x, y, -.05, -.34, .04, -.02, .30, .335); d = smin(d, c2(x, y, .02, -.5, .06, -1.3, .235, .25), .16); for (const f of [[-.255, .15, -.45, .80, .098, .072], [-.085, .24, -.15, 1.04, .102, .075], [.105, .24, .165, .99, .1, .073], [.27, .12, .47, .70, .088, .062]]) d = smin(d, c2(x, y, ...f), .055); d = smin(d, c2(x, y, -.2, -.32, -.62, -.03, .125, .1), .1); d = smin(d, c2(x, y, -.62, -.03, -.80, .24, .098, .07), .04); return d };
    const others = desk ? [[-2.55, .95, .42, .35, 0], [-1.72, 1.32, .33, -.2, 1], [1.62, .92, .46, -.3, 1], [1.72, -.62, .36, .22, 0], [-1.55, .18, .27, .1, 1], [-3.3, .3, .3, -.3, 1]] : [[-1.02, 1.62, .34, .3, 0], [.98, 1.72, .38, -.25, 1], [1.12, -.75, .3, .2, 0], [-1.1, -.95, .28, -.2, 1]];
    const small = (x, y) => { let d = 1e3, w = 0; for (const [cx, cy, s, r, f] of others) { let u = (x - cx) / s, v = (y - cy) / s; const c = Math.cos(r), q = Math.sin(r);[u, v] = [u * c + v * q, -u * q + v * c]; if (Math.abs(u) > 2.4 || Math.abs(v) > 2.4) continue; const e = hand(f ? -u : u, v) * s; if (e < d) { d = e; w = f } } return [d, w] };
    const torch = desk ? [1.75, -1.35, 1.1] : [1.05, -1.75, 1.1], hgt = (x, y) => fbm(x * .75 + 3, y * .75 + 9, 1, 3) * .55 + fbm(x * 2.6 + 3, y * 2.6 + 9, 1, 5) * .20 + ridge(x * .9 + 7, y * .7 + 2, 4, 4) * .22;
    const N = desk ? 1900000 : 950000;
    for (let i = 0; i < N; i++) {
      const x = (rnd() * LW * 1.02 - view.x) / view.s, y = (view.y - rnd() * LH * 1.02) / view.s, e = .012, h = hgt(x, y), nx = -(hgt(x + e, y) - h) / e, ny = -(hgt(x, y + e) - h) / e, nn = norm([nx * .95, ny * .95, 1]);
      const L = [torch[0] - x, torch[1] - y, torch[2] - h * .3], l = Math.hypot(...L), dif = Math.max((nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]) / l, 0), at = dif / (1 + l * l * .30), cool = Math.max(nn[0] * -.6 + nn[1] * .6 + nn[2] * .3, 0) * .018;
      const g = .55 + .6 * fbm(x * 9, y * 9, 2, 3); let c = [at * .40 * g + cool * .8, at * .235 * g + cool * .75, at * .125 * g + cool * .8], s = 1.1;
      const d = PLATE ? 9 : hand(x, y) + (fbm(x * 9 + 2, y * 9, 5, 3) - .45) * .03; const spr = Math.exp(-Math.max(d, 0) * 4.2) * (.55 + .75 * fbm(x * 4, y * 4, 6, 4)), tinta = d > 0 && rnd() < spr * 1.05; FIG = CLOUD ? d < 0 || tinta : d < .16; if (MK && !FIG) continue;
      const [d2, w] = small(x, y), sp2 = Math.exp(-Math.max(d2, 0) * 10) * .75;
      if (tinta) { const k = (.16 + at * 1.25) * (.6 + rnd() * .8); c = [k * 1.12, k * .30, k * .085]; s = 1.15 }
      else if (d2 > 0 && d2 < .5 && d > .25 && rnd() < sp2) { const k = (.05 + at * 1.0) * (.5 + rnd() * .8); c = w ? [k * .95, k * .5, k * .13] : [k * .9, k * .26, k * .1] }
      else if (d < 0) { c = c.map((v, a) => v * 1.25 + [.022, .015, .011][a]) }
      if (PLATE) FIG = false; add([x, y, 0], c, s)
    }
    FIG = true; // pigmento soprado que ainda flutua
    for (let i = 0; i < 26000; i++) { const a = rnd() * 6.283, r = .3 + Math.pow(rnd(), .8) * 1.5, x = Math.cos(a) * r, y = Math.sin(a) * r * 1.1, d = hand(x, y); if (d < .02) continue; const z = Math.pow(rnd(), 2) * 1.6, b = Math.exp(-d * 1.6) * .75 * rnd(); add([x * (1 + z * .08), y + z * .1, z], [b * 1.2, b * .4, b * .12], .9 + rnd() * .8) }
    FIG = false; for (let i = 0; i < 9000; i++) { const t = Math.pow(rnd(), 1.4), x = torch[0] + gauss() * (.08 + t * .8) - t * .5, y = torch[1] + t * 3 + gauss() * .1, b = Math.pow(1 - t, 1.5) * rnd(); add([x, y, .4 + rnd() * 1.2], [1.3 * b, .55 * b, .12 * b], .9 + rnd() * .7) }
  },
  civilizacao() {
    view.x = desk ? LW * .66 : LW * .5; view.y = desk ? LH * .52 : LH * .385; view.s = desk ? 255 : 128; bloom = .3; expo = 1.15; solidEps = .1; tilt = -.03; gain = desk ? .6 : .5;
    const sea = -1.18, hor = D * Math.tan(tilt), fire = [0, 1.60, 0];
    bg = (x, y) => { const a = fbm(x * .55 + 2, y * 1.5 + 4, 5, 5), up = ss(hor - .05, 2.6, y), c = ss(.42, .75, a), gl = Math.exp(-Math.max(y - hor, 0) * 1.15), f = Math.exp(-Math.hypot(x - fire[0], y - fire[1]) * 1.35); if (y < hor) { const t = ss(hor, hor - 1.6, y); return [mix(.10, .004, t), mix(.066, .009, t), mix(.05, .02, t)] } return [mix(.30, .006, Math.sqrt(up)) * (.55 + .7 * c) * (.35 + gl) + f * .30, mix(.165, .014, Math.sqrt(up)) * (.55 + .7 * c) * (.4 + gl) + f * .155, mix(.10, .045, Math.sqrt(up)) * (.7 + .5 * c) + f * .05] };
    for (let i = 0; i < (desk ? 1500 : 800); i++) { const x = (rnd() * LW - view.x) / view.s, y = hor + .7 + rnd() * 4, b = (.1 + Math.pow(rnd(), 9) * 3) * ss(hor + .5, hor + 2, y); add([x * 1.9, y * 1.9, -6], [b * .8, b * .9, b], 1) }
    const yaw = .62, key = norm([-.75, .28, .6]);
    const wall = (w0, w1, y0, y1, sides, N, br, win) => { for (let i = 0; i < N; i++) { const s = Math.floor(rnd() * sides), t = rnd(), v = rnd(), y = mix(y0, y1, v), a0 = (s - .5) / sides * 6.28318, a1 = (s + .5) / sides * 6.28318, w = mix(w0, w1, v) / Math.cos(Math.PI / sides), x = mix(Math.cos(a0), Math.cos(a1), t) * w, z = mix(Math.sin(a0), Math.sin(a1), t) * w, am = s / sides * 6.28318, m = rot([Math.cos(am), .04, Math.sin(am)], 0, yaw), row = Math.floor((y - y0) / br), len = w * 2 * Math.sin(Math.PI / sides), u = t * len / (br * 2.1) + (row % 2) * .5, mort = Math.abs(((y - y0) / br % 1) - .5) > .43 || Math.abs((u % 1 + 1) % 1 - .5) > .462, tone = .6 + .55 * h3(Math.floor(u), row, s) + .3 * (fbm(x * 9, y * 9, z * 9, 3) - .5); let W = 0; if (win) { const wu = Math.abs((t * win[0]) % 1 - .5) * len / win[0], vy = ((v * win[1]) % 1 - .5) * (y1 - y0) / win[1]; if (wu < .022 && Math.abs(vy) < .045 && v > .06 && v < .96) W = 1 } const dif = Math.max(dot(m, key), 0), fl = .12 * Math.pow(ss(y0 - .5, 1.6, y), 2), k = tone * (mort ? .35 : 1); const c = W ? (h3(s, Math.floor(v * win[1]), Math.floor(t * win[0])) > .35 ? [1.05, .5, .14] : [.02, .014, .012]) : [k * (dif * .60 + .035 + fl), k * (dif * .43 + .036 + fl * .6), k * (dif * .27 + .052 + fl * .25)]; { const q = rot([x, y, z], 0, yaw), blow = .03 + .22 * ss(.1, .34, q[0]) * ss(-.6, .9, y) * ss(.42, .6, fbm(q[0] * 5, y * 4, 3, 3)); if (rnd() < blow) { const t = Math.pow(rnd(), 2.4) * 1.5, ww = wind([q[0] * 2 + t, y * 2, z], 4); add([q[0] + t * (.8 + ww[0] * .15), q[1] + t * (.2 + ww[1] * .14), q[2] + ww[2] * .1 * t], c.map(v => v * 1.7 * Math.exp(-t)), 1 + rnd() * .5) } else if (h3(i, 3, 9) < .62) add(q, c, 1.1, 1) } } };
    const top = (w, y, sides, N, k = .22) => { for (let i = 0; i < N; i++) { const a = rnd() * 6.283, sa = Math.PI / sides, r = Math.sqrt(rnd()) * w / Math.cos(((a + sa) % (2 * sa)) - sa); add(rot([Math.cos(a) * r, y, Math.sin(a) * r], 0, yaw), [k, k * .74, k * .5], 1, 1) } };
    FIG = true; // muralha, base, três andares e lanterna
    wall(.84, .82, sea + .06, sea + .32, 4, 130000, .052); top(.82, sea + .32, 4, 40000, .16);
    wall(.385, .30, sea + .3, .34, 4, 330000, .043, [3, 7]); wall(.345, .345, .34, .40, 4, 42000, .03); top(.345, .40, 4, 20000);
    wall(.205, .18, .40, .98, 8, 130000, .036, [1, 3]); wall(.215, .215, .98, 1.02, 8, 20000, .02); top(.215, 1.02, 8, 8000);
    wall(.115, .105, 1.02, 1.30, 16, 42000, .03); wall(.135, .135, 1.30, 1.335, 16, 9000, .018); top(.135, 1.335, 16, 4000, .7);
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; for (let i = 0; i < 1500; i++) { const b = rnd() * 6.283, y = 1.335 + rnd() * .17; add(rot([Math.cos(a) * .105 + Math.cos(b) * .012, y, Math.sin(a) * .105 + Math.sin(b) * .012], 0, yaw), [.5, .33, .16], 1, 1) } }
    for (let i = 0; i < 15000; i++) { const v = rnd(), a = rnd() * 6.283, r = .14 * (1 - v); add(rot([Math.cos(a) * r, 1.505 + v * .1, Math.sin(a) * r], 0, yaw), [.42, .27, .13], 1, 1) }
    for (let i = 0; i < 16000; i++) { const d = norm([gauss(), gauss(), gauss()]), r = .06 * Math.cbrt(rnd()); add([d[0] * r, 1.42 + d[1] * r * 1.2, d[2] * r + .14], [2, 1.15, .42], 1.1) }
    FIG = false; // facho de luz
    for (const s of [-1, 1]) for (let i = 0; i < 60000; i++) { const t = Math.pow(rnd(), 1.25) * 5.2, w = .02 + t * .055, y = 1.42 + s * t * -.035 + gauss() * w, b = .20 * Math.exp(-t * .62) * (.4 + .9 * fbm(t * 2 + s, y * 4, 3, 3)); add([s * t, y, -.3 - t * .2 * s], [b * 1.2, b * .82, b * .42], .95) }
    // fumaça e brasas
    for (let i = 0; i < 7000; i++) { const t = Math.pow(rnd(), 1.5), w = wind([t * 2, t * 3, 0], 2), b = (1 - t) * .22 * rnd(); add([t * .8 + w[0] * .12 * t + gauss() * (.02 + t * .13), 1.55 + t * 1.3 + gauss() * .04, 0], [b * 1.3, b * .7, b * .32], 1) }
    // ilha de pedra
    for (let i = 0; i < 160000; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()), r = q * (1.35 + .5 * fbm(Math.cos(a) * 2 + 3, Math.sin(a) * 2, 1, 3)), x = Math.cos(a) * r, z = Math.sin(a) * r, h = fbm(x * 3 + 4, z * 3, 2, 5), y = sea + .10 * (1 - q) + (h - .4) * .30 * (1 - q * q); if (y < sea - .015) continue; const hx = fbm((x + .02) * 3 + 4, z * 3, 2, 5) - h, m = norm([-hx * 14, 1, .5]), k = (.3 + h) * (Math.max(dot(m, key), 0) * .30 + .02); add(rot([x, y, z], 0, 0), [k, k * .74, k * .55], 1.1, 1) }
    // mar
    for (let i = 0; i < (desk ? 620000 : 380000); i++) { const xs = (rnd() * LW * 1.04 - view.x) / view.s, [x, , z] = ground(xs, hor - .012 - Math.pow(rnd(), 1.15) * (LH * 1.03 - view.y) / view.s, sea), k = x / (xs || 1), wv = Math.sin(x * 2.2 + z * 1.5 + fbm(x, z, 1, 3) * 5) * .5 + Math.sin(x * 5.3 - z * 3.1 + fbm(x * 2, z * 2, 4, 3) * 6) * .25, y = sea + wv * .035 - .02, cr = Math.pow(ss(.1, .72, wv), 2.5) * (1 - (desk ? .75 : .97) * ss(-1, desk ? 3.5 : 1.6, z)) * (.25 + 1.2 * fbm(x * 7, z * 5, 9, 3)), gl = Math.exp(-Math.pow((xs + .05) * 1.5, 2)) * (.35 + .65 * rnd()), sun = Math.exp(-Math.pow((xs + (desk ? 2.4 : 1.3)) * .55, 2)); add(rot([x, y, z], 0, 0), [.010 + cr * (.07 + gl * .62 + sun * .24), .024 + cr * (.10 + gl * .38 + sun * .16), .050 + cr * (.15 + gl * .15 + sun * .10)], .95) }
    dust(desk ? 2600 : 1200, [.9, .62, .3]);
  },
  moderna() {
    // hoje: uma pessoa de costas, no alto de um morro, diante da Terra à noite. O coração fica em (0, .22), onde nasce o Big Bang
    view.x = desk ? LW * .655 : LW * .5; view.y = desk ? LH * .575 : LH * .380; view.s = desk ? 300 : 148; bloom = .30; expo = 1.15; solidEps = .05; gain = desk ? .5 : .42;
    const E = [0, .37, -1.75], R = 1.42, KE = D / (D - E[2]), CY = E[1] * KE, RE = R * KE * 1.012, L = norm([-.56, .28, -.70]), U = Math.PI / 180, chao = x => -.925 - .045 * x * x + (fbm(x * 2.2 + 4, 1, 1, 4) - .47) * .05;
    const [GW, GH] = [2400, 1200], mapa = execFileSync('python3', ['-I', '-c', `import sys\nfrom PIL import Image\nsys.stdout.buffer.write(Image.open('ferramentas/fotos/BlackMarble_2016_01deg.jpg').convert('RGB').resize((${GW}, ${GH}), Image.LANCZOS).tobytes())`], { maxBuffer: 1 << 25 });
    // longitude e latitude viram um ponto da esfera; o Atlântico fica no meio, atrás da pessoa
    const giro = [13 * U, 24 * U], em = (lon, lat) => rot([Math.cos(lat * U) * Math.sin(lon * U), Math.sin(lat * U), Math.cos(lat * U) * Math.cos(lon * U)], ...giro), naTela = m => { const k = D / (D - E[2] - m[2] * R); return [(E[0] + m[0] * R) * k, (E[1] + m[1] * R) * k] }, atras = m => { const [x, y] = naTela(m); return y < chao(x) + .01 };
    const pix = (lon, lat) => { const o = (clamp(Math.round((90 - lat) / 180 * GH), 0, GH - 1) * GW + ((Math.round((lon + 180) / 360 * GW) % GW) + GW) % GW) * 3; return [mapa[o], mapa[o + 1], mapa[o + 2]] };
    bg = (x, y) => {
      const a = fbm(x * .7 + 8, y * .7 + 1, 6, 5), v = ss(.34, .75, a), dy = y - CY, q = Math.hypot(x, dy) / RE, lado = ss(-.55, .95, (-x * .88 + dy * .46) / Math.max(Math.hypot(x, dy), .01)), h = (Math.exp(-Math.max(q - 1, 0) * 26) * .8 + Math.exp(-Math.max(q - 1, 0) * 7) * .22) * (.14 + 1.0 * lado * lado) * (q < 1 ? (PLATE ? ss(.93, 1, q) : 0) : 1), g = ss(-.03, .03, y - chao(x)), n = ss(1.0, .985, q);
      return [.003 + .007 * v + .16 * h, .004 + .010 * v + .40 * h, .009 + .022 * v + .95 * h].map((c, k) => g * mix(c, [.002, .004, .011][k] + h * [.05, .13, .30][k], n)) };
    { const N0 = n; stars(desk ? 3000 : 1400, .8); for (let i = N0; i < n; i++) { const o = i * 8, k = D / (D - A[o + 2]), x = A[o] * k, y = A[o + 1] * k; if (Math.hypot(x, y - CY) < RE * 1.03 || y < chao(x)) A[o + 3] = A[o + 4] = A[o + 5] = 0 } }
    FIG = true;
    // superfície: mar quase preto, terra azulada e um fio de dia na borda esquerda
    const NS = desk ? 250000 : 110000; for (let i = 0; i < NS; i++) {
      const y = 1 - 2 * (i + .5) / NS, q = Math.sqrt(1 - y * y), a = i * 2.39996323, m = [Math.cos(a) * q, y, Math.sin(a) * q]; if (m[2] < .02 || atras(m)) continue;
      const [ax, ay] = giro, s1 = rot([m[0], m[1] * Math.cos(-ax) - m[2] * Math.sin(-ax), m[1] * Math.sin(-ax) + m[2] * Math.cos(-ax)], 0, -ay), lat = Math.asin(clamp(s1[1], -1, 1)) / U, lon = Math.atan2(s1[0], s1[2]) / U, [r, g, b] = pix(lon, lat), t = ss(26, 44, r + g + b), nuvem = ss(.52, .74, fbm(s1[0] * 2.6 + 3, s1[1] * 4.2, s1[2] * 2.6, 5));
      const dia = ss(-.02, .42, dot(m, L)), luar = .55 + .45 * Math.max(dot(m, norm([-.5, .6, .6])), 0), re = Math.pow(1 - m[2], 3), k = (.6 + .8 * fbm(s1[0] * 9, s1[1] * 9, s1[2] * 9, 3)), costa = t * (1 - t) * 4, base = [mix(.004, .060, t) + costa * .03, mix(.010, .082, t) + costa * .06, mix(.034, .135, t) + costa * .11], sol = mix(t ? .55 : .24, 1.5, nuvem);
      add(m.map((v, j) => E[j] + v * R), [0, 1, 2].map(j => (base[j] + nuvem * [.014, .018, .028][j]) * luar * k + dia * sol * [.80, .92, 1.10][j] + re * [.02, .07, .17][j]), 1.1, 1)
    }
    // cidades: cada grão cai onde o mapa da NASA mostra luz
    const luzes = []; let soma = 0; for (let j = 0; j < GH; j++) { const lat = 90 - (j + .5) / GH * 180, c = Math.cos(lat * U); for (let i = 0; i < GW; i++) { const o = (j * GW + i) * 3, l = clamp((mapa[o] - 46) / 175, 0, 1); if (l > .02 && mapa[o] > mapa[o + 2] * .82) { soma += Math.pow(l, .8) * c; luzes.push([soma, (i + .5) / GW * 360 - 180, lat, l]) } } }
    for (let i = 0, NC = desk ? 210000 : 90000; i < NC; i++) { const u = rnd() * soma; let a = 0, b = luzes.length - 1; while (a < b) { const c = (a + b) >> 1; if (luzes[c][0] < u) a = c + 1; else b = c } const [, lon, lat, l] = luzes[a], m = em(lon + gauss() * .10, lat + gauss() * .10); if (m[2] < .04 || atras(m)) continue; const d = 1 - ss(-.05, .20, dot(m, L)), k = (.16 + .62 * l * l) * d * (.4 + 1.2 * rnd()); add(m.map((v, j) => E[j] + v * R * 1.004), [1.55 * k, (.80 + .25 * l) * k, (.30 + .35 * l) * k], .80 + .30 * l) }
    for (let i = 0; i < (desk ? 46000 : 20000); i++) { const a = rnd() * 6.283, t = Math.pow(rnd(), 2.6) * .10, x = Math.cos(a), y = Math.sin(a), z = E[1] + y * R * (1 + t), b = .34 * Math.exp(-t * 30) * (.08 + ss(-.5, 1, -x * .88 + y * .46)); if (z * KE < chao(x * RE)) continue; add([x * R * (1 + t), z, E[2] + gauss() * .03], [b * .30, b * .72, b * 1.5], 1) } // atmosfera
    // fios de luz: rotas entre cidades e, de algumas delas, até o coração. O grupo 3 faz a luz correr por eles
    const C = { recife: [-34.9, -8], sp: [-46.6, -23.5], bsb: [-47.9, -15.8], bue: [-58.4, -34.6], bog: [-74, 4.7], mia: [-80.2, 25.8], ny: [-74, 40.7], tor: [-79.4, 43.7], mex: [-99, 19.4], lis: [-9.1, 38.7], lon: [-.1, 51.5], par: [2.3, 48.9], ber: [13.4, 52.5], dak: [-17.4, 14.7], lag: [3.4, 6.5], cai: [31.2, 30], luan: [13.2, -8.8], cape: [18.4, -33.9], cas: [-7.6, 33.6], nai: [36.8, -1.3], lima: [-77, -12] };
    GRP = 3; const fio = (pt, N, b0) => { for (let i = 0; i < N; i++) { const t = rnd(), p = pt(t), k = b0(t) * (.5 + rnd()); add(p.map(v => v + gauss() * .0011), [k * .42, k * .78, k * 1.25], .7) } };
    for (const [a, b] of [['recife', 'lis'], ['recife', 'dak'], ['sp', 'luan'], ['sp', 'bog'], ['bsb', 'mia'], ['bog', 'ny'], ['ny', 'lon'], ['mia', 'cas'], ['lis', 'ber'], ['par', 'cai'], ['lag', 'par'], ['lag', 'cape'], ['cai', 'nai'], ['bue', 'lima']]) {
      const A0 = em(...C[a]), B0 = em(...C[b]), w = Math.acos(clamp(dot(A0, B0), -1, 1)); fio(t => { const m = A0.map((v, k) => (v * Math.sin((1 - t) * w) + B0[k] * Math.sin(t * w)) / Math.sin(w)), r = R * (1.004 + .30 * w * w * t * (1 - t) + .05 * Math.sin(Math.PI * t)); return m.map((v, k) => E[k] + v * r) }, Math.round((desk ? 1900 : 900) * (.5 + w)), t => .10 + .50 * Math.pow(Math.abs(t * 2 - 1), 5)) }
    const H = [0, .22, .02]; for (const c of ['recife', 'sp', 'ny', 'bog', 'lon', 'lag', 'cape', 'cai']) { const P = em(...C[c]).map((v, k) => E[k] + v * R * 1.004), M = [P[0] * .62, mix(P[1], H[1], .5) + .16 * Math.sign(P[1] - H[1]) + .08, .05]; fio(t => P.map((v, k) => (1 - t) ** 2 * v + 2 * t * (1 - t) * M[k] + t * t * H[k]), desk ? 2300 : 1100, t => .08 + .40 * t * t * t) }
    // a pessoa: moletom com capuz, calça e tênis; uma mão no bolso
    GRP = 2; const B = new Body(), sz = .64, oy = -.228, yaw = .20;
    B.e([0, 1.150, -.02], [.098, .135, .115], .03, 1.6).e([-.104, 1.135, -.005], [.016, .036, .024], .012, 9).e([.104, 1.135, -.005], [.016, .036, .024], .012, 9).c([0, .90, .0], [0, 1.08, -.005], .066, .060, .05, 2.4);
    B.e([0, 1.215, .000], [.116, .098, .128], .025, 3).e([0, 1.135, .050], [.094, .090, .074], .03, 3); // cabelo curto, com mechas fora do lugar
    for (let i = 0; i < 46; i++) { const a = h3(i, 1, 9) * 6.283, e = .10 + 1.25 * h3(i, 2, 9), d = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; if (d[2] < -.55 || (d[1] < .35 && d[2] < .1)) continue; const o = [d[0] * .108, 1.205 + d[1] * .090, d[2] * .118], l = .014 + .026 * h3(i, 3, 9); B.c(o, [o[0] + d[0] * l * .6 + .034 * (h3(i, 4, 9) - .2), o[1] + d[1] * l, o[2] + d[2] * l * .6 + .012], .030, .012, .020, 4) }
    B.c([-.07, .835, 0], [-.205, .775, 0], .094, .098, .10, 2).c([.07, .835, 0], [.205, .775, 0], .094, .098, .10, 2).e([0, .66, .0], [.225, .26, .150], .12, 2.2).e([0, .42, .0], [.208, .26, .150], .12, 2.2).c([-.088, .225, 0], [.088, .225, 0], .136, .136, .08, 2.6);
    B.chain([[-.165, .885, -.03], [-.150, .880, .070], [-.070, .835, .150], [0, .800, .172], [.070, .835, .150], [.150, .880, .070], [.165, .885, -.03]], [.036, .046, .052, .056, .052, .046, .036], .02, 4).e([0, .845, .125], [.120, .085, .045], .02, 2.4); // capuz caído nas costas
    B.chain([[-.248, .745, 0], [-.310, .47, .020], [-.322, .225, -.035]], [.092, .076, .062], .05, 1.8).c([-.322, .235, -.035], [-.323, .200, -.040], .064, .060, .01, 3).e([-.327, .125, -.055], [.032, .060, .030], .02, 3.4).c([-.332, .095, -.055], [-.322, .025, -.070], .024, .012, .02, 3.4);
    B.chain([[.248, .745, 0], [.345, .485, .050], [.285, .245, -.030]], [.092, .078, .064], .05, 1.8).e([.262, .165, -.040], [.040, .060, .036], .02, 2);
    B.chain([[-.090, .14, 0], [-.108, -.42, -.03], [-.118, -.955, .02]], [.126, .096, .082], .05, 1.8).chain([[.098, .14, 0], [.165, -.41, -.05], [.235, -.955, -.03]], [.126, .094, .080], .05, 1.8);
    B.c([-.118, -1.030, .060], [-.135, -1.050, -.13], .056, .046, .02, 3.4).c([.235, -1.030, .010], [.310, -1.050, -.150], .056, .046, .02, 3.4);
    B.sample(desk ? 420000 : 200000, (p, g) => {
      const topo = p[1] > .93 && Math.hypot(p[0], p[2]) < .21, cab = topo && (p[1] > 1.17 || (p[2] > .018 && p[1] > 1.055 + .02 * Math.sin(p[0] * 60))), pele = topo && !cab, mao = pele || (p[0] < -.28 && p[1] < .175), pe = p[1] < -.985, calca = !pe && p[1] < .105 && !mao, blusa = !cab && !mao && !pe && !calca;
      const dobra = blusa ? Math.sin(p[1] * 30 + fbm(p[0] * 6, p[1] * 5, p[2] * 6, 3) * 11) * .34 : calca ? Math.sin(p[1] * 21 + p[0] * 9 + fbm(p[0] * 8, p[1] * 4, p[2] * 8, 3) * 10) * .26 : 0, fioC = cab ? (noise(p[0] * 70, p[1] * 5, p[2] * 40) - .5) * 1.7 : 0;
      const nb = norm(g.map((v, a) => v + (noise(p[0] * 55 + a * 9, p[1] * 55, p[2] * 55) - .5) * .30 + (a === 1 ? dobra : 0) + (a === 0 ? fioC : 0))), m = rot(nb, 0, yaw), q = rot(p, 0, yaw).map((v, a) => v * sz + (a === 1 ? oy : a === 2 ? .05 : 0));
      const al = cab ? [.20, .12, .07] : mao ? [.62, .42, .30] : pe ? (p[1] < -1.06 ? [.95, .95, .95] : [.62, .64, .68]) : calca ? [.10, .13, .21] : [.40, .44, .50], barra = (blusa && (p[1] < .165 || (Math.abs(p[0]) > .26 && p[1] < .245))) ? .62 : 1;
      const frente = Math.max(dot(m, norm([-.45, .55, .70])), 0) * .17 + .010, rim = Math.pow(1 - Math.abs(m[2]), 2.2), esq = rim * ss(-.1, .8, -m[0] + .35 * m[1]), dir = rim * ss(.1, .9, m[0]), cor = Math.exp(-(((q[0]) / .105) ** 2 + ((q[1] - .22) / .125) ** 2)) * Math.max(m[2], 0) * (blusa ? 1 : 0);
      add(q, [al[0] * frente * barra + esq * .30 + dir * .30 + cor * .62, al[1] * frente * barra + esq * .56 + dir * .21 + cor * .29, al[2] * frente * barra + esq * 1.0 + dir * .20 + cor * .09], 1.0, 1)
    });
    for (let i = 0; i < 5200; i++) { const a = rnd() * 6.283, t = rnd(), r = (.10 + .42 * rnd() * (1 - t * .5)), b = .9 * Math.pow(rnd(), 3) * (1 - t); add([Math.cos(a + t * 3) * r, -.90 + t * 1.35, Math.sin(a + t * 3) * r + .05], [b * 1.3, b * .85, b * .42], .9) } // faíscas que sobem em volta dela
    GRP = 0; FIG = false; // o morro: terra escura e capim com a borda azul da luz da Terra
    screenPts(desk ? 520000 : 260000, (x, y) => { const d = chao(x) - y; if (d < 0) return; const k = (.35 + 1.1 * fbm(x * 11, y * 26, 2, 4)) * (Math.exp(-d * 26) * .20 + Math.exp(-d * 3.2) * .035) * (.35 + Math.exp(-x * x * .55)); add([x, y, 0], [k * .50, k * .80, k * 1.35], 1) });
    for (let j = 0; j < (desk ? 2600 : 1100); j++) { const x0 = (rnd() * LW - view.x) / view.s, y0 = chao(x0) - rnd() * rnd() * .10, h = (.018 + .055 * rnd() * rnd()) * (Math.abs(x0) < .20 ? .55 : 1), w = (rnd() - .5) * .8, k = (.06 + .34 * rnd()) * (.3 + Math.exp(-x0 * x0 * .6)); for (let i = 0; i < 26; i++) { const t = i / 26; add([x0 + w * h * t * t, y0 + h * t, .02], [k * .42 * (.3 + t), k * .72 * (.3 + t), k * 1.15 * (.3 + t)], .8) } }
  }
};

/* ---------- fundos escondidos: o mesmo lugar em outro tempo, revelado pelo cursor ---------- */
const hv = (x, y, s) => { view.x = LW * (desk ? x : .5); view.y = LH * (desk ? y : .33); view.s = desk ? s : s * .56 };
const screenPts = (N, cb) => { for (let i = 0; i < N; i++) cb((rnd() * LW * 1.02 - view.x) / view.s, (view.y - rnd() * LH * 1.02) / view.s) };
const ball = (c, R, N, shade) => { for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, q = Math.sqrt(1 - y * y), a = i * 2.39996323, m = [Math.cos(a) * q, y, Math.sin(a) * q]; if (m[2] < -.1 && GRP !== 1) continue; add(m.map((v, k) => c[k] + v * R), shade(m), 1.1, 1) } };
const at = (B, N, pos, sc, yaw, shade) => B.sample(N, (p, g) => { const q = rot(p, 0, yaw), m = rot(g, 0, yaw); add(q.map((v, k) => v * sc + pos[k]), shade(m, p), 1.05, 1) });
const moonSoil = (F, top, N) => {
    const cr = Array.from({ length: 46 }, (_, i) => [(h3(i, 1, 7) - .45) * 15, 3.5 - Math.pow(h3(i, 2, 7), .8) * 14, .14 + Math.pow(h3(i, 3, 7), 3) * 1.0]);
    const hg = (x, z) => { let h = (fbm(x * .55 + 5, z * .55, 1, 5) - .47) * .42 + (fbm(x * 4, z * 4, 2, 3) - .45) * .035; for (const [a, b, R] of cr) { const d = Math.hypot(x - a, z - b) / R; if (d < 1.5) h += R * (d < 1 ? (d * d - 1) * .30 + .07 : .07 * ss(1.5, 1, d)) } return h };
    screenPts(N, xs => { const ys = top - rnd() * (LH * 1.06 - view.y) / view.s, [x, , z] = ground(xs, ys, F), h = hg(x, z), e = .025, m = norm([-(hg(x + e, z) - h) / e, 1, -(hg(x, z + e) - h) / e]), k = Math.pow(Math.max(dot(m, norm([-.80, .32, .25])), 0), 1.2) * (.34 + .34 * fbm(x * 7, z * 7, 3, 3)); add([x, F + h, z], [k + .004, k * .985 + .005, k * .95 + .008], 1.15, 1) });
};
Object.assign(scenes, {
  // antes da galáxia: a nuvem onde nasceram as primeiras estrelas
  cosmos2() {
    hv(.4, .42, 240); bloom = .5; expo = 1.1; gain = .55;
    const dens = (x, y) => { const w = fbm(x * .7 + 3, y * .7 + 5, 1, 5); return [ss(.38, .72, fbm(x * .9 + w * 2.6, y * .9 - w * 1.8, 3, 6)), ridge(x * .8 + w * 1.8 + 6, y * .8 + 2, 7, 5)] };
    bg = (x, y) => { const [a, b] = dens(x, y), k = a * a; return [.01 + .20 * k + .10 * b * a, .012 + .075 * k + .09 * b * (1 - a), .02 + .055 * k + .13 * b * (1 - a)] };
    screenPts(560000, (x, y) => { const [a, b] = dens(x, y), k = Math.pow(b, 3) * (.12 + a); add([x, y, 0], [k * mix(.35, 1.25, a), k * mix(.75, .55, a), k * mix(1.1, .34, a)], 1) });
    stars(desk ? 2600 : 1300, 1);
    for (let j = 0; j < (desk ? 15 : 9); j++) { const x = (rnd() * LW - view.x) / view.s, y = (view.y - rnd() * LH * (desk ? 1 : .6)) / view.s, l = .10 + Math.pow(rnd(), 2) * .42; for (let i = 0; i < 1500; i++) { const t = Math.pow(rnd(), 2.4) * l * (rnd() < .5 ? -1 : 1), v = rnd() < .5, b = 1.2 * Math.exp(-Math.abs(t) / l * 4); add([x + (v ? 0 : t), y + (v ? t : 0), .01], [b * .75, b * .9, b * 1.25], .9) } for (let i = 0; i < 900; i++) { const d = norm([gauss(), gauss(), 0]), q = Math.pow(rnd(), 2) * l * .16; add([x + d[0] * q, y + d[1] * q, .02], [1, 1.1, 1.35], 1.1) } }
  },
  // depois da lava: o primeiro oceano, com a Lua muito mais perto
  terra2() {
    hv(.36, .50, 240); bloom = .3; expo = 1.12; tilt = -.03; gain = .7; floorY = -.2;
    const hor = D * Math.tan(tilt), sea = -1.1, mo = desk ? [-.55, 1.02, -1.5] : [.1, 1.25, -1.5], L = norm([.75, .35, .55]);
    bg = (x, y) => { const a = fbm(x * .5 + 1, y * 1.4 + 3, 2, 6), c = ss(.38, .72, a), g = Math.exp(-Math.max(y - hor, 0) * 1.1), m = Math.exp(-Math.hypot(x - mo[0] * .8, y - mo[1] * .8) * .9); return y < hor ? [.012, .03, .042] : [.012 + .05 * c + .11 * g + .09 * m, .03 + .07 * c + .15 * g + .11 * m, .05 + .085 * c + .16 * g + .13 * m] };
    stars(700, .5);
    ball(mo, desk ? 1.08 : .95, 520000, m => { let h = fbm(m[0] * 3 + 5, m[1] * 3, m[2] * 3, 5), cr = 0; for (let k = 0; k < 26; k++) { const q = norm([h3(k, 1, 1) - .5, h3(k, 2, 1) - .5, h3(k, 3, 1) - .1]), rr = .05 + .17 * h3(k, 4, 1) ** 2, d = Math.hypot(m[0] - q[0], m[1] - q[1], m[2] - q[2]) / rr; if (d < 1.25) cr += d < .85 ? -.22 : .28 * (1 - Math.abs(d - 1) / .25) } const dif = Math.max(dot(m, L) + cr * .3, 0), v = (.30 + .75 * ss(.34, .62, h)) * dif * .62 + .015; return [v * .96, v, v * 1.04] });
    screenPts(desk ? 520000 : 330000, (xs, y) => { const ys = hor - .01 - Math.pow(rnd(), 1.1) * (LH * 1.03 - view.y) / view.s, [x, , z] = ground(xs, ys, sea), wv = Math.sin(x * 1.5 + z * 1.2 + fbm(x * .8, z * .8, 1, 3) * 6) * .55 + Math.sin(x * 4 - z * 2.6 + fbm(x * 2, z * 2, 4, 3) * 6) * .3, cr = Math.pow(ss(.05, .75, wv), 2.2) * (.25 + 1.3 * fbm(x * 7, z * 5, 9, 3)), gl = Math.exp(-Math.pow((xs - mo[0] * .85) * 1.1, 2)); add([x, sea + wv * .07, z], [.012 + cr * (.10 + gl * .5), .035 + cr * (.17 + gl * .6), .05 + cr * (.20 + gl * .66)], 1) });
    for (const [cx, w, h] of desk ? [[-3.6, 1.3, .85], [3.1, 1.5, 1.05], [5.1, .9, .6]] : [[-2.4, 1.1, .7], [2.6, 1.2, .8]]) for (let i = 0; i < 60000; i++) { const u = rnd() * 2 - 1, v = rnd(), pk = h * Math.pow(1 - Math.abs(u), 1.25) * (1 + .35 * (fbm(u * 5 + cx, 3, 1, 4) - .5)); const y = v * pk, k = .03 + .09 * ridge(u * 5 + cx, y * 5, 2, 4), hot = Math.exp(-Math.pow((u - .02 * Math.sin(y * 20)) * 26, 2)) * ss(.45, 1, v); add([cx * 1.6 + u * w * 1.6, hor * 1.7 + y * 1.6 - .06, -4.8], [k * .7 + hot * 1.3, k * .9 + hot * .4, k + hot * .08], 1.2, 1) }
  },
  // o mesmo vale, 66 milhões de anos depois
  vida2() {
    hv(.42, .52, 250); bloom = .4; expo = 1.12; tilt = -.02; gain = .75;
    const hor = -.42, sea = -1.0;
    bg = (x, y) => { const a = fbm(x * .5 + 4, y * 1.3 + 7, 3, 5), g = Math.exp(-Math.max(y - hor, 0) * .95); return y < hor ? [.008, .012, .02] : [.012 + .17 * g + .03 * a, .018 + .10 * g + .035 * a, .045 + .12 * g + .06 * a] };
    for (let l = 0; l < 4; l++) { const z = -7 + l * 1.75, k = (D - z) / D, span = LW / view.s * k * .62; for (let x = -span - 1; x < span + 1;) { const w = (.20 + rnd() * .30) * (1 + (3 - l) * .12), c = Math.exp(-Math.pow((x / k + .35) / 1.9, 2)), h = (.45 + rnd() * 1.1 + c * (1.1 + rnd() * 1.5)) * (l === 3 ? .55 : 1), cols = 5 + Math.floor(rnd() * 5), rows = Math.floor(h / .062), warm = rnd(), fog = [.55, .36, .18, .05][l], ox = x, spire = rnd() < .22 && h > 1.6; const n0 = Math.round(w * h * 26000); for (let i = 0; i < n0; i++) { const u = rnd(), v = rnd(), cx = Math.floor(u * cols), cy = Math.floor(v * rows), fu = u * cols % 1, fv = v * rows % 1, lit = h3(cx + Math.floor(ox * 90), cy, l) > .56, win = fu > .22 && fu < .78 && fv > .3 && fv < .78, e = .018 + .03 * u; let c0 = [e + .10 * fog, e * 1.15 + .075 * fog, e * 1.6 + .10 * fog]; if (win && lit) { const b = (.45 + h3(cx, cy, 5) * .75) * (1 - fog * .55); c0 = warm > .4 ? [b * 1.15, b * .74, b * .34] : [b * .72, b * .92, b * 1.1] } add([ox + u * w, hor * k + v * h - .03, z], c0, 1.05, 1) } if (spire) for (let i = 0; i < 900; i++) add([ox + w / 2 + gauss() * .004, hor * k + h + rnd() * .5, z], [.10, .12, .17], 1, 1); x += w + rnd() * .10 } }
    screenPts(desk ? 330000 : 230000, xs => { const t = rnd(), ys = hor - t * (LH * 1.03 - view.y) / view.s, st = Math.pow(fbm(xs * 9 + Math.floor(xs * 14) * 3.1, ys * .9, 2, 3), 2.4) * Math.exp(-t * 2.3) * (.35 + .65 * Math.pow(Math.sin(ys * 70 + fbm(xs * 4, ys * 9, 1, 3) * 9) * .5 + .5, 2)), w = fbm(xs * 2.2 + 8, 1, 1, 2) > .47; add([xs, ys, 0], [.008 + st * (w ? 3.2 : 1.4), .014 + st * (w ? 2 : 1.9), .024 + st * (w ? 1.05 : 2.7)], 1) });
    for (let i = 0; i < 260; i++) { const x = (rnd() * LW - view.x) / view.s * 1.9, y = .8 + rnd() * 4, b = .3 * rnd(); add([x, y, -6], [b, b, b * 1.2], 1) }
  },
  // do outro lado da rocha: a planície gelada e os mamutes
  humanidade2() {
    hv(.38, .52, 240); bloom = .3; expo = 1.12; tilt = .05; gain = .7; solidEps = .12; floorY = .3;
    const mt = desk ? [-1.35, 1.35] : [-.5, 1.7];
    bg = (x, y) => { const a = fbm(x * .5 + 2, y * 1.2 + 1, 8, 5), g = Math.exp(-Math.abs(y - .1) * 1.0), m = Math.exp(-Math.hypot(x - mt[0], y - mt[1]) * 1.5), au = Math.pow(ss(.45, .8, fbm(x * 1.5 + y * .35 + 4, y * .22, 5, 4)), 1.5) * ss(.3, 1.1, y) * ss(3.2, 1.3, y); return [.010 + .035 * a + .10 * g + .20 * m, .020 + .055 * a + .15 * g + .23 * m + .15 * au, .045 + .10 * a + .22 * g + .27 * m + .12 * au] };
    stars(desk ? 1700 : 800, .8);
    for (let i = 0; i < 9000; i++) { const d = norm([gauss(), gauss(), 0]), q = .15 * Math.sqrt(rnd()); add([mt[0] + d[0] * q, mt[1] + d[1] * q, 0], [.5, .55, .62], 1) }
    for (let l = 0; l < 3; l++) { const z = -9 + l * 2, k = (D - z) / D; for (let i = 0; i < 230000; i++) { const x = (rnd() * LW * 1.05 - view.x) / view.s * k, H0 = [2.3, 1.55, .9][l] * Math.pow(ridge(x * .32 + l * 7, 1, l, 5), 1.25), v = rnd(), y = v * H0, e = .03, sl = H0 - [2.3, 1.55, .9][l] * Math.pow(ridge((x + e) * .32 + l * 7, 1, l, 5), 1.25), sn = ss(.42, .56, v + (fbm(x * 5, y * 5, l, 4) - .5) * .9), sh = clamp(.5 + sl * 9 + (ridge(x * 2.4, y * 1.9, l, 4) - .5) * 1.3, .06, 1), f = [.5, .3, .12][l]; add([x, y - .2, z], [mix(.035, .30, sn) * sh + .045 * f, mix(.05, .40, sn) * sh + .075 * f, mix(.08, .54, sn) * sh + .13 * f], 1.15, 1) } }
    screenPts(desk ? 430000 : 260000, (xs) => { const ys = -.10 - rnd() * (LH * 1.05 - view.y) / view.s, [x, , z] = ground(xs, ys, -.95), h = fbm(x * .7 + 5, z * .7, 1, 5), hx = fbm((x + .03) * .7 + 5, z * .7, 1, 5) - h, k = clamp(.28 + hx * 22, .05, .85) * (.5 + .7 * h); add([x, -.95 + (h - .45) * .30, z], [k * .42, k * .56, k * .78], 1.1) });
    const M = new Body(); M.e([.1, .1, 0], [.62, .50, .36], .2).e([-.42, .34, 0], [.34, .38, .30], .2).e([-.80, .50, 0], [.24, .34, .22], .14).e([-.80, .80, 0], [.15, .15, .14], .12); M.chain([[-.98, .38, 0], [-1.13, .05, 0], [-1.15, -.35, 0], [-1.05, -.62, 0], [-1.16, -.72, 0]], [.13, .10, .07, .05, .035], .06, 1.5);
    for (const q of [-1, 1]) { M.chain([[-.95, .28, q * .12], [-1.10, -.12, q * .26], [-1.36, -.34, q * .30], [-1.62, -.22, q * .24], [-1.70, .02, q * .14]], [.05, .046, .038, .026, .008], .02, 5).e([-.70, .46, q * .23], [.10, .15, .04], .04, 2); for (const [x, o] of [[-.38, .05], [.42, -.04]]) M.c([x, -.05, q * .19], [x + o * q, -.62, q * .20], .17, .115, .1).c([x + o * q, -.62, q * .20], [x + o * q, -.90, q * .20], .115, .125, .05) } M.c([.68, .2, 0], [.80, -.2, 0], .045, .02, .05);
    const key = norm([-.5, .7, .4]), fur = (m, p) => { const t = p[0] < -1.02 && Math.abs(p[2]) > .09, f = .4 + 1.1 * Math.pow(fbm(p[0] * 20, p[1] * 4, p[2] * 20, 3), 1.5), d = Math.max(dot(m, key), 0), e = Math.pow(1 - Math.abs(m[2]), 2.2); return t ? [.10 + d * .62, .10 + d * .60, .10 + d * .54] : [f * (d * .26 + .012) + e * .07, f * (d * .20 + .012) + e * .10, f * (d * .16 + .016) + e * .16] };
    for (const [x, y, z, k, w, N] of desk ? [[-.95, .02, -.6, .92, -.25, 170000], [.75, .16, -2.6, .86, .15, 110000], [2.7, .02, -1.2, .78, -.5, 110000], [-3.0, .22, -3.4, .8, .3, 70000]] : [[-.25, .02, -.8, 1.0, -.25, 170000], [1.8, .2, -3, .85, .2, 80000]]) at(M, N, [x, y - .19, z], k, w, fur);
    dust(desk ? 5200 : 2600, [.8, .9, 1.05]);
  },
  // hoje: as ruínas do farol no fundo do mar
  civilizacao2() {
    hv(.4, .47, 240); bloom = .34; expo = 1.15; tilt = .07; gain = .7; solidEps = .1;
    const sun = desk ? [-.9, 2.9] : [-.3, 3.6];
    bg = (x, y) => { const dx = x - sun[0], dy = sun[1] - y, an = dx / Math.max(dy, .2), ray = Math.pow(fbm(an * 5 + 3, .3, 1, 4), 2.2) * 3.2 * Math.exp(-dy * .30) * ss(-.4, .8, dy), g = Math.exp(-Math.hypot(dx * .55, dy) * .52), a = fbm(x * .8, y * .8, 4, 4); return [.004 + .05 * g + .05 * ray, .030 + .20 * g + .13 * ray + .02 * a, .050 + .24 * g + .14 * ray + .03 * a] };
    const key = norm([-.25, .85, .45]), stone = (m, p) => { const g = fbm(p[0] * 6, p[1] * 6, p[2] * 6, 4), al = ss(.45, .65, fbm(p[0] * 2 + 9, p[1] * 2, p[2] * 2, 4)), d = Math.max(dot(m, key), 0), ca = Math.pow(ridge(p[0] * 2.4, p[2] * 2.4 + p[1], 3, 3), 3) * d, k = (.35 + g) * (d * .42 + .035) + ca * .30; return [k * mix(.62, .30, al), k * mix(.86, .86, al), k * mix(.84, .60, al)] };
    const col = (pos, len, R, ax, az, N) => { for (let i = 0; i < N; i++) { const cap = rnd() < .12, a = rnd() * 6.283, fl = 1 - .055 * Math.pow(Math.abs(Math.sin(a * 8)), .7), brk = len * (1 - .10 * fbm(Math.cos(a) * 2 + 4, Math.sin(a) * 2, len, 3)), y = cap ? brk : rnd() * brk, r = cap ? Math.sqrt(rnd()) * R * fl : R * fl * (y < .10 ? 1.22 : 1), p = [Math.cos(a) * r, y, Math.sin(a) * r], m = cap ? [0, 1, 0] : norm([Math.cos(a), 0, Math.sin(a)].map((v, j) => v + (j === 1 ? 0 : .55 * Math.cos(a * 16) * (j ? Math.cos(a) : -Math.sin(a))))), q = rot(p, ax, 0, az); add(q.map((v, k) => v + pos[k]), stone(rot(m, ax, 0, az), q.map((v, k) => v + pos[k])), 1.1, 1) } };
    const block = (pos, sx, sy, sz, ay, az, N) => { for (let i = 0; i < N; i++) { const f = Math.floor(rnd() * 3), s = rnd() < .5 ? -1 : 1, p = [(rnd() * 2 - 1) * sx, (rnd() * 2 - 1) * sy, (rnd() * 2 - 1) * sz], m = [0, 0, 0]; p[f] = s * [sx, sy, sz][f]; m[f] = s; const q = rot(p, 0, ay, az), w = q.map((v, k) => v + pos[k]); add(w, stone(rot(m, 0, ay, az), w), 1.1, 1) } };
    const F = -1.15; (desk ? [[-1.9, 1.75, .17, -1.4], [-1.05, 2.35, .19, -2.4], [.15, 1.25, .17, -1.7], [1.2, 2.05, .19, -3], [2.6, 1.6, .18, -1.9], [3.6, 2.3, .2, -3.4]] : [[-1.0, 1.9, .18, -1.8], [.15, 2.5, .2, -2.8], [1.15, 1.3, .17, -1.6]]).forEach(([x, l, R, z], i) => col([x, F, z], l, R, .02 * i, (i % 2 ? -1 : 1) * .035, 95000));
    col([-.6, F + .16, -.35], 1.7, .17, .15, -1.52, 90000); col([1.7, F + .15, -.6], 1.5, .16, -.4, 1.46, 80000);
    for (let i = 0; i < 13; i++) block([(rnd() - .45) * 7, F + .05 + rnd() * .10, -3 + rnd() * 2.6], .16 + rnd() * .22, .12 + rnd() * .12, .15 + rnd() * .15, rnd() * 3, (rnd() - .5) * .6, 22000);
    screenPts(desk ? 420000 : 260000, xs => { const ys = .25 - rnd() * (LH * 1.05 - view.y) / view.s - .5, [x, , z] = ground(xs, ys, F), h = fbm(x * .8, z * .8, 1, 4), ca = Math.pow(ridge(x * 1.6 + h * 2, z * 1.6, 3, 3), 4), rp = .5 + .5 * Math.sin(z * 13 + h * 16 + x * 2), f = Math.exp(-Math.max(-z, 0) * .2); add([x, F + (h - .45) * .20, z], [(.022 + ca * .16 + rp * .014) * f, (.055 + ca * .30 + rp * .024) * f, (.058 + ca * .27 + rp * .024) * f], 1.1) });
    for (let j = 0; j < 130; j++) { const a = j * .19, r = .35 + h3(j, 1, 1) * .55, c = desk ? [-2.4, .95, -1] : [.5, 1.2, -1], x = c[0] + Math.cos(a) * r * 1.6, y = c[1] + Math.sin(a) * r * .6 + (h3(j, 2, 1) - .5) * .3, l = .05 + h3(j, 3, 1) * .035; for (let i = 0; i < 90; i++) { const t = rnd() * 2 - 1, w = t > .72 ? (t - .72) * .9 : Math.sqrt(Math.max(1 - (t / .74) ** 2, 0)) * .28, b = .25 + rnd() * .5; add([x + t * l, y + (rnd() * 2 - 1) * w * l, c[2]], [b * .5, b * .85, b * .9], .9) } }
    dust(desk ? 5200 : 2600, [.4, .85, .9]);
  },
  // 1969: a Terra vista da Lua
  moderna2() {
    hv(.40, .46, 240); bloom = .3; expo = 1.12; tilt = .09; gain = .75; solidEps = .1; floorY = -.25;
    const ea = desk ? [-1.0, 1.25, -2] : [-.1, 1.75, -2], L = norm([-.75, .45, .5]), F = -1.0;
    bg = (x, y) => { const r = Math.max(Math.hypot(x - ea[0] * .78, y - ea[1] * .78) - (desk ? .66 : .6), 0), g = .10 * Math.exp(-r * 5); return [.002 + g * .3, .003 + g * .6, .006 + g * 1.2] };
    stars(desk ? 2600 : 1200, .8);
    ball(ea, desk ? .86 : .78, 420000, m0 => { const m = rot(m0, .4, .8), la = fbm(m[0] * 1.7 + 4, m[1] * 1.7 + 2, m[2] * 1.7, 6), land = ss(.50, .53, la), w = fbm(m[0] * 2 + 8, m[1] * 4, m[2] * 2, 4), cl = ss(.50, .66, fbm(m[0] * 2.6 + w * 2.6, m[1] * 5 + w, m[2] * 2.6 + 6, 6)), d = Math.pow(Math.max(dot(m0, L) + .08, 0), .8), rim = Math.pow(1 - Math.max(m0[2], 0), 3) * Math.max(dot(m0, L) + .35, 0), ic = ss(.80, .88, Math.abs(m[1])), v = fbm(m[0] * 7, m[1] * 7, m[2] * 7, 3); let c = [mix(.018, .16 + v * .14, land), mix(.075, .15 + v * .06, land), mix(.24, .055, land)]; c = c.map(q => mix(q, .74, Math.max(cl, ic))); return [c[0] * d + rim * .10, c[1] * d + rim * .24, c[2] * d + rim * .55] });
    moonSoil(F, -.12, desk ? 760000 : 420000);
    // módulo lunar
    const B = new Body(), s0 = desk ? [1.55, -.42, -1.6] : [.95, -.40, -1.6]; B.e([0, .62, 0], [.27, .25, .25], .05, 2).e([-.03, .56, .20], [.13, .13, .10], .03, 3).e([.20, .62, 0], [.13, .17, .19], .05, 2).c([0, .84, 0], [0, .92, 0], .07, .05, .02, 3); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, b = (i + 1) / 8 * 6.283; for (const y of [.10, .22, .34]) B.c([Math.cos(a) * .32, y, Math.sin(a) * .32], [Math.cos(b) * .32, y, Math.sin(b) * .32], .075, .075, .03, 1.5) } for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .5, c = Math.cos(a), q = Math.sin(a); B.c([c * .33, .34, q * .33], [c * .70, -.40, q * .70], .022, .018, .01, 4).c([c * .33, .06, q * .33], [c * .60, -.20, q * .60], .014, .014, .01, 4).e([c * .71, -.42, q * .71], [.09, .02, .09], .01, 4) } B.c([0, .02, 0], [0, -.14, 0], .07, .13, .02, 2).c([-.13, .84, 0], [-.17, 1.06, 0], .007, .007, .01, 6);
    at(B, 190000, s0, .92, .35, (m, p) => { const d = Math.max(dot(m, norm([-.8, .4, .45])), 0), f = .55 + .9 * noise(p[0] * 28, p[1] * 28, p[2] * 28); return p[1] < .42 ? [f * (d * .74 + .02), f * (d * .47 + .013), f * (d * .15 + .008)] : [f * (d * .50 + .015), f * (d * .52 + .017), f * (d * .55 + .022)] });
  }
});

/* ---------- outros marcos de cada ato, trocados pelas setas ---------- */
const cam = (dx, dy, ds, mx, my, ms, o = {}) => { view.x = LW * (desk ? dx : mx); view.y = LH * (desk ? dy : my); view.s = desk ? ds : ms; ({ bloom = bloom, expo = expo, solidEps = solidEps, tilt = tilt, floorY = floorY, gain = gain } = o) };
const haze = (base, tint, glow, gx, gy, gk, sx = .8, sy = .8) => (x, y) => { const a = fbm(x * sx + 4, y * sy + 2, 1, 5), v = ss(.35, .75, a), g = Math.exp(-Math.hypot(x - gx, y - gy) * gk) * (.5 + a); return [0, 1, 2].map(k => base[k] + tint[k] * v + glow[k] * g) };
// peças simples amostradas na superfície; TF posiciona a figura inteira
let TF = [0, 0, 0, [0, 0, 0]], blowF = null;
const place = (p, c, m, s = 1.1) => { const q = rot(p, TF[0], TF[1], TF[2]).map((v, k) => v + TF[3][k]); if (blowF) { const b = blowF(p); if (rnd() < b[0]) { const t = Math.pow(rnd(), 2.2) * b[1], w = wind(q.map(v => v * 1.6 + t), 2); add([q[0] + t * (.8 + w[0] * .16), q[1] + t * (.35 + w[1] * .16), q[2] + w[2] * .12 * t], c.map(v => v * 1.6 * Math.exp(-t)), 1 + rnd() * .5); return } } add(q, c, s, 1) };
const dens = area => Math.min(420000, Math.round(area * 1.15 * (view.s * K) ** 2) + 60);
const put = (N, gen, sh) => { for (let i = 0; i < N; i++) { const [p, m] = gen(); const w = rot(m, TF[0], TF[1], TF[2]); if (w[2] < -.45) continue; place(p, sh(w, p, m)) } };
const pell = (c, r, sh, R = [0, 0, 0]) => put(dens(4.2 * (r[0] * r[1] + r[1] * r[2] + r[0] * r[2])), () => { const d = norm([gauss(), gauss(), gauss()]); return [rot(d.map((v, k) => v * r[k]), ...R).map((v, k) => v + c[k]), rot(norm(d.map((v, k) => v / r[k])), ...R)] }, sh);
const pbox = (c, h, sh, R = [0, 0, 0]) => { const A3 = [h[1] * h[2], h[0] * h[2], h[0] * h[1]], T = A3[0] + A3[1] + A3[2]; put(dens(8 * T), () => { const u = rnd() * T, f = u < A3[0] ? 0 : u < A3[0] + A3[1] ? 1 : 2, s = rnd() < .5 ? -1 : 1, p = h.map(v => (rnd() * 2 - 1) * v), m = [0, 0, 0]; p[f] = s * h[f]; m[f] = s; return [rot(p, ...R).map((v, k) => v + c[k]), rot(m, ...R)] }, sh) };
const ptube = (a, b, r1, r2, sh, cap = true) => { const d = b.map((v, k) => v - a[k]), L = Math.hypot(...d), u = d.map(v => v / L), e1 = norm(Math.abs(u[1]) < .9 ? [u[2], 0, -u[0]] : [1, 0, 0]), e1b = norm(e1.map((v, k) => v - u[k] * dot(e1, u))), e2 = [u[1] * e1b[2] - u[2] * e1b[1], u[2] * e1b[0] - u[0] * e1b[2], u[0] * e1b[1] - u[1] * e1b[0]], side = 3.14 * (r1 + r2) * L, cp = cap ? 3.14 * (r1 * r1 + r2 * r2) : 0; put(dens(side + cp), () => { const t = rnd() * (side + cp), q = rnd() * 6.283, c = Math.cos(q), s = Math.sin(q), o = e1b.map((v, k) => v * c + e2[k] * s); if (t < side) { const v = rnd(), r = mix(r1, r2, v); return [a.map((w, k) => w + d[k] * v + o[k] * r), o] } const e = rnd() < r1 * r1 / (r1 * r1 + r2 * r2) ? 0 : 1, r = Math.sqrt(rnd()) * (e ? r2 : r1); return [(e ? b : a).map((w, k) => w + o[k] * r), u.map(v => e ? v : -v)] }, sh) };
const lineP = (pts, w, N, col) => { for (let i = 0; i < N; i++) { const t = rnd() * (pts.length - 1), j = Math.min(Math.floor(t), pts.length - 2), f = t - j; add(pts[j].map((v, k) => mix(v, pts[j + 1][k], f) + gauss() * w), col(t / (pts.length - 1)), .95) } };
const lamb = (key, amb, rimc, kd = .6) => (m, al) => { const d = Math.max(dot(m, key), 0) * kd, e = Math.pow(1 - Math.abs(m[2]), 2.4); return al.map((v, k) => v * (d + amb) + e * rimc[k]) };
const ferns = (count, gy, col, skip) => { for (let j = 0; j < count; j++) { const x0 = (rnd() - .5) * 11, z0 = -3.4 + rnd() * 2.6, sz = .28 + rnd() * .5; if (skip && skip(x0, z0)) continue; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + rnd(), l = sz * (.7 + rnd() * .5); for (let i = 0; i < 520; i++) { const t = Math.pow(rnd(), .7), side = (rnd() < .5 ? -1 : 1) * rnd() * .15 * Math.sin(Math.PI * Math.min(t * 1.05, 1)) * (Math.floor(t * 22) % 2 ? 1 : .35) * sz * 1.7, r = l * t, b = .06 + .22 * t * rnd(); add([x0 + Math.cos(a) * r - Math.sin(a) * side, gy + l * 1.25 * (t * 1.35 - t * t), z0 + Math.sin(a) * r * .7 + Math.cos(a) * side], col.map(c => c * b), 1) } } } };
const floorPts = (N, top, h, cb) => screenPts(N, xs => { const ys = top - rnd() * (LH * 1.05 - view.y) / view.s, [x, , z] = ground(xs, ys, h); if (z > -14 && z < 6.4) cb(x, z, xs) });
const terraViva = (L, m) => {
      const [x, y, z] = rot(m, .35, .5, .2), w = fbm(x * 1.7 + 4, y * 1.7 + 1, z * 1.7 + 6, 4), H = fbm(x * 1.45 + w * .9 + 12, y * 1.45 + w * .9 + 5, z * 1.45 + 3, 6), land = ss(.545, .56, H), hi = ss(.56, .70, H), e = .02, dx = fbm((x + e) * 5 + 2, y * 5, z * 5, 4) - fbm(x * 5 + 2, y * 5, z * 5, 4);
      const n0 = dot(m, L), d = Math.max(n0 - land * dx * 3.2, 0), coast = ss(.47, .55, H), t = fbm(x * 9, y * 9 + 4, z * 9, 4), moss = ss(.46, .60, fbm(x * 2.6 + 30, y * 2.6, z * 2.6, 4)) * (1 - hi);
      const sea = [mix(.010, .035, coast ** 3), mix(.075, .25, coast ** 3), mix(.21, .34, coast ** 3)], soil = [mix(.30, .52, hi) * (.55 + t * .9), mix(.215, .43, hi) * (.55 + t * .9), mix(.125, .33, hi) * (.55 + t * .9)].map((v, k) => mix(v, [.115, .165, .060][k] * (.6 + t), moss * .7));
      const u = fbm(x * 2.2 + 8, y * 4.4 + 2, z * 2.2, 4), cl = clamp(ss(.50, .70, fbm(x * 2.6 + u * 2.2 + 20, y * 5.6 + u * 1.4, z * 2.6 + 9, 6)) + ss(.80, .97, Math.abs(y) + .12 * t) * .8, 0, 1), sp = Math.pow(Math.max(dot(m, norm([L[0], L[1], L[2] + 1])), 0), 240) * (1 - land) * (1 - cl), rim = Math.pow(1 - Math.max(m[2], 0), 3.2) * (.08 + ss(-.25, .6, n0));
      return [0, 1, 2].map(k => (mix(mix(sea[k], soil[k], land), [.92, .95, 1][k], cl * .92)) * (d * 1.02 + [.010, .014, .024][k]) + sp * [.55, .50, .40][k] + rim * [.05, .20, .46][k]) };

/* ---------- planetas: um corpo de raio 1 no centro da tela ---------- */
const faixas = (l, F) => { let i = 0; while (i < F.length - 2 && l < F[i + 1][0]) i++; const [a, c] = F[i], [b, d] = F[i + 1], t = sm(clamp((a - l) / (a - b), 0, 1)); return c.map((v, k) => mix(v, d[k], t)) };
const relevo = (m, f, k, o = 5) => { const e = .012, g = (x, y, z) => fbm(x * f + 20, y * f + 9, z * f + 4, o), h = g(...m); return norm([m[0] - (g(m[0] + e, m[1], m[2]) - h) / e * k, m[1] - (g(m[0], m[1] + e, m[2]) - h) / e * k, m[2] - (g(m[0], m[1], m[2] + e) - h) / e * k]) };
const crateras = (q, r0, r1) => { const C = Array.from({ length: q }, () => [norm([gauss(), gauss(), gauss()]), r0 + r1 * Math.pow(rnd(), 4)]); return m => { let g = [0, 0, 0], sh = 0; for (const [c, r] of C) { const d = dot(m, c); if (d < .7) continue; const u = Math.acos(Math.min(d, 1)) / r; if (u > 1.35) continue; const s = u < 1 ? -u * 1.1 : (1.35 - u) * 2.4; g = g.map((v, k) => v + (m[k] - c[k] * d) / (r * Math.max(u, .1)) * s * .5); sh += u < 1 ? .08 : -.12 } return [g, sh] } };
// `cor(m)` devolve [cor da superfície, normal]; `ar` é a cor da atmosfera
const planeta = (tinta, ar, cor, { r = 1, extra, luz = [-.72, .50, .54] } = {}) => {
  cam(.5, .42, 236 * r, .5, .325, 130 * r, { bloom: .30, expo: 1.12, solidEps: .1, gain: .5 });
  const L = norm(luz);
  bg = (x, y) => {
    const a = fbm(x * r * .8 + 6, y * r * .8 + 3, 2, 5), v = ss(.36, .75, a), q = Math.hypot(x, y), day = .2 + .8 * ss(-.9, .9, (x * L[0] + y * L[1]) / Math.max(q, .01)), h = Math.exp(-Math.max(q - 1, 0) * 6.5) * day * (PLATE ? ss(.88, 1, q) : 1), s = Math.exp(-Math.hypot(x * r + (desk ? 3.0 : 1.5), y * r - 1.8) * .85) * (.4 + a) * .5;
    let d = 0; if (PLATE && q < 1) { const w = fbm(x * 1.5 + 3, y * 1.5, 9, 4), m = ridge(x * 1.7 + w * 2 + 7, y * 1.7 - w * 1.5 + 4, q, 5); d = (.05 + .42 * m ** 3) * (1.2 - .7 * q) * ss(1, .9, q) } // miolo visto quando os grãos se abrem
    return [0, 1, 2].map(k => [.003, .004, .010][k] + v * tinta[k] * .05 + s * mix([.20, .16, .11][k], tinta[k] * .2, .5) + h * ar[k] * .34 + d * tinta[k]) };
  stars(desk ? 3200 : 1500, .8); FIG = true;
  ball([0, 0, 0], 1, dens(12 * r * r), m => { const [c, nn = m] = cor(m, L), d = Math.max(dot(nn, L), 0) * ss(-.14, .2, dot(m, L)), rim = Math.pow(1 - Math.max(m[2], 0), 3) * (.05 + ss(-.25, .6, dot(m, L))); return c.map((v, k) => v * (d * .80 + .012) + rim * ar[k] * .42) });
  for (let i = 0; i < 70000; i++) { const a = rnd() * 6.283, t = Math.pow(rnd(), 2.4) * .14, c = Math.cos(a), s = Math.sin(a), b = .42 * Math.exp(-t * 22) * (.08 + ss(-.5, .8, c * L[0] + s * L[1])); add([c * (1 + t), s * (1 + t), gauss() * .03], ar.map(v => v * b), 1) }
  extra?.(L);
};
const aneis = (N, r0, r1, giro, brilho) => { GRP = 1; for (let i = 0; i < N; i++) { const r = Math.sqrt(mix(r0 * r0, r1 * r1, rnd())), q = rnd() * 6.283, p = rot([Math.cos(q) * r, gauss() * .002, Math.sin(q) * r], ...giro); add(p, brilho(r), .85) } GRP = 0 };
const lavaBall = (c, R, off, heat, L) => ball(c, R, dens(9 * R * R), m => { const w = fbm(m[0] * 2 + off, m[1] * 2 + 8, m[2] * 2, 3), cr = ridge(m[0] * 1.9 + w + off, m[1] * 1.9 + w + 30, m[2] * 1.9 + 30, 5), h = fbm(m[0] * 4 + off, m[1] * 4, m[2] * 4, 5), hx = fbm(m[0] * 4 + .03 + off, m[1] * 4 + .02, m[2] * 4, 5) - h, H = heat(m.map((v, k) => c[k] + v * R)), M = clamp(ss(.60, .84, cr) * (.35 + .65 * h) + H * (.55 + h), 0, 1.25), d = clamp(dot(m, L) - hx * 9, 0, 1), k = .05 + .5 * h * h, r = Math.pow(1 - Math.max(m[2], 0), 3); return [mix(k * d + r * .12 + .006, .62 + M * M * .7, Math.min(M, 1)), mix(k * d * .86 + r * .03, .09 + Math.pow(M, 3) * .55, Math.min(M, 1)), mix(k * d * .74 + r * .01, .012 + Math.pow(M, 5) * .28, Math.min(M, 1))] });
Object.assign(scenes, {
  'cosmos-estrelas'() {
    cam(.63, .43, 262, .5, .335, 122, { bloom: .5, expo: 1.08, gain: .55 });
    bg = haze([.003, .005, .017], [.03, .028, .11], [.05, .10, .30], 0, 0, .9); stars(desk ? 5200 : 2300, 1); FIG = true;
    ball([0, 0, 0], .56, dens(4), m => { const g = ridge(m[0] * 5 + 3, m[1] * 5, m[2] * 5, 5), v = (.25 + 1.5 * g * g) * (.45 + .75 * Math.max(m[2], 0)); return [v * .50, v * .82, v * 1.5] });
    for (let i = 0; i < 420000; i++) { const d = norm([gauss(), gauss(), gauss()]), f = Math.pow(ridge(d[0] * 2.6 + 7, d[1] * 2.6 + 2, d[2] * 2.6, 4), 2.5), t = Math.pow(rnd(), 1.7), r = .57 + t * (.25 + 1.5 * f), w = wind(d.map(v => v * 2 + r), 1), b = .55 * f * Math.exp(-t * 2.2); add([d[0] * r + w[0] * .05 * r, d[1] * r + w[1] * .05 * r, d[2] * r], [b * .42, b * .78, b * 1.6], 1) }
    GRP = 1; for (let i = 0; i < 420000; i++) { const d = norm([gauss(), gauss() * .8, gauss()]), n0 = fbm(d[0] * 2 + 5, d[1] * 2, d[2] * 2, 5), k = Math.pow(ridge(d[0] * 3 + n0 * 2, d[1] * 3 + 4, d[2] * 3, 4), 3), r = 1.36 * (.72 + .62 * n0) + gauss() * .025, b = .34 * k, w = ss(.35, .65, n0); add([d[0] * r * 1.12, d[1] * r, d[2] * r], [b * mix(.35, 1.4, w), b * mix(.55, .38, w), b * mix(1.4, .95, w)], 1) }
  },
  'cosmos-solar'() {
    cam(.605, .43, 190, .5, .335, 66, { bloom: .42, expo: 1.1, gain: .7 });
    bg = haze([.003, .004, .013], [.020, .018, .07], [.20, .10, .035], 0, 0, 1.3); stars(desk ? 4200 : 1900, .85); FIG = true;
    const P = (r, a, h = 0) => rot([Math.cos(a) * r, h, Math.sin(a) * r], .46, 0, -.17), OR = [.60, .80, 1.02, 1.24, 1.72, 2.12, 2.46, 2.74];
    LUGARES.push({ p: [0, 0, 0], r: .36 });
    ball([0, 0, 0], .36, dens(CLOUD ? 1.2 : 1.8), m => { const g = ridge(m[0] * 5 + 3, m[1] * 5 + 1, m[2] * 5, 5), v = (.35 + 1.4 * g * g) * (.5 + .7 * Math.max(m[2], 0)); return [v * 1.5, v * .74, v * .20] });
    for (let i = 0; i < 90000; i++) { const d = norm([gauss(), gauss(), gauss()]), f = Math.pow(ridge(d[0] * 3, d[1] * 3 + 5, d[2] * 3, 3), 3), t = Math.pow(rnd(), 1.6), r = .365 + t * .5 * f, b = .7 * f * Math.exp(-t * 2.5); add(d.map(v => v * r), [b * 1.5, b * .6, b * .13], 1) }
    GRP = 1; OR.forEach(r => { for (let i = 0; i < (desk ? 5200 : 2300) * r; i++) { const a = rnd() * 6.283, b = (desk ? .07 : .06) + .13 * rnd(); add(P(r + gauss() * .0025, a), [b * .9, b * .9, b], .9) } });
    for (let i = 0; i < 26000; i++) { const b = .5 * Math.pow(rnd(), 3); add(P(1.46 + gauss() * .045, rnd() * 6.283, gauss() * .012), [b, b * .85, b * .7], 1) }
    const PL = [[.05, 2.5, (m, n0) => [.5, .44, .38]], [.075, 4.3, (m, n0) => [.85, .66, .38]], [.08, .55, (m, n0) => n0 > .52 ? [.22, .34, .14] : fbm(m[0] * 3, m[1] * 7, m[2] * 3, 4) > .52 ? [.85, .88, .9] : [.06, .20, .55]], [.06, 3.4, (m, n0) => [.80, .32, .14]], [.205, 1.95, (m, n0) => { const b = .5 + .5 * Math.sin(m[1] * 17 + n0 * 3); return [mix(.50, .92, b), mix(.32, .76, b), mix(.20, .55, b)] }], [.165, 5.75, (m, n0) => { const b = .5 + .5 * Math.sin(m[1] * 13); return [mix(.68, .88, b), mix(.54, .74, b), mix(.32, .48, b)] }], [.11, 3.75, () => [.42, .74, .80]], [.105, .15, () => [.16, .30, .85]]];
    PL.forEach(([R0, a, al], i) => { const R = R0 * (desk ? 1.15 : 1.5), c = P(OR[i], a); LUGARES.push({ p: c.map(v => +v.toFixed(4)), r: +R.toFixed(4) }); const L = norm(c.map(v => -v)); ball(c, R, dens((CLOUD ? 20 : 14) * R * R), m0 => { const m = rot(m0, 0, .5, .3), d = Math.max(dot(m0, L) + .18, 0) * .95 + .10 + .16 * Math.max(m0[2], 0); return al(m, fbm(m[0] * 3 + i, m[1] * 3, m[2] * 3, 4)).map(v => v * d) }); if (i === 5) for (let k = 0; k < (desk ? 30000 : 9000); k++) { const r = mix(1.35, 2.25, rnd()), q = rnd() * 6.283, b = Math.abs(r - 1.95) < .05 ? .01 : .15 * (.4 + .6 * noise(r * 22, 1, 1)); add(rot([Math.cos(q) * R * r, 0, Math.sin(q) * R * r], .5, 0, .35).map((v, j) => v + c[j]), [b * .95, b * .78, b * .52], .9) } });
  },
  'planeta-sol'() {
    cam(.5, .42, 226, .5, .325, 122, { bloom: .42, expo: 1.08, solidEps: .1, gain: .5 });
    bg = (x, y) => { const a = fbm(x * .8 + 6, y * .8 + 3, 2, 5), v = ss(.36, .75, a), q = Math.hypot(x, y), h = Math.exp(-Math.max(q - 1, 0) * 2.6) * (PLATE ? ss(.80, 1, q) : 1); let d = 0;
      if (PLATE && q < 1) { const w = fbm(x * 1.5 + 3, y * 1.5, 9, 4), m = ridge(x * 2 + w * 2 + 7, y * 2 - w * 1.5 + 4, q, 5); d = (.18 + .9 * m ** 3) * ss(1, .9, q) }
      return [.004 + .020 * v + h * .40 + d * 1.1, .003 + .008 * v + h * .14 + d * .32, .006 + .008 * v + h * .025 + d * .05] };
    stars(desk ? 2600 : 1200, .6, [1, .92, .8]); FIG = true;
    const manchas = [[.32, .30, .93, .10], [.46, .24, .90, .055], [-.42, -.24, .90, .085], [-.52, -.29, .84, .05], [.10, -.46, .90, .06]].map(([x, y, z, r]) => [norm([x, y, z]), r]);
    ball([0, 0, 0], 1, dens(12), m => {
      const w = fbm(m[0] * 2.2 + 4, m[1] * 2.2 + 1, m[2] * 2.2 + 6, 4), g = ridge(m[0] * 5 + w * 2.4, m[1] * 5 + w * 2.4 + 8, m[2] * 5, 5), f = fbm(m[0] * 17, m[1] * 17, m[2] * 17, 3), ativa = ss(.50, .66, fbm(m[0] * 2.6 + 15, m[1] * 4 + 2, m[2] * 2.6, 4));
      let s = 0; for (const [c, r] of manchas) { const d = Math.acos(clamp(dot(m, c), -1, 1)) / r + (f - .45) * .8; s = Math.max(s, ss(1.25, .55, d)) }
      const borda = Math.pow(Math.max(m[2], 0), .45), t = (.30 + 1.05 * g * g + .32 * f + .55 * ativa * g) * (.52 + .55 * borda) * (1 - .86 * s); return [1.35 * t + .10, .60 * Math.pow(t, 1.45) + .018, .17 * Math.pow(t, 2.3) + .004] });
    for (let i = 0; i < 230000; i++) { const a = rnd() * 6.283, c = Math.cos(a), s = Math.sin(a), k = Math.pow(ridge(c * 2.3 + 5, s * 2.3 + 2, 1, 4), 2.2), t = -Math.log(1 - rnd() * .995) * (.05 + .22 * k), q = 1 + t, b = .50 * Math.exp(-t * 3.2) * (.30 + 1.2 * fbm(c * q * 5 + 3, s * q * 5, 4, 4)); add([c * q, s * q, gauss() * .10], [b * 1.4, b * .52, b * .10], 1) } // coroa
    for (let j = 0; j < 11; j++) { const a = rnd() * 6.283, l = .04 + rnd() ** 2 * .15, H = l * (.7 + rnd() * .9), z = gauss() * .12, f = .25 + rnd() * .5; for (let i = 0; i < (desk ? 4200 : 2100); i++) { const u = rnd(), th = a + (u - .5) * 2 * l, q = .985 + H * 4 * u * (1 - u) * (1 + .15 * Math.sin(u * 9 + j)), b = f * (.10 + .9 * rnd() ** 3) * (.35 + .65 * Math.abs(2 * u - 1)), e = .006 + .022 * (1 - Math.abs(2 * u - 1)); add([Math.cos(th) * q + gauss() * e, Math.sin(th) * q + gauss() * e, z + gauss() * .02], [b * 1.5, b * .42, b * .07], 1) } } // arcos de plasma
  },
  'planeta-mercurio'() {
    const K1 = crateras(620, .018, .17);
    planeta([.55, .48, .42], [.20, .18, .16], m => { const [g, sh] = K1(m), t = fbm(m[0] * 7, m[1] * 7, m[2] * 7, 5), w = ss(.42, .62, fbm(m[0] * 1.8 + 4, m[1] * 1.8, m[2] * 1.8, 4)), al = (.62 - .22 * w - sh * .5) * (.62 + .75 * t), n0 = relevo(m, 6, .05); return [[al * 1.0, al * .90, al * .80], norm(n0.map((v, k) => v + g[k]))] });
  },
  'planeta-venus'() {
    planeta([.95, .62, .26], [1.0, .74, .36], m => { const q = rot(m, .15, .4, .22), w = fbm(q[0] * 1.6 + 3, q[1] * 3 + 7, q[2] * 1.6, 5), u = fbm(q[0] * 2.1 + w * 2.4, (q[1] + Math.abs(q[0]) * .28) * 6.5 + w * 2.8, q[2] * 2.1, 6), t = ss(.30, .68, u); return [[mix(.62, 1.05, t), mix(.38, .84, t), mix(.14, .50, t)]] });
  },
  'planeta-terra'() { planeta([.06, .34, .62], [.24, .58, 1.1], (m, L) => { const d = Math.max(dot(m, L), 0) + .05; return [terraViva(L, m).map(v => v / d * .94)] }) },
  'planeta-lua'() {
    const em = ([lon, lat, r]) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return [[Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)], r * Math.PI / 180] };
    // face visível da Lua: mares nas posições reais (longitude, latitude e raio em graus) e crateras jovens com raios claros
    const MARES = [[-16, 34, 19], [18, 27, 11], [30, 9, 13], [40, 3, 8], [59, 17, 8], [51, -5, 9], [54, -13, 6], [35, -15, 6], [-16, -20, 11], [-39, -24, 7], [-24, -10, 9], [-57, 24, 14], [-55, 6, 15], [-45, -6, 11], [-31, 7, 9], [4, 14, 7], [-40, 55, 8], [-20, 58, 7], [0, 58, 7], [20, 56, 7]].map(em);
    const JOVENS = [[-11, -43, 34], [-20, 10, 15], [-38, 8, 9], [-47, 24, 8], [-68, -5, 9], [61, -9, 10]].map(em), K1 = crateras(desk ? 900 : 560, .014, .085);
    planeta([.46, .48, .54], [.10, .105, .12], m => {
      const w = 1.1 * fbm(m[0] * 3.4 + 3, m[1] * 3.4 + 7, m[2] * 3.4, 4) + .9 * fbm(m[0] * 13, m[1] * 13 + 5, m[2] * 13, 4) - 1, t = fbm(m[0] * 9, m[1] * 9, m[2] * 9, 5);
      let lava = 0, raio = 0; for (const [c, r] of MARES) lava += Math.exp(-1.5 * (Math.acos(clamp(dot(m, c), -1, 1)) / r) ** 2);
      const mar = ss(.24, .48, lava + w);   // mares vizinhos se juntam, com a costa irregular
      for (const [c, r] of JOVENS) { const q = Math.acos(clamp(dot(m, c), -1, 1)) / r; if (q > 1.6) continue; const x = m.map((v, k) => v - c[k]), n = norm(x), f = ss(.50, .74, fbm(n[0] * 7 + r * 50, n[1] * 7, n[2] * 7, 3)); raio += Math.exp(-q * 2.4) * (.25 + 1.7 * f) + 1.2 * Math.exp(-((q * 14) ** 2)) }
      const [g, sh] = K1(m), k0 = 1 - .82 * mar, al = clamp((mix(.74, .20, mar) - sh * .42 * k0 + raio * .34) * (.66 + .68 * t), .05, 1.1), n0 = relevo(m, 7, .045 * k0);
      return [[al, al * .975, al * .94], norm(n0.map((v, k) => v + g[k] * k0))] }, { luz: [-.56, .40, .72] });   // luz mais de frente, para os mares aparecerem
  },
  'planeta-marte'() {
    const K1 = crateras(120, .02, .12);
    planeta([.95, .34, .12], [.85, .46, .28], m => {
      const q = rot(m, .2, .5, .3), [g, sh] = K1(m), w = fbm(q[0] * 1.5 + 4, q[1] * 1.5 + 1, q[2] * 1.5 + 6, 5), t = fbm(q[0] * 8, q[1] * 8, q[2] * 8, 5), esc = ss(.47, .60, fbm(q[0] * 1.5 + w * 1.6 + 11, q[1] * 2.1 + w + 5, q[2] * 1.5, 6));
      const lat = q[1], lon = Math.atan2(q[0], q[2]), cy = -.12 + .05 * Math.sin(lon * 4) + (fbm(lon * 6 + 3, 2, 1, 4) - .47) * .16, can = Math.exp(-Math.pow((lat - cy) / (.018 + .022 * fbm(lon * 9, 5, 1, 3)), 2)) * ss(-1.05, -.75, lon) * ss(.62, .25, lon), polo = ss(.84, .90, Math.abs(lat) + (t - .47) * .10);
      const c = [mix(.86, .36, esc), mix(.38, .17, esc), mix(.18, .10, esc)].map(v => v * (.55 + .95 * t) * (1 - can * .72) * (1 - sh * .6)), n0 = relevo(m, 4.5, .06); return [c.map((v, k) => mix(v, [.95, .92, .88][k], polo)), norm(n0.map((v, k) => v + g[k] * .7))] });
  },
  'planeta-jupiter'() {
    const F = [[1.01, [.42, .34, .30]], [.72, [.58, .48, .41]], [.56, [.80, .70, .58]], [.44, [.55, .36, .25]], [.34, [.92, .84, .72]], [.24, [.58, .32, .19]], [.09, [.66, .40, .25]], [.03, [.96, .90, .79]], [-.09, [.95, .87, .74]], [-.15, [.52, .27, .16]], [-.29, [.62, .38, .25]], [-.36, [.90, .82, .70]], [-.50, [.62, .47, .37]], [-.62, [.78, .68, .57]], [-.78, [.50, .41, .36]], [-1.01, [.38, .32, .30]]];
    planeta([.85, .55, .32], [.75, .55, .38], m => {
      const q = rot(m, .06, .5, .10), lon = Math.atan2(q[0], q[2]), l = q[1], a = (lon - .62) / .27, b = (l + .33) / .115, R = Math.hypot(a, b), v = Math.exp(-R * R * .55);
      const w = fbm(q[0] * 3.2 + 5, l * 9, q[2] * 3.2, 5) - .47, u = fbm(q[0] * 6 + w * 4 + 2, l * 26 + w * 6, q[2] * 6, 5) - .47, borda = Math.sin(lon * 17 + Math.sin(l * 30) * 1.6) * .009;
      let c = faixas(clamp(l + w * .085 + u * .035 + borda + v * b * .05, -1, 1), F).map(x => x * (1 + u * .9));
      const an = Math.atan2(b, a), fio = .5 + .5 * Math.sin(R * 11 - an * 2 + w * 5), mancha = ss(1.05, .82, R), halo = ss(1.55, 1.15, R) * (1 - mancha);
      c = c.map((x, k) => mix(mix(x, [.96, .88, .76][k], halo * .75), [mix(.66, .86, fio), mix(.23, .36, fio), mix(.12, .19, fio)][k], mancha)); return [c] });
  },
  'planeta-saturno'() {
    const G = [.42, 0, -.26], F = [[1.01, [.46, .42, .34]], [.80, [.62, .54, .40]], [.60, [.76, .65, .46]], [.42, [.66, .52, .34]], [.25, [.86, .74, .53]], [.05, [.94, .84, .62]], [-.12, [.80, .65, .43]], [-.30, [.88, .75, .53]], [-.55, [.66, .53, .36]], [-1.01, [.46, .39, .30]]], ax = rot([0, 1, 0], ...G);
    planeta([.85, .66, .38], [.62, .50, .32], (m, L) => {
      const l = dot(m, ax), w = fbm(m[0] * 3 + 5, m[1] * 3, m[2] * 3, 4) - .47, h = dot(L, ax), s = -l / h, p = m.map((v, k) => v + L[k] * s), rr = Math.hypot(...p), som = s > 0 && rr > 1.24 && rr < 2.27 && Math.abs(rr - 1.99) > .04 ? .42 : 1; // sombra dos anéis
      return [faixas(clamp(l + w * .03, -1, 1), F).map(v => Math.pow(v, 1.5) * 1.15 * (1 + .10 * Math.sin(l * 46)) * som)] },
      { r: .66, extra: () => aneis(desk ? 420000 : 200000, 1.24, 2.27, G, r => { const f = .45 + .9 * noise(r * 38, 1, 1) * noise(r * 11, 4, 1), z = r < 1.52 ? .22 : r < 1.95 ? 1 : r < 2.03 ? .03 : .62 * (Math.abs(r - 2.21) < .01 ? .1 : 1), b = .30 * f * z; return [b * 1.0, b * .84, b * .60] }) });
  },
  'planeta-urano'() {
    planeta([.30, .78, .85], [.42, .90, 1.0], m => { const l = dot(m, rot([0, 1, 0], .30, 0, 1.32)), w = fbm(m[0] * 2, m[1] * 2, m[2] * 2, 4) - .47, k = ss(.25, 1, l + w * .1), f = 1 + .05 * Math.sin(l * 13 + w * 3) + w * .10; return [[mix(.34, .66, k) * f, mix(.72, .92, k) * f, mix(.80, .93, k) * f]] },
      { r: .84, extra: () => aneis(desk ? 70000 : 34000, 1.62, 2.0, [.30, 0, 1.32], r => { const l = [1.64, 1.70, 1.76, 1.83, 1.98].reduce((s, a, i) => s + Math.exp(-Math.pow((r - a) / (i === 4 ? .011 : .005), 2)), 0), b = .34 * l; return [b * .75, b * .9, b] }) });
  },
  'planeta-netuno'() {
    planeta([.10, .26, .95], [.22, .46, 1.25], m => {
      const q = rot(m, .2, .3, .42), l = q[1], lon = Math.atan2(q[0], q[2]), w = fbm(q[0] * 2 + 3, l * 6, q[2] * 2, 5) - .47, R = Math.hypot((lon + .25) / .30, (l + .30) / .12), e = ss(1.15, .7, R), nu = ss(.60, .74, fbm(q[0] * 2.4 + 9, l * 22 + w * 5, q[2] * 2.4, 5)) * ss(.75, .3, Math.abs(l)) + Math.exp(-Math.pow((R - 1.22) / .10, 2)) * ss(-.30, -.42, l) * .8, f = 1 + .16 * Math.sin(l * 12 + w * 5) + w * .7;
      return [[.075, .235, .78].map((v, k) => mix(v * f * (1 - e * .62), [.80, .90, 1][k], clamp(nu, 0, 1) * .75))] });
  },
  'terra-lua'() {
    cam(.655, .475, 250, .5, .35, 114, { bloom: .30, expo: 1.12, solidEps: .1, gain: .5 });
    const R = 1.0, L = norm([-.72, .52, .52]), moon = [1.24, .98, .30], RM = .27;
    bg = (x, y) => {
      const a = fbm(x * .8 + 6, y * .8 + 3, 2, 5), v = ss(.36, .75, a), q = Math.hypot(x, y) / R, day = .25 + .75 * ss(-.9, .9, (x * L[0] + y * L[1]) / Math.max(q, .01)), h = Math.exp(-Math.max(q - 1, 0) * 6.5) * day * (PLATE ? ss(.88, 1.0, q) : 1), s = Math.exp(-Math.hypot(x + (desk ? 3.6 : 1.9), y - 2.2) * .8) * (.5 + a);
      if (PLATE && q < 1) { const w = fbm(x * 1.5 + 3, y * 1.5, 9, 4), m = ridge(x * 1.7 + w * 2 + 7, y * 1.7 - w * 1.5 + 4, q, 5), c = (.10 + .75 * m ** 3) * (1.2 - .7 * q) * ss(1, .9, q); return [.004 + c * .06 + h * .05, .02 + c * .34 + h * .16, .045 + c * .62 + h * .36] } // mar fundo sob os grãos
      return [.003 + .008 * v + h * .055 + .17 * s, .005 + .014 * v + h * .17 + .12 * s, .012 + .034 * v + h * .38 + .085 * s] };
    stars(desk ? 3200 : 1500, .8); FIG = true;
    ball([0, 0, 0], R, dens(12), m => terraViva(L, m));
    for (let i = 0; i < 90000; i++) { const a = rnd() * 6.283, t = Math.pow(rnd(), 2.4) * .16, c = Math.cos(a), s = Math.sin(a), b = .34 * Math.exp(-t * 22) * (.10 + ss(-.5, .8, c * L[0] + s * L[1])); add([c * (R + t), s * (R + t), gauss() * .03], [b * .28, b * .72, b * 1.5], 1) } // atmosfera
    const crater = Array.from({ length: 90 }, () => [norm([gauss(), gauss(), gauss()]), .05 + .26 * Math.pow(rnd(), 3)]);
    LUGARES.push({ p: moon, r: RM });
    ball(moon, RM, dens(3.4), m => { let g = [0, 0, 0], sh = 0; for (const [c, r] of crater) { const q = Math.acos(clamp(dot(m, c), -1, 1)) / r; if (q > 1.35) continue; const s = q < 1 ? -q * 1.1 : (1.35 - q) * 2.4; g = g.map((v, k) => v + (m[k] - c[k] * dot(m, c)) / (r * Math.max(q, .1)) * s * .55); sh += q < 1 ? .10 : -.12 }
      const n1 = norm(m.map((v, k) => v + g[k])), mar = ss(.50, .60, fbm(m[0] * 1.7 + 5, m[1] * 1.7 + 2, m[2] * 1.7, 4)), al = (.70 - .34 * mar - sh * .3) * (.72 + .5 * fbm(m[0] * 9, m[1] * 9, m[2] * 9, 4)), d = Math.max(dot(n1, L), 0) * ss(-.12, .22, dot(m, L)); return [al * (d * 1.0 + .012), al * (d * .96 + .015), al * (d * .90 + .024)] });
    // o que sobrou dos destroços ainda marca a órbita
    const rO = Math.hypot(...moon), e1 = moon.map(v => v / rO), t0 = norm([.62, -.30, -1]), k0 = dot(t0, e1), e2 = norm(t0.map((v, k) => v - e1[k] * k0));
    for (let i = 0; i < (desk ? 60000 : 26000); i++) { const a = gauss() * 1.25, r = rO * (1 + gauss() * .012 * (1 + Math.abs(a))), b = .30 * Math.exp(-Math.abs(a) * .9) * Math.pow(rnd(), 2.5), f = rnd() < .012; add([0, 1, 2].map(k => (e1[k] * Math.cos(a) + e2[k] * Math.sin(a)) * r + gauss() * .012), f ? [1.0, .8, .55] : [b * 1.0, b * .86, b * .74], f ? 1.4 : .9) }
  },
  'terra-vida'() {
    cam(.645, .44, 250, .47, .33, 112, { bloom: desk ? .34 : .26, expo: 1.15, gain: .75 });
    bg = (x, y) => { const a = fbm(x * .8 + 4, y * .8 + 2, 1, 5), g = Math.exp(-Math.hypot((x + .6) * .45, y + 2.2) * 1.05) * (.4 + a), t = Math.exp(-Math.hypot(x * .7, y - 1.8) * .6) * (.5 + a); return [.002 + .42 * g + .006 * t, .010 + .13 * g + .065 * t, .016 + .04 * g + .085 * t] };
    const germ = (c, s, yaw, dim, N) => {
      const T = p => rot(p, .25, yaw, .32).map((v, k) => v * s + c[k]), l = .62, R = .36;
      for (let i = 0; i < N; i++) { const u = rnd() * 2.2 - 1.1, d = norm([gauss(), gauss(), gauss()]); let p, m; if (Math.abs(u) < l) { const h = norm([0, d[1], d[2]]); m = h; p = [u * 1.0, h[1] * R, h[2] * R] } else { const q = [Math.abs(d[0]) * Math.sign(u), d[1], d[2]]; m = q; p = [Math.sign(u) * l + q[0] * R, q[1] * R, q[2] * R] } const w = rot(m, .25, yaw, .32), lim = Math.pow(1 - Math.abs(w[2]), 1.7), tx = fbm(p[0] * 9, p[1] * 9, p[2] * 9, 3), lit = Math.max(dot(w, norm([-.4, -.7, .5])), 0), b = dim * (.05 + .55 * lim) * (.4 + tx * 1.2); add(T(p.map((v, k) => v + m[k] * (rnd() < .06 ? rnd() * .10 : 0))), [b * .35 + lit * .10 * dim, b * 1.05 + lit * .03 * dim, b * .92], 1) }
      for (let i = 0; i < N * .5; i++) { const t = rnd() * 6.283, p = [.42 * Math.sin(t * 5 + 1) * Math.cos(t * 2) + .10 * Math.sin(t * 23), .15 * Math.sin(t * 7) + .06 * Math.cos(t * 19), .15 * Math.cos(t * 6 + 2) + .06 * Math.sin(t * 17)], h = t * 260, b = dim * (.45 + .4 * rnd()), e = rnd() < .5 ? 0 : 3.14; add(T([p[0], p[1] + Math.sin(h + e) * .012, p[2] + Math.cos(h + e) * .012]), [b * 1.4, b * .72, b * .20], .95) }
      for (let i = 0; i < 900; i++) { const u = rnd() * 1.5 - .75, d = norm([0, gauss(), gauss()]), r = Math.sqrt(rnd()) * .29, b = dim * .6; for (let j = 0; j < 16; j++) add(T([u + gauss() * .005, d[1] * r + gauss() * .005, d[2] * r + gauss() * .005]), [b * .3, b * .8, b * .6], 1) }
      for (let k = 0; k < 5; k++) { const ph = k * 1.9, a = k / 5 * 6.283; for (let i = 0; i < N * .06; i++) { const t = rnd(), e = ss(0, .3, t), x = l + R * .8 + t * 1.7, b = dim * .55 * (1 - t * .75) * (.5 + rnd()); add(T([x, Math.cos(a) * .16 + Math.sin(t * 13 + ph) * .10 * e + t * (k - 2) * .13, Math.sin(a) * .16 * (1 - t) - t * .5 + Math.cos(t * 13 + ph) * .025 * e]), [b * .45, b * 1.0, b * .85], .95) } }
      for (let k = 0; k < 170; k++) { const u = rnd() * 1.24 - .62, h = norm([0, gauss(), gauss()]), q = .10 + rnd() * .13, o = gauss() * .05; for (let i = 0; i < N / 5200; i++) { const t = rnd(), b = dim * .32 * (1 - t); add(T([u + o * t, h[1] * (R + q * t), h[2] * (R + q * t)]), [b * .5, b, b * .9], .9) } }
    };
    germ([-1.0, 1.75, -3], .62, -.4, .35, 60000); germ([-2.6, .3, -3.5], .6, 1.0, .3, 50000); germ([.3, -1.7, -2.5], .55, .3, .35, 40000); FIG = true; germ([-.12, .02, 0], desk ? 1.32 : 1.15, .28, desk ? .8 : .34, 420000); FIG = false;
    for (let i = 0; i < 26000; i++) { const t = Math.pow(rnd(), 1.3), x = -.6 + gauss() * (.3 + t * 1.2), b = (desk ? .5 : .25) * Math.pow(1 - t, 2) * rnd(); add([x, -2 + t * 3.4, -1 + gauss() * .5], [b * 1.3, b * .5, b * .13], 1) }
    dust(desk ? 6500 : 3200, [.35, .85, .8]);
  },
  'vida-cambriana'() {
    cam(.645, .47, 262, .51, .345, 124, { bloom: .32, expo: 1.18, solidEps: .06, gain: .6 });
    bg = (x, y) => { const a = fbm(x * .8 + 4, y * .8 + 2, 1, 5), dy = 3 - y, an = (x + 1.2) / Math.max(dy, .3), ray = Math.pow(fbm(an * 6 + 3, .3, 1, 4), 2.3) * 2.6 * Math.exp(-dy * .38), g = Math.exp(-Math.hypot((x + 1.2) * .6, y - 2.6) * .62); return [.004 + .06 * g * a + .05 * ray, .012 + .17 * g * (.4 + a) + .10 * ray, .012 + .12 * g * (.4 + a) + .07 * ray] };
    floorPts(desk ? 260000 : 170000, -.35, -1.5, (x, z) => { const h = fbm(x * .9 + 3, z * .9, 1, 5), ca = Math.pow(ridge(x * 1.4 + h * 2, z * 1.4, 3, 3), 4); add([x, -1.5 + h * .3, z], [.012 + ca * .05 + h * h * .10, .03 + ca * .12 + h * h * .16, .022 + ca * .08 + h * h * .10], 1) });
    const wd = x => { if (x < -.5) return .84 * Math.sqrt(Math.max(1 - ((x + .5) / .68) ** 2, 0)); const u = (x + .5) / 1.68; return u > 1 ? 0 : .80 * (1 - .40 * u * u) * Math.pow(1 - u ** 7, .6) };
    const ht = (x, z) => { const w = wd(x); if (w < .01) return 0; const s = clamp(Math.abs(z) / w, 0, 1), q = Math.abs(z), th = ss(-.46, -.40, x) * ss(.80, .74, x), ph = (x - .20 * q * q - .05 * q) / .093, rb = Math.pow(Math.abs(Math.sin(ph * 3.1416)), .45), lob = Math.exp(-Math.pow(q / (.23 * (1 - .28 * ss(-.4, 1.1, x))), 4)), py = ss(.74, .82, x), cr = Math.exp(-Math.pow((x + .46) / .025, 2)); let h = .30 * Math.pow(1 - s * s, .55) + .13 * lob * ss(-1.02, -.9, x) * ss(1.1, .9, x) + .10 * Math.exp(-Math.pow((x + .78) / .24, 4) - Math.pow(q / .25, 4)); h -= th * (1 - rb) * .075; h -= py * .03 * (1 - Math.pow(Math.abs(Math.sin(Math.atan2(q, x - .55) * 9)), .5)); h -= cr * .05; h += .13 * Math.exp(-Math.pow(Math.hypot((x + .70) * .8, q - .44) / .095, 4)); h -= .03 * Math.exp(-Math.pow((s - .88) / .035, 2)) * (x < -.45 ? 1 : 0); return h };
    const key = norm([-.5, .75, .42]), lit = lamb(key, .035, [.05, .20, .14], .82), shell = (w, p) => { const t = fbm(p[0] * 9, p[1] * 9, p[2] * 9, 4), g = .45 + t; return lit(w, [g * .86, g * .60, g * .33]) };
    TF = [.86, .62, -.10, [0, 0, 0]]; FIG = true; blowF = p => [.02 + .55 * ss(.55, 1.2, p[0] + .3 * (fbm(p[0] * 4, p[2] * 4, 3, 3) - .5)), 1.3];
    put(dens(3.6), () => { let x, z; do { x = -1.18 + rnd() * 2.36; z = (rnd() * 2 - 1) * .85 } while (Math.abs(z) > wd(x)); const e = .006, h = ht(x, z); return [[x, h, z], norm([-(ht(x + e, z) - h) / e, 1, -(ht(x, z + e) - h) / e])] }, (w, p, m) => { const eye = Math.hypot((p[0] + .70) * .8, Math.abs(p[2]) - .44) < .085; return eye ? shell(w, p).map((v, k) => v * .35 + [.05, .22, .16][k] * Math.pow(Math.max(w[2], 0), 6)) : shell(w, p) });
    for (const s of [-1, 1]) { ptube([-.50, .02, s * .80], [-.05, .0, s * .90], .045, .028, shell, false); ptube([-.05, 0, s * .90], [.42, -.02, s * .86], .028, .006, shell, false); const an = Array.from({ length: 9 }, (_, i) => [-1.10 - i * .10, .05 + Math.sin(i * .5) * .10, s * (.18 + i * .055 + .10 * Math.sin(i * .6))]); for (let i = 0; i < 8; i++) ptube(an[i], an[i + 1], .017 - i * .0015, .0155 - i * .0015, shell, false); for (let i = 0; i < 10; i++) { const x = -.36 + i * .105, w = wd(x); ptube([x, .0, s * w * .9], [x + .05, .02, s * (w + .12)], .02, .015, shell, false); ptube([x + .05, .02, s * (w + .12)], [x + .10, -.10, s * (w + .19)], .015, .005, shell, false) } }
    blowF = null; FIG = false; dust(desk ? 6500 : 3000, [.45, .95, .7]);
  },
  'vida-agua'() {
    cam(.655, .47, 235, .50, .36, 103, { bloom: .3, expo: 1.2, solidEps: .08, tilt: .15, floorY: -.2, gain: .6 });
    bg = (x, y) => { const a = fbm(x * .6 + 1, y * 1.3 + 6, 3, 5), g = Math.exp(-Math.abs(y + .1) * 1.15), s = Math.exp(-Math.hypot((x + 1.9) * .7, y - .7) * .9); return [.004 + .03 * g * a + .34 * s * (.4 + a), .012 + .10 * g * a + .22 * s * (.4 + a), .010 + .075 * g * a + .10 * s * (.4 + a)] };
    stars(400, .3, [.8, 1, .9]); const F = -.52, shore = (x, z) => x * .9 - z * .35 + (fbm(x * 1.1 + 4, z * 1.1, 2, 4) - .47) * 2.2 - .25;
    floorPts(desk ? 520000 : 330000, .55, F, (x, z, xs) => { const s = shore(x, z); if (s < 0) { const h = fbm(x * 2.2 + 5, z * 2.2, 1, 5), hx = fbm((x + .03) * 2.2 + 5, z * 2.2, 1, 5) - h, k0 = clamp(.24 - hx * 12, .02, .8) * (.25 + h * .6), wet = Math.exp(s * 5) * .22, k = k0 * (desk ? 1 : 1 - .86 * ss(.2, 2.6, z)); add([x, F + (h - .45) * .20 * ss(0, -.5, s), z], [k * .22 + wet * .30, k * .24 + wet * .34, k * .15 + wet * .22], 1.05) } else { const wv = Math.sin(x * 3 + z * 5 + fbm(x * 1.2, z * 1.2, 1, 3) * 7) * .5 + .5, cr = Math.pow(wv, 7) * (.3 + fbm(x * 8, z * 8, 2, 3)), sun = Math.exp(-Math.pow((xs + .4) * .8, 2)), fo = Math.exp(-s * 16) * .32 * fbm(x * 9, z * 9, 4, 3); add([x, F + wv * .012, z], [.006 + cr * (.10 + sun * .4) + fo, .022 + cr * (.20 + sun * .32) + fo, .020 + cr * (.16 + sun * .16) + fo * .85], 1) } });
    ferns(desk ? 40 : 26, F, [.55, 1.1, .6], (x, z) => shore(x, z) > -.1 || Math.abs(x + .3) < 1.2 && z > -1.4);
    const B = new Body(); B.e([-1.10, .03, 0], [.40, .135, .27], .12, 1.4).e([-1.42, -.015, 0], [.24, .085, .19], .10, 1.8).c([-.98, -.07, 0], [-1.52, -.075, 0], .10, .06, .06, 1.5); B.chain([[-.80, .0, 0], [-.25, .04, 0], [.45, .02, 0], [1.05, -.06, .05], [1.60, -.12, .20], [2.10, -.10, .40]], [.235, .30, .265, .17, .09, .03], .16, 1.1); B.e([1.62, -.02, .20], [.46, .20, .035], .06, 1.4).e([.72, .24, 0], [.22, .13, .03], .06, 1.5);
    for (const s of [-1, 1]) { B.e([-1.06, .16, s * .105], [.075, .062, .055], .03, 5).x([-1.10, .185, s * .15], [.03, .025, .02]).x([-1.60, .03, s * .07], [.02, .02, .02]); B.c([-.62, -.10, s * .22], [-.70, -.27, s * .46], .12, .085, .08, 1.5).c([-.70, -.27, s * .46], [-.88, -.44, s * .60], .08, .055, .04, 2); for (let i = 0; i < 6; i++) B.c([-.86, -.43, s * .59], [-1.12 + i * .075, -.505, s * (.70 + Math.sin(i * .6) * .09)], .032, .010, .03, 3); B.c([.62, -.12, s * .18], [.66, -.34, s * .38], .085, .05, .06, 1.5); for (let i = 0; i < 4; i++) B.c([.66, -.34, s * .38], [.52 + i * .09, -.49, s * .52], .03, .010, .03, 3) }
    const key = norm([-.62, .66, .42]), lit = lamb(key, .05, [.10, .30, .20], .95); FIG = true;
    B.sample(Math.round(290000 * Math.min(1, Q * 1.2)), (p, g) => { const sc = Math.pow(ridge(p[0] * 9, p[1] * 13 + Math.abs(p[2]) * 9, 2, 2), 2), nb = norm(g.map((v, a) => v + (noise(p[0] * 30 + a * 9, p[1] * 30, p[2] * 30) - .5) * .6)), m = rot(nb, .04, .42, 0), q = rot(p, .04, .42, 0), t = .35 + .8 * sc, bel = ss(-.02, -.14, p[1]), c = lit(m, [t * mix(.86, 1.05, bel), t * mix(.92, .95, bel), t * mix(.50, .62, bel)]), er = ss(1.0, 2.1, p[0]) * .8; if (rnd() < er + .02) { const u = Math.pow(rnd(), 2) * (er > .1 ? 1.2 : .25), w = wind(q, 1); add([q[0] + u * (.7 + w[0] * .15), q[1] + u * (.35 + w[1] * .2), q[2] + w[2] * .14 * u], c.map(v => v * (1.5 - u * .6)), 1.1) } else add(q, c, 1.1, 1) });
    FIG = false; dust(desk ? 3800 : 1900, [.7, .9, .55]);
  },
  'humanidade-fogo'() {
    cam(.655, .60, 265, .5, .45, 136, { bloom: .46, expo: 1.08, solidEps: .05, tilt: .16, gain: .62 });
    const rock = (x, y) => { const h = fbm(x * .9 + 3, y * .9 + 9, 1, 5), e = .03, hx = fbm((x + e) * .9 + 3, y * .9 + 9, 1, 5) - h, hy = fbm(x * .9 + 3, (y + e) * .9 + 9, 1, 5) - h, l = Math.hypot(x, y - .4); return clamp((-hx * x - hy * (y - .3)) * 9 / Math.max(l, .5) * -1 + .34, .04, 1) * Math.exp(-l * .52) };
    bg = () => [.004, .002, .001]; screenPts(desk ? 620000 : 380000, (x, y) => { const k = rock(x, y) * (.5 + fbm(x * 8, y * 8, 2, 3)); add([x, y, -.01], [k * .40, k * .165, k * .055], 1.05) });
    const F = -.78; floorPts(desk ? 260000 : 170000, -.05, F, (x, z) => { const h = fbm(x * 2.4 + 5, z * 2.4, 1, 5), hx = fbm((x + .03) * 2.4 + 5, z * 2.4, 1, 5) - h, r = Math.hypot(x, z), k = clamp(.32 + hx * 14 * Math.sign(x), .03, 1) * (.4 + h) * Math.min(1.1 / (.35 + r * r * .55), 1.8); add([x, F + (h - .45) * .16, z + .02], [k * .42, k * .18, k * .06], 1.05, z > -2 ? 1 : 0) });
    FIG = true; const fl = p => { const d = Math.hypot(p[0], (p[1] + .25) * .8, p[2]); return Math.exp(-d * 1.5) }, stone = (w, p) => { const t = .35 + fbm(p[0] * 9, p[1] * 9, p[2] * 9, 4), inn = Math.max(dot(w, norm([-p[0], .5, -p[2]])), 0) * 1.3 + .06 * Math.max(w[1], 0), k = t * (inn + .02); return [k * .75, k * .36, k * .15] }, wood = (w, p) => { const t = ridge(p[0] * 14, p[1] * 4, p[2] * 14, 3), em = Math.pow(ridge(p[0] * 11 + 3, p[1] * 11, p[2] * 11, 3), 3) * ss(.65, .1, Math.hypot(p[0], p[2])), d = Math.max(w[1], 0) * .35 + .10; return [t * d * .55 + em * 1.7, t * d * .28 + em * .48, t * d * .13 + em * .06] };
    for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + .2, r = .80 + .05 * h3(i, 1, 1); pell([Math.cos(a) * r, F + .08, Math.sin(a) * r], [.13 + .06 * h3(i, 2, 1), .10 + .05 * h3(i, 3, 1), .12 + .04 * h3(i, 4, 1)], stone, [h3(i, 5, 1), a, h3(i, 6, 1)]) }
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .5, r = .60; ptube([Math.cos(a) * r, F + .05, Math.sin(a) * r], [Math.cos(a + 2.7) * .12, F + .62 + .10 * h3(i, 7, 2), Math.sin(a + 2.7) * .12], .062, .042, wood) }
    const TG = desk ? 15 : 13; for (let i = 0; i < 620000; i++) { const j = Math.floor(rnd() * TG), a = j * 2.4, bx = Math.cos(a) * .30 * h3(j, 1, 4), bz = Math.sin(a) * .22, H0 = (.75 + 1.15 * h3(j, 2, 4)) * (1.35 - Math.abs(bx) * 2), t = Math.pow(rnd(), 1.15), w = .19 * Math.pow(Math.sin(Math.PI * Math.min(.16 + t * .84, 1)), .8) * (1 - t * .45), sw = (fbm(t * 2.3 + j * 5, 1, j, 3) - .47) * 1.5 * t, u = clamp(gauss() * .5, -1.6, 1.6), hol = ridge(u * 1.3 + j, t * 3.2 + sw, j, 3), core = Math.exp(-u * u * 1.4), b = (desk ? .22 : .13) * (.25 + 1.4 * hol * hol) * Math.pow(1 - t, .7); add([bx * (1 - t * .7) + sw + u * w, F + .16 + t * H0, bz + gauss() * w * .7 + .1], [b * 1.55, b * mix(.95, .26, ss(.05, .85, t + (1 - core) * .45)), b * mix(.48, .02, ss(0, .5, t + (1 - core) * .4))], 1.05) }
    for (let i = 0; i < 4200; i++) { const t = Math.pow(rnd(), 1.2), w = wind([t * 3, i % 9, t], 1), b = 1.5 * Math.pow(1 - t, 1.2) * rnd(); const x = gauss() * (.18 + t * .6) + w[0] * .12 * t, y = F + .5 + t * 3; for (let j = 0; j < 8; j++) add([x + j * .0035, y + j * .006, gauss() * .3], [b * 1.3, b * .48, b * .08], 1.1) }
  },
  'humanidade-trigo'() {
    cam(.65, .52, 262, .5, .385, 128, { bloom: .32, expo: 1.12, solidEps: .03, tilt: .05, gain: .7 });
    const sun = desk ? [-1.0, .25] : [-.55, .55]; bg = (x, y) => { const a = fbm(x * .5 + 2, y * 1.5 + 4, 5, 5), g = Math.exp(-Math.hypot((x - sun[0]) * .6, y - sun[1]) * 1.15), h = Math.exp(-Math.abs(y + .2) * 1.3); return [.010 + .62 * g * (.6 + a) + .11 * h * a, .006 + .30 * g * (.6 + a) + .055 * h * a, .005 + .085 * g * (.6 + a) + .022 * h * a] };
    for (let j = 0; j < (desk ? 2300 : 1300); j++) { const z = -9 + Math.pow(rnd(), .7) * 7.6, k = (D - z) / D, x = (rnd() * LW * 1.06 - view.x) / view.s * k, h = .85 + rnd() * .35, y0 = -1.75, f = Math.exp(-Math.pow((x / k - sun[0]) * .55, 2)), b = (.035 + .16 * f) * ss(-9.5, -3, z) + .03, s = (rnd() - .4) * .4; for (let i = 0; i < 130; i++) { const t = rnd(), hd = t > .74; add([x + s * t * t + (hd ? gauss() * .022 : 0), y0 + t * h * 1.15, z], [b * (hd ? 1.5 : .8), b * (hd ? .92 : .48), b * (hd ? .34 : .18)], hd ? 1.3 : 1) } }
    const key = norm([-.8, .35, .35]), back = norm([-.75, .3, -.5]), grain = (w, p) => { const t = .5 + .7 * fbm(p[0] * 26, p[1] * 8, p[2] * 26, 3), d = Math.max(dot(w, key), 0) * .70 + .045, bk = Math.pow(Math.max(dot(w, back), 0), 1.5) * .9, e = Math.pow(1 - Math.abs(w[2]), 2.2) * .22; return [t * (d * .95 + bk + e), t * (d * .62 + bk * .55 + e * .55), t * (d * .22 + bk * .16 + e * .16)] };
    FIG = true; const ear = (x0, lean, H0, sz, z0, az) => { const P = t => [x0 + lean * t * t * .9, -2.1 + t * (H0 + 2.1) - Math.abs(lean) * .25 * t ** 4, z0 + t * .06]; for (let i = 0; i < 12; i++) ptube(P(i / 12 * .70), P((i + 1) / 12 * .70), .020 * sz, .018 * sz, grain, false); const n0 = 13, q0 = P(.70), q1 = P(.76), dir = norm(q1.map((v, k) => v - q0[k])); for (let i = 0; i < n0; i++) { const t = i / (n0 - 1), c0 = [0, 1, 2].map(k => q0[k] + dir[k] * t * 1.02 * sz), taper = 1 - .38 * t - .15 * (1 - ss(0, .2, t)); for (const [s, dz] of [[-1, .03], [1, .03], [0, .085]]) { if (s === 0 && i % 2) continue; const sd = [dir[1] * s, -dir[0] * s, 0], c = c0.map((v, k) => v + sd[k] * .075 * sz * taper + (k === 2 ? dz * sz : 0) + dir[k] * (s === 1 ? .04 : 0) * sz), ang = Math.atan2(-dir[0], dir[1]) - s * .42; pell(c, [.050 * sz * taper, .112 * sz * taper, .046 * sz * taper], grain, [0, 0, ang]); const tip = [c[0] - Math.sin(ang) * .10 * sz, c[1] + Math.cos(ang) * .10 * sz, c[2]], L = (.55 + .25 * h3(i, s + 2, 3)) * sz, an2 = ang + s * .10; for (let k = 0; k < (desk ? 420 : 240); k++) { const u = rnd(), b = .60 * (1 - u * .65) * (.4 + rnd() * .7); add([tip[0] - Math.sin(an2) * u * L + s * u * u * .03, tip[1] + Math.cos(an2) * u * L, tip[2] + u * .03 * s], [b, b * .66, b * .27], .95) } } } };
    ear(-.10, .28, .42, 1.18, .30); ear(desk ? -.50 : -.62, desk ? -.22 : -.42, .10, 1.0, 0); ear(.46, .62, .12, 1.02, .05); ear(-.30, -.12, .72, .86, -.6); ear(.95, .95, -.15, .85, -.4);
    for (let i = 0; i < 26000; i++) { const t = Math.pow(rnd(), 1.6), b = .7 * Math.exp(-t * 2) * rnd(), w = wind([t * 2, i % 7, 1], 1); add([.3 + t * 2.4 + gauss() * .3 + w[0] * .1, .5 + t * .9 + gauss() * .35 + w[1] * .1, gauss() * .4], [b * 1.3, b * .8, b * .3], 1 + rnd() * .6) }
    FIG = false; dust(desk ? 4200 : 2000, [1, .66, .28]);
  },
  'civilizacao-piramides'() {
    cam(.655, .56, 262, .5, .415, 122, { bloom: .28, expo: 1.15, solidEps: .06, tilt: .05, gain: .6 });
    const hor = D * Math.tan(tilt) * .55 - .42, F = -.92, sun = desk ? [-1.9, -.05] : [-1.1, .0]; bg = (x, y) => { const a = fbm(x * .5 + 2, y * 1.6 + 4, 5, 5), up = Math.sqrt(ss(hor, 2.9, y)), c = ss(.42, .75, a), g = Math.exp(-Math.hypot((x - sun[0]) * .55, y - sun[1]) * 1.2); return [mix(.34, .010, up) * (.55 + .6 * c) + .55 * g, mix(.175, .022, up) * (.55 + .6 * c) + .27 * g, mix(.085, .065, up) * (.7 + .5 * c) + .08 * g] };
    for (let i = 0; i < (desk ? 1500 : 800); i++) { const x = (rnd() * LW - view.x) / view.s, y = .9 + rnd() * 3, b = (.1 + Math.pow(rnd(), 9) * 3) * ss(.8, 2.2, y); add([x * 1.9, y * 1.9, -6], [b * .8, b * .9, b], 1) }
    const key = norm([-.86, .34, .38]), dune = (x, z) => (fbm(x * .45 + 3, z * .45, 1, 4) - .47) * .75;
    floorPts(desk ? 560000 : 340000, -.10, F, (x, z) => { const h = dune(x, z), e = .04, rp = Math.sin((x * 1.6 + z * 2.4 + fbm(x, z, 2, 3) * 4) * 9) * .012, m = norm([-(dune(x + e, z) - h) / e - Math.cos((x * 1.6 + z * 2.4 + fbm(x, z, 2, 3) * 4) * 9) * .16, 1, -(dune(x, z + e) - h) / e]), d = Math.pow(Math.max(dot(m, key), 0), 1.3) * .70 + .03; add([x, F + h * .5 + rp, z], [d * .74, d * .46, d * .235 + .008], 1.05, z > -9 ? 1 : 0) });
    const pyr = (c, b, h, yaw, rows, blow) => { TF = [0, yaw, 0, c]; blowF = blow ? p => [.015 + .42 * ss(.0, .8, p[0] / b + .25) * ss(.38, .62, fbm(p[0] * 4 + 3, p[1] * 5, p[2] * 4, 3)), 1.5] : null; const sl = Math.hypot(b, h); put(dens(4 * b * sl), () => { const f = Math.floor(rnd() * 4), v = 1 - Math.sqrt(rnd()), u = rnd() * 2 - 1, vr = v * rows, fr = vr % 1, tr = fr > .72, st = Math.floor(vr) / rows, w = b * (1 - (tr ? v : st)), y = tr ? (st + 1 / rows) * h * 1 : v / 1 * h, p = [u * w, Math.min(y, h), w], m = tr ? [0, 1, 0] : [0, .10, 1]; return [rot(p, 0, f * 1.5708), rot(norm(m), 0, f * 1.5708)] }, (w, p) => { const r = Math.floor(p[1] / h * rows + .01), al = Math.max(Math.abs(p[0]), Math.abs(p[2])) === Math.abs(p[0]) ? p[2] : p[0], bl = Math.floor(al * rows / h * .62 + (r % 2) * .5), t = (.55 + .5 * h3(bl, r, 3)) * (.7 + .6 * fbm(p[0] * 5, p[1] * 5, p[2] * 5, 4)), d = Math.max(dot(w, key), 0) * .72 + .035; return [t * d, t * (d * .68 + .004), t * (d * .39 + .014)] }) };
    pyr([1.75, F - .02, -3.4], 1.05, 1.36, .62, 42, false); FIG = true; pyr([-.02, F - .06, -.35], 1.12, 1.50, .66, 46, true); FIG = false; pyr(desk ? [3.55, F, -5.4] : [-2.05, F, -4.2], .72, .92, .60, 34, false); blowF = null; TF = [0, 0, 0, [0, 0, 0]];
    for (let i = 0; i < 60000; i++) { const t = rnd(), x = -3 + t * 7, b = .22 * Math.pow(rnd(), 2), y = F + .02 + Math.pow(rnd(), 3) * .5; add([x, y + .05 * Math.sin(x * 3), 1.2 * gauss()], [b * 1.2, b * .76, b * .36], 1) }
    dust(desk ? 3200 : 1500, [1, .7, .34]);
  },
  'civilizacao-imprensa'() {
    cam(.66, .49, 262, .5, .35, 122, { bloom: .3, expo: 1.15, solidEps: .04, tilt: .14, gain: .6 });
    bg = haze([.010, .012, .022], [.028, .024, .035], [.52, .27, .09], -1.7, .75, .95); const F = -1.14, key = norm([-.62, .50, .60]);
    floorPts(desk ? 300000 : 190000, .1, F, (x, z) => { const pl = Math.abs((x * 1.6 + z * .7) * 1.4 % 1), g = fbm(x * 2 + z * 5, z * 1.2, 1, 4), sh = 1 - .8 * Math.exp(-Math.pow(Math.hypot((x - .35) / 1.1, z / .9), 4)), k = (pl < .04 ? .25 : 1) * (.25 + g) * sh * Math.exp(-Math.hypot(x + 1, z - .3) * .42) * .62; add([x, F, z], [k, k * .56, k * .26 + .004], 1.05) });
    FIG = true; TF = [0, .58, 0, [0, 0, 0]]; blowF = p => [.012 + .30 * ss(.25, .72, p[0]) * ss(.45, .62, fbm(p[0] * 5, p[1] * 4, p[2] * 5, 3)) * ss(-.2, .8, p[1]), 1.3];
    const wood = ax => (w, p) => { const q = [p[0] * 26, p[1] * 26, p[2] * 26]; q[ax] *= .10; const t = .30 + .95 * fbm(q[0], q[1], q[2], 4), d = Math.max(dot(w, key), 0) * .68 + .035, e = Math.pow(1 - Math.abs(w[2]), 3) * .05; return [t * d * .92 + e, t * d * .52 + e * .7, t * d * .25 + e * .7] }, metal = (w, p) => { const s = Math.pow(Math.max(dot(w, norm([-.45, .4, .8])), 0), 14), d = Math.max(dot(w, key), 0) * .22 + .03; return [d + s * .8, d * .82 + s * .6, d * .62 + s * .36] }, page = f => (w, p, m) => { const [u, v, on] = f(p), ln = on && Math.abs(u) < .78 && Math.abs(v) < .82 && (v * 11 % 1 + 1) % 1 < .46 && noise(u * 26 + 40, Math.floor(v * 11) * 7 + 90, 1) > .33 && Math.abs(u) > .06, d = Math.max(Math.abs(dot(w, key)), .22) * .85 + .10; return ln ? [.05, .035, .022] : [d * .95, d * .82, d * .60] };
    for (const s of [-1, 1]) { pbox([s * .62, -.05, 0], [.085, 1.07, .12], wood(1)); pbox([s * .62, -1.07, 0], [.12, .07, .44], wood(2)) }
    pbox([0, 1.02, 0], [.80, .10, .17], wood(0)); pbox([0, .56, 0], [.55, .115, .14], wood(0)); pbox([0, -.62, -.05], [.55, .07, .12], wood(0));
    ptube([0, .46, 0], [0, .02, 0], .085, .085, (w, p) => { const a = Math.atan2(p[2], p[0]), t = Math.sin(p[1] * 85 + a), k = .55 + .45 * t, c = metal(w, p); return c.map(v => v * k * 1.5) }); ptube([0, .14, 0], [0, .24, 0], .13, .13, wood(1)); ptube([0, .19, .05], [.62, .22, .86], .030, .022, wood(0)); pell([.62, .22, .86], [.05, .05, .05], wood(0));
    pbox([0, -.03, 0], [.34, .055, .27], wood(0)); for (const s of [-1, 1]) ptube([s * .22, .02, 0], [s * .10, .17, 0], .015, .015, metal, false);
    pbox([0, -.42, .22], [.44, .045, .82], wood(2)); for (const s of [-1, 1]) { pbox([s * .30, -.51, .22], [.035, .045, .98], wood(2)); pbox([s * .30, -.82, .98], [.045, .30, .045], wood(1)) } pbox([0, -.345, .34], [.33, .03, .46], metal); pbox([0, -.305, .38], [.27, .008, .38], page(p => [p[0] / .27, (p[2] - .38) / .38, 1]));
    blowF = null; const PG = desk ? [[1.02, .45, .2, .3, .5, .35], [1.30, .95, -.2, -.5, .3, -.3], [.86, 1.32, .3, .5, -.3, .5], [1.52, .12, .1, .2, -.6, .7], [1.50, 1.46, -.5, -.3, .6, .1], [-.10, 1.50, .2, .6, .2, -.35]] : [[.95, .75, .2, .3, .5, .35], [1.15, 1.35, -.2, -.5, .3, -.3], [.55, 1.65, .3, .5, -.3, .5]];
    PG.forEach(([x, y, z, a, b, c], i) => { TF = [a, b, c, [x, y, z]]; const w = .19, h = .26, bend = u => .05 * Math.sin(u * 2 + i); put(dens(.42), () => { const u = rnd() * 2 - 1, v = rnd() * 2 - 1; return [[u * w, v * h, bend(u)], norm([-.05 * 2 * Math.cos(u * 2 + i) / w, 0, 1])] }, page(p => [p[0] / w, -p[1] / h, 1])) });
    for (let i = 0; i < 24000; i++) { const t = Math.pow(rnd(), 1.4), w = wind([t * 3, i % 11, 1], 2), b = .55 * Math.exp(-t * 1.6) * rnd(); add([.35 + t * 1.9 + gauss() * .12 + w[0] * .12, -.1 + t * 1.9 + gauss() * .16 + w[1] * .12, gauss() * .3], [b * 1.2, b * .86, b * .46], 1) }
    TF = [0, 0, 0, [0, 0, 0]]; FIG = false; dust(desk ? 4200 : 2000, [1, .7, .36]);
  },
  'moderna-vapor'() {
    cam(.66, .52, 232, .52, .375, 103, { bloom: .36, expo: 1.15, solidEps: .04, tilt: .09, gain: .55 });
    bg = haze([.005, .007, .012], [.018, .024, .038], [.10, .13, .19], .4, .9, .75); stars(desk ? 1500 : 700, .55); const F = -.84;
    floorPts(desk ? 380000 : 240000, .05, F - .05, (x, z) => { const h = fbm(x * 7, z * 7, 1, 4), k = Math.pow(h, 2) * .50 * Math.exp(-Math.hypot(x * .5, z * .6) * .55) * (desk ? 1 : 1 - .8 * ss(.4, 2.6, z)) + .004; add([x, F - .05 + h * .03, z], [k * 1.3, k * 1.5, k * 1.85], 1) });
    TF = [0, .62, 0, [.12, 0, 0]]; const key = norm([-.55, .62, .55]), iron = al => (w, p) => { const s = Math.pow(Math.max(dot(w, norm([-.32, .55, .77])), 0), 18), r = Math.pow(1 - Math.abs(w[2]), 2.6), d = Math.max(dot(w, key), 0), t = .6 + .7 * fbm(p[0] * 12, p[1] * 12, p[2] * 12, 3); return [t * al[0] * (d * .55 + .04) + s * .42 + r * .07, t * al[1] * (d * .55 + .04) + s * .48 + r * .10, t * al[2] * (d * .55 + .04) + s * .58 + r * .17] }, black = iron([.34, .38, .46]), brass = (w, p) => { const s = Math.pow(Math.max(dot(w, norm([-.32, .55, .77])), 0), 9), d = Math.max(dot(w, key), 0) * .5 + .05; return [d * .95 + s * .85, d * .62 + s * .58, d * .26 + s * .24] };
    for (let i = -6; i < 13; i++) pbox([i * .30, F - .03, 0], [.07, .025, .62], (w, p) => { const k = (.2 + fbm(p[0] * 9, 1, p[2] * 4, 3)) * (Math.max(dot(w, key), 0) * .22 + .02); return [k, k * .9, k * .85] }); for (const s of [-1, 1]) for (let i = -3; i < 7; i++) pbox([i * .6 + .1, F + .025, s * .42], [.3, .025, .022], iron([.7, .75, .85]));
    // peças na ordem de MONTAGEM, em src/palco/acontecimentos.js, com o centro de cada uma
    const NOMES = ['rodinha', 'rodaA', 'rodaB', 'rodaC', 'chassi', 'caldeira', 'frente', 'cabine', 'teto', 'cilindros', 'bielas', 'domos', 'chamine', 'farol', 'fumaca', 'vapor'], peca = nome => { GRP = 4 + NOMES.indexOf(nome) };
    PECAS.push(...[[-1.02, F + .24, 0], [-.32, F + .38, 0], [.32, F + .38, 0], [.96, F + .38, 0], [-.10, -.30, 0], [-.2, .12, 0], [-1.12, .12, 0], [.90, .16, 0], [.90, .73, 0], [-1.02, F + .36, .46], [0, F + .30, .50], [-.12, .55, 0], [-1.10, .70, 0], [-1.29, .56, 0], [-1.10, 1.02, 0], [-1.2, F + .30, .5]].map(c => rot(c, 0, .62, 0).map((v, k) => v + [.12, 0, 0][k])));
    FIG = true; peca('caldeira'); blowF = p => [.02 + .55 * ss(.75, 1.35, p[0] + .35 * (fbm(p[0] * 4, p[1] * 4, p[2] * 4, 3) - .5)), 1.4];
    ptube([-1.0, .12, 0], [.60, .12, 0], .36, .36, black); peca('frente'); ptube([-1.24, .12, 0], [-.98, .12, 0], .385, .385, black); ptube([-1.27, .12, 0], [-1.24, .12, 0], .29, .33, black); pell([-1.29, .12, 0], [.03, .05, .05], brass); peca('caldeira'); for (const x of [-.98, -.55, -.10, .35]) ptube([x, .12, 0], [x + .025, .12, 0], .372, .372, brass, false);
    peca('chamine'); ptube([-1.10, .46, 0], [-1.10, .92, 0], .095, .125, black, false); ptube([-1.10, .92, 0], [-1.10, .99, 0], .165, .15, brass); peca('domos'); ptube([-.42, .42, 0], [-.42, .62, 0], .135, .125, brass, false); pell([-.42, .62, 0], [.125, .09, .125], brass); ptube([.20, .42, 0], [.20, .56, 0], .10, .09, black, false); pell([.20, .56, 0], [.09, .06, .09], brass);
    const cab = (w, p) => { const sd = Math.abs(p[2]) > .43 && Math.abs(p[0] - .90) < .17 && Math.abs(p[1] - .42) < .15, fr = p[0] < .60 && Math.abs(Math.abs(p[2]) - .26) < .10 && Math.abs(p[1] - .50) < .10; return sd || fr ? [.95, .50, .16].map(v => v * (.5 + .5 * noise(p[0] * 9, p[1] * 9, 1))) : black(w, p) }; peca('cabine'); pbox([.90, .16, 0], [.32, .53, .44], cab); peca('teto'); pbox([.90, .73, 0], [.42, .03, .52], black); peca('chassi'); pbox([-.10, -.30, 0], [1.28, .05, .33], black); pbox([-1.36, -.32, 0], [.04, .08, .46], iron([.75, .22, .16])); for (const s of [-1, 1]) { ptube([-1.40, -.32, s * .30], [-1.52, -.32, s * .30], .035, .035, black); ptube([-1.52, -.32, s * .30], [-1.55, -.32, s * .30], .075, .075, iron([.7, .75, .85])) }
    const wheel = (x, r, s) => { const c = [x, F + .05 + r, s * .43]; put(dens(6.28 * r * .16), () => { const a = rnd() * 6.283, b = rnd() * 6.283; return [[c[0] + Math.cos(a) * (r - .025 + Math.cos(b) * .028), c[1] + Math.sin(a) * (r - .025 + Math.cos(b) * .028), c[2] + Math.sin(b) * .035], [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]] }, iron([.72, .77, .88])); const n0 = r > .25 ? 12 : 8; for (let i = 0; i < n0; i++) { const a = i / n0 * 6.283 + x; ptube(c, [c[0] + Math.cos(a) * (r - .03), c[1] + Math.sin(a) * (r - .03), c[2]], .013, .011, iron([.7, .24, .18]), false) } ptube([c[0], c[1], c[2] - .04 * s], [c[0], c[1], c[2] + .05 * s], .055, .05, brass) };
    for (const s of [-1, 1]) { [-.32, .32, .96].forEach((x, k) => { peca('roda' + 'ABC'[k]); wheel(x, .33, s) }); peca('rodinha'); wheel(-1.02, .19, s); peca('bielas'); pbox([.32, F + .30, s * .50], [.70, .026, .013], iron([.8, .85, .95])); pbox([-.60, F + .34, s * .49], [.34, .018, .013], iron([.8, .85, .95])); peca('cilindros'); ptube([-1.18, F + .36, s * .46], [-.86, F + .36, s * .46], .11, .11, black) }
    peca('farol'); pell([-1.27, .56, 0], [.06, .09, .09], brass); blowF = null; for (let i = 0; i < 12000; i++) { const d = norm([gauss(), gauss(), gauss()]), r = .05 * Math.cbrt(rnd()); add(rot([-1.33 + d[0] * r, .56 + d[1] * r, d[2] * r], ...TF.slice(0, 3)).map((v, k) => v + TF[3][k]), [2, 1.6, 1.0], 1.1) }
    const puff = (o, N, len, w0, dx, dy, b0) => { for (let i = 0; i < N; i++) { const t = Math.pow(rnd(), .85), r = w0 + t * len * .22, d = norm([gauss(), gauss(), gauss()]), q = r * Math.cbrt(rnd()), n0 = fbm(t * 5 + d[0] * 1.2 + 5, d[1] * 1.2 + t * 3, d[2] * 1.2, 4), e = q * (.55 + n0 * 1.1), c = rot(o, ...TF.slice(0, 3)).map((v, k) => v + TF[3][k]), lt = .45 + .55 * dot(d, norm([-.6, .7, .3])), b = b0 * (1 - t) ** 1.1 * Math.pow(n0 * 1.7, 2) * (.35 + .65 * Math.max(lt, 0)); add([c[0] + dx * len * t ** 1.25 + d[0] * e, c[1] + dy * len * Math.pow(t, .75) + d[1] * e, c[2] - t * .8 + d[2] * e], [b * .82, b * .94, b * 1.2], 1.05) } };
    peca('fumaca'); puff([-1.10, 1.02, 0], 520000, 2.7, .10, .92, .42, desk ? .26 : .13); peca('vapor'); for (const s of [1]) puff([-1.2, F + .30, s * .5], 60000, .9, .04, -.5, .10, desk ? .20 : .10); FIG = false; GRP = 0; dust(desk ? 2600 : 1300, [.6, .75, 1]);
  },
  'moderna-lua'() {
    cam(.655, .47, 262, .5, .36, 136, { bloom: .3, expo: 1.15, solidEps: .06, tilt: .10, gain: .7, floorY: -.45 });
    bg = haze([.002, .003, .007], [.004, .006, .012], [.02, .035, .07], .3, .8, .7); stars(desk ? 3600 : 1700, .85); const F = -1.06;
    moonSoil(F, -.40, desk ? 700000 : 400000);
    const B = new Body(); B.e([0, 1.0, .02], [.205, .215, .205], .03, 2.2).c([0, .80, .01], [0, .83, .01], .155, .15, .04); B.e([0, .56, .01], [.27, .30, .19], .10, 1.2).e([0, .24, 0], [.235, .17, .19], .12); for (const [x, y] of [[-.12, .34], [.12, .34], [-.12, .62], [.12, .62], [-.12, .88], [.12, .88]]) B.c([x, y, -.27], [x, y + .10, -.27], .135, .135, .06, 1); B.c([-.09, .56, .18], [.09, .56, .18], .062, .062, .03, 2);
    const lim = (pts, r, w) => B.chain(pts, r, .05, w); lim([[-.27, .72, -.01], [-.45, .44, .04], [-.40, .17, .22]], [.115, .10, .08], 1.4); B.e([-.385, .10, .27], [.07, .085, .065], .04, 3); lim([[.27, .72, -.01], [.52, .56, .06], [.62, .80, .20]], [.115, .10, .08], 1.4); B.e([.645, .89, .235], [.065, .09, .06], .04, 3);
    lim([[-.125, .16, 0], [-.17, -.36, .10], [-.18, -.84, -.02]], [.155, .125, .115], 1.3); lim([[.125, .16, 0], [.19, -.34, .03], [.24, -.84, -.12]], [.155, .125, .115], 1.3); for (const [x, z] of [[-.185, .05], [.25, -.05]]) B.e([x, -.965, z], [.115, .085, .19], .05, 2);
    const key = norm([-.72, .48, .42]), yaw = -.30; FIG = true; B.sample(Math.round(330000 * Math.min(1, Q * 1.2)), (p, g) => {
      const vis = p[1] > .84 && Math.hypot(p[0] / .165, (p[1] - 1.0) / .145) < 1 && g[2] > .25, fold = p[1] < .84 ? Math.sin(p[1] * 46 + fbm(p[0] * 7, p[1] * 7, p[2] * 7, 3) * 9) * .30 : 0, nb = norm(g.map((v, a) => v + (noise(p[0] * 40 + a * 9, p[1] * 40, p[2] * 40) - .5) * .35 + (a === 1 ? fold : 0))), m = rot(vis ? g : nb, 0, yaw), q = rot(p, 0, yaw), d = Math.max(dot(m, key), 0), e = Math.pow(1 - Math.abs(m[2]), 2.4), bx = Math.abs(p[0]) < .11 && Math.abs(p[1] - .56) < .06 && p[2] > .2; let c;
      if (vis) { const up = g[1] + .05 * Math.sin(p[0] * 30), sp = Math.pow(Math.max(dot(m, norm([-.38, .42, .82])), 0), 90); c = up > .02 ? [.05 + up * .05, .035 + up * .04, .02 + up * .05] : [.62 + up * .4, .42 + up * .3, .16 + up * .12]; c = c.map((v, k) => v + sp * [2.4, 2, 1.5][k] + e * [.25, .17, .07][k]) } else { const k = bx ? .45 : 1; c = [k * (d * .72 + .018) + e * .05, k * (d * .72 + .021) + e * .08, k * (d * .74 + .032) + e * .16] }
      const er = vis ? 0 : ss(.46, .68, fbm(p[0] * 5 + 3, p[1] * 5, p[2] * 5, 4) + .22 * ss(.05, .5, p[0])) * .7; if (rnd() < er + .01) { const t = Math.pow(rnd(), 2) * 1.5, w = wind([q[0] * 1.4, q[1] * 1.4 + t, q[2]], 3); add([q[0] + t * (.55 + w[0] * .15), q[1] + t * (.42 + w[1] * .13), q[2] + w[2] * .16 * t], c.map(v => v * 1.3 * Math.exp(-t * .8)), 1 + rnd() * .5) } else add(q, c, 1.08, 1) });
    FIG = false
  }
});

scenes[SCENE]();
if (MK) { bg = () => [0, 0, 0] }

/* ---------- rasterização ---------- */
const HDR = new Float32Array(W * H * 3), SOL = new Float32Array(W * H * 4), Z = 3, zw = Math.ceil(W / Z), zh = Math.ceil(H / Z), zb = new Float32Array(zw * zh).fill(-1e9);
const ct = Math.cos(tilt), st = Math.sin(tilt);
const proj = i => { const o = i * 8, x = A[o], y0 = A[o + 1], z0 = A[o + 2], y = y0 * ct - z0 * st, z = y0 * st + z0 * ct, k = D / (D - z); return z > D - .4 ? null : [(view.x + x * view.s * k) * K, (view.y - y * view.s * k) * K, z, k] };
for (let i = 0; i < n; i++) if (A[i * 8 + 7]) { const p = proj(i); if (!p) continue; const x = p[0] / Z | 0, y = p[1] / Z | 0; for (let a = -1; a <= 1; a++)for (let b = -1; b <= 1; b++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < zw && Y < zh) { const j = Y * zw + X; if (p[2] > zb[j]) zb[j] = p[2] } } }
for (let i = 0; i < n; i++) {
  const p = proj(i); if (!p) continue; const [x, y, z, k] = p; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; const o = i * 8, f = A[o + 7];
  const j = clamp(y / Z | 0, 0, zh - 1) * zw + clamp(x / Z | 0, 0, zw - 1); if (z < zb[j] - (f ? solidEps : .02)) continue;
  const coc = Math.abs(z - focus) * .34 * (z > 0 ? 1.7 : .16), s0 = A[o + 6] * k * K * .56, s = Math.sqrt(s0 * s0 + (f ? 0 : coc * coc * K * K)), r = Math.max(s, .62), e = (s0 * s0) / (r * r), R = Math.ceil(r + .5);
  const hj = h3(i, 7, 3), jit = f ? .28 + 1.9 * hj * hj * hj + .45 * hj : e * gain, cr = A[o + 3] * jit, cg = A[o + 4] * jit, cb = A[o + 5] * jit, x0 = Math.floor(x), y0 = Math.floor(y);
  for (let b = -R; b <= R; b++)for (let a = -R; a <= R; a++) { const X = x0 + a, Y = y0 + b; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const d = Math.hypot(X + .5 - x, Y + .5 - y), w = clamp(r + .5 - d, 0, 1); if (w <= 0) continue; if (f) { const q = (Y * W + X) * 4; SOL[q] += cr * w; SOL[q + 1] += cg * w; SOL[q + 2] += cb * w; SOL[q + 3] += w; continue } const q = (Y * W + X) * 3; HDR[q] += cr * w; HDR[q + 1] += cg * w; HDR[q + 2] += cb * w }
}
if (CLOUD) {
  // só o que aparece: sólidos escondidos atrás de outros ficam de fora, menos os que giram
  // numa figura que se monta, cada peça só esconde a si mesma, para chegar inteira
  const zPeca = PECAS.map(() => new Float32Array(zw * zh).fill(-1e9)), zDe = g => g > 3 && PECAS.length ? zPeca[g - 4] : zb;
  if (PECAS.length) for (let i = 0; i < n; i++) if (A[i * 8 + 7] && G8[i] > 3) { const p = proj(i); if (!p) continue; const x = p[0] / Z | 0, y = p[1] / Z | 0, zq = zDe(G8[i]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < zw && Y < zh) zq[Y * zw + X] = Math.max(zq[Y * zw + X], p[2]) } }
  const S = [], L = []; for (let i = 0; i < n; i++) { const p = proj(i); if (!p) continue; const g = G8[i], [x, y, z] = p, solid = A[i * 8 + 7]; if (g !== 1) { if (x < -.12 * W || x > 1.12 * W || y < -.12 * H || y > 1.12 * H) continue; if (solid) { const j = clamp(y / Z | 0, 0, zh - 1) * zw + clamp(x / Z | 0, 0, zw - 1); if (z < zDe(g)[j] - solidEps * 1.6) continue } } (solid ? S : L).push(i) }
  const M = desk ? 262144 : 131072, share = S.length + L.length <= M ? 1 : 0, nS = share ? S.length : Math.min(S.length, Math.round(M * S.length / (S.length + L.length * .75))), nL = share ? L.length : Math.min(L.length, M - nS), mixUp = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
  const pick = mixUp([...mixUp(S).slice(0, nS).map(i => [i, 1]), ...mixUp(L).slice(0, nL).map(i => [i, 0])]), N = pick.length, rL = L.length / Math.max(nL, 1), zL = Math.pow(rL, .25), out = Buffer.alloc(N * 11), q8 = v => Math.round(clamp(Math.sqrt(Math.max(v, 0) / 4), 0, 1) * 255);
  pick.forEach(([i, solid], m) => { const o = i * 8, y0 = A[o + 1], z0 = A[o + 2], P = [A[o], y0 * ct - z0 * st, y0 * st + z0 * ct], hj = h3(i, 7, 3), k = solid ? .28 + 1.9 * hj ** 3 + .45 * hj : gain * rL / (zL * zL); for (let a = 0; a < 3; a++) { out.writeInt16LE(Math.round(clamp(P[a] / 8, -1, 1) * 32767), m * 6 + a * 2); out[N * 6 + m * 5 + a] = q8(A[o + 3 + a] * k) } out[N * 6 + m * 5 + 3] = clamp(Math.round(A[o + 6] * (solid ? 1 : zL) * 50), 1, 255); out[N * 6 + m * 5 + 4] = solid | G8[i] << 1 });
  writeFileSync(OUT, out);
  const emPe = ([x, y, z]) => [x, y * ct - z * st, y * st + z * ct].map(v => +v.toFixed(4));
  const EIXO = { cosmos: [.98, .5, desk ? -.32 : -.5], 'cosmos-solar': [.46, 0, -.17], terra: [.24, 0, -.38], 'cosmos-estrelas': [.3, 0, .2], 'planeta-saturno': [.42, 0, -.26], 'planeta-urano': [.30, 0, 1.32] }[SCENE];
  writeFileSync(OUT + '.json', JSON.stringify({ n: N, solidos: nS, cx: +(view.x / LW).toFixed(4), cy: +(view.y / LH).toFixed(4), s: +(view.s / LH).toFixed(5), cobre: +(Math.sqrt(Math.max(S.length / Math.max(nS, 1), 1)) * (SCENE === 'cosmos-solar' ? 1.18 : 1)).toFixed(3), eixo: EIXO ? rot([0, 1, 0], ...EIXO).map(v => +v.toFixed(4)) : null, expo, bloom, ...(LUGARES.length && { planetas: LUGARES }), ...(PECAS.length && { pecas: PECAS.map(emPe), eixos: [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(v => emPe(rot(v, ...TF.slice(0, 3)))) }) }));
  process.exit(0);
}
if (MK) {
  const f = 6, w = Math.ceil(W / f), h = Math.ceil(H / f); let B = new Float32Array(w * h);
  for (let i = 0; i < n; i++) { const p = proj(i); if (!p) continue; const x = p[0] / f | 0, y = p[1] / f | 0; if (x >= 0 && y >= 0 && x < w && y < h) B[y * w + x] += SCENE === 'cosmos' ? Math.max(A[i * 8 + 3], A[i * 8 + 5]) * .45 : 1.6 }
  for (let i = 0; i < B.length; i++) B[i] = Math.min(B[i] / f, 1);
  for (let k = 0; k < 3; k++) { const T = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += B[clamp(y + b, 0, h - 1) * w + clamp(x + a, 0, w - 1)]; T[y * w + x] = s / 9 } B = T }
  const o = Buffer.alloc(w * h * 3); for (let i = 0; i < w * h; i++) o.fill(ss(.06, .5, B[i]) * 255, i * 3, i * 3 + 3);
  writeFileSync(OUT, Buffer.concat([Buffer.from(`P6\n${w} ${h}\n255\n`), o])); process.exit(0);
}
/* fundo em baixa resolução, interpolado */
const G = 8, gw = Math.ceil(W / G) + 2, gh = Math.ceil(H / G) + 2, bgb = new Float32Array(gw * gh * 3);
for (let y = 0; y < gh; y++)for (let x = 0; x < gw; x++) { const c = bg((x * G / K - view.x) / view.s, (view.y - y * G / K) / view.s), o = (y * gw + x) * 3; bgb[o] = c[0]; bgb[o + 1] = c[1]; bgb[o + 2] = c[2] }
for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) { const fx = x / G, fy = y / G, X = fx | 0, Y = fy | 0, u = fx - X, v = fy - Y, o = (Y * gw + X) * 3, q = (y * W + x) * 3; const sq = (y * W + x) * 4, sw = SOL[sq + 3], zi = (y / Z | 0) * zw + (x / Z | 0), inside = zb[zi] > -1e8 && zb[zi - 1] > -1e8 && zb[zi + 1] > -1e8 && zb[zi - zw] > -1e8 && zb[zi + zw] > -1e8, zc = (1 - Math.min(sw, 1)) * (inside ? .22 : 1), sn = 1 / Math.max(sw, 1); for (let c = 0; c < 3; c++)HDR[q + c] += SOL[sq + c] * sn + zc * mix(mix(bgb[o + c], bgb[o + 3 + c], u), mix(bgb[o + gw * 3 + c], bgb[o + gw * 3 + 3 + c], u), v) }
/* brilho: três desfoques em escala reduzida */
function blurInto(f, rad, gain) { const w = Math.ceil(W / f), h = Math.ceil(H / f); let B = new Float32Array(w * h * 3); for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) { const q = (y * W + x) * 3, o = ((y / f | 0) * w + (x / f | 0)) * 3, l = Math.max(HDR[q], HDR[q + 1], HDR[q + 2]), t = ss(.25, 1.3, l) / (f * f); for (let c = 0; c < 3; c++)B[o + c] += Math.min(HDR[q + c], 6) * t }
  for (let it = 0; it < 3; it++) { for (const [n1, n2, s1, s2] of [[h, w, w * 3, 3], [w, h, 3, w * 3]]) { const T = new Float32Array(B.length); for (let a = 0; a < n1; a++)for (let c = 0; c < 3; c++) { let s = 0; const at = i => B[a * s1 + clamp(i, 0, n2 - 1) * s2 + c]; for (let i = -rad; i <= rad; i++)s += at(i); for (let i = 0; i < n2; i++) { T[a * s1 + i * s2 + c] = s / (2 * rad + 1); s += at(i + rad + 1) - at(i - rad) } } B = T } }
  return (x, y, c) => { const fx = clamp(x / f - .5, 0, w - 1.001), fy = clamp(y / f - .5, 0, h - 1.001), X = fx | 0, Y = fy | 0, u = fx - X, v = fy - Y, X1 = Math.min(X + 1, w - 1), Y1 = Math.min(Y + 1, h - 1); return gain * mix(mix(B[(Y * w + X) * 3 + c], B[(Y * w + X1) * 3 + c], u), mix(B[(Y1 * w + X) * 3 + c], B[(Y1 * w + X1) * 3 + c], u), v) } }
const b1 = blurInto(2, 3, .8), b2 = blurInto(4, 7, .9), b3 = blurInto(8, 14, 1.1), aces = x => clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1);
const buf = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++)for (let x = 0; x < W; x++) { const q = (y * W + x) * 3, dx = x / W - .5, dy = y / H - .5, e = dx * dx + dy * dy + .10 * (noise(x / W * 3 + 4, y / H * 3, 1) - .5), v = (1 - vig * ss(.10, .60, e)) * (SCENE === 'abertura' ? 1 : desk ? (1 - .86 * ss(1.0, .22, Math.hypot((x / W) / .60, (1 - y / H) / .80))) * (1 - .80 * ss(.84, .95, y / H)) * (1 - .55 * ss(.80, .97, x / W) * ss(.22, .34, y / H)) : 1 - .90 * ss(.47, .66, y / H)), gr = (rnd() - .5) * .016; for (let c = 0; c < 3; c++) { const l = (HDR[q + c] + bloom * (b1(x, y, c) + b2(x, y, c) + b3(x, y, c))) * expo * v; buf[q + c] = clamp((Math.pow(aces(l), 1 / 2.2) + gr) * 255, 0, 255) } }
writeFileSync(OUT, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), buf]));
console.log(SCENE, FORMAT, W + 'x' + H, n, 'partículas');
