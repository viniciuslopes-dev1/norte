/** Markdown pequeno e seguro: só elementos React, sem HTML cru; links apenas http, https e mailto. */
import { memo, type ReactNode } from 'react';
import { cx } from '@/ui';

interface Line { n: number; t: string }
interface Ctx { compact?: boolean; onToggle?: (line: number) => void }

const LIST = /^(\s*)([-*+]|\d{1,9}[.)])(?:\s+(.*))?$/;
const TASK = /^\[([ xX])\](?:\s+(.*))?$/;
const FENCE = /^\s{0,3}(```|~~~)/;
const HEAD = /^(#{1,6})\s+(.*)$/;
const RULE = /^\s*(?:-(?:\s*-){2,}|\*(?:\s*\*){2,}|_(?:\s*_){2,})\s*$/;
const QUOTE = /^\s{0,3}>\s?/;
const startsBlock = (t: string) => !t.trim() || FENCE.test(t) || HEAD.test(t) || RULE.test(t) || QUOTE.test(t) || LIST.test(t);
const MAX_DEPTH = 8;

/** Endereço seguro ou null. 'site.com' vira https. */
export function safeHref(raw: string): string | null {
  const s = /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(raw) ? `https://${raw}` : raw;
  try { return ['http:', 'https:', 'mailto:'].includes(new URL(s).protocol) ? s : null; } catch { return null; }
}

const LINK = /\[([^\]\n]*)\]\(([^()\s]*(?:\([^()\s]*\)[^()\s]*)*)\)/y;
const URL_RE = /https?:\/\/[^\s<>]+/y;
const word = (c: string | undefined) => !!c && /[\p{L}\p{N}_]/u.test(c);
const TAGS = { '**': 'strong', __: 'strong', '~~': 's', '*': 'em', _: 'em' } as const;

