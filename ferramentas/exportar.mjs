// Gera public/figuras (partículas) e public/fundos (imagens) a partir das cenas de render.mjs.
// Uso: npm run figuras [-- cena cena ...]   Precisa de python3 com Pillow para gravar WebP.
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';

const CENAS = ['cosmos', 'cosmos-solar', ...['sol', 'mercurio', 'venus', 'terra', 'marte', 'jupiter', 'saturno', 'urano', 'netuno', 'lua'].map(p => 'planeta-' + p), 'terra', 'terra-lua', 'terra-vida', 'vida', 'vida-cambriana', 'vida-agua', 'humanidade', 'humanidade-fogo', 'humanidade-trigo', 'civilizacao', 'civilizacao-piramides', 'civilizacao-imprensa', 'moderna', 'moderna-vapor', 'moderna-lua'];
// as imagens escondidas são fotos e pinturas, recortadas por fotos.py
const FORMATOS = ['desktop', 'celular'], TMP = '.cache-figuras', MANIFESTO = 'src/dados/figuras.json';
const pedidas = process.argv.slice(2), quer = c => !pedidas.length || pedidas.includes(c);
mkdirSync(TMP, { recursive: true });

const tarefas = [];
for (const f of FORMATOS) {
  for (const c of CENAS.filter(quer)) {
    tarefas.push([c, f, `public/figuras/${c}-${f}.bin`, 'nuvem'], [c, f, `${TMP}/${c}-${f}.ppm`, 'fundo']);
  }
}
// o ícone do convite depende do tipo de entrada, não do tamanho da tela
if (quer('abertura')) tarefas.push(['abertura', 'desktop', 'public/figuras/abertura-mouse.bin', 'nuvem'], ['abertura', 'celular', 'public/figuras/abertura-toque.bin', 'nuvem']);

const rodar = ([c, f, saida, modo]) => new Promise((ok, erro) => spawn('node', ['ferramentas/render.mjs', c, f, saida, '1', modo], { stdio: ['ignore', 'ignore', 'inherit'] }).on('exit', cod => cod ? erro(new Error(`${c} ${f} ${modo}`)) : ok()));
const fila = [...tarefas];
await Promise.all(Array.from({ length: Math.min(8, cpus().length) }, async () => { while (fila.length) await rodar(fila.shift()) }));

const manifesto = existsSync(MANIFESTO) ? JSON.parse(readFileSync(MANIFESTO)) : {};
for (const [, , saida, modo] of tarefas) if (modo === 'nuvem') { manifesto[saida.split('/').pop().replace('.bin', '')] = JSON.parse(readFileSync(saida + '.json')); rmSync(saida + '.json') }
writeFileSync(MANIFESTO, JSON.stringify(manifesto, null, 1));
execFileSync('python3', ['-I', '-c', `
import sys,os
from PIL import Image
for p in sys.argv[1:]: Image.open(p).save('public/fundos/'+os.path.basename(p)[:-4]+'.webp',quality=86,method=5)
`, ...tarefas.filter(t => t[3] !== 'nuvem').map(t => t[2])], { stdio: 'inherit' });
console.log(tarefas.length, 'arquivos gerados');
