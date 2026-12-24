import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import { BookOpen, CalendarDays, CheckCircle2, Compass, HeartPulse, Home, Landmark, ListChecks, NotebookPen, PenLine, Repeat, Settings2, Sunrise, Target, Timer, Trophy, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { Tone } from '@/lib/types';

export interface ModuleDef { id: string; label: string; icon: LucideIcon; tone: Tone; group: 'dia' | 'mim' | 'vida' | 'sistema'; about: string; View: LazyExoticComponent<ComponentType<{ param?: string }>> }
export const MODULES: ModuleDef[] = [
  { id: 'hoje', label: 'Hoje', icon: Sunrise, tone: 'sol', group: 'dia', about: 'Seu dia num olhar', View: lazy(() => import('@/modules/hoje')) },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays, tone: 'anil', group: 'dia', about: 'Compromissos e calendário', View: lazy(() => import('@/modules/agenda')) },
  { id: 'tarefas', label: 'Tarefas', icon: CheckCircle2, tone: 'folha', group: 'dia', about: 'Projetos, prazos e prioridades', View: lazy(() => import('@/modules/tarefas')) },
  { id: 'notas', label: 'Notas', icon: NotebookPen, tone: 'sol', group: 'dia', about: 'Ideias, textos e cadernos', View: lazy(() => import('@/modules/notas')) },
  { id: 'habitos', label: 'Hábitos', icon: Repeat, tone: 'coral', group: 'mim', about: 'Rotina e sequências', View: lazy(() => import('@/modules/habitos')) },
  { id: 'metas', label: 'Metas', icon: Target, tone: 'uva', group: 'mim', about: 'Objetivos com etapas', View: lazy(() => import('@/modules/metas')) },
  { id: 'foco', label: 'Foco', icon: Timer, tone: 'coral', group: 'mim', about: 'Cronômetro pomodoro', View: lazy(() => import('@/modules/foco')) },
  { id: 'diario', label: 'Diário', icon: PenLine, tone: 'rosa', group: 'mim', about: 'Humor, gratidão e memórias', View: lazy(() => import('@/modules/diario')) },
  { id: 'saude', label: 'Saúde', icon: HeartPulse, tone: 'ceu', group: 'mim', about: 'Água, sono, peso e remédios', View: lazy(() => import('@/modules/saude')) },
  { id: 'conquistas', label: 'Conquistas', icon: Trophy, tone: 'sol', group: 'mim', about: 'Nível, sóis e recompensas', View: lazy(() => import('@/modules/conquistas')) },
  { id: 'financas', label: 'Finanças', icon: Landmark, tone: 'folha', group: 'vida', about: 'Gastos, contas e cofrinhos', View: lazy(() => import('@/modules/financas')) },
  { id: 'listas', label: 'Listas', icon: ListChecks, tone: 'sol', group: 'vida', about: 'Compras, malas e o que for', View: lazy(() => import('@/modules/listas')) },
  { id: 'cardapio', label: 'Cardápio', icon: UtensilsCrossed, tone: 'coral', group: 'vida', about: 'Refeições da semana e receitas', View: lazy(() => import('@/modules/cardapio')) },
  { id: 'casa', label: 'Casa e documentos', icon: Home, tone: 'ceu', group: 'vida', about: 'Manutenção, garantias e vencimentos', View: lazy(() => import('@/modules/casa')) },
  { id: 'pessoas', label: 'Pessoas', icon: Users, tone: 'rosa', group: 'vida', about: 'Aniversários e contatos', View: lazy(() => import('@/modules/pessoas')) },
  { id: 'biblioteca', label: 'Biblioteca', icon: BookOpen, tone: 'uva', group: 'vida', about: 'Livros, filmes, séries e cursos', View: lazy(() => import('@/modules/biblioteca')) },
  { id: 'revisao', label: 'Revisão', icon: Compass, tone: 'anil', group: 'sistema', about: 'Balanço da semana e gráficos', View: lazy(() => import('@/modules/revisao')) },
  { id: 'ajustes', label: 'Ajustes', icon: Settings2, tone: 'pedra', group: 'sistema', about: 'Conta, tema, backup e avisos', View: lazy(() => import('@/modules/ajustes')) },
];
export const GROUPS = [{ id: 'dia', label: 'Meu dia' }, { id: 'mim', label: 'Cuidar de mim' }, { id: 'vida', label: 'Vida prática' }] as const;
/** não podem ser escondidos em Ajustes */
export const FIXED = ['hoje', 'agenda', 'tarefas', 'revisao', 'ajustes'];
