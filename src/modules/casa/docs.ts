import { Car, FileSignature, FileText, IdCard, ReceiptText, ShieldCheck, type LucideIcon } from 'lucide-react';
import { diffDays, fmt, shiftDay, today } from '@/lib/dates';
import { newTask } from '@/lib/actions';
import { openTask } from '@/app/overlay';
import { remove } from '@/lib/store';
import type { DocItem, Tone } from '@/lib/types';
import { toast } from '@/ui';

export const KINDS: { id: DocItem['kind']; label: string; many: string; icon: LucideIcon; tone: Tone }[] = [
  { id: 'documento', label: 'Documento', many: 'Documentos', icon: IdCard, tone: 'anil' }, { id: 'garantia', label: 'Garantia', many: 'Garantias', icon: ReceiptText, tone: 'folha' },
  { id: 'contrato', label: 'Contrato', many: 'Contratos', icon: FileSignature, tone: 'uva' }, { id: 'seguro', label: 'Seguro', many: 'Seguros', icon: ShieldCheck, tone: 'ceu' },
  { id: 'veiculo', label: 'Veículo', many: 'Veículo', icon: Car, tone: 'rosa' }, { id: 'outro', label: 'Outro', many: 'Outros', icon: FileText, tone: 'pedra' },
];
export const kindOf = (d: DocItem) => KINDS.find((k) => k.id === d.kind) ?? KINDS[5];
export type State = 'vencido' | 'logo' | 'ok' | 'livre';
export const stateOf = (d: DocItem): State => { if (!d.expires) return 'livre'; const n = diffDays(d.expires, today()); return n < 0 ? 'vencido' : n <= d.warnDays ? 'logo' : 'ok'; };
export function span(n: number) {
  if (n < 60) return n === 1 ? '1 dia' : `${n} dias`;
  if (n < 730) return `${Math.round(n / 30.4)} meses`;
  return `${Math.floor(n / 365.25)} anos`;
}
export function expiresText(d: DocItem) {
  if (!d.expires) return 'Não vence'; const n = diffDays(d.expires, today()); const date = fmt(d.expires, "d 'de' MMM 'de' yyyy");
  return n === 0 ? 'Vence hoje' : n < 0 ? `Venceu há ${span(-n)}, em ${date}` : `Vence em ${span(n)}, ${date}`;
}
/** Mesma validade, mesma tarefa: tocar duas vezes não duplica. */
export const renewId = (d: DocItem) => `renovar-${d.id}-${d.expires}`;
export function createRenewal(d: DocItem) {
  const id = renewId(d); const warn = shiftDay(d.expires!, -d.warnDays); const soon = shiftDay(today(), 7);
  const due = warn > today() ? warn : d.expires! < today() ? today() : d.expires! < soon ? d.expires! : soon;
  newTask({ id, title: `Renovar: ${d.name}`, due, priority: d.expires! < today() ? 1 : 2, notes: [expiresText(d), d.where && `Guardado em: ${d.where}`].filter(Boolean).join('\n') });
  toast(`Tarefa criada para ${fmt(due, "d 'de' MMM")}`, { label: 'Ver', run: () => openTask({ id }) });
}
export function removeDoc(d: DocItem) { toast(`${d.name} excluído`, { label: 'Desfazer', run: remove('docs', d.id) }); }
