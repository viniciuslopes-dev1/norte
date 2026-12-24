/** Entende uma frase em português e devolve o que criar. Puro: nada de loja nem de relógio, `now` vem de fora. */
import type { CalEvent, Day, Recurrence, Task, Tone, TxCategory } from '@/lib/types';
import { parseItem } from '@/modules/listas/sections';
import { Scanner, foldKeep, upFirst } from './text';
import { readWhen } from './when';

export type Kind = 'tarefa' | 'compromisso' | 'gasto' | 'nota' | 'lista' | 'habito';
type Item = ReturnType<typeof parseItem>;
export interface Parsed {
  kind: Kind; title: string;
  day?: Day; endDay?: Day; time?: string; endTime?: string; minutes?: number; recurrence?: Recurrence; reminder?: number;
  priority: Task['priority']; tags: string[];
  eventKind: CalEvent['kind']; tone: Tone;
  cents?: number; flow: 'saida' | 'entrada'; category: TxCategory; account?: string;
  body: string;
  listName?: string; items: Item[];
  target?: number; unit?: string;
  /** trechos do texto original que viraram dado */
  spans: [number, number][];
}

const EVENTS: [CalEvent['kind'], Tone, RegExp][] = [
  ['reuniao', 'anil', /\b(reuniao|call|daily|entrevista|apresentacao|alinhamento)\b/],
  ['consulta', 'coral', /\b(dentista|medic[oa]|consulta|exames?|terapia|psicolog[oa]|oftalmo\w*|dermato\w*|vacina|pediatra|nutricionista|fisio\w*|cardiologista|veterinario|ortopedista|ginecologista)\b/],
  ['aula', 'uva', /\b(aula|curso|prova|faculdade|palestra|workshop)\b/],
  ['treino', 'folha', /\b(academia|treino|corrida|pilates|yoga|ioga|natacao|futebol|crossfit|musculacao|volei|tenis|personal)\b/],
  ['viagem', 'ceu', /\b(viagem|voo|embarque|check-?in)\b/],
  ['evento', 'rosa', /\b(aniversario|festa|show|casamento|churrasco|cinema|almoco|jantar|cafe com|happy hour|jogo|missa|culto|feriado|evento|encontro|barbeiro|cabeleireir[oa]|manicure|salao|ferias|formatura|batizado|visita)\b/],
];
const CATS: [TxCategory, RegExp][] = [
  ['assinaturas', /\b(netflix|spotify|assinatura|streaming|prime|disney|icloud|youtube|internet|celular|plano)\b/],
  ['transporte', /\b(uber|99|taxi|gasolina|combustivel|posto|estacionamento|pedagio|onibus|metro|passagem|oficina|mecanico|carro)\b/],
  ['saude', /\b(farmacia|remedios?|medic[oa]|dentista|consulta|exames?|terapia|academia|hospital)\b/],
  ['comer-fora', /\b(almoco|jantar|lanche|restaurante|pizza|ifood|hamburguer|cafe|cafeteria|bar|sorvete|acai|padaria|delivery|cerveja|sushi|pastel)\b/],
  ['mercado', /\b(mercado|supermercado|feira|hortifruti|acougue|atacadao|carrefour|pao|leite|carne)\b/],
  ['moradia', /\b(aluguel|condominio|luz|energia|agua|gas|iptu|faxina|diarista)\b/],
  ['lazer', /\b(cinema|show|jogo|viagem|hotel|ingresso|festa|parque|teatro|steam|netshoes)\b/],
  ['educacao', /\b(curso|livros?|faculdade|escola|mensalidade|aula|material escolar)\b/],
  ['compras', /\b(roupas?|camis\w+|calcas?|tenis|sapatos?|presentes?|shopee|amazon|mercado livre|loja|shopping|celular novo|moveis)\b/],
];
const NOT_VERB = /^(bar|lugar|lar|mar|par|celular|hangar|jantar|almocar|treinar|viajar|encontrar|militar|professor|setor|valor|calor|amor|flor|andar|dolar|colar|pilar|radar|solar|escolar|familiar|curricular|qualquer|hamburguer|mulher|poder|prazer|dever|uber|senhor|doutor|jantar)$/;

