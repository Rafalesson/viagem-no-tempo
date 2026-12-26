// Shaders do palco. Unidade de medida: altura da composição (1 = 900 px no desktop, 844 px no celular).
import { FUSOES, PECAS, MONTADA, IMPACTO_FINAL, QUEDA, CLARAO, ONDA } from './acontecimentos.js';

const CABECALHO = `precision highp float; precision highp sampler2D; precision highp int;
const float QUEDA = ${QUEDA}, CLARAO = ${CLARAO}, ONDA = ${ONDA};   // horas do meteoro
`;

const UTIL = `
float h1(float n){ uint x = floatBitsToUint(n)*747796405u+2891336453u; x = ((x>>((x>>28u)+4u))^x)*277803737u; x = (x>>22u)^x; return float(x>>8u)/16777216.; }
vec3 esfera(vec2 h){ float z = h.x*2.-1., a = h.y*6.28318; return vec3(sqrt(1.-z*z)*vec2(cos(a), sin(a)), z); }
vec3 h3v(float i){ return vec3(h1(i*.731+1.7), h1(i*.417+5.3), h1(i*.193+9.1)); }
vec3 fluxo(vec3 p){
  vec3 a = vec3(sin(p.y*2.1+p.z)+cos(p.z*1.7), sin(p.z*2.3+p.x)+cos(p.x*1.9), sin(p.x*1.8+p.y)+cos(p.y*2.4));
  vec3 q = p*2.7+a*.6;
  return a*.5+vec3(sin(q.y+q.z), sin(q.z+q.x), sin(q.x+q.y))*.28;
}
vec3 girar(vec3 p, vec3 e, float a){ float c=cos(a), s=sin(a); return p*c+cross(e,p)*s+e*dot(e,p)*(1.-c); }
`;

