import type { ReactNode } from 'react';
import { cx } from '@/ui';

export type Mood = 1 | 2 | 3 | 4 | 5;
export const MOODS: Mood[] = [1, 2, 3, 4, 5];
export const MOOD_LABEL: Record<Mood, string> = { 1: 'Pesado', 2: 'Nublado', 3: 'Morno', 4: 'Bom', 5: 'Radiante' };

const CLOUD = 'M14 41a8.5 8.5 0 0 1-.8-17 12 12 0 0 1 22.6-2.2A9.7 9.7 0 0 1 35 41z';
const Eyes = ({ y, x = 24, gap = 5 }: { y: number; x?: number; gap?: number }) => <><circle cx={x - gap} cy={y} r="1.7" className="dia-eye" /><circle cx={x + gap} cy={y} r="1.7" className="dia-eye" /></>;
const Mouth = ({ d }: { d: string }) => <path d={d} className="dia-mouth" />;
const Sun = ({ x, y, r }: { x: number; y: number; r: number }) => <circle cx={x} cy={y} r={r} className="dia-sun" />;

/** Do sol encoberto ao sol aberto. */
const FACES: Record<Mood, ReactNode> = {
  1: <><Sun x={33} y={15} r={7} /><path d={CLOUD} transform="translate(0 -5)" className="dia-cloud is-rain" /><Eyes y={25} /><Mouth d="M20.5 31.500q3.5-3 7 0" /><path d="M16 40l-1.5 4M25 40l-1.5 4M34 40l-1.5 4" className="dia-rain" /></>,
  2: <><Sun x={30} y={16} r={11} /><path d={CLOUD} className="dia-cloud" /><Eyes y={30} /><Mouth d="M21 36q3-1.8 6 0" /></>,
  3: <><Sun x={24} y={22} r={15} /><Eyes y={20} /><Mouth d="M20.5 26.500h7" /><path d={CLOUD} transform="translate(5 20) scale(.62)" className="dia-cloud" /><path d={CLOUD} transform="translate(22 23) scale(.52)" className="dia-cloud" /></>,
  4: <><Sun x={23} y={23} r={16} /><Eyes y={20} x={22} /><Mouth d="M17 26q5 5 10 0" /><path d={CLOUD} transform="translate(23 23) scale(.52)" className="dia-cloud" /></>,
  5: <><g className="dia-rays">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M24 2.500v4" transform={`rotate(${i * 36} 24 24)`} />)}</g><Sun x={24} y={24} r={14.5} /><Eyes y={21} /><path d="M17.5 26h13a6.5 6.5 0 0 1-13 0z" className="dia-eye" /></>,
};
export const MoodFace = ({ mood, size = 48, className }: { mood: Mood; size?: number; className?: string }) => <svg viewBox="0 0 48 48" width={size} height={size} className={cx('dia-face', className)} aria-hidden>{FACES[mood]}</svg>;
