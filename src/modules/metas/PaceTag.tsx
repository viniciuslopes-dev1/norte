import { CircleAlert, CircleCheck, Pause, TrendingUp } from 'lucide-react';
import { cx } from '@/ui';
import type { Pace } from './model';
const ICON = { atrasada: CircleAlert, vencida: CircleAlert, ritmo: CircleCheck, topo: CircleCheck, concluida: CircleCheck, adiantada: TrendingUp, pausada: Pause, livre: null };
export function PaceTag({ pace }: { pace: Pace }) {
  const I = ICON[pace.state]; return <span className={cx('mt-pace', (pace.state === 'atrasada' || pace.state === 'vencida') && 'is-late')}>{I && <I size={15} aria-hidden />}{pace.label}</span>;
}