// posição de cada partícula sem a interferência do cursor; usada na simulação e no desenho
const BASE = `
uniform sampler2D posA, posB;
uniform vec4 figA, figB;          // centro x, centro y, escala, -
uniform vec3 eixoA, eixoB;
uniform float giroA, giroB, t, tipo, tempo, sentido, press, onda;
uniform vec2 balanco, origem, partida;
uniform float convidar;           // 1 quando se parte da tela de abertura
uniform vec4 pecaRota[${PECAS}], pecaCentro[${PECAS}]; uniform vec3 eixoRoda;
uniform vec3 foco; uniform float razao;   // mergulho: planeta de onde se parte e tamanho dele perto do de chegada
float cai(float k){ return pow(clamp((k-.30)/.70, 0., 1.), 1.9); }   // queda do meteoro: aparece, hesita e acelera
// luz: quanto o grão brilha, para acender e apagar no caminho. brasa: quanto ele está quente
struct Grao { vec3 p; vec2 c; float d; float e; float calor; float flagA; float flagB; float luz; float brasa; };

vec3 vivo(vec4 P, vec4 fig, vec3 eixo, float giro){
  float g = floor(P.w*.5);
  vec3 p = P.xyz;
  if (g == 1.) p = girar(p, eixo, giro);
  p = girar(p, vec3(0,1,0), balanco.x);
  p = girar(p, vec3(1,0,0), balanco.y);
  return p*fig.z;
}
vec3 convite(vec4 P, vec4 fig){   // o cursor (ou o dedo) recua, clica na luz, e o clique abre um anel com raios
  float g = floor(P.w*.5); vec3 p = P.xyz, luz = vec3(0., .22, 0.);
  if (g == 3.) p += vec3(.026, -.052, 0.)*(1.-press);
  if (g == 2.) p = luz+(p-luz)*mix(.35, 1.9, 1.-(1.-onda)*(1.-onda));
  return p*fig.z;
}
// disco de poeira que forma a Terra: tamanho do planeta, voltas de cada órbita e posição a partir de raio, ângulo e altura
const float FUSAO[${FUSOES.length}] = float[${FUSOES.length}](${FUSOES.join(', ')});
float cresce(){ return .20+.80*smoothstep(.36, .84, t); }
float voltas(float r){ return 1.7/pow(max(r, .6), 1.1); }
float ritmo(float x){ return smoothstep(.01, .86, x); }
vec3 noDisco(vec3 N, float r, float ang, float alt){ vec3 U = normalize(vec3(1,0,0)-N*N.x); return (U*cos(ang)+cross(N, U)*sin(ang))*r+N*alt; }
float anguloEm(vec3 N, vec3 p){ vec3 U = normalize(vec3(1,0,0)-N*N.x); return atan(dot(p, cross(N, U)), dot(p, U)); }

Grao base(ivec2 ij, float i){
  vec4 PA = texelFetch(posA, ij, 0), PB = texelFetch(posB, ij, 0);
  vec3 h = h3v(i);
  bool deConvite = convidar > .5 && tipo > .5 && tipo < 1.5;
  vec3 a = deConvite ? convite(PA, figA) : vivo(PA, figA, eixoA, giroA), b = vivo(PB, figB, eixoB, giroB);
  Grao g; g.flagA = PA.w; g.flagB = PB.w; g.calor = 0.; g.luz = 1.; g.brasa = 0.;
  float ce = smoothstep(.1, .8, t);
  if (t <= 0.) { g.p = a; g.c = figA.xy; g.d = 7.*figA.z; g.e = 0.; return g; }
  if (t >= 1.) { g.p = b; g.c = figB.xy; g.d = 7.*figB.z; g.e = 1.; return g; }
  g.d = 7.*mix(figA.z, figB.z, ce);

  if (tipo < .5) {                 // rio de areia entre marcos do mesmo ato
    float x = clamp(.5+sentido*a.x*1.1, 0., 1.), ini = .34*x+.14*h.x;
    float e = smoothstep(ini, ini+.52, t), env = sin(3.14159*e);
    g.c = mix(figA.xy, figB.xy, e);
    vec3 p = mix(a, b, e);
    vec3 f = fluxo(p*3.2+vec3(0, tempo*.25, h.y*.35));
    p += env*(f*(.07+.12*h.z)+vec3(-sentido*(.06+.20*h.y), .07*(h.x-.3), (h.z-.4)*.35));
    g.p = p; g.e = e; g.calor = env*.12;
  } else if (tipo < 1.5) {         // Big Bang
    vec3 o = vec3(0., .22*figA.z, 0.);
    float q = .15;
    if (t < q && convidar < .5) {  // fim da viagem: as luzes se apagam aos punhados e correm para o coração; a pessoa vai por último
      float k = t/q, punhado = h1(dot(floor(a.xy/figA.z*7.+40.), vec2(1., 137.))+3.);
      bool pessoa = floor(PA.w*.5) == 2.; float ini = pessoa ? .42+.27*h.x : .02+.48*punhado+.05*h.x;
      float x = smoothstep(ini, ini+.24, k), e = x*x;
      g.p = mix(girar(a-o, vec3(0,0,1), pessoa ? 0. : e*1.5*(.4+h.x))+o, o+esfera(h.xy)*.012*h.z*figA.z, e)+fluxo(a*4./figA.z+h*.5)*.05*figA.z*sin(3.14159*e);
      g.c = figA.xy; g.d = 7.*figA.z; g.e = x > 0. ? .07 : 0.; g.calor = x > 0. ? .3+.7*e : 0.; g.luz = 1.-.96*smoothstep(.80, 1., e); return g;
    }
    if (t < q) { float k = t/q, e = k*k*k; g.p = mix(girar(a-o, vec3(0,0,1), e*2.5*(.4+h.x))+o, o, e); g.c = figA.xy; g.e = 0.; g.calor = e; g.d = 7.*figA.z; return g; }
    float u = (t-q)/(1.-q); g.flagA = 0.;
    vec3 dir = esfera(h.xy);
    float cresce = 1.-exp(-u*6.5), lado = h1(i*.077+3.);
    vec3 teia = dir*(.35+1.1*lado);                       // o ruído dobra a nuvem em folhas e filamentos
    teia += fluxo(teia*1.9+3.)*.34; teia += fluxo(teia*4.3)*.15; teia += fluxo(teia*9.+7.)*.05;
    vec3 ex = teia*cresce*(1.+.35*u); ex.z *= .6;
    float ini = .12+.30*h.z, e = smoothstep(ini, ini+.46, u);
    vec3 alvo = girar(b, eixoB, -(1.-e)*(1.-e)*2.6);
    vec2 centro = figA.xy+vec2(0., o.y);
    g.c = mix(centro, figB.xy, smoothstep(.1, .8, u));
    g.p = mix(ex, alvo, e); g.e = e; g.calor = (1.-e)*mix(.55, 1., exp(-u*5.));
  } else if (tipo < 2.5) {         // acreção: o disco da figura gira, a poeira se junta em grumos e eles caem em espiral no planeta
    const float V = 6.28318; vec3 q = h3v(i+.37), NA = normalize(eixoA), NB = normalize(eixoB), N = normalize(mix(NA, NB, smoothstep(.04, .52, t)));
    float E = figB.z, W = ritmo(t), s = smoothstep(.10*q.z, .28+.12*q.z, t), altA = dot(a, NA), raioA = length(a-NA*altA), angA = anguloEm(NA, a);
    g.c = mix(figA.xy, figB.xy, smoothstep(0., .38, t)); if (s > .03) g.flagA = 0.;
    if (length(b) > 1.5*E) {       // o que sobra do disco vira o anel em volta da Terra
      float altB = dot(b, NB), raioB = length(b-NB*altB), k = V*voltas(raioB/E), falta = mod(anguloEm(NB, b)-k-angA+3.14159, V)-3.14159;
      g.p = noDisco(N, mix(raioA, raioB, s), angA+k*W+falta*smoothstep(.12, .90, t), mix(altA, altB, s)); g.e = smoothstep(.5, .95, t); g.calor = .55*s*(1.-smoothstep(.7, 1., t)); return g;
    }
    float u = clamp(mix(raioA/(figA.z*2.3), q.x, .65), 0., .999), orbita = .72+2.3*u, raio = orbita, ang = angA+V*voltas(orbita)*W, alt = (q.z-.5)*.13*orbita, junta = 0., T; vec3 nuvem = vec3(0.);
    if (raioA < .34*figA.z && h.z < .45) T = .16+.14*h.x;   // o miolo claro da figura continua aceso e é a semente do planeta
    else if (h.y < .20) T = .32+.38*u;                     // poeira solta que cai nele o tempo todo
    else {
      int m = int(u*${FUSOES.length}.); T = FUSAO[m]; junta = smoothstep(T-.38, T-.13, t)*(.74+.25*h.x);
      float centro = .72+2.3*(float(m)+.5)/${FUSOES.length}., fase = 2.4*float(m)+.6, dv = V*(voltas(orbita)-voltas(centro)), Wm = ritmo(T-.25), abre = mod(angA-fase+dv*Wm+3.14159, V)-3.14159+dv*(W-Wm);
      ang = fase+V*voltas(centro)*W+abre*(1.-junta); raio = mix(orbita, centro, junta*.92); alt *= 1.-junta; nuvem = esfera(q.xy)*sqrt(h.z)*junta*junta*(.10+.025*float(m));
    }
    float v = clamp((t-T+.18)/.18, 0., 1.), queda = v*v, f = smoothstep(T-.012, T+.06+.10*q.y, t), zoom = 1.+.22*sin(3.14159*smoothstep(0., .85, t));
    ang += 1.5*(q.y-.5)*mod(PA.w, 2.)*s*(1.-junta);        // figura sólida, como um planeta, se espalha pela órbita
    raio = mix(raio*zoom, cresce()*.80, queda); ang += 2.2*queda; alt *= 1.-queda; nuvem *= 1.-.35*queda;
    vec3 disco = noDisco(N, mix(raioA, raio*E, s), ang, mix(altA, alt*E, s))+(nuvem+fluxo(vec3(cos(ang), sin(ang), 0.)*raio*1.4+h*.5+t*2.)*.035*(1.-junta))*E*s;
    g.p = mix(disco, b*cresce(), f); g.e = f;
    g.calor = mix(s*(.40+.16*exp(-max(raio-.9, 0.)*1.3)+.12*junta+.08*queda), (.56+.20*h.z)*(1.-smoothstep(.80, 1., t)), f); g.luz = mix(1., .80-.22*junta, s*(1.-f));
  } else if (tipo < 3.5) {         // hélice: tudo vira DNA antes de virar bicho
    float s = h.x*2.-1., giro = tempo*.9+t*5.; vec3 dna;
    if (h.y < .80) { float an = s*7.+giro+(h.y < .40 ? 0. : 3.14159); dna = vec3(cos(an)*.135, s*.46, sin(an)*.135)+(h3v(i+.25)-.5)*.016; }
    else { float sq = floor(s*22.+.5)/22., an = sq*7.+giro, k = h.z*2.-1.; dna = vec3(cos(an)*.135*k, sq*.46, sin(an)*.135*k)+(h3v(i+.25)-.5)*.006; }
    dna = girar(dna, vec3(0,0,1), -.38);
    float i1 = .02+.22*h.z, e1 = smoothstep(i1, i1+.26, t), i2 = .52+.16*(.5-.5*s)+.05*h.z, e2 = smoothstep(i2, i2+.24, t);
    vec3 f = fluxo(mix(a, b, e2)*3.+vec3(0, tempo*.2, h.z*.4));
    g.c = mix(mix(figA.xy, vec2(0., .02), e1), figB.xy, e2);
    g.p = mix(mix(a, dna, e1), b, e2)+f*.11*(sin(3.14159*e1)+sin(3.14159*e2)); g.e = e2; g.calor = e1*(1.-e2);
  } else if (tipo < 4.5) {         // impacto: o meteoro cai atrás da figura, a onda a desfaz em cinza e as brasas do chão acendem a fogueira
    bool pedra = floor(PA.w*.5) == 2., brasa = h1(i*.91+3.) < .045; float amp = figA.z*3., f = cai(t/QUEDA), w; vec3 P;   // P: posição na tela inteira, para trocar de figura sem salto
    if (pedra) {
      w = t-CLARAO; g.flagA = 0.; float z = a.z-.3*smoothstep(0., .15, f), d = 7.*figA.z;
      if (w < 0.) {                // a pedra e a cauda de fogo, alinhadas com a queda
        vec2 rumo = normalize(origem-partida), rel = a.xy*d/(d-a.z)+figA.xy-partida; float l = length(rel);
        vec2 q = vec2(h.x-.5, h.y-.5)*(h.z+.3); rel = mix(rel, -rumo*l*(1.+1.2*f)+vec2(-rumo.y, rumo.x)*q.x*(.018+.55*l*(.4+f))+fluxo(vec3(rel*9., tempo-l*8.)).xy*.13*l, smoothstep(0., .30, f));
        g.p = vec3((mix(partida, origem, f)+rel-figA.xy)*(d-z)/d, z); g.c = figA.xy; g.d = d; g.e = 0.; g.calor = .55*f; g.luz = t < QUEDA ? 1.-.45*f : 0.; return g;
      }
      float ang = 3.14159*mix(.06, .94, h.x), v = 1.-exp(-w*11.);                              // o que voa do buraco aberto além do horizonte
      P = vec3(origem+vec2(cos(ang), sin(ang))*v*amp*(.10+1.25*h.y)-vec2(0., amp*9.*w*w), z)+fluxo(h*2.+w*6.)*.16*amp*v;
    } else {
      float lado = clamp((a.x/figA.z+1.8)/4.4, 0., 1.), torrao = .5+.5*sin(dot(fluxo(a/figA.z*2.2), vec3(1.7)));
      w = t-(ONDA+.010+.085*lado+.018*torrao+.055*h.y*h.y);
      if (w <= 0.) { g.p = a; g.c = figA.xy; g.d = 7.*figA.z; g.e = 0.; return g; }
      float v = 1.-exp(-w*8.); vec3 sopro = vec3(.45+.95*h.x, .62*(h.y-.30), .10+.60*h.z)+.35*normalize(vec3(a.xy+figA.xy-origem, .2));
      P = a+vec3(figA.xy, 0.)+sopro*v*amp+fluxo(a/figA.z*.8+h*.35+w*3.)*.30*amp*min(w*9., 1.);
    }
    // a cinza cai e assenta em volta de onde vai haver fogo
    float desce = smoothstep(.54+.07*h.y, .70+.06*h.y, t), z = (h.z-.62)*4.2*figB.z, alto = b.y/figB.z;
    vec3 chao = vec3(figB.x+(h.x+h1(i*.37+7.)-1.)*3.6*figB.z, figB.y-(.74+.05*h.y)*figB.z-.17*z, z);
    P = mix(P, chao, desce)+fluxo(P*3.+h+t*4.)*.07*sin(3.14159*desce)*vec3(1., .4, 1.);
    // as brasas correm pelo chão até o centro, e o fogo sobe da lenha para a ponta da chama
    float ini = .67+.12*clamp((alto+.8)/2.2, 0., 1.)+.04*h.z-(brasa ? .02 : 0.), e = smoothstep(ini, ini+.16, t), junto = 1.-(1.-e)*(1.-e);
    vec3 fim = b+vec3(figB.xy, 0.); P = vec3(mix(P.x, fim.x, junto), mix(P.y, fim.y, e*e), mix(P.z, fim.z, junto))+fluxo(b*4.+tempo*.4+h)*.05*sin(3.14159*e);
    g.c = mix(figA.xy, figB.xy, e); g.d = 7.*mix(figA.z, figB.z, e); g.p = P-vec3(g.c, 0.); g.e = max(e, .07);
    float quente = mix(.95, .40, smoothstep(0., pedra ? .22 : .13, w));
    g.calor = max(brasa ? 1. : quente, sin(3.14159*min(e*1.3, 1.)))*(1.-e*e*e);
    g.luz = mix(brasa ? 1.3+.7*sin(tempo*(2.+3.*h.y)+h.z*40.) : mix(pedra ? .22 : .36, .05, smoothstep(.49, .66, t)), 1., pow(e, 5.));
  } else if (tipo < 5.5) {         // construção: a areia cai e sobe em blocos, da base ao topo
    float t1 = max(t-.04-.10*h.x, 0.), chao = figB.y-1.2*figB.z-figA.y;
    vec3 areia = vec3(a.x+(h.y-.5)*.9*t1, max(a.y-3.2*t1*t1, chao+.20*h.z*h.z*exp(-a.x*a.x*9.)), a.z+(h.z-.5)*.5*t1);
    vec3 hb = h3v(dot(floor(b/(.10*figB.z)), vec3(1., 57., 113.))+9.);
    float ini = .34+.34*clamp((b.y/figB.z+1.2)/2.8, 0., 1.)+.04*hb.x, e1 = smoothstep(ini-.22, ini, t), e2 = smoothstep(ini, ini+.20, t);
    vec3 solto = b+vec3((hb.x-.5)*1.1, .30+.35*hb.y, (hb.z-.3)*.8)*figB.z;
    vec3 sobe = mix(areia, solto, e1)+fluxo(areia*4.+tempo*.2)*.09*sin(3.14159*e1);
    g.c = mix(figA.xy, figB.xy, e1); g.p = mix(sobe, b, e2*e2); g.e = e1; g.calor = .45*sin(3.14159*e1)+(1.-e1)*min(t1*4., 1.)*.35;
  } else if (tipo > 6.5) {         // mergulho: a câmera vai até o planeta clicado, que cresce até encher a tela
    float s = smoothstep(0., 1., t), u = smoothstep(0., .8, t), ini = .26+.30*h.x, e = smoothstep(ini, ini+.30, t), env = sin(3.14159*e);
    vec3 centro = foco*(1.-u);
    g.c = mix(figA.xy, figB.xy, u); g.d = 7.*mix(figA.z, figB.z, u);
    g.p = centro+mix((a-foco)*pow(1./razao, s), b*pow(razao, 1.-s), e)+fluxo(b*4.+tempo*.2+h*.3)*.10*env; g.e = e; g.calor = env*.25;
  } else {                         // montagem: os grãos formam as peças da locomotiva separadas, e elas se encaixam uma a uma
    vec3 q = h3v(i+.37); int j = int(floor(PB.w*.5))-4; float o = clamp(length(a.xy-(origem-figA.xy))*.5, 0., 1.);
    if (j < 0) { float e = smoothstep(.10+.2*q.x, .45+.2*q.x, t); g.c = mix(figA.xy, figB.xy, e); g.p = mix(a, b, e)+fluxo(a*3.+t*2.)*.12*sin(3.14159*e); g.e = e; return g; }
    vec4 R = pecaRota[j], C = pecaCentro[j];
    if (j < ${PECAS - 2}) {
      bool rola = j < 4; float dura = rola ? .20 : .13, v = clamp((t-(R.w-dura))/dura, 0., 1.), falta = rola ? 1.-v*v*(3.-2.*v) : 1.-pow(v, 2.3), w = t-R.w;
      if (w > 0. && !rola) falta = .035*exp(-w*60.)*sin(w*190.);                            // a batida faz a peça vibrar
      vec3 flutua = rola ? vec3(0.) : .018*falta*vec3(sin(t*21.+float(j)), sin(t*26.+float(j)*2.3), 0.);
      vec3 peca = vivo(vec4(C.xyz+girar(PB.xyz-C.xyz, eixoRoda, C.w*falta)+R.xyz*falta+flutua, 0.), figB, eixoB, giroB);
      float ini = .04+.38*(R.w-.40)+.07*o+.05*q.y, e = smoothstep(ini, ini+.17, t), s = sin(3.14159*e);
      g.c = mix(figA.xy, figB.xy, e); g.d = 7.*mix(figA.z, figB.z, e); if (e > .02) g.flagA = 0.;
      g.p = mix(girar(a, vec3(0,1,0), s*.8), peca, e)+(fluxo(a*4.+h*.5+t*3.)*.13+vec3(0., .06, .20*(q.x-.4)))*s; g.e = e; g.calor = .75*s; g.brasa = .55*s;
    } else {                       // vapor: antes da hora vira faísca nos encaixes, depois sai pela chaminé e pelos cilindros
      vec3 boca = vivo(vec4(C.xyz, 0.), figB, eixoB, giroB), sobe = b-boca; float longe = clamp(length(sobe)/(figB.z*2.6), 0., 1.), ini = ${MONTADA}+.10*longe+.02*q.x, e = smoothstep(ini, ini+.06, t);
      int k = int(q.x*${PECAS - 2}.); vec4 F = pecaRota[k]; float w = t-F.w, some = smoothstep(.03+.05*o+.05*q.y, .14+.05*o+.05*q.y, t); vec3 dir = esfera(q.yz);
      g.c = mix(figA.xy, figB.xy, some); g.d = 7.*mix(figA.z, figB.z, some); if (some > .02) g.flagA = 0.;
      if (t > ini) { g.p = mix(boca, b, 1.-pow(1.-e, 2.))+fluxo(b*5.+t*8.)*.05*(1.-e); g.e = 1.; g.calor = 1.-e; g.brasa = .25*(1.-e); return g; }
      vec3 junta = vivo(vec4(pecaCentro[k].xyz, 0.), figB, eixoB, giroB), solta = a+fluxo(a*4.+h+t*3.)*.35*some+vec3(0., .25*some, 0.);
      if (some < 1.) { g.p = solta; g.e = some; g.calor = some; g.luz = 1.-some; return g; }
      bool voa = w > 0. && w < .075 && h.x < .5; g.e = 1.; g.calor = 1.;
      g.p = junta+(dir*vec3(1.,.8,1.)*(1.-exp(-w*22.))*(.10+.42*h.z*h.z)-vec3(0., 26.*w*w, 0.))*figB.z*1.6; g.brasa = voa ? 2.6*(1.-w/.075) : 0.; g.luz = voa ? 1. : 0.;
    }
  }
  return g;
}
vec2 projetar(vec3 p, vec2 c, float d){ return c+p.xy*d/max(d-p.z, d*.2); }
`;

