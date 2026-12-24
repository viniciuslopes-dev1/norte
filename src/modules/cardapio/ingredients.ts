/** Leitura de linhas de ingrediente ("1 1/2 xícara de leite"): ajustar porções e juntar para a compra. */
import { cap, fold } from '@/lib/dates';

const GLYPH: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };
const NUM = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?`;
const LINE = new RegExp(String.raw`^(${NUM})(?:\s*(?:a|-|–)\s*(${NUM}))?(?![\d/])\s*(.*)$`, 'i');
const METRIC = /^(kg|g|mg|ml|l|litros?|quilos?|gramas?)(?![\p{L}])\.?\s*/iu;
const CANON: Record<string, [string, number]> = {
  kg: ['g', 1000], quilo: ['g', 1000], quilos: ['g', 1000], g: ['g', 1], grama: ['g', 1], gramas: ['g', 1], mg: ['mg', 1],
  l: ['ml', 1000], litro: ['ml', 1000], litros: ['ml', 1000], ml: ['ml', 1],
};
const MEASURE = /^((?:colher(?:es)?|xícaras?|xicaras?|copos?|dentes?|latas?|caixas?|caixinhas?|pacotes?|maços?|ramos?|folhas?|fatias?|pitadas?|vidros?|garrafas?|pedaços?|potes?|cabeças?|talos?|saquinhos?|envelopes?|sachês?)(?:\s*(?:\([^)]*\)|de (?:sopa|chá|cha|café|cafe|sobremesa)))?)\s+(?:de |do |da )?(.+)$/i;

const toNum = (s: string): number => {
  const [a, b] = s.trim().split(/\s+(?=\d+\/)/);
  if (b) return Number(a) + toNum(b);
  if (a.includes('/')) { const [n, d] = a.split('/').map(Number); return d ? n / d : 0; }
  return /^\d{1,3}\.\d{3}$/.test(a) ? Number(a.replace('.', '')) : Number(a.replace(',', '.'));
};
interface Parsed { a: number; b?: number; rest: string }
function read(line: string): Parsed | null {
  const t = line.trim().replace(/(\d)?\s*([½¼¾⅓⅔])/g, (_, d, g) => `${d ? d + ' ' : ''}${GLYPH[g]}`);
  const m = LINE.exec(t); if (!m) return null;
  const a = toNum(m[1]); return a > 0 ? { a, b: m[2] ? toNum(m[2]) : undefined, rest: m[3] } : null;
}

const FRACTIONS: [number, string][] = [[0, ''], [1 / 4, '1/4'], [1 / 3, '1/3'], [1 / 2, '1/2'], [2 / 3, '2/3'], [3 / 4, '3/4'], [1, '']];
function show(n: number, metric: boolean): string {
  if (metric) return (n >= 10 ? Math.round(n) : Math.round(n * 100) / 100).toLocaleString('pt-BR', { useGrouping: false });
  const whole = Math.floor(n); const [v, label] = FRACTIONS.reduce((x, y) => (Math.abs(y[0] - (n - whole)) < Math.abs(x[0] - (n - whole)) ? y : x));
  if (Math.abs(v - (n - whole)) > .045 || (!whole && !v)) return String(Math.round(n * 100) / 100).replace('.', ',');
  return [whole + (v === 1 ? 1 : 0) || '', label].filter(Boolean).join(' ');
}

const single = (w: string) => /eses$/i.test(w) ? w.slice(0, -4) + 'ês' : /(ões|ães)$/i.test(w) ? w.slice(0, -3) + 'ão' : /[^aeiou](r|z|s)es$/i.test(w) || /(res|zes)$/i.test(w) ? w.slice(0, -2) : /[aeiou]ns$/i.test(w) ? w.slice(0, -2) + 'm' : /[aou]is$/i.test(w) && w.length > 4 ? w.slice(0, -2) + 'l' : /[aeoáéóê]s$/i.test(w) && w.length > 3 ? w.slice(0, -1) : w;
const many = (w: string) => /ês$/i.test(w) ? w.slice(0, -2) + 'eses' : /ão$/i.test(w) ? w.slice(0, -2) + (/^pão$/i.test(w) ? 'ães' : 'ões') : /m$/i.test(w) ? w.slice(0, -1) + 'ns' : /[rz]$/i.test(w) ? w + 'es' : /[ao]l$/i.test(w) ? w.slice(0, -1) + 'is' : /[aeiouáéóê]$/i.test(w) ? w + 's' : w;
const STOP = /^(de|do|da|dos|das|em|sem|com|para|por|a|e|ou|bem|tipo|cerca|\(.*|.*[^\p{L}].*)$/iu;
/** Concorda as palavras até a primeira preposição: "2 cebolas médias de..." */
function agree(rest: string, plural: boolean): string {
  let on = true;
  return rest.split(' ').map((w) => { if (!on) return w; const m = /^(\p{L}+),$/u.exec(w); if (m) { on = false; return (plural ? many : single)(m[1]) + ','; } if (STOP.test(w)) { on = false; return w; } return (plural ? many : single)(w); }).join(' ');
}

/** Multiplica a quantidade do começo da linha; linha sem número volta igual. */
export function scaleLine(line: string, factor: number): string {
  if (factor === 1) return line;
  const p = read(line); if (!p) return line;
  const metric = METRIC.test(p.rest); const top = p.b ?? p.a;
  const symbol = /^(kg|g|mg|ml|l)\b/i.test(p.rest);
  const rest = symbol || (top >= 2) === (top * factor >= 2) ? p.rest : agree(p.rest, top * factor >= 2);
  return `${show(p.a * factor, metric)}${p.b ? ` a ${show(p.b * factor, metric)}` : ''}${rest ? ' ' + rest : ''}`;
}

/** Tira o modo de preparo do nome: "cebola picada em cubos" vira "cebola". */
const clean = (s: string) => s.replace(/\([^)]*\)/g, ' ').split(/,| a gosto| para | em (?:cubos|rodelas|tiras|fatias|pedaços|lascas|ponto)/i)[0]
  .replace(/(^|\s)(?:bem |e )?(picad|ralad|fatiad|amassad|espremid|cortad|descascad|desfiad|cozid|batid|derretid|lavad|moíd[oa] na hora)[oa]?s?(?=\s|$)/gi, ' ')
  .replace(/\s+/g, ' ').replace(/ e$/, '').trim();
export const nameKey = (s: string) => fold(clean(s)).split(' ').map(single).join(' ');

export interface BuyItem { key: string; text: string; qty?: string }
/** Junta linhas de várias receitas, somando quando nome e unidade batem. */
export function mergeLines(lines: string[]): BuyItem[] {
  const map = new Map<string, { name: string; n: number; unit: string; label: string }>();
  for (const line of lines) {
    const p = read(line); let rest = p?.rest ?? line.trim(); let n = p ? p.b ?? p.a : 0; let unit = ''; let label = '';
    const metric = p && METRIC.exec(rest); const measure = !metric && MEASURE.exec(rest);
    if (metric) { const c = CANON[metric[1].toLowerCase()]; unit = c[0]; n *= c[1]; rest = rest.slice(metric[0].length); }
    else if (measure) { label = p ? measure[1] : ''; unit = p ? fold(single(measure[1].split(/[ (]/)[0]) + measure[1].replace(/^\S+/, '')).replace(/[()]|de /g, '').replace(/\s+/g, ' ') : ''; rest = measure[2]; }
    const name = clean(rest.replace(/^(de|do|da) /i, '')); if (!name || /^agua( |$)/.test(fold(name))) continue;
    const k = `${nameKey(name)}|${unit}`; const old = map.get(k);
    if (old) { old.n += n; if (n && !unit && old.n >= 2) old.name = agree(name, true); } else map.set(k, { name, n, unit, label });
  }
  const all = [...map].map(([k, v]) => ({ base: k.split('|')[0], ...v }));
  const measured = new Set(all.filter((x) => x.n).map((x) => x.base));
  return all.filter((x) => x.n || !measured.has(x.base)).map((x) => {
    let qty: string | undefined;
    if (x.n) {
      const big = (x.unit === 'g' || x.unit === 'ml') && x.n >= 1000;
      qty = big ? `${show(x.n / 1000, true)} ${x.unit === 'g' ? 'kg' : 'L'}` : x.label ? `${show(x.n, false)} ${agree(x.label, x.n >= 2)}` : `${show(x.n, !!x.unit)}${x.unit ? ' ' + x.unit : ''}`;
    }
    return { key: `${x.base}|${x.unit}`, text: cap(x.name), qty };
  }).sort((a, b) => a.text.localeCompare(b.text, 'pt-BR'));
}
