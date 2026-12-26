import { useEffect } from 'react';
import { irmasDe } from '../dados/atos.js';

const PAUSA_RODA = 140, GESTO_PX = 48, GESTO_MS = 650, CLIQUE_PX = 10;
const controle = e => e.target.closest?.('button, a');

/** Rolagem e gesto vertical trocam o ato; clique num lado da tela, setas do teclado e gesto lateral trocam o marco. */
export function useEntrada({ palco: r, mudarAto, mudarMarco, sairDoPlaneta, comecar, usarEntrada }) {
  useEffect(() => {
    let ultimaRoda = 0, soma = 0, gasta = false, inicio = null, toque = null, lado = '';
    // cada giro contínuo vale uma tela só, mesmo com a inércia do touchpad
    const roda = e => {
      e.preventDefault(); if (e.ctrlKey) return; const agora = e.timeStamp; if (agora - ultimaRoda > PAUSA_RODA) { soma = 0; gasta = false } ultimaRoda = agora;
      if (gasta) return; soma += e.deltaY * (e.deltaMode ? 30 : 1); if (Math.abs(soma) < 24) return; gasta = true;
      if (r.lugar.ato || soma > 0) mudarAto(Math.sign(soma));
    };
    const tecla = e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return; const botao = e.target.closest?.('button');
      if ([' ', 'Enter'].includes(e.key) && botao) return;
      const acoes = { ArrowDown: () => mudarAto(1), PageDown: () => mudarAto(1), ' ': () => mudarAto(e.shiftKey ? -1 : 1), ArrowUp: () => mudarAto(-1), PageUp: () => mudarAto(-1), ArrowRight: () => mudarMarco(1), ArrowLeft: () => mudarMarco(-1), Escape: sairDoPlaneta, Enter: () => !r.lugar.ato && comecar() }, f = acoes[e.key];
      if (f) { e.preventDefault(); if (!e.repeat) { r.som.iniciar(); f() } }
    };
    const apontarLado = novo => { if (novo !== lado) { lado = novo; if (novo) document.documentElement.dataset.lado = novo; else delete document.documentElement.dataset.lado } };
    const mover = e => { apontarLado(e.pointerType === 'mouse' && irmasDe(r.lugar).length > 1 && !controle(e) ? (e.clientX < innerWidth / 2 ? 'antes' : 'depois') : ''); usarEntrada(e.pointerType); r.palco?.apontar(e.clientX, e.clientY) };
    const descer = e => { usarEntrada(e.pointerType); toque = e.button === 0 && !controle(e) ? { x: e.clientX, y: e.clientY } : null; if (e.pointerType === 'touch') { r.palco?.soltar(); r.palco?.apontar(e.clientX, e.clientY); inicio = { x: e.clientX, y: e.clientY, t: performance.now() } } };
    // metade direita avança, metade esquerda volta; arrastar não conta como clique
    const clicar = e => { const i = toque; toque = null; if (!i || e.type === 'pointercancel' || !r.lugar.ato || Math.hypot(e.clientX - i.x, e.clientY - i.y) > CLIQUE_PX) return; r.som.iniciar(); mudarMarco(e.clientX < innerWidth / 2 ? -1 : 1) };
    const subir = e => {
      clicar(e);
      if (e.pointerType !== 'touch') return; r.palco?.soltar(); const i = inicio; inicio = null; if (!i || e.type === 'pointercancel' || performance.now() - i.t > GESTO_MS) return;
      const dx = e.clientX - i.x, dy = e.clientY - i.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < GESTO_PX) return;
      r.som.iniciar(); if (Math.abs(dy) > Math.abs(dx)) mudarAto(dy < 0 ? 1 : -1); else mudarMarco(dx < 0 ? 1 : -1);
    };
    const sair = () => { r.palco?.soltar(); apontarLado('') }, o = { passive: false };
    addEventListener('wheel', roda, o); addEventListener('keydown', tecla); addEventListener('pointermove', mover); addEventListener('pointerdown', descer); addEventListener('pointerup', subir); addEventListener('pointercancel', subir); document.documentElement.addEventListener('pointerleave', sair);
    return () => { removeEventListener('wheel', roda, o); removeEventListener('keydown', tecla); removeEventListener('pointermove', mover); removeEventListener('pointerdown', descer); removeEventListener('pointerup', subir); removeEventListener('pointercancel', subir); document.documentElement.removeEventListener('pointerleave', sair) };
  }, [r, mudarAto, mudarMarco, sairDoPlaneta, comecar, usarEntrada]);
}