export const TELA_VS = `${CABECALHO}
out vec2 uv; void main(){ uv = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(uv*2.-1., 0., 1.); }`;

// molas: o cursor empurra, cada grão volta no seu tempo
export const SIMULA_FS = `${CABECALHO}${UTIL}
in vec2 uv; layout(location=0) out vec4 oPos; layout(location=1) out vec4 oVel;
uniform sampler2D desl, vel; uniform float dt, raio, forca; uniform vec2 mouse, mouseV;
${BASE}
void main(){
  ivec2 ij = ivec2(gl_FragCoord.xy); float i = float(ij.y*textureSize(desl,0).x+ij.x);
  vec3 o = texelFetch(desl, ij, 0).xyz, v = texelFetch(vel, ij, 0).xyz, h = h3v(i+.5);
  Grao g = base(ij, i);
  vec2 d = projetar(g.p+o, g.c, g.d)-mouse; float w = exp(-dot(d,d)/(raio*raio))*forca;
  if (w > .002) {
    vec3 f = fluxo((g.p+o)*7.+h*2.+tempo*.4);
    v += w*dt*(vec3(normalize(d+1e-5)*(3.+7.*h.x), (h.y-.25)*9.)+vec3(mouseV*(1.5+4.5*h.z), 0.)+f*5.);
  }
  float k = mix(7., 24., h.y*h.y), c = mix(2.6, 5.4, h.x);
  v -= o*k*dt; v *= exp(-c*dt); v = clamp(v, -3., 3.); o += v*dt;
  oPos = vec4(o, 1.); oVel = vec4(v, 1.);
}`;

