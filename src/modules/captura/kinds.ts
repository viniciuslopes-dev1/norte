import { CalendarDays, CheckCircle2, ListChecks, NotebookPen, Repeat, Wallet, type LucideIcon } from 'lucide-react';
import type { Tone, TxCategory } from '@/lib/types';
import type { Kind } from './parse';

export const KINDS: { id: Kind; label: string; icon: LucideIcon; tone: Tone; module: string; create: string }[] = [
  { id: 'tarefa', label: 'Tarefa', icon: CheckCircle2, tone: 'folha', module: 'tarefas', create: 'Criar tarefa' },
  { id: 'compromisso', label: 'Compromisso', icon: CalendarDays, tone: 'anil', module: 'agenda', create: 'Marcar compromisso' },
  { id: 'gasto', label: 'Dinheiro', icon: Wallet, tone: 'coral', module: 'financas', create: 'Lançar' },
  { id: 'nota', label: 'Nota', icon: NotebookPen, tone: 'sol', module: 'notas', create: 'Salvar nota' },
  { id: 'lista', label: 'Lista', icon: ListChecks, tone: 'ceu', module: 'listas', create: 'Pôr na lista' },
  { id: 'habito', label: 'Hábito', icon: Repeat, tone: 'uva', module: 'habitos', create: 'Criar hábito' },
];
export const kindDef = (k: Kind) => KINDS.find((x) => x.id === k)!;
export const EXAMPLES: { text: string; kind: Kind }[] = [
  { text: 'dentista amanhã 15h', kind: 'compromisso' }, { text: 'gastei 45,90 no mercado', kind: 'gasto' },
  { text: 'pagar luz dia 10', kind: 'tarefa' }, { text: 'academia toda segunda e quarta 7h', kind: 'compromisso' },
  { text: 'leite, ovos e pão na lista do mercado', kind: 'lista' }, { text: 'ideia: jantar temático no sábado', kind: 'nota' },
  { text: 'estudar 1h amanhã #estudos', kind: 'tarefa' }, { text: 'hábito: ler 20 minutos', kind: 'habito' },
];
export const CAT: Record<TxCategory, string> = { moradia: 'Moradia', mercado: 'Mercado', 'comer-fora': 'Comer fora', transporte: 'Transporte', saude: 'Saúde', lazer: 'Lazer', educacao: 'Educação', assinaturas: 'Assinaturas', compras: 'Compras', salario: 'Salário', extra: 'Extra', outros: 'Outros' };
