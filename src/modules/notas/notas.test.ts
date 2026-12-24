import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { code, enter, prefix, wrap, type Edit } from './edit';
import { Markdown, safeHref, toggleLine } from './markdown';

const run = (v: string, e: Edit | null) => (e ? v.slice(0, e.from) + e.text + v.slice(e.to) : v);
const html = (text: string) => renderToStaticMarkup(createElement(Markdown, { text, onToggle: () => {} }));

describe('edição', () => {
  it('continua listas no Enter', () => {
    for (const [v, r] of [['- a', '- a\n- '], ['- [x] a', '- [x] a\n- [ ] '], ['9. a', '9. a\n10. '], ['> a', '> a\n> '], ['  - a', '  - a\n  - ']]) expect(run(v, enter(v, v.length, v.length))).toBe(r);
    expect(run('- a\n- ', enter('- a\n- ', 6, 6))).toBe('- a\n');
    expect(enter('texto', 5, 5)).toBeNull(); expect(enter('```\n- a', 7, 7)).toBeNull();
  });
  it('alterna marcadores', () => {
    expect(run('oi mundo', wrap('oi mundo', 3, 8, '**'))).toBe('oi **mundo**');
    expect(run('oi **mundo**', wrap('oi **mundo**', 5, 10, '**'))).toBe('oi mundo');
    expect(run('a\nb', prefix('a\nb', 0, 3, 'checklist'))).toBe('- [ ] a\n- [ ] b');
    expect(run('- [ ] a', prefix('- [ ] a', 7, 7, 'checklist'))).toBe('a');
    expect(run('- a', prefix('- a', 3, 3, 'titulo'))).toBe('# a');
    expect(run('a\nb', code('a\nb', 0, 3))).toBe('```\na\nb\n```');
  });
});
describe('markdown', () => {
  it('não deixa passar HTML nem link perigoso', () => {
    expect(html('<img src=x onerror=alert(1)>')).toContain('&lt;img');
    for (const u of ['javascript:alert(1)', ' JaVaScript:alert(1)', 'data:text/html,x', 'java\tscript:x', '//x.com']) expect(safeHref(u)).toBeNull();
    expect(html('[x](javascript:alert(1))')).not.toContain('<a');
    expect(html('[x](https://a.com/b_(c))')).toContain('href="https://a.com/b_(c)"');
  });
  it('formata trechos e blocos', () => {
    expect(html('**a *b* c** snake_case_x ~~d~~ `*e*`')).toBe('<div class="md"><p data-n="0"><strong>a <em>b</em> c</strong> snake_case_x <s>d</s> <code>*e*</code></p></div>');
    expect(html('- a\n  - b\n- c')).toBe('<div class="md"><ul><li data-n="0"><span>a</span><ul><li data-n="1"><span>b</span></li></ul></li><li data-n="2"><span>c</span></li></ul></div>');
    expect(html('2. a\n3. b')).toContain('<ol start="2">'); expect(html('a\n\n---\n# T')).toContain('<hr/><h2');
  });
  it('checklist atualiza só a própria linha', () => {
    expect(toggleLine('- [ ] a\n> - [x] b [ ]', 1)).toBe('- [ ] a\n> - [ ] b [ ]'); expect(toggleLine('- [ ] a', 0)).toBe('- [x] a');
  });
  it('aguenta texto hostil', () => {
    const t = performance.now(); for (const s of ['*', '[', '`', '> ', '_a', '~~', '**a', '- ', '  ']) html(s.repeat(5000)); html(Array.from({ length: 400 }, (_, i) => ' '.repeat(i * 2) + '- x').join('\n'));
    expect(performance.now() - t).toBeLessThan(3000);
  });
});
