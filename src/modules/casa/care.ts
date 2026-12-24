/** Regras dos cuidados da casa: cômodos, frequência em palavras, feito, adiar e sugestões prontas. */
import { cap, diffDays, fold, relDay, shiftDay, today } from '@/lib/dates';
import { homeDue } from '@/lib/dayItems';
import { create, getDoc, remove, update } from '@/lib/store';
import type { Day, HomeTask } from '@/lib/types';
import { toast } from '@/ui';

export type Zone = 'telhado' | 'quarto' | 'banheiro' | 'escritorio' | 'sala' | 'cozinha' | 'lavanderia' | 'garagem' | 'quintal';
export type Filter = Zone | 'geral' | null;
export const ZONES: { id: Zone; label: string; words: string[] }[] = [
  { id: 'telhado', label: 'Telhado', words: ['telhado', 'caixa', 'sotao', 'forro', 'cobertura', 'laje'] },
  { id: 'quarto', label: 'Quarto', words: ['quarto', 'suite', 'closet'] },
  { id: 'banheiro', label: 'Banheiro', words: ['banheiro', 'lavabo'] },
  { id: 'escritorio', label: 'Escritório', words: ['escritorio', 'estudio', 'home office'] },
  { id: 'sala', label: 'Sala', words: ['sala'] },
  { id: 'cozinha', label: 'Cozinha', words: ['cozinha', 'copa', 'despensa'] },
  { id: 'lavanderia', label: 'Lavanderia', words: ['lavanderia', 'servico'] },
  { id: 'garagem', label: 'Garagem', words: ['garagem', 'carro'] },
  { id: 'quintal', label: 'Quintal', words: ['quintal', 'jardim', 'varanda', 'sacada', 'externa', 'piscina'] },
];
/** 'Quarto das crianças' acende o Quarto do desenho; o que não casa fica em 'geral'. */
export const zoneOf = (room?: string): Zone | 'geral' => { const r = fold(room ?? ''); return (r && ZONES.find((z) => z.words.some((w) => r.includes(w)))?.id) || 'geral'; };

/**
 * O prazo de homeDue nasce de lastDone, e o modelo não tem campo de adiamento. Para adiar, movemos lastDone
 * e guardamos a data verdadeira aqui ('' = nunca foi feito).
 */
type Care = HomeTask & { doneOn?: Day | '' };
export const doneOn = (h: HomeTask): Day | undefined => ((h as Care).doneOn ?? h.lastDone) || undefined;
const setCare = (id: string, p: Partial<Care>) => update('homeTasks', id, p as Partial<HomeTask>);

export const left = (h: HomeTask) => diffDays(homeDue(h), today());
export function dueText(h: HomeTask) {
  const n = left(h);
  if (n < 0) return n === -1 ? 'Venceu ontem' : `Atrasou ${-n} dias`;
  if (n === 0) return doneOn(h) ? 'É hoje' : 'Pode começar hoje';
  return relDay(homeDue(h));
}
const UNITS = [[365, 'ano', 'anos', 'todo ano'], [30, 'mês', 'meses', 'todo mês'], [7, 'semana', 'semanas', 'toda semana'], [1, 'dia', 'dias', 'todo dia']] as const;
export type Unit = 1 | 7 | 30 | 365;
export const splitEvery = (days: number): { n: number; unit: Unit } => { const u = UNITS.find(([d]) => days % d === 0)!; return { n: days / u[0], unit: u[0] }; };
export function every(days: number) { const { n, unit } = splitEvery(days); const u = UNITS.find((x) => x[0] === unit)!; return n === 1 ? u[3] : `a cada ${n} ${u[2]}`; }

