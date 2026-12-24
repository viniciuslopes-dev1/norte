/** Texto que vai sendo "consumido": cada trecho entendido vira BLANK, sem mudar o comprimento (os índices valem para o original). */
export const BLANK = '\u0001';
/** minúsculas sem acento, letra a letra, preservando o comprimento */
export const foldKeep = (s: string) => Array.from({ length: s.length }, (_, i) => {
  const c = s[i].normalize('NFD')[0].toLowerCase(); return c.length === 1 ? c : s[i];
}).join('');

export class Scanner {
  readonly raw: string; low: string;
  constructor(text: string) { this.raw = text; this.low = foldKeep(text); }
  /** Procura; se `use` não devolver false, o trecho é consumido. */
  take(re: string | RegExp, use: (m: RegExpExecArray) => unknown = () => true): boolean {
    const r = new RegExp(re, typeof re === 'string' ? 'g' : 'g' + re.flags.replace('g', ''));
    for (let m = r.exec(this.low); m; m = r.exec(this.low)) {
      if (!m[0]) { r.lastIndex++; continue; }
      if (use(m) !== false) { this.erase(m.index, m.index + m[0].length); return true; }
    }
    return false;
  }
  erase(a: number, b: number) { this.low = this.low.slice(0, a) + BLANK.repeat(b - a) + this.low.slice(b); }
  spans(): [number, number][] {
    const out: [number, number][] = [];
    for (const m of this.low.matchAll(/\u0001[\u0001\s]*/g)) {
      const s = this.raw.slice(m.index, m.index + m[0].length); const lead = s.length - s.trimStart().length;
      if (s.trim()) out.push([m.index + lead, m.index + s.trimEnd().length]);
    }
    return out;
  }
  /** O que sobrou, sem conectivos pendurados onde um trecho saiu. */
  rest(): string {
    let s = Array.from({ length: this.raw.length }, (_, i) => (this.low[i] === BLANK ? BLANK : this.raw[i])).join('');
    const hang = '(?:em|no|na|nos|nas|às|as|à|a|ao|o|de|do|da|para|pra|pro|até|dia|e|por|com|que)';
    s = s.replace(/[\s,;]*\u0001[\u0001\s,;.]*/g, ` ${BLANK} `);
    for (let prev = ''; prev !== s;) { prev = s; s = s.replace(new RegExp(`(^|\\s)${hang}\\s*${BLANK}\\s*$`, 'i'), ` ${BLANK} `); }
    s = s.replace(new RegExp(BLANK, 'g'), ' ').replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
    return s.replace(/^[,;:.\-\s]+|[,;:\-\s]+$/g, '');
  }
}
export const upFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