const MONEY = '(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)(?:\\s*(mil|k)\\b)?';
const toCents = (n: string, mil?: string) => {
  const v = /\.\d{3}/.test(n) ? n.replace(/\./g, '').replace(',', '.') : n.replace(',', '.');
  return Math.round(Number(v) * (mil ? 1000 : 1) * 100);
};
const COIN = '(?:reais|real|contos?|pilas?|pratas?|mangos|paus)';
function readMoney(s: Scanner, loose: boolean): number | undefined {
  let c: number | undefined; const set = (m: RegExpExecArray) => { c = toCents(m[1], m[2]) + (m[3] ? +m[3] : 0); if (!c) { c = undefined; return false; } };
  const pre = '(?:\\b(?:por|de|no valor de|deu)\\s+)?'; const cents = '(?:\\s+e\\s+(\\d{1,2})(?:\\s+centavos)?\\b)?';
  s.take(`${pre}r\\$\\s*${MONEY}`, set) || s.take(`${pre}(?<![\\d.,/:])\\b${MONEY}\\s*(?:de\\s+)?${COIN}\\b${cents}`, set)
  || s.take('(?:\\bpor\\s+)?\\b(\\d{1,2})\\s+centavos\\b', (m) => { c = +m[1]; })
  || s.take(`${pre}(?<![\\d.,/:])\\b(\\d{1,3}(?:\\.\\d{3})*,\\d{2}|\\d+,\\d{2})(?![\\d.,])()()(?!\\s*(?:kg|km|l|m|g)\\b)`, set)
  || (loose && (s.take(`\\bpor\\s+${MONEY}(?![\\w/:%])`, set) || s.take(`(?<![\\d.,/:])\\b${MONEY}(?=\\s*(?:$|\\u0001|[,!#]|(?:n[oa]s?|d[oae]s?|em|com|por|pel[oa]|pr[oa]|para)\\b))`, set) || s.take(`(?<=^[\\u0001\\s]*)${MONEY}(?![\\w/:%])`, set)));
  return c;
}

/** "2 kg de carne, ovos e café": a quantidade sai com o mesmo leitor da tela de Listas. */
export const parseItems = (t: string): Item[] => t.split(/[,;\n]|\s+e\s+(?!meia\b)/i).map((x) => x.trim().replace(/^(?:e|os|as|uns|umas)\s+/i, '').replace(/[.!\s]+$/, '')).filter(Boolean).map(parseItem);

const NOTE = /^\s*(ideia|nota|anotacao|anotar|anota(?:\s+ai)?|pensamento)\s*(?::|-\s|,\s)\s*/;
const HABIT = /^\s*(?:(?:novo|criar)\s+)?habito(?:\s+de)?\s*:?\s+/;
const IN_LIST = /\s*\b(?:n[ao]|pra|para a|em|a)\s+(?:minha\s+)?lista(?:\s+d[eoa]s?)?(?:\s+([^:,]+?))?\s*[.!]?\s*$/;
const LIST_HEAD = /^\s*(?:n?a\s+)?lista(?:\s+d[eoa]s?)?(?:\s+([^:,]{1,40}?))?\s*:\s*/;
const ADD = /^\s*(?:adicionar?|colocar?|coloca|bota(?:r)?|por|poe|comprar?|anotar?|inclui(?:r)?|add)\s+/;