function inline(s: string, ctx: Ctx, depth = 0): ReactNode[] {
  if (depth > MAX_DEPTH) return [s];
  const out: ReactNode[] = []; let buf = ''; let i = 0;
  const missing = new Set<string>(); // marcador sem par daqui em diante: evita varrer de novo
  const push = (n: ReactNode) => { if (buf) out.push(buf); buf = ''; out.push(n); };
  const close = (m: string, from: number) => {
    if (missing.has(m)) return -1;
    let j = s.indexOf(m, from);
    if (m.length === 1) while (j >= 0 && s[j + 1] === m) j = s.indexOf(m, j + 2);
    if (j < 0) missing.add(m);
    return j;
  };
  const anchor = (href: string, kids: ReactNode) => ctx.compact ? <u key={i}>{kids}</u> : <a key={i} href={href} {...(href.startsWith('mailto:') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{kids}</a>;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\' && /[\\`*_~[\]()#>!+.-]/.test(s[i + 1] ?? '')) { buf += s[i + 1]; i += 2; continue; }
    if (c === '`') {
      const j = close('`', i + 1);
      if (j > i + 1) { push(<code key={i}>{s.slice(i + 1, j)}</code>); i = j + 1; continue; }
    }
    if (c === '*' || c === '_' || c === '~') {
      const m = (s[i + 1] === c ? c + c : c) as keyof typeof TAGS; const T = TAGS[m]; const a = i + m.length;
      if (T && s[a] && !/\s/.test(s[a]) && !(c === '_' && word(s[i - 1]))) {
        const j = close(m, a);
        if (j > a && !/\s/.test(s[j - 1]) && !(c === '_' && word(s[j + m.length]))) { push(<T key={i}>{inline(s.slice(a, j), ctx, depth + 1)}</T>); i = j + m.length; continue; }
      }
      buf += m; i = a; continue;
    }
    if (c === '[' || (c === '!' && s[i + 1] === '[')) {
      LINK.lastIndex = c === '!' ? i + 1 : i; const m = LINK.exec(s); const href = m && safeHref(m[2]);
      if (m && href) { push(anchor(href, m[1] ? inline(m[1], ctx, MAX_DEPTH) : m[2])); i = LINK.lastIndex; continue; }
    }
    if (c === 'h' && !word(s[i - 1])) {
      URL_RE.lastIndex = i; const m = URL_RE.exec(s); const u = m?.[0].replace(/[.,;:!?)*_\]]+$/, '');
      if (u && safeHref(u)) { push(anchor(u, u.replace(/^https?:\/\//, ''))); i += u.length; continue; }
    }
    buf += c; i++;
  }
  if (buf) out.push(buf);
  return out;
}

function list(L: Line[], start: number, ctx: Ctx, depth: number): [ReactNode, number] {
  const first = LIST.exec(L[start].t)!; const base = first[1].length; const ordered = /\d/.test(first[2]);
  const items: { n: number; text: string; kids: Line[] }[] = []; let i = start;
  while (i < L.length) {
    const { t, n } = L[i]; const m = LIST.exec(t); const last = items[items.length - 1];
    if (!t.trim()) {
      let j = i; while (j < L.length && !L[j].t.trim()) j++;
      if (j < L.length && (/^\s{2,}/.test(L[j].t) || (LIST.test(L[j].t) && !RULE.test(L[j].t)))) { last?.kids.push(L[i]); i++; continue; }
      break;
    }
    if (last && /^\s*/.exec(t)![0].length >= base + 2) last.kids.push({ n, t: t.slice(base + 2) });
    else if (m && !RULE.test(t) && m[1].length >= base && /\d/.test(m[2]) === ordered) items.push({ n, text: m[3] ?? '', kids: [] });
    else break;
    i++;
  }
  const li = items.map(({ n, text, kids }) => {
    const task = TASK.exec(text); const sub = kids.length ? blocks(kids, ctx, depth + 1) : null;
    if (!task) return <li key={n} data-n={n}><span>{inline(text, ctx)}</span>{sub}</li>;
    const on = task[1] !== ' '; const body = <span>{inline(task[2] ?? '', ctx)}</span>;
    return <li key={n} data-n={n} className={cx('md-task', on && 'is-on')}>
      {ctx.compact ? <div><i className="md-box" aria-hidden />{body}</div> : <label><input type="checkbox" className="md-box" checked={on} disabled={!ctx.onToggle} onChange={() => ctx.onToggle?.(n)} />{body}</label>}{sub}
    </li>;
  });
  const k = L[start].n;
  return [ordered ? <ol key={k} start={parseInt(first[2], 10)}>{li}</ol> : <ul key={k}>{li}</ul>, i];
}

function blocks(L: Line[], ctx: Ctx, depth = 0): ReactNode[] {
  if (depth > MAX_DEPTH) return [<p key="fundo">{L.map((l) => l.t).join('\n')}</p>];
  const out: ReactNode[] = []; let i = 0;
  while (i < L.length) {
    const { t, n } = L[i]; let m: RegExpExecArray | null;
    if (!t.trim()) { i++; continue; }
    if ((m = FENCE.exec(t))) {
      let j = i + 1; while (j < L.length && !L[j].t.trim().startsWith(m[1])) j++;
      out.push(<pre key={n} data-n={n} tabIndex={ctx.compact ? undefined : 0}><code>{L.slice(i + 1, j).map((l) => l.t).join('\n')}</code></pre>); i = j + 1; continue;
    }
    if ((m = HEAD.exec(t))) { const H = (['h2', 'h3', 'h4'] as const)[Math.min(m[1].length, 3) - 1]; const T = ctx.compact ? 'strong' : H; out.push(<T key={n} data-n={n} className="md-h">{inline(m[2].replace(/\s#+\s*$/, ''), ctx)}</T>); i++; continue; }
    if (RULE.test(t)) { out.push(<hr key={n} />); i++; continue; }
    if (QUOTE.test(t)) {
      const q: Line[] = []; while (i < L.length && QUOTE.test(L[i].t)) { q.push({ n: L[i].n, t: L[i].t.replace(QUOTE, '') }); i++; }
      out.push(<blockquote key={n}>{blocks(q, ctx, depth + 1)}</blockquote>); continue;
    }
    if (LIST.test(t)) { const [node, j] = list(L, i, ctx, depth); out.push(node); i = j; continue; }
    const p = [t.trim()]; i++; while (i < L.length && !startsBlock(L[i].t)) p.push(L[i++].t.trim());
    out.push(<p key={n} data-n={n}>{inline(p.join('\n'), ctx)}</p>);
  }
  return out;
}

/** `compact`: prévia sem nada clicável (pode ficar dentro de um link). */
export const Markdown = memo(function Markdown({ text, compact, onToggle }: { text: string } & Ctx) {
  return <div className={cx('md', compact && 'md-mini')}>{blocks(text.split(/\r?\n/).map((t, n) => ({ n, t })), { compact, onToggle })}</div>;
});

/** Marca ou desmarca o item de checklist da linha `n`. */
export function toggleLine(body: string, n: number): string {
  const L = body.split('\n');
  if (L[n] !== undefined) L[n] = L[n].replace(/^((?:\s*>)*\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\]/, (_, a, x) => `${a}[${x === ' ' ? 'x' : ' '}]`);
  return L.join('\n');
}
