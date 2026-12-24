import { fold, shiftDay, today } from '@/lib/dates';
import type { Habit } from '@/lib/types';
import { areaOf, blankDraft, newStep, type Area, type Draft } from './model';

interface Template { id: string; title: string; hint: string; why: string; area: Area; days: number; steps: string[]; target?: number; unit?: string; habit?: RegExp }
export const TEMPLATES: Template[] = [
  { id: 'correr', title: 'Correr 5 km', hint: '3 meses, do primeiro trote à prova', why: 'Ter mais fôlego e disposição no dia a dia.', area: 'saude', days: 90, target: 5, unit: 'km', habit: /trein|corr|caminh/, steps: ['Caminhar 30 minutos três vezes na semana', 'Correr 1 km sem parar', 'Correr 3 km sem parar', 'Completar os 5 km'] },
  { id: 'reserva', title: 'Montar a reserva de emergência', hint: '1 ano, guardando um pouco por mês', why: 'Dormir tranquilo se algo sair do plano.', area: 'financas', days: 365, target: 10000, unit: 'reais', steps: ['Somar quanto gasto por mês', 'Separar uma conta só para a reserva', 'Agendar o depósito mensal'] },
  { id: 'livros', title: 'Ler 12 livros', hint: '1 ano, um livro por mês', why: 'Trocar tempo de tela por boas histórias.', area: 'aprendizado', days: 365, target: 12, unit: 'livros', habit: /\bler\b|leitura|livro/, steps: [] },
  { id: 'viagem', title: 'Fazer a viagem dos sonhos', hint: '10 meses, do destino à mala pronta', why: 'Conhecer o lugar que está na minha cabeça há anos.', area: 'lazer', days: 300, steps: ['Escolher o destino e a época', 'Fazer o orçamento', 'Juntar o dinheiro', 'Comprar as passagens', 'Reservar a hospedagem', 'Montar o roteiro'] },
];
export function fromTemplate(id: string | undefined, habits: Habit[]): Draft {
  const t = TEMPLATES.find((x) => x.id === id); if (!t) return blankDraft();
  return { title: t.title, why: t.why, area: t.area, tone: areaOf(t.area).tone, deadline: shiftDay(today(), t.days), milestones: t.steps.map(newStep), target: t.target, unit: t.unit, current: t.target ? 0 : undefined, habitIds: t.habit ? habits.filter((h) => !h.archived && t.habit!.test(fold(h.name))).map((h) => h.id) : [] };
}