/** `force` relê a frase como o tipo escolhido pela pessoa. */
export function parse(input: string, now: Date, force?: Kind): Parsed {
  const text = input.normalize('NFC'); const s = new Scanner(text); const low = s.low;
  const p: Parsed = { kind: 'tarefa', title: '', priority: 3, tags: [], eventKind: 'evento', tone: 'sol', flow: 'saida', category: 'outros', body: '', items: [], spans: [] };
  const tag = () => { while (s.take('(?<!\\S)#([^\\s#,;.!]+)', (m) => { p.tags.push(text.slice(m.index + 1, m.index + m[0].length).toLowerCase()); })); };
  const done = () => { p.spans = s.spans(); return p; };

  const note = NOTE.exec(low);
  if (force === 'nota' || (!force && note)) {
    p.kind = 'nota'; if (note) { s.erase(0, note[0].length); if (note[1] === 'ideia') p.tags.push('ideia'); }
    tag(); const t = s.rest(); const cut = t.length > 70 ? /^(.{12,70}?)(?:[.:;!?\n]|,\s|\s(?=\S*$))/s.exec(t)?.[1] ?? t.slice(0, 60).replace(/\s\S*$/, '') : t;
    p.title = upFirst(cut === t ? t : cut.trim().replace(/(?:\s+(?:d?[oae]s?|em|n[oa]s?|que|com|para|por|um|uma))+$/i, '')); p.body = cut === t ? '' : upFirst(t); return done();
  }

  const head = LIST_HEAD.exec(low); const tail = head ? null : IN_LIST.exec(low);
  // "ligar para a lista" não é compra; "a lista" sozinho só vale depois de um verbo de adicionar
  const listed = !!head || (!!tail && tail.index > 0 && !(tail[0].trim().startsWith('a ') && !ADD.test(low)));
  if (force === 'lista' || (!force && listed)) {
    p.kind = 'lista'; const m = head ?? (listed ? tail : null);
    if (m) { if (m[1]) { const at = low.indexOf(m[1], m.index + m[0].indexOf('lista') + 5); p.listName = upFirst(text.slice(at, at + m[1].length).trim()); } s.erase(m.index, m.index + m[0].length); }
    const v = ADD.exec(s.low); if (v) s.erase(0, v[0].length);
    tag(); p.items = parseItems(s.rest()); p.title = p.items.map((i) => i.text).join(', '); return done();
  }

  const habit = HABIT.exec(low); if (habit) s.erase(0, habit[0].length);
  let hinted = (habit ? 'habito' : undefined) as Kind | undefined;
  if (!hinted) {
    s.take(/^\s*(tarefa|compromisso|evento|gasto|despesa)\s*:\s*/, (m) => { hinted = m[1] === 'tarefa' ? 'tarefa' : m[1][0] === 'g' || m[1][0] === 'd' ? 'gasto' : 'compromisso'; })
    || s.take(/^\s*(?:me\s+)?(?:lembr(?:ar?|e|ete)|avis(?:ar?|e))(?:-me)?(?:\s+de\s+|\s+que\s+|\s*:\s*|\s+)(?!\d)/, () => { hinted = 'tarefa'; })
    || s.take(/^\s*(?:eu\s+)?(?:preciso|tenho que|tenho de|devo)\s+(?:de\s+)?/) || s.take(/^\s*(?:eu\s+)?tenho\s+(?:uma?\s+)?/) || s.take(/^\s*(?:agendar|marcar)\s+(?:uma?\s+)?(?=[^]*\d)/, (m) => EVENTS.some(([, , re]) => re.test(low.slice(m[0].length))) || false);
  }

  /* Dinheiro */
  const verbOut = /\b(gastei|paguei|comprei|custou|torrei|gasto|despesa)\b/; const verbIn = /\b(recebi|ganhei|vendi|entrou|caiu|recebimento)\b|^\s*(salario|freela|reembolso|bonus|comissao)\b/;
  const first = /^[\s\u0001]*([a-z-]+)/.exec(s.low)?.[1] ?? ''; const isVerb = /[aei]r$/.test(first) && !NOT_VERB.test(first);
  const spoken = verbOut.test(low) || verbIn.test(low) || hinted === 'gasto' || force === 'gasto';
  const future = /\b(amanha|que vem|daqui|todo|toda|proxim[oa])\b/.test(low);
  // "uber 23": coisa que se paga seguida só de um número
  const short = !isVerb && !future && /^\s*[a-z]+(?: [a-z]+)? \d{2,4}\s*$/.test(low) && !/\bdia\b/.test(low) && CATS.some(([c, re]) => ['transporte', 'mercado', 'comer-fora', 'assinaturas'].includes(c) && re.test(low));
  if ((!force || force === 'gasto') && hinted !== 'tarefa' && hinted !== 'habito' && hinted !== 'compromisso' && (spoken || short || (!isVerb && !future && !/\d\s?h\b|\d:\d\d/.test(low)))) {
    const before = s.low; let c = readMoney(s, false);
    let when = spoken && !c ? readWhen(s, now, { verb: false, past: true }) : undefined;
    if (!c && (spoken || short)) c = readMoney(s, true);
    if (c || force === 'gasto') {
      when ??= readWhen(s, now, { verb: false, past: true });
      p.kind = 'gasto'; p.cents = c; p.day = when.day; p.flow = verbIn.test(low) ? 'entrada' : 'saida';
      s.take(/\b(?:n[oa]|em|com|por|via|pelo)\s+(?:o\s+|meu\s+)?(cartao(?:\s+de\s+(?:credito|debito))?|credito|debito|pix|dinheiro)\b/, (m) => { p.account = /cartao|credito/.test(m[1]) && !/debito/.test(m[1]) ? 'Cartão' : m[1] === 'pix' ? 'Pix' : m[1] === 'dinheiro' ? 'Dinheiro' : 'Débito'; });
      tag(); s.take(/!+/); s.take(/\b(?:eu\s+)?(gastei|paguei|comprei|custou|torrei|recebi|ganhei|vendi|entrou|caiu)\b(?:\s+(?:um|uma|uns|umas)\b)?/);
      p.title = upFirst(s.rest().replace(/^(?:(?:no|na|nos|nas|em|de|do|da|dos|das|com|pelo|pela|o|a|os|as|pro|pra|para)\s+)+/i, '')) || (p.flow === 'entrada' ? 'Recebimento' : 'Gasto');
      const t = foldKeep(p.title); p.category = p.flow === 'entrada' ? (/\bsalario\b/.test(low) ? 'salario' : 'extra') : CATS.find(([, re]) => re.test(t))?.[0] ?? 'outros';
      return done();
    }
    s.low = before;
  }

  /* Tarefa, compromisso ou hábito */
  tag();
  s.take(/(!{1,3})(?=\s|\u0001|$)/, (m) => { p.priority = m[1].length > 1 ? 1 : 2; }) || s.take(/\b(?:prioridade\s+(alta|baixa)|(urgente))\s*$/, (m) => { p.priority = m[2] ? 1 : m[1] === 'alta' ? 2 : 4; });
  const w = readWhen(s, now, { verb: isVerb && force !== 'compromisso', past: false });
  Object.assign(p, { day: w.day, endDay: w.endDay, time: w.time, endTime: w.endTime, minutes: w.minutes, recurrence: w.recurrence, reminder: w.reminder });
  const title = s.rest(); const t = foldKeep(title); const ev = EVENTS.find(([, , re]) => re.test(t));
  if (ev) { p.eventKind = ev[0]; p.tone = ev[1]; }
  const birthday = /\baniversario\b/.test(t) && !!w.day && !isVerb; if (birthday && !w.recurrence && !w.time && w.explicitDay) p.recurrence = { freq: 'yearly', interval: 1 };
  const event = !isVerb && (w.range || !!w.endDay || !!w.time || (!!w.day && !!ev)) || w.range;
  p.kind = force ?? hinted ?? (event ? 'compromisso' : 'tarefa');
  if (p.kind === 'habito') {
    let name = title; const q = /\b(\d{1,3})\s+(copos?|vezes|p[aá]ginas?)\b(?:\s+d[eoa]\b)?/i.exec(name);
    if (q && +q[1] > 1) { p.target = +q[1]; p.unit = q[2].toLowerCase(); name = name.replace(q[0], ' ').replace(/\s+/g, ' ').trim(); }
    p.title = upFirst(name + (p.minutes ? ` ${p.minutes} minutos` : ''));
  } else p.title = upFirst(title);
  return done();
}