export const GRAOS_VS = `${CABECALHO}${UTIL}
uniform sampler2D corA, corB, desl; uniform float passo, alturaPx, larguraTex, cobreA, cobreB, brilhoA, brilhoB; uniform vec2 tela, desvio;
${BASE}
out vec4 cor; out float macio;
void main(){
  int id = gl_VertexID, L = int(larguraTex); ivec2 ij = ivec2(id%L, id/L); float i = float(id);
  Grao g = base(ij, i); vec3 o = texelFetch(desl, ij, 0).xyz;
  vec4 A = texelFetch(corA, ij, 0), B = texelFetch(corB, ij, 0);
  float sA = mod(g.flagA, 2.), sB = mod(g.flagB, 2.), gA = floor(g.flagA*.5);
  bool solido = (g.e < .06 && sA > .5 && (t < .4 || tipo > 6.5 || (tipo > 3.5 && tipo < 4.5))) || (g.e > .94 && sB > .5);
  gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 1.; cor = vec4(0.); macio = 0.;
  if (solido != (passo < .5)) return;
  vec3 cA = 4.*A.rgb*A.rgb*(sA > .5 ? 1. : brilhoA), cB = 4.*B.rgb*B.rgb*(sB > .5 ? 1. : brilhoB);
  float e = g.e, tam = mix(A.a*(sA > .5 ? cobreA : 1.), B.a*(sB > .5 ? cobreB : 1.), e)*5.1, esc = mix(figA.z, figB.z, e);
  vec3 c = mix(cA, cB, e);
  if (tipo > .5 && tipo < 1.5 && t < .15 && convidar > .5) c *= gA == 2. ? 1.9*pow(1.-onda, 1.6)*smoothstep(0., .06, onda) : gA == 3. ? .8+.5*press : .7+1.5*press;
  // fios entre as cidades e a pessoa de hoje: a luz corre por eles até o coração
  float fio = convidar > .5 ? 0. : (gA == 3. ? 1.-e : 0.)+(floor(g.flagB*.5) == 3. ? e : 0.);
  if (fio > 0.) c *= mix(1., .45+4.*pow(.5+.5*sin(length(g.p/esc-vec3(0., .22, 0.))*9.+tempo*2.2), 14.), fio);
  if (!solido && (sA*(1.-e)+sB*e) > .5) c *= .55;       // sólido em trânsito brilha menos
  vec3 h = h3v(i+.5);
  // brasa: do branco quente ao laranja, e azul no Big Bang
  vec3 quente = tipo > 1.5 && tipo < 2.5 ? mix(vec3(1.5,.30,.03), vec3(1.5,.92,.45), pow(g.calor, 4.)) : mix(vec3(1.35,.34,.05), vec3(1.25,.95,.62), g.calor*g.calor);
  if (tipo > .5 && tipo < 1.5) {
    float m1 = .5+.5*sin(dot(fluxo(g.p*1.6+2.), vec3(1.4,1.1,.9))*1.9), m2 = .5+.5*sin(dot(fluxo(g.p*2.7+11.), vec3(1.,1.6,1.2))*1.7);
    vec3 gas = mix(mix(vec3(.16,.26,1.5), vec3(1.35,.16,.75), smoothstep(.35,.75,m1)), vec3(1.6,.62,.16), smoothstep(.62,.95,m2));
    quente = mix(gas*(.5+1.6*m1*m2)*1.7, vec3(1.3,1.1,.85), pow(g.calor, 5.));
    if (t < .15 && convidar < .5) quente = mix(vec3(1.7,.95,.38), vec3(1.6,1.3,.95), g.calor*g.calor)*2.2;   // luz de cidade a caminho do coração
  }
  if (tipo > 2.5) {
    vec3 ha = h3v(i);
    if (tipo < 3.5) quente = (ha.y < .40 ? vec3(.12,1.25,.95) : ha.y < .80 ? vec3(.20,.70,1.5) : vec3(1.5,.85,.25))*.7;
    else if (tipo < 4.5) quente = mix(vec3(.42,.33,.28), vec3(3.6,1.15,.20), smoothstep(.45,.90,g.calor));
    else if (tipo < 5.5) quente = mix(vec3(.75,.44,.17), vec3(1.4,.85,.32), h.x);
    else if (tipo > 6.5) quente = vec3(1.1,.90,.62);
    else quente = mix(vec3(.55,.66,.85), vec3(2.4,1.05,.32), g.brasa);
  }
  c = mix(c, quente*(.05+.30*h.y*h.y), clamp(g.calor, 0., 1.));
  // a lava respira
  float lava = smoothstep(.30, .7, c.r)*step(c.g, c.r*.72)*step(c.b, c.r*.3);
  c *= 1.+lava*.45*sin(dot(fluxo(g.p*14.+tempo*.35), vec3(1.6))+tempo*.8);
  c *= .90+.20*sin(tempo*(.8+2.6*h.x)+h.y*40.);
  c *= g.luz;
  vec3 p = g.p+o; float k = g.d/max(g.d-p.z, g.d*.2);
  vec2 s = g.c+p.xy*k;
  float z = p.z/esc, foco = solido ? 0. : abs(z)*.34*(z > 0. ? 1.7 : .16)/900.;
  float solta = clamp(length(o)*9., 0., 1.);
  c *= 1.+solta*.5;
  float gasoso = tipo > .5 && tipo < 1.5 && t > .15 ? 1.+1.1*g.calor*h.z : 1.;  // na explosão os grãos incham como gás
  float r0 = .56*tam*gasoso*k*mix(1., .8, solta)*alturaPx/900.*(solido ? 1.12 : 1.), r = max(sqrt(r0*r0+foco*foco*alturaPx*alturaPx), solido ? .75 : .62);
  if (!solido) c *= (r0*r0)/(r*r);
  else if (tipo > 3.5 && tipo < 4.5 && t < .6) r *= 1.+1.9*smoothstep(.12, QUEDA, t);   // contra a luz os grãos engrossam para fechar a silhueta
  r = min(r, 24.);
  gl_PointSize = 2.*r+(solido ? 0. : .5);
  gl_Position = vec4((s*alturaPx+desvio)/(tela*.5), clamp(.5-p.z*.32, .01, .99)*2.-1., 1.);
  cor = vec4(c, solido ? 1. : 0.); macio = r;
}`;

