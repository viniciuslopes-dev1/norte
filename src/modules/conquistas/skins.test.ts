import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
type Vars = Record<string, string>;
const vars = (css: string): Vars => Object.fromEntries([...css.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
const block = (css: string, start: string) => { const i = css.indexOf(start); if (i < 0) throw new Error(start); return vars(css.slice(i, css.indexOf('}', i))); };
const tokens = read('../../styles/tokens.css'), css = read('./skins.css');
const base = block(tokens, ':root {'), baseDark = { ...base, ...block(tokens, ':root[data-theme=dark]') };

const get = (v: Vars, k: string): string => { const x = v[k]; const m = /^var\(--(.+)\)$/.exec(x); return m ? get(v, m[1]) : x.length === 4 ? '#' + [...x.slice(1)].map((c) => c + c).join('') : x; };
const lum = (h: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

const TONES = ['anil', 'ceu', 'folha', 'sol', 'coral', 'uva', 'rosa', 'pedra'];
const TEXT = [...['ink', 'ink-2', 'ink-3', 'brand-ink', 'danger', 'ok'].flatMap((k) => [[k, 'bg'], [k, 'bg-sunk'], [k, 'bg-raised']]), ['brand', 'bg'], ['brand-ink', 'brand-soft'], ['ink-2', 'brand-soft'],
  ['on-brand', 'brand'], ['on-brand', 'brand-press'], ['rail-ink', 'rail'], ['rail-ink-2', 'rail'], ['rail-active-ink', 'rail-active'], ['on-sun', 'sun'],
  ...TONES.flatMap((t) => [[`${t}-ink`, `${t}-soft`], [`${t}-ink`, 'bg']]), ['sol-on', 'sol'], ['pedra-on', 'pedra'], ['anil-on', 'anil']];

const ids = [...new Set([...css.matchAll(/data-skin\]\[data-skin=([\w-]+)\]/g)].map((m) => m[1]))];
test('são seis temas', () => expect(ids).toHaveLength(6));
test.each(ids)('%s: contraste AA no claro e no escuro', (id) => {
  const R = `:root[data-skin][data-skin=${id}]`;
  const light = block(css, `${R}, `), dark = block(css, `${R}[data-theme=dark]`), system = block(css, `${R}:not([data-theme=light])`);
  expect(system).toEqual(dark);
  const bad: string[] = [];
  for (const [mode, v] of [['claro', { ...base, ...light }], ['escuro', { ...baseDark, ...dark }]] as const) {
    const need = (a: string, b: string, min: number) => { const r = ratio(get(v, a), get(v, b)); if (r < min) bad.push(`${mode} ${a}/${b} ${r.toFixed(2)}`); };
    for (const [a, b] of TEXT) need(a, b, 4.5);
    need('line-strong', 'bg', 3); need('sun', 'rail', 3);
  }
  for (const m of css.matchAll(new RegExp(`data-skin=${id}\\] \\.sky-(\\w+) \\{ --sky: (#\\w+)`, 'g'))) {
    // texto branco a 85% sobre o céu
    const mix = '#' + [1, 3, 5].map((i) => Math.round(255 * .85 + parseInt(m[2].slice(i, i + 2), 16) * .15).toString(16)).join('');
    if (ratio(mix, m[2]) < 4.5) bad.push(`céu ${m[1]} ${ratio(mix, m[2]).toFixed(2)}`);
  }
  expect(bad).toEqual([]);
});
test('a prévia do padrão repete tokens.css', () => {
  expect(base).toMatchObject(block(css, '.cq-sky[data-skin=padrao]')); expect(baseDark).toMatchObject(block(css, '.cq-sky.is-dark[data-skin=padrao]'));
});
