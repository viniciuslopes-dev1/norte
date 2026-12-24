import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useEffect, useState } from 'react';
import type { Day } from './types';

export const toDay = (d: Date): Day => format(d, 'yyyy-MM-dd');
export const today = (): Day => toDay(new Date());
/** 'yyyy-MM-dd' ou 'yyyy-MM-ddTHH:mm' → Date local */
export const parse = (s: string): Date => parseISO(s);
export const shiftDay = (d: Day, n: number): Day => toDay(addDays(parse(d), n));
export const diffDays = (a: Day, b: Day) => differenceInCalendarDays(parse(a), parse(b));
export const weekOf = (d: Day, weekStart: 0 | 1): Day[] => { const s = startOfWeek(parse(d), { weekStartsOn: weekStart }); return Array.from({ length: 7 }, (_, i) => toDay(addDays(s, i))); };
/** format do date-fns em pt-BR; aceita texto ou Date */
export const fmt = (d: string | Date, f: string) => format(typeof d === 'string' ? parse(d) : d, f, { locale: ptBR });
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WEEKDAY_LETTERS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
/** Hoje, Amanhã, Ontem, 'qua, 12 de mar' */
export function relDay(d: Day): string {
  const n = diffDays(d, today());
  if (n === 0) return 'Hoje'; if (n === 1) return 'Amanhã'; if (n === -1) return 'Ontem';
  if (n > 1 && n < 7) return cap(fmt(d, 'EEEE').replace('-feira', ''));
  return fmt(d, parse(d).getFullYear() === new Date().getFullYear() ? "d 'de' MMM" : "d 'de' MMM 'de' yyyy");
}
/** 95 → '1h35' */
export const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`);
export const money = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/** Re-renderiza a cada minuto e na virada do dia. */
export function useNow(): Date {
  const [n, set] = useState(() => new Date());
  useEffect(() => {
    const tick = () => set(new Date()); const i = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return n;
}
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** minúsculas e sem acento, para busca */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
