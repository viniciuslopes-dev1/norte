/** As 24 conquistas e seus emblemas: mesmo disco, mesmo traço, um detalhe em sol. */
import type { ReactNode } from 'react';
import type { Tone } from '@/lib/types';
import type { Gain, Origin, Sois } from './sois';

const count = (g: Gain[], ...o: Origin[]) => g.reduce((a, x) => a + (o.includes(x.origin) ? x.count : 0), 0);
const bestDay = (g: Gain[], ...o: Origin[]) => {
  const d = new Map<string, number>(); for (const x of g) if (x.day && o.includes(x.origin)) d.set(x.day, (d.get(x.day) ?? 0) + x.count);
  return Math.max(0, ...d.values());
};
export interface Badge { id: string; name: string; how: string; tone: Tone; goal: number; value: (s: Sois) => number; unit?: 'min'; art: ReactNode }

const S = 'var(--em-sun)';
const sun = (cx: number, cy: number, r = 4) => <circle cx={cx} cy={cy} r={r} fill={S} stroke="none" />;
const fill = (d: string) => <path d={d} fill="currentColor" stroke="none" />;

export const BADGES: Badge[] = [
  { id: 'tarefa-1', name: 'Primeiro rumo', how: 'Conclua sua primeira tarefa.', tone: 'anil', goal: 1, value: (s) => count(s.gains, 'tarefa', 'urgente'), art: <><path d="M13 26l7 7 15-16" />{sun(15, 15, 3.5)}</> },
  { id: 'tarefa-50', name: 'Cinquenta a menos', how: 'Conclua 50 tarefas.', tone: 'anil', goal: 50, value: (s) => count(s.gains, 'tarefa', 'urgente'), art: <><path d="M12 21l5 5 11-12M19 31l5 5 12-13" />{sun(35, 14, 3.5)}</> },
  { id: 'tarefa-250', name: 'Mesa limpa', how: 'Conclua 250 tarefas.', tone: 'anil', goal: 250, value: (s) => count(s.gains, 'tarefa', 'urgente'), art: <><path d="M10 28h28M14 28v9M34 28v9" />{sun(24, 20, 5)}</> },
  { id: 'urgente-10', name: 'Raio certeiro', how: 'Resolva 10 tarefas urgentes.', tone: 'coral', goal: 10, value: (s) => count(s.gains, 'urgente'), art: <>{fill('M26 9L14 27h8l-2 12 13-18h-8z')}{sun(34, 12, 3)}</> },
  { id: 'dia-5', name: 'Dia rendido', how: 'Conclua 5 tarefas no mesmo dia.', tone: 'coral', goal: 5, value: (s) => bestDay(s.gains, 'tarefa', 'urgente'), art: <>{sun(24, 29, 7)}<path d="M9 34h30M24 12v4M12 17l3 3M36 17l-3 3" /></> },

  { id: 'habito-1', name: 'Semente', how: 'Cumpra um hábito pela primeira vez.', tone: 'folha', goal: 1, value: (s) => count(s.gains, 'habito'), art: <><path d="M24 36V24" />{fill('M24 25c0-7-4-10-11-10 0 7 4 10 11 10z')}{fill('M24 22c0-6 4-9 10-9 0 6-4 9-10 9z')}<path d="M15 36h18" stroke={S} /></> },
  { id: 'habito-100', name: 'Raiz funda', how: 'Cumpra hábitos 100 vezes.', tone: 'folha', goal: 100, value: (s) => count(s.gains, 'habito'), art: <><path d="M24 11v14M24 25c0 6-7 5-9 12M24 25c0 6 7 5 9 12M24 27v11" /><path d="M12 24h24" stroke={S} /></> },
  { id: 'habito-500', name: 'Copa larga', how: 'Cumpra hábitos 500 vezes.', tone: 'folha', goal: 500, value: (s) => count(s.gains, 'habito'), art: <>{fill('M24 9a8 8 0 0 1 7.6 5.6A7 7 0 0 1 32 28H16a7 7 0 0 1 .4-13.4A8 8 0 0 1 24 9z')}<path d="M24 24v14M18 38h12" />{sun(24, 19, 3.5)}</> },
  { id: 'completo-7', name: 'Sete dias inteiros', how: 'Cumpra todos os hábitos do dia em 7 dias, seguidos ou não.', tone: 'uva', goal: 7, value: (s) => count(s.gains, 'dia-completo'), art: <>{sun(24, 24, 4.5)}{[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={24 + 11 * Math.cos(i * Math.PI / 3)} cy={24 + 11 * Math.sin(i * Math.PI / 3)} r="3.6" fill="currentColor" stroke="none" />)}</> },
  { id: 'completo-30', name: 'Lua cheia', how: 'Cumpra todos os hábitos do dia em 30 dias, seguidos ou não.', tone: 'uva', goal: 30, value: (s) => count(s.gains, 'dia-completo'), art: <><circle cx="24" cy="24" r="12" fill={S} stroke="none" /><g fill="var(--em-disc)" stroke="none" opacity=".45"><circle cx="20" cy="20" r="3" /><circle cx="28" cy="26" r="4" /><circle cx="20" cy="29" r="1.8" /></g></> },

  { id: 'foco-dia', name: 'Mergulho', how: 'Some 2 horas de foco no mesmo dia.', tone: 'ceu', goal: 120, unit: 'min', value: (s) => bestDay(s.gains, 'foco'), art: <>{sun(24, 14)}<path d="M10 25q3.5-4 7 0t7 0 7 0 7 0M14 33q2.5-3 5 0t5 0 5 0 5 0" /></> },
  { id: 'foco-10h', name: 'Ampulheta', how: 'Some 10 horas de foco.', tone: 'ceu', goal: 600, unit: 'min', value: (s) => count(s.gains, 'foco'), art: <><path d="M15 11h18M15 37h18M17 11c0 8 7 9 7 13s-7 5-7 13M31 11c0 8-7 9-7 13s7 5 7 13" /><path d="M20 34.5q4-5 8 0z" fill={S} stroke={S} strokeWidth="2" /></> },
  { id: 'foco-50h', name: 'Âncora', how: 'Some 50 horas de foco.', tone: 'ceu', goal: 3000, unit: 'min', value: (s) => count(s.gains, 'foco'), art: <><path d="M24 17v20M18 21h12M12 27c1 7 6 10 12 10s11-3 12-10" />{sun(24, 12.5, 4)}</> },

  { id: 'diario-1', name: 'Página um', how: 'Escreva no diário pela primeira vez.', tone: 'rosa', goal: 1, value: (s) => count(s.gains, 'diario'), art: <><path d="M15 11h12l6 6v20H15z" /><path d="M20 24h8M20 30h5" stroke={S} /></> },
  { id: 'diario-30', name: 'Caderno de bordo', how: 'Escreva no diário em 30 dias.', tone: 'rosa', goal: 30, value: (s) => count(s.gains, 'diario'), art: <><path d="M24 17c-3-3-8-4-13-4v20c5 0 10 1 13 4 3-3 8-4 13-4V13c-5 0-10 1-13 4zM24 17v20" /><path d="M29 22l4-1M15 21l4 1" stroke={S} /></> },

  { id: 'etapa-1', name: 'Bandeira fincada', how: 'Conclua a primeira etapa de uma meta.', tone: 'uva', goal: 1, value: (s) => count(s.gains, 'etapa'), art: <><path d="M16 38V10" /><path d="M16 12h17l-5 6 5 6H16z" fill={S} stroke={S} strokeWidth="1.5" /></> },
  { id: 'etapa-10', name: 'Degrau a degrau', how: 'Conclua 10 etapas de metas.', tone: 'uva', goal: 10, value: (s) => count(s.gains, 'etapa'), art: <><path d="M10 36h7v-6h7v-6h7v-6h7" />{sun(32, 12, 3.5)}</> },
  { id: 'meta-1', name: 'Terra à vista', how: 'Conclua uma meta inteira.', tone: 'coral', goal: 1, value: (s) => count(s.gains, 'meta'), art: <><path d="M8 35q4-3 8 0t8 0 8 0 8 0" />{fill('M12 30L21 16l5 7 3-4 7 11z')}{sun(33, 12, 3.5)}</> },

  { id: 'revisao-4', name: 'Bússola', how: 'Faça 4 revisões semanais.', tone: 'anil', goal: 4, value: (s) => count(s.gains, 'revisao'), art: <><circle cx="24" cy="24" r="13" /><path d="M29 17l-3 9-7 5 3-9z" fill={S} stroke="none" /></> },
  { id: 'revisao-12', name: 'Rosa dos ventos', how: 'Faça 12 revisões semanais.', tone: 'anil', goal: 12, value: (s) => count(s.gains, 'revisao'), art: <><path d="M15 15l18 18M33 15L15 33" />{fill('M24 7l4 13 13 4-13 4-4 13-4-13-13-4 13-4z')}{sun(24, 24, 3.5)}</> },
  { id: 'agua-15', name: 'Fonte', how: 'Bata a meta de água em 15 dias.', tone: 'ceu', goal: 15, value: (s) => count(s.gains, 'agua'), art: <>{fill('M24 9c6 8 10 12 10 18a10 10 0 0 1-20 0c0-6 4-10 10-18z')}<path d="M19 28a5 5 0 0 0 5 5" stroke={S} /></> },

  { id: 'seguidos-7', name: 'Vento a favor', how: 'Tenha 7 dias ativos seguidos.', tone: 'pedra', goal: 7, value: (s) => s.best, art: <>{fill('M22 10v19H11z')}<path d="M26 13v16h9z" fill={S} stroke="none" /><path d="M10 33h28l-4 5H14z" fill="currentColor" stroke="none" /></> },
  { id: 'seguidos-30', name: 'Um mês de céu', how: 'Tenha 30 dias ativos seguidos.', tone: 'pedra', goal: 30, value: (s) => s.best, art: <>{fill('M22 11a13 13 0 1 0 14 18A11.5 11.5 0 0 1 22 11z')}{sun(32, 16, 3.5)}</> },
  { id: 'ativos-100', name: 'Cruzeiro do Sul', how: 'Some 100 dias ativos, seguidos ou não.', tone: 'pedra', goal: 100, value: (s) => s.active.size, art: <><path d="M25 10l-2 28M12 21l24 3" strokeWidth="1.5" opacity=".6" /><g fill="currentColor" stroke="none"><circle cx="25" cy="10" r="3" /><circle cx="12" cy="21" r="3" /><circle cx="36" cy="24" r="2.6" /><circle cx="29" cy="30" r="1.6" /></g>{sun(23, 38, 3.8)}</> },
];

export function Emblem({ badge, value }: { badge: Badge; value: number }) {
  const v = Math.min(1, value / badge.goal); const done = v === 1; const c = 2 * Math.PI * 30;
  return <svg viewBox="0 0 64 64" className={`cq-em tone-${badge.tone} ${done ? 'is-done' : ''}`} aria-hidden>
    <circle cx="32" cy="32" r={done ? 31 : 25} className="cq-em-disc" />
    {!done && <circle cx="32" cy="32" r="30" className="cq-em-track" />}
    {!done && v > 0 && <circle cx="32" cy="32" r="30" className="cq-em-fill" strokeDasharray={`${c * v} ${c}`} transform="rotate(-90 32 32)" />}
    <g transform={done ? 'translate(5 5) scale(1.125)' : 'translate(10.4 10.4) scale(.9)'} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">{badge.art}</g>
  </svg>;
}
