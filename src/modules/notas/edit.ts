/** Edições de texto puras: recebem o valor e a seleção, devolvem o trecho a trocar e a nova seleção. */
export interface Edit { from: number; to: number; text: string; s: number; e: number }
export type LineKind = 'titulo' | 'lista' | 'checklist' | 'citacao';

const lineStart = (v: string, i: number) => v.lastIndexOf('\n', i - 1) + 1;
const lineEnd = (v: string, i: number) => { const j = v.indexOf('\n', i); return j < 0 ? v.length : j; };

/** Envolve a seleção com um marcador, ou tira se já estiver envolvida. */
export function wrap(v: string, s: number, e: number, m: string): Edit {
  while (s < e && /\s/.test(v[s])) s++;
  while (e > s && /\s/.test(v[e - 1])) e--;
  const k = m.length; const sel = v.slice(s, e);
  if (v.slice(s - k, s) === m && v.slice(e, e + k) === m) return { from: s - k, to: e + k, text: sel, s: s - k, e: e - k };
  if (sel.length > 2 * k && sel.startsWith(m) && sel.endsWith(m)) return { from: s, to: e, text: sel.slice(k, -k), s, e: e - 2 * k };
  return { from: s, to: e, text: m + sel + m, s: s + k, e: e + k };
}
export function code(v: string, s: number, e: number): Edit {
  const sel = v.slice(s, e);
  if (!sel.includes('\n')) return wrap(v, s, e, '`');
  const a = lineStart(v, s); const b = lineEnd(v, e);
  return { from: a, to: b, text: `\`\`\`\n${v.slice(a, b)}\n\`\`\``, s: a + 4, e: b + 4 };
}
export function link(v: string, s: number, e: number): Edit {
  const sel = v.slice(s, e).trim();
  if (/^(https?:\/\/|mailto:)\S+$/.test(sel)) return { from: s, to: e, text: `[texto](${sel})`, s: s + 1, e: s + 6 };
  const label = sel || 'texto'; const at = s + label.length + 3;
  return { from: s, to: e, text: `[${label}](https://)`, s: at, e: at + 8 };
}

const MARK = /^(\s*)(?:[-*+] \[[ xX]\] |[-*+] |\d+[.)] |> |#{1,6} )?/;
const HAS: Record<LineKind, RegExp> = { titulo: /^\s*#{1,6} /, lista: /^\s*[-*+] (?!\[[ xX]\] )/, checklist: /^\s*[-*+] \[[ xX]\] /, citacao: /^\s*> / };
/** Aplica ou tira um marcador nas linhas da seleção. Título alterna grande, médio e nenhum. */
export function prefix(v: string, s: number, e: number, kind: LineKind): Edit {
  const a = lineStart(v, s); const b = lineEnd(v, e > s && v[e - 1] === '\n' ? e - 1 : e);
  const lines = v.slice(a, b).split('\n'); const real = lines.filter((l) => l.trim());
  const all = real.length > 0 && real.every((l) => HAS[kind].test(l));
  let mark = { titulo: '# ', lista: '- ', checklist: '- [ ] ', citacao: '> ' }[kind];
  if (all) mark = kind === 'titulo' && real.every((l) => /^\s*# /.test(l)) ? '## ' : '';
  const out = lines.map((l) => (l.trim() || lines.length === 1 ? l.replace(MARK, (_, sp) => sp + mark) : l)); const text = out.join('\n');
  if (s === e) { const c = Math.max(a, s + text.length - (b - a)); return { from: a, to: b, text, s: c, e: c }; }
  return { from: a, to: b, text, s: a, e: a + text.length };
}

/** Enter dentro de lista, checklist ou citação continua o marcador; em item vazio, encerra. null = Enter comum. */
export function enter(v: string, s: number, e: number): Edit | null {
  if (s !== e) return null;
  const a = lineStart(v, s); const line = v.slice(a, lineEnd(v, s));
  const m = /^(\s*(?:> ?)*)(?:([-*+]|\d+[.)])( +)(\[[ xX]\] +)?)?/.exec(line)!;
  if (!m[0].trim() || s - a < m[0].length) return null;
  if ((v.slice(0, a).match(/^\s{0,3}(```|~~~)/gm)?.length ?? 0) % 2) return null;
  if (!line.slice(m[0].length).trim()) return { from: a, to: a + line.length, text: '', s: a, e: a };
  const num = m[2] && /^\d+/.exec(m[2]);
  const next = `\n${m[1]}${num ? Number(num[0]) + 1 + m[2].slice(num[0].length) : m[2] ?? ''}${m[3] ?? ''}${m[4] ? '[ ] ' : ''}`;
  return { from: s, to: s, text: next, s: s + next.length, e: s + next.length };
}

/** Troca o trecho pelo caminho nativo, para o Ctrl+Z do navegador continuar valendo. */
export function apply(ta: HTMLTextAreaElement, ed: Edit) {
  ta.focus(); ta.setSelectionRange(ed.from, ed.to);
  let ok = false;
  try { ok = ed.from === ed.to && !ed.text ? true : document.execCommand(ed.text ? 'insertText' : 'delete', false, ed.text); } catch { /* segue para o plano B */ }
  if (!ok) { ta.setRangeText(ed.text, ed.from, ed.to, 'end'); ta.dispatchEvent(new Event('input', { bubbles: true })); }
  ta.setSelectionRange(ed.s, ed.e);
}
