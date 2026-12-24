/** Datas são sempre LOCAIS em texto: dia 'yyyy-MM-dd', data+hora 'yyyy-MM-ddTHH:mm', hora 'HH:mm'. Dinheiro é inteiro em centavos. */
export type Day = string;
export type DateTime = string;
export type Tone = 'anil' | 'ceu' | 'folha' | 'sol' | 'coral' | 'uva' | 'rosa' | 'pedra';
export const TONES: { id: Tone; label: string }[] = [
  { id: 'anil', label: 'Anil' }, { id: 'ceu', label: 'Céu' }, { id: 'folha', label: 'Folha' }, { id: 'sol', label: 'Sol' },
  { id: 'coral', label: 'Coral' }, { id: 'uva', label: 'Uva' }, { id: 'rosa', label: 'Rosa' }, { id: 'pedra', label: 'Pedra' },
];

export interface Base { id: string; createdAt: number; updatedAt: number }

export interface Recurrence {
  freq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  /** 0=domingo … 6=sábado; só para weekly */
  byDay?: number[];
  until?: Day;
  /** só em tarefas: dia que ancora a série (31 volta a ser 31 depois de fevereiro) */
  start?: Day;
}

export interface CalEvent extends Base {
  title: string;
  /** 'yyyy-MM-ddTHH:mm' (em allDay a hora é ignorada) */
  start: DateTime;
  end: DateTime;
  allDay: boolean;
  tone: Tone;
  kind: 'evento' | 'reuniao' | 'consulta' | 'aula' | 'treino' | 'viagem' | 'outro';
  location?: string;
  notes?: string;
  link?: string;
  recurrence?: Recurrence;
  /** dias (da ocorrência) removidos da série */
  exceptions?: Day[];
  /** minutos antes */
  reminders?: number[];
  personIds?: string[];
}

export interface Subtask { id: string; text: string; done: boolean }
export interface Task extends Base {
  title: string;
  notes?: string;
  status: 'todo' | 'doing' | 'done';
  /** 1 = urgente, 2 = alta, 3 = normal, 4 = baixa */
  priority: 1 | 2 | 3 | 4;
  due?: Day;
  dueTime?: string;
  projectId?: string;
  tags: string[];
  subtasks: Subtask[];
  recurrence?: Recurrence;
  order: number;
  doneAt?: number;
  estimateMin?: number;
}
export interface Project extends Base { name: string; tone: Tone; archived?: boolean; order: number }

export interface Note extends Base {
  title: string;
  /** markdown */
  body: string;
  notebook?: string;
  tags: string[];
  pinned: boolean;
  tone?: Tone;
  trashedAt?: number;
}

export interface Habit extends Base {
  name: string; tone: Tone; emoji: string;
  /** dias da semana em que vale (0=dom) */
  days: number[];
  /** meta por dia; 1 = sim/não */
  target: number; unit?: string; time?: string; archived?: boolean; order: number;
}
/** id = `${habitId}:${day}` */
export interface HabitLog extends Base { habitId: string; day: Day; value: number }

export interface Milestone { id: string; text: string; done: boolean; due?: Day }
export interface Goal extends Base {
  title: string; why?: string;
  area: 'saude' | 'carreira' | 'financas' | 'relacoes' | 'aprendizado' | 'lazer' | 'casa' | 'outro';
  tone: Tone; deadline?: Day; milestones: Milestone[];
  /** meta numérica opcional */
  current?: number; target?: number; unit?: string;
  habitIds: string[];
  status: 'ativa' | 'pausada' | 'concluida'; doneAt?: number;
}

export type TxCategory = 'moradia' | 'mercado' | 'comer-fora' | 'transporte' | 'saude' | 'lazer' | 'educacao' | 'assinaturas' | 'compras' | 'salario' | 'extra' | 'outros';
export interface Transaction extends Base { kind: 'entrada' | 'saida'; title: string; cents: number; day: Day; category: TxCategory; account?: string; billId?: string }
/** id = categoria */
export interface Budget extends Base { category: TxCategory; cents: number }
export interface Bill extends Base { name: string; cents: number; dueDay: number; category: TxCategory; active: boolean; /** 'yyyy-MM' já pagos */ paidMonths: string[] }
export interface Saving extends Base { name: string; targetCents: number; currentCents: number; tone: Tone; deadline?: Day }