export const GRAOS_FS = `${CABECALHO}
in vec4 cor; in float macio; out vec4 saida;
void main(){
  float d = length(gl_PointCoord*2.-1.);
  if (cor.a > .5) { if (macio > 1.1 && d > 1.05) discard; saida = vec4(cor.rgb, 1.); return; }
  saida = vec4(cor.rgb*(macio > 1.1 ? 1.-smoothstep(.45, 1., d) : 1.), 0.);
}`;

// poeira solta que mantém o fundo vivo
export const POEIRA_VS = `${CABECALHO}${UTIL}
uniform float tempo, alturaPx, brilho; uniform vec2 tela, balanco; uniform vec3 tinta; out vec4 cor; out float macio;
void main(){
  float i = float(gl_VertexID); vec3 h = h3v(i+.5), g = h3v(i*1.7+80.); float z = .25+g.x*g.x*1.3;
  vec2 p = fract(h.xy+vec2(tempo*.0035*(g.y-.3), tempo*.004*(.3+g.z))*z-balanco.yx*vec2(0.,.4)*z+vec2(balanco.x*-.5*z, 0.));
  p += .006*vec2(sin(tempo*.4+h.z*40.), cos(tempo*.33+g.x*40.));
  float b = pow(h.z, 5.)*.9*(.55+.45*sin(tempo*(.5+g.y*1.5)+g.z*30.))*brilho;
  macio = max(.8, z*1.5*alturaPx/900.); gl_PointSize = 2.*macio; gl_Position = vec4(p*2.-1., .98, 1.); cor = vec4(tinta*b, 0.);
}`;