export function markDone(h: HomeTask) {
  const prev: Partial<Care> = { lastDone: h.lastDone, doneOn: (h as Care).doneOn };
  setCare(h.id, { lastDone: today(), doneOn: undefined });
  toast(`Feito. Próxima vez: ${relDay(shiftDay(today(), h.everyDays)).toLowerCase()}`, { label: 'Desfazer', run: () => setCare(h.id, prev) });
}
export function snooze(h: HomeTask, days: number) {
  const prev: Partial<Care> = { lastDone: h.lastDone, doneOn: (h as Care).doneOn };
  const base = homeDue(h) > today() ? homeDue(h) : today(); const to = shiftDay(base, days);
  setCare(h.id, { lastDone: shiftDay(to, -h.everyDays), doneOn: doneOn(h) ?? '' });
  toast(`Adiado para ${relDay(to).toLowerCase()}`, { label: 'Desfazer', run: () => setCare(h.id, prev) });
}
export function removeCare(h: HomeTask) { toast(`${h.name} excluído`, { label: 'Desfazer', run: remove('homeTasks', h.id) }); }
export interface CareForm { name: string; room: string; everyDays: number; last: Day | ''; notes: string }
export function saveCare(id: string | undefined, f: CareForm) {
  const base = { name: f.name.trim(), room: f.room.trim() || undefined, everyDays: f.everyDays, notes: f.notes.trim() || undefined };
  const old = id ? getDoc('homeTasks', id) : undefined;
  if (!old) { create('homeTasks', { ...base, lastDone: f.last || undefined }); return; }
  // sem mexer na data, um adiamento continua valendo
  if ((doneOn(old) ?? '') === f.last && old.everyDays === f.everyDays) setCare(old.id, base);
  else setCare(old.id, { ...base, lastDone: f.last || undefined, doneOn: undefined });
}

export interface Tip { name: string; zone: Zone; days: number }
const tips = (zone: Zone, ...l: [string, number][]): Tip[] => l.map(([name, days]) => ({ name, zone, days }));
export const TIPS: Tip[] = [
  ...tips('quarto', ['Trocar roupa de cama', 7], ['Limpar filtro do ar', 90], ['Virar o colchão', 180], ['Lavar travesseiros', 180]),
  ...tips('banheiro', ['Lavar o banheiro', 7], ['Trocar toalhas', 7], ['Limpar o ralo', 30], ['Trocar escovas de dente', 90]),
  ...tips('cozinha', ['Limpar a geladeira', 30], ['Lavar o filtro da coifa', 60], ['Trocar refil do filtro de água', 180], ['Conferir a mangueira do gás', 365]),
  ...tips('sala', ['Aspirar sofá e tapete', 14], ['Limpar as janelas', 30], ['Lavar as cortinas', 180]),
  ...tips('lavanderia', ['Limpar o filtro da máquina', 30], ['Lavar a máquina por dentro', 60]),
  ...tips('escritorio', ['Organizar papéis', 30], ['Limpar teclado e computador', 60]),
  ...tips('telhado', ['Limpar a caixa d’água', 180], ['Limpar as calhas', 180], ['Dedetizar a casa', 365]),
  ...tips('garagem', ['Calibrar os pneus', 14], ['Revisar o carro', 365], ['Conferir a validade do extintor', 365]),
  ...tips('quintal', ['Regar as plantas', 3], ['Podar as plantas', 90], ['Adubar os vasos', 60]),
];
export const zoneLabel = (z: Filter) => (z === 'geral' ? 'Casa toda' : ZONES.find((x) => x.id === z)?.label ?? '');
/** `spread`: começa hoje e distribui o resto, para ninguém abrir o app com vinte atrasos. */
export function addTips(list: Tip[], spread: boolean) {
  const ids = list.map((t, i) => {
    const wait = spread ? Math.min(i * 3, Math.max(t.days, 7)) : 0;
    const c: Omit<Care, 'id' | 'createdAt' | 'updatedAt'> = { name: t.name, room: zoneLabel(t.zone), everyDays: t.days, ...(wait ? { lastDone: shiftDay(today(), wait - t.days), doneOn: '' } : {}) };
    return create('homeTasks', c).id;
  });
  toast(ids.length === 1 ? 'Cuidado adicionado' : `${ids.length} cuidados adicionados`, { label: 'Desfazer', run: () => { remove('homeTasks', ids); } });
}
export const everyCap = (d: number) => cap(every(d));
