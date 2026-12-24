import { DayArc } from '@/ui/DayArc';
import { useDayItems } from '@/lib/dayItems';
import { cap, fmt, today } from '@/lib/dates';
import { openEvent } from '@/app/overlay';
import { useDoc } from '@/lib/store';
// base provisória
export default function View(_: { param?: string }) {
  const t = today(); const items = useDayItems(t, t); void useDoc;
  return <DayArc items={items} onOpen={(i) => openEvent({ id: i.refId })}><h1 style={{ fontSize: 'var(--t-3xl)' }}>{cap(fmt(t, 'EEEE'))}</h1><p>{fmt(t, "d 'de' MMMM")}</p></DayArc>;
}
