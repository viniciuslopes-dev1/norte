import { BookOpen, Clapperboard, Gamepad2, GraduationCap, Newspaper, Tv, type LucideIcon } from 'lucide-react';
import { fold, today } from '@/lib/dates';
import { update } from '@/lib/store';
import type { MediaItem } from '@/lib/types';
import { toast } from '@/ui';

export type MediaType = MediaItem['type'];
export type Status = MediaItem['status'];
interface TypeInfo { id: MediaType; label: string; many: string; icon: LucideIcon; by: string; ask: string; start: string; unit?: [string, string]; steps: number[] }

export const TYPES: TypeInfo[] = [
  { id: 'livro', label: 'Livro', many: 'Livros', icon: BookOpen, by: 'Autor', ask: 'Qual livro?', start: 'Começar a ler', unit: ['página', 'páginas'], steps: [10, 30] },
  { id: 'filme', label: 'Filme', many: 'Filmes', icon: Clapperboard, by: 'Direção', ask: 'Qual filme?', start: 'Começar a ver', unit: ['minuto', 'minutos'], steps: [15, 45] },
  { id: 'serie', label: 'Série', many: 'Séries', icon: Tv, by: 'Criação ou canal', ask: 'Qual série?', start: 'Começar a ver', unit: ['episódio', 'episódios'], steps: [1] },
  { id: 'curso', label: 'Curso', many: 'Cursos', icon: GraduationCap, by: 'Professor ou plataforma', ask: 'Qual curso?', start: 'Começar o curso', unit: ['aula', 'aulas'], steps: [1] },
  { id: 'jogo', label: 'Jogo', many: 'Jogos', icon: Gamepad2, by: 'Estúdio ou console', ask: 'Qual jogo?', start: 'Começar a jogar', unit: ['hora', 'horas'], steps: [1] },
  { id: 'artigo', label: 'Artigo', many: 'Artigos', icon: Newspaper, by: 'Autor ou site', ask: 'Qual artigo?', start: 'Começar a ler', steps: [] },
];
export const typeOf = (t: MediaType) => TYPES.find((x) => x.id === t) ?? TYPES[0];
export const STATUS: { value: Status; label: string }[] = [
  { value: 'quero', label: 'Quero' }, { value: 'andamento', label: 'Em andamento' }, { value: 'terminei', label: 'Terminei' }, { value: 'larguei', label: 'Larguei' },
];

export const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export type Sort = 'recentes' | 'titulo' | 'autor' | 'nota';
const when = (m: MediaItem) => (m.status === 'terminei' && m.finishedOn) || '';
const SORTERS: Record<Sort, (a: MediaItem, b: MediaItem) => number> = {
  recentes: (a, b) => when(b).localeCompare(when(a)) || b.createdAt - a.createdAt,
  titulo: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
  autor: (a, b) => (a.author || '\uffff').localeCompare(b.author || '\uffff', 'pt-BR') || a.title.localeCompare(b.title, 'pt-BR'),
  nota: (a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title, 'pt-BR'),
};
export function search(list: MediaItem[], q: string, type: MediaType | '', sort: Sort) {
  const f = fold(q.trim());
  return list.filter((m) => (!type || m.type === type) && (!f || fold(`${m.title} ${m.author ?? ''} ${m.notes ?? ''}`).includes(f))).sort(SORTERS[sort]);
}

/** Muda a situação (menos para "terminei", que passa pela FinishSheet). Recomeçar algo terminado zera o progresso. */
export function setStatus(m: MediaItem, status: Exclude<Status, 'terminei'>) {
  if (m.status === status) return;
  const again = m.status === 'terminei' && status !== 'larguei';
  update('media', m.id, { status, finishedOn: undefined, ...(again && m.progress ? { progress: 0 } : {}) });
  const text = { quero: 'Voltou para a fila', andamento: 'Está em andamento', larguei: 'Largado, sem culpa' }[status];
  toast(text, { label: 'Desfazer', run: () => update('media', m.id, { status: m.status, finishedOn: m.finishedOn, progress: m.progress }) });
}
export function finish(m: MediaItem, p: { rating?: number; finishedOn: string; notes?: string }) {
  update('media', m.id, { status: 'terminei', ...p, finishedOn: p.finishedOn || today(), ...(m.total ? { progress: m.total } : {}) });
}

/** Endereço digitado → URL segura para abrir, ou undefined. */
export function safeUrl(s?: string) {
  if (!s?.trim()) return undefined;
  try { const u = new URL(/^[a-z][\w+.-]*:/i.test(s.trim()) ? s.trim() : `https://${s.trim()}`); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u : undefined; } catch { return undefined; }
}