export interface FocusSession extends Base { day: Day; startedAt: number; minutes: number; taskId?: string; label?: string }

/** id = dia */
export interface JournalEntry extends Base { day: Day; mood?: 1 | 2 | 3 | 4 | 5; text: string; gratitude: string[]; highlight?: string; tags: string[] }

export interface ListItem { id: string; text: string; qty?: string; section?: string; done: boolean }
export interface SimpleList extends Base { name: string; kind: 'compras' | 'livre' | 'viagem'; tone: Tone; items: ListItem[]; order: number }

/** id = dia */
export interface HealthDay extends Base { day: Day; waterMl?: number; sleepH?: number; weightKg?: number; moveMin?: number; notes?: string }
export interface Med extends Base { name: string; dose?: string; times: string[]; days: number[]; active: boolean; until?: Day }
/** id = `${medId}:${day}:${time}` */
export interface MedLog extends Base { medId: string; day: Day; time: string }

export interface MediaItem extends Base {
  type: 'livro' | 'filme' | 'serie' | 'curso' | 'jogo' | 'artigo';
  title: string; author?: string; status: 'quero' | 'andamento' | 'terminei' | 'larguei';
  rating?: number; progress?: number; total?: number; notes?: string; link?: string; finishedOn?: Day; tone: Tone;
}

export interface Person extends Base {
  name: string; tone: Tone; relation?: string;
  /** 'yyyy-MM-dd' ou '--MM-dd' quando o ano é desconhecido */
  birthday?: string;
  phone?: string; email?: string; notes?: string; giftIdeas?: string; lastContact?: Day; cadenceDays?: number;
}

export interface HomeTask extends Base { name: string; room?: string; everyDays: number; lastDone?: Day; notes?: string }
export interface DocItem extends Base { name: string; kind: 'documento' | 'garantia' | 'contrato' | 'seguro' | 'veiculo' | 'outro'; expires?: Day; number?: string; where?: string; notes?: string; warnDays: number }

export interface Recipe extends Base { name: string; tone: Tone; ingredients: string[]; steps?: string; minutes?: number; servings?: number; tags: string[] }
/** id = `${day}:${slot}` */
export interface Meal extends Base { day: Day; slot: 'cafe' | 'almoco' | 'lanche' | 'jantar'; recipeId?: string; text?: string }

/** id = 'settings' */
export interface Settings extends Base {
  name: string; weekStart: 0 | 1; waterGoalMl: number; sleepGoalH: number; focusMin: number; breakMin: number;
  notifications: boolean; onboarded: boolean; hiddenModules: string[];
  /** tema visual comprado com sóis; '' = padrão */
  skin: string;
}
/** revisão semanal; id = segunda-feira da semana 'yyyy-MM-dd' */
export interface Review extends Base { week: Day; wins: string; stuck: string; next: string; score?: number }

/** recompensa criada pela pessoa ('Pedir pizza', 200 sóis) */
export interface Reward extends Base { name: string; cost: number; emoji: string; archived?: boolean }
/** gasto de sóis; ref = id da recompensa ou 'tema:<id>' */
export interface Purchase extends Base { ref: string; name: string; cost: number; day: Day }

export interface Models {
  rewards: Reward; purchases: Purchase;
  events: CalEvent; tasks: Task; projects: Project; notes: Note; habits: Habit; habitLogs: HabitLog; goals: Goal;
  transactions: Transaction; budgets: Budget; bills: Bill; savings: Saving; focus: FocusSession; journal: JournalEntry;
  lists: SimpleList; health: HealthDay; meds: Med; medLogs: MedLog; media: MediaItem; people: Person;
  homeTasks: HomeTask; docs: DocItem; recipes: Recipe; meals: Meal; settings: Settings; reviews: Review;
}
export type Collection = keyof Models;
export const COLLECTIONS: Collection[] = ['events','tasks','projects','notes','habits','habitLogs','goals','transactions','budgets','bills','savings','focus','journal','lists','health','meds','medLogs','media','people','homeTasks','docs','recipes','meals','settings','reviews','rewards','purchases'];
