/** Temas visuais comprados com sóis. As cores ficam em skins.css; aqui, o catálogo e quem aplica em <html data-skin>. */
import { createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { getSettings, useSettings } from '@/lib/store';
import './skins.css';

export interface Skin { id: string; name: string; about: string; cost: number }
/** id '' = padrão, sempre grátis */
export const SKINS: Skin[] = [
  { id: '', name: 'Céu do Norte', about: 'Anil e amarelo, o tema padrão', cost: 0 },
  { id: 'jericoacoara', name: 'Manhã em Jericoacoara', about: 'Verde de mar raso e areia clara', cost: 300 },
  { id: 'belem', name: 'Chuva da tarde em Belém', about: 'Mata molhada e luz filtrada', cost: 300 },
  { id: 'geada', name: 'Geada na Serra', about: 'Cinza azulado, frio e discreto', cost: 400 },
  { id: 'cerrado', name: 'Alvorada no Cerrado', about: 'Rosa forte do primeiro clarão', cost: 500 },
  { id: 'sao-joao', name: 'Noite de São João', about: 'Roxo de festa e balão laranja', cost: 700 },
  { id: 'sertao', name: 'Brasa do Sertão', about: 'Fogo sobre quase preto, o mais intenso', cost: 1000 },
];
export const skinRef = (id: string) => `tema:${id}`;

const KEY = 'norte:skin'; const root = document.documentElement;
function apply(id: string) {
  if (SKINS.some((s) => s.id && s.id === id)) root.dataset.skin = id; else delete root.dataset.skin;
  try { localStorage.setItem(KEY, root.dataset.skin ?? ''); } catch { /* sem armazenamento */ }
}
function paintBrowser() {
  const c = getComputedStyle(root).getPropertyValue('--rail').trim();
  if (c) document.querySelector('meta[name=theme-color]')?.setAttribute('content', c);
}
// antes da primeira pintura, para não piscar o tema padrão
try { apply(localStorage.getItem(KEY) ?? ''); } catch { /* sem armazenamento */ }

function Watch() { const { skin } = useSettings(); useLayoutEffect(() => apply(skin), [skin]); return null; }

/** Aplica o tema visual escolhido em Settings.skin; devolve função que desliga. */
export function startSkins(): () => void {
  apply(getSettings().skin); paintBrowser();
  // raiz própria só para ouvir os ajustes, inclusive os que chegam de outro aparelho
  const watcher = createRoot(document.createElement('div')); watcher.render(createElement(Watch));
  const seen = new MutationObserver(paintBrowser); seen.observe(root, { attributes: true, attributeFilter: ['data-skin', 'data-theme'] });
  const media = matchMedia('(prefers-color-scheme: dark)'); media.addEventListener('change', paintBrowser);
  return () => { seen.disconnect(); media.removeEventListener('change', paintBrowser); queueMicrotask(() => watcher.unmount()); };
}