// rastro do cursor (r) e área ocupada pela figura (g)
export const RASTRO_FS = `${CABECALHO}
in vec2 uv; out vec4 saida; uniform sampler2D antes, figura; uniform vec2 de, ate, tela, desvio; uniform float alturaPx, dt, raio, forca;
void main(){
  vec4 v = texture(antes, uv); vec2 p = ((uv-.5)*tela-desvio)/alturaPx, a = de, b = ate, ab = b-a;
  float k = clamp(dot(p-a, ab)/max(dot(ab,ab), 1e-6), 0., 1.), d = length(p-a-ab*k);
  float novo = exp(-d*d/(raio*raio))*forca;
  vec4 f = texture(figura, uv); float m = smoothstep(.08, .42, f.a+max(f.r, max(f.g, f.b))*1.4);
  saida = vec4(max(v.r*exp(-dt/1.25)-dt*.05, novo), max(m, v.g*exp(-dt/.9)-dt*.02), 0., 1.);
}`;

export const REDUZ_FS = `${CABECALHO}
in vec2 uv; out vec4 saida; uniform sampler2D fonte; uniform vec2 px; uniform float limiar;
vec4 l(vec2 o){ vec4 c = min(texture(fonte, uv+o*px), vec4(8.)); if (limiar > .5) c.rgb *= smoothstep(.18, 1.2, max(c.r, max(c.g, c.b))); return c; }
void main(){ saida = l(vec2(0))*.25+(l(vec2(1,1))+l(vec2(-1,1))+l(vec2(1,-1))+l(vec2(-1,-1)))*.125+(l(vec2(2,0))+l(vec2(-2,0))+l(vec2(0,2))+l(vec2(0,-2)))*.0625; }`;

export const AMPLIA_FS = `${CABECALHO}
in vec2 uv; out vec4 saida; uniform sampler2D fonte, soma; uniform vec2 px; uniform float peso;
void main(){ vec4 c = texture(fonte, uv)*4.; c += (texture(fonte, uv+px*vec2(1,0))+texture(fonte, uv-px*vec2(1,0))+texture(fonte, uv+px*vec2(0,1))+texture(fonte, uv-px*vec2(0,1)))*2.;
  c += texture(fonte, uv+px)+texture(fonte, uv-px)+texture(fonte, uv+px*vec2(1,-1))+texture(fonte, uv+px*vec2(-1,1)); saida = texture(soma, uv)+c/16.*peso; }`;

export const FINAL_FS = `${CABECALHO}
in vec2 uv; out vec4 saida;
uniform sampler2D fundoA, fundoB, escondidaA, escondidaB, figura, brilho, rastro;
uniform vec3 foco; uniform float razao; uniform vec2 tela, desvio, balanco, origem, partida; uniform vec4 figA, figB, clarao[${PECAS}];
uniform float alturaPx, proporcao, t, tipo, tempo, expo, forcaBrilho, celular, temA, temEscA, temEscB, semente, cobreFoto;
float hc(vec2 p, float s){ vec3 q = fract(vec3(p.xyx)*.1031+s*.137); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hc(i,1.), hc(i+vec2(1,0),1.), f.x), mix(hc(i+vec2(0,1),1.), hc(i+vec2(1,1),1.), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a*vn(p); p = p*2.03+vec2(9.,5.); a *= .5; } return s; }
vec3 aces(vec3 x){ return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14), 0., 1.); }
vec3 linear(vec3 c){ vec3 y = pow(c, vec3(2.2))*.995, a = 2.51-2.43*y, b = .03-.59*y; return (-b+sqrt(b*b+.56*a*y))/(2.*a); }
vec3 foto(sampler2D s, vec2 p, float prof){ vec2 q = (p+balanco*vec2(-1.,1.)*prof)*.965; return linear(texture(s, vec2(q.x/proporcao+.5, q.y+.5)).rgb); }
float escuro(vec2 p){            // o mesmo escurecimento dos mockups, para o texto ficar legível
  float x = p.x/proporcao+.5, y = .5-p.y;
  if (celular > .5) return 1.-.90*smoothstep(.47, .66, y);
  return (1.-.86*(1.-smoothstep(.22, 1., length(vec2(max(x,0.)/.60, (1.-y)/.80)))))*(1.-.80*smoothstep(.84, .95, y));
}
bool eh(float n){ return abs(tipo-n) < .5; }
const float FUSAO[${FUSOES.length}] = float[${FUSOES.length}](${FUSOES.join(', ')});
float estouro(){ return eh(1.) ? .15 : ${IMPACTO_FINAL}; }
float cai(float k){ return pow(clamp((k-.30)/.70, 0., 1.), 1.9); }
// fogo do meteoro: cauda turbulenta que cresce na queda e um clarão em volta da pedra
vec3 meteoro(vec2 p, float k){
  float f = cai(k), L = .06+.62*f, R = mix(.010, .048, f); vec2 rumo = normalize(origem-partida), v = p-mix(partida, origem, f);
  float ao = -dot(v, rumo), la = dot(v, vec2(-rumo.y, rumo.x)), tras = max(ao, 0.), turb = fb(vec2(ao*9.-tempo*6., la*24.+3.));
  la += (turb-.47)*.16*smoothstep(0., .4, tras); float larg = R*(1.+1.9*sqrt(tras/L));
  float cauda = smoothstep(-R*1.3, R*.4, ao)*exp(-tras/L*1.7)*exp(-la*la/(larg*larg))*(.25+1.5*turb), miolo = exp(-tras/L*5.)*exp(-la*la/(R*R*.8));
  return smoothstep(.08, .34, k)*(mix(vec3(1.5,.30,.04), vec3(1.7,1.15,.62), miolo)*cauda*(.7+1.5*f)+vec3(1.,.50,.18)*(.0012+.0085*f)/(dot(v,v)+.005));
}
// a figura é feita de grãos; contra a luz, os vãos entre eles precisam estar fechados
float cheio(vec2 q){ vec2 d = alturaPx/tela*.0055; float s = texture(figura, q).a; if (s > .9) return 1.; for (int k = 0; k < 12; k++) { float a = float(k)*2.4; s += texture(figura, q+d*vec2(cos(a), sin(a))*(.20+.065*float(k))).a; } return smoothstep(.04, .20, s/12.); }
// tudo o que o meteoro faz atrás da figura: o céu acende, o clarão, a onda de poeira que cobre a tela e o calor das brasas
void cataclismo(inout vec3 ceu, out vec3 borda, vec2 p, float corpo, float n){
  vec2 w = p-origem, uvp = alturaPx/tela; float r = length(w), f = cai(t/QUEDA), u = t-CLARAO, acima = smoothstep(-.015, .02, w.y);
  float caindo = f*(1.-smoothstep(QUEDA-.004, QUEDA+.012, t)), luz = u < 0. ? 0. : smoothstep(0., .008, u)*exp(-u*8.)*(1.-smoothstep(.50, .62, t));
  vec2 cab = mix(partida, origem, f), eixo = origem-partida; float dm = length(p-cab), nuvens = fb(p*vec2(3.,8.)+vec2(tempo*.08, 2.));
  ceu += vec3(1.,.34,.08)*caindo*(exp(-dm*2.4)*(.12+1.1*nuvens*nuvens)*.9+.10*nuvens)*mix(.45, 1., acima);
  ceu *= 1.-.72*smoothstep(QUEDA-.01, CLARAO-.012, t);
  // o rastro fica aceso no céu e some depois do clarão
  float s = dot(p-partida, eixo)/dot(eixo, eixo), idade = max(f-s, 0.), la = dot(p-partida, vec2(-eixo.y, eixo.x))/length(eixo), larg = .012+.075*idade; la += (fb(p*9.+7.)-.47)*.22*idade;
  ceu += vec3(1.,.36,.10)*step(s, f)*smoothstep(0., .12, s)*exp(-la*la/(larg*larg))*(.12+.88*exp(-idade*5.))*.62*(1.-smoothstep(QUEDA, CLARAO+.03, t))*acima;
  if (t < QUEDA) ceu += meteoro(p, t/QUEDA)*acima;
  vec3 tom = mix(vec3(1.,.34,.08), vec3(1.,.62,.31), exp(-u*15.)); float raios = 1.;
  if (luz > .004) {                // a figura barra a luz e projeta sombras compridas para o lado de quem vê
    vec2 passo = -w*uvp/18.; float grao = hc(gl_FragCoord.xy, semente); raios = 0.;
    for (int k = 0; k < 16; k++) raios += 1.-texture(figura, uv+passo*(float(k)+grao)).a;
    raios = pow(raios/16., 1.6);
    float domo = 1.5*exp(-r*1.7)+.030/(r*r+.010), faixa = .9*exp(-abs(w.y)*24.)*exp(-abs(w.x)*1.7);
    ceu += tom*luz*(domo*mix(.38, 1., acima)*(.75+.5*nuvens)+faixa)*raios;
  }
  // o contorno da figura recebe a luz que vem de trás
  vec2 rumo = normalize((t < QUEDA ? cab : origem)-p); float fora = 0.; if (corpo > .01 && caindo+luz > .004) for (int k = 1; k < 3; k++) fora += 1.-cheio(uv+rumo*uvp*.0062*float(k));
  borda = corpo*fora*.5*(vec3(1.,.50,.18)*caindo*1.5*exp(-dm*2.2)+tom*luz*1.3*exp(-r*1.2));
  // parede de poeira: sobe do horizonte, passa por cima da câmera e escurece
  float v = max(t-(ONDA-.055)-.045*abs(w.x), 0.)/.135;
  if (v > 0. && t < .82) {
    float rolo = fb(vec2(p.x*3.4, p.y*3.4-t*11.)+vec2(2.*fb(p*2.+t*3.), 0.)), fino = fb(p*10.+vec2(-t*16., -t*22.)), solto = min(v*2.5, 1.);
    float topo = 1.5*pow(v, 1.5)+(rolo-.47)*.50*solto-w.y, base = w.y+1.1*pow(v, 1.8)+(rolo-.47)*.30*solto;
    float dens = smoothstep(0., .09, topo)*smoothstep(0., .09, base)*(1.-smoothstep(.60, .80, t+(rolo-.47)*.10)), lum = 1.15*exp(-max(u-.06, 0.)*13.);
    vec3 poeira = mix(vec3(.020,.011,.006), vec3(1.05,.32,.06), clamp(lum*(pow(rolo, 3.)*4.2+pow(fino, 3.)*1.6)*(.30+1.0*exp(-r*1.5)), 0., 1.))+vec3(1.3,.55,.16)*lum*exp(-topo*topo*220.)*.55;
    ceu = mix(ceu, poeira, dens);
  }
  vec2 lenha = p-figB.xy+vec2(0., .62*figB.z); float brasas = smoothstep(.62, .80, t)*(1.-smoothstep(.86, 1., t));
  ceu += vec3(1.,.36,.08)*(brasas*.09+.40*exp(-pow((t-.87)*15., 2.)))*exp(-length(lenha*vec2(1.,1.5))/figB.z*2.6)*(.6+.8*n);
}
void main(){
  bool indo = t > 0. && t < 1., onda = eh(1.) || eh(2.), queda = eh(4.) && indo;
  vec2 p = ((uv-.5)*tela-desvio)/alturaPx, w = p-origem; float r = length(w);
  // frente de choque: entorta a imagem por onde passa
  float frente = -1., choque = 0.;
  if (onda && indo) { float q = estouro(), u = (t-q)/(1.-q); if (u > 0.) { frente = (1.-exp(-u*3.2))*1.9; choque = exp(-pow((r-frente)*(r > frente ? 30. : 11.), 2.))*exp(-u*5.5); } }
  vec2 pd = p-normalize(w+1e-5)*choque*.09;
  vec2 pa = pd;
  if (eh(7.)) {   // no mergulho o fundo se aproxima junto com a figura, senão o brilho dela ficaria parado no lugar antigo
    float u = smoothstep(0., .8, t), perto = min(pow(1./razao, smoothstep(0., 1., t)), 3.5);
    pa = figA.xy+foco.xy+(pd-mix(figA.xy, figB.xy, u)-foco.xy*(1.-u))/perto;
  }
  if (queda) pa.x -= smoothstep(ONDA-.03, ONDA+.05, t-.05*abs(w.x))*(.03+.09*fb(p*6.-vec2(t*50., 0.)))*smoothstep(.16, 0., w.y);   // o vento da onda dobra as plantas
  vec3 a = foto(fundoA, pa, .10)*temA, b = foto(fundoB, pd, .10);
  float tr = texture(rastro, uv).r, mk = texture(rastro, uv).g, n = fb(p*900./62.+tempo*.05)+.30*(vn(p*900./8.)-.5);
  tr *= 1.+1.6*mk;   // em cima da figura a imagem abre mais, para acompanhar os grãos que saíram
  float rv = tr > .01 ? smoothstep(.36, .54, tr+(n-.47)*.62) : 0.;
  float sombra = escuro(p); if (celular > .5) rv *= smoothstep(.25, .85, sombra);   // no celular o texto fica embaixo da figura: ali nada se abre
  vec2 cel = floor(gl_FragCoord.xy/max(1., alturaPx/620.));
  if (rv > .001) {
    // as fotos cobrem a tela sem se espelhar e escurecem atrás do texto e do cabeçalho
    float claro = sombra*(1.-.88*smoothstep(.84, .93, uv.y));
    vec3 ea = temEscA > .5 ? foto(escondidaA, pd/cobreFoto, .22)*claro : a, eb = temEscB > .5 ? foto(escondidaB, pd/cobreFoto, .22)*claro : b;
    float rg = rv*.3+step(hc(cel, 3.), rv)*.7, pt = step(hc(cel, 5.), 4.*rv*(1.-rv)*.55)*(.35+.65*hc(cel, 6.))*.8;
    a = mix(a, ea, rg)+(a*.9+vec3(.40,.30,.18))*pt*temEscA; b = mix(b, eb, rg)+(b*.9+vec3(.40,.30,.18))*pt*temEscB;
  }
  float m;
  if (eh(4.)) m = smoothstep(.53, .60, t);   // a troca acontece com a tela coberta de poeira
  else if (!onda) m = smoothstep(.0, 1., clamp((t-(eh(0.) ? .22 : eh(6.) ? .10 : .32))*(eh(0.) ? 1.8 : 2.2)+(n-.45)*.5*sin(3.14159*t), 0., 1.));
  else if (eh(1.)) { a *= 1.-smoothstep(.02, .11, t); m = frente < 0. ? 0. : smoothstep(-.10, .22, frente-r-(n-.45)*.5); m *= smoothstep(.15, .5, t); }
  else { m = smoothstep(0., 1., clamp((t-.62)*3.4+(n-.45)*.5*sin(3.14159*t), 0., 1.)); a *= 1.-.55*smoothstep(.15, .6, t);
    float rn = length(p-figB.xy)/(figB.z*(.20+.80*smoothstep(.36, .84, t))), pulso = 0.; for (int k = 0; k < ${FUSOES.length}; k++) pulso += t > FUSAO[k] ? exp((FUSAO[k]-t)*22.) : 0.;
    a += vec3(1.,.34,.08)*(.34*exp(-pow(max(rn-.8, 0.), 1.2)*2.6)+.05*exp(-rn*.5))*smoothstep(.12, .4, t)*(.7+.6*n)*(1.+.9*pulso); }   // clarão do planeta, que cresce com ele e pulsa a cada fusão
  if (t <= 0.) m = 0.; if (t >= 1.) m = 1.;
  vec4 f = texture(figura, uv); vec3 bl = texture(brilho, uv).rgb;
  f *= 1.-.55*rv*mix(temEscA, temEscB, t);   // por onde o cursor passa os grãos ficam mais transparentes, senão as figuras densas tapam a imagem
  float e = mix(temA > .5 ? sombra : 1., sombra, m);
  vec3 ceu = mix(a, b*(queda ? mix(.30, 1., smoothstep(.74, .95, t)) : 1.), m), borda = vec3(0.);
  if (queda) { if (t < ONDA+.16) f.a = mix(f.a, cheio(uv), smoothstep(.10, QUEDA-.02, t)); float sil = max(.6*cai(t/QUEDA), smoothstep(QUEDA, CLARAO-.01, t)); cataclismo(ceu, borda, p, f.a, n); f.rgb *= mix(1., 1.-.97*sil, f.a); bl *= 1.-sil*(1.-smoothstep(ONDA, ONDA+.06, t)); }
  vec3 c = ceu*(1.-f.a)+(f.rgb+bl*forcaBrilho)*expo*e+borda;
  if (eh(6.) && indo) for (int k = 0; k < ${PECAS}; k++) {   // cada peça que encaixa solta um clarão e um anel de poeira
    vec4 q = clarao[k]; float u = t-q.z; if (q.w <= 0. || u < -.006 || u > .13) continue;
    vec2 v = (p-q.xy)*(celular > .5 ? 1.9 : 1.); float d = dot(v, v), luz = u < 0. ? .35 : exp(-u*42.), anel = length(v)-(1.-exp(-u*16.))*.11*q.w;
    c += .30*q.w*(vec3(1.,.74,.44)*luz*(.0052/(d+.0011)+.18*exp(-d*22.))+vec3(1.,.40,.12)*exp(-anel*anel*2600.)*exp(-u*30.)*step(0., u)*.55*(.3+1.2*n));
  }
  if (eh(5.) && indo) c += vec3(1.,.74,.40)*exp(-pow((t-.93)*15., 2.))*(.14*exp(-r*2.)+.02/(r*r+.02));       // o fogo do farol acende
  if (eh(6.) && indo) c += vec3(1.,.80,.50)*exp(-pow((t-.06)*20., 2.))*(.14*exp(-r*2.)+.03/(r*r+.02));
  if (onda && indo) {
    bool bb = eh(1.); float u = t-estouro(); vec3 tom = bb ? vec3(1.,.93,.86) : vec3(1.,.56,.24), frio = bb ? vec3(.42,.30,1.) : vec3(1.,.20,.05);
    float luz = (u < 0. ? exp(u*(bb && temA > .5 ? 330. : 110.))*.6 : exp(-u*(bb ? 34. : 30.)))*(eh(2.) ? .42 : 1.), rabo = u < 0. ? 0. : exp(-u*9.)*smoothstep(0., .03, u);
    c += tom*luz*((bb ? 1.9 : eh(2.) ? .16 : .5)*(u < 0. ? .12 : 1.)*exp(-r*2.2)+.030/(r*r+.012));
    c += frio*rabo*(.16*exp(-r*3.2)+.010/(r*r+.03));
    c += mix(tom, frio, .55)*choque*(.25+1.1*n*n)*(bb ? .55 : .45);
  }
  vec2 vq = uv-.5; c *= 1.-.45*smoothstep(.16, .62, dot(vq,vq));
  c = pow(aces(c), vec3(1./2.2));
  c += (hc(gl_FragCoord.xy, semente)-.5)*.022;
  saida = vec4(c, 1.);
}`;
