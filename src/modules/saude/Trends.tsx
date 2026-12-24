import { useMemo, useState } from 'react';
import { fmtMin, plural, relDay, shiftDay } from '@/lib/dates';
import { useSettings } from '@/lib/store';
import type { Day, HealthDay } from '@/lib/types';
import { Button, Section, Segmented } from '@/ui';
import { Chart, type Point } from './Chart';
import { dec, horas, litros, quilos } from './health';

const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const values = (p: Point[]) => p.flatMap((x) => (x.value != null ? [x.value] : []));
/** Eixo começando em zero, com passo redondo escolhido da lista. */
function scale(max: number, steps: number[]) {
  const s = steps.find((k) => max / k <= 4) ?? steps[steps.length - 1]; return Array.from({ length: Math.max(2, Math.ceil(max / s)) + 1 }, (_, i) => i * s);
}

export function Trends({ health, today }: { health: HealthDay[]; today: Day }) {
  const { waterGoalMl, sleepGoalH } = useSettings(); const [span, setSpan] = useState<7 | 30>(7); const [table, setTable] = useState(false);
  const data = useMemo(() => {
    const by = new Map(health.map((h) => [h.day, h])); const days = Array.from({ length: span }, (_, i) => shiftDay(today, i - span + 1));
    const pick = (k: 'waterMl' | 'sleepH' | 'moveMin'): Point[] => days.map((day) => ({ day, value: by.get(day)?.[k] }));
    const weight = days.map((day): Point => {
      const value = by.get(day)?.weightKg; if (value == null) return { day };
      const week = Array.from({ length: 7 }, (_, i) => by.get(shiftDay(day, -i))?.weightKg).filter((v): v is number => v != null);
      return { day, value, trend: mean(week) };
    });
    return { days, water: pick('waterMl'), sleep: pick('sleepH'), move: pick('moveMin'), weight };
  }, [health, span, today]);
  const { water, sleep, move, weight } = data;
  const any = [water, sleep, move, weight].some((p) => values(p).length);
  const avg = (p: Point[], f: (n: number) => string) => { const v = values(p); return v.length ? `Média de ${f(mean(v))} em ${plural(v.length, 'dia registrado', 'dias registrados')}` : 'Nada registrado'; };
  const kg = values(weight); const kgLo = Math.floor((kg.length ? Math.min(...kg) : 0) - 1); const kgStep = Math.max(1, Math.ceil(((kg.length ? Math.max(...kg) : 4) + 1 - kgLo) / 4));
  const diff = kg.length > 1 ? Math.round((kg[kg.length - 1] - kg[0]) * 10) / 10 : 0;
  const kgText = !kg.length ? 'Nada registrado' : kg.length === 1 ? `Uma medição, ${quilos(kg[0])}` : `De ${quilos(kg[0])} para ${quilos(kg[kg.length - 1])}${diff ? `, ${diff > 0 ? 'variação de +' : 'variação de −'}${dec(Math.abs(diff))} kg` : ''}`;
  const max = (p: Point[], floor: number) => Math.max(floor, ...values(p));
  const show = (v: number | undefined, f: (n: number) => string) => (v != null ? f(v) : 'Sem registro');
  return (
    <Section title="Tendências" className="sau-trends" action={<Segmented label="Período" value={span} onChange={setSpan} options={[{ value: 7, label: '7 dias' }, { value: 30, label: '30 dias' }]} />}>
      {!any ? <p className="muted">Registre água, sono, movimento ou peso e os gráficos dos últimos {span} dias aparecem aqui.</p> : table ? <div className="sau-table"><table><caption className="sr">Registros dos últimos {span} dias</caption><thead><tr><th scope="col">Dia</th><th scope="col">Água</th><th scope="col">Sono</th><th scope="col">Movimento</th><th scope="col">Peso</th></tr></thead>
        <tbody>{data.days.map((d, i) => <tr key={d}><th scope="row">{relDay(d)}</th><td>{show(water[i].value, litros)}</td><td>{show(sleep[i].value, horas)}</td><td>{show(move[i].value, fmtMin)}</td><td>{show(weight[i].value, quilos)}</td></tr>).reverse()}</tbody></table></div>
        : <div className="sau-charts">
          <Chart title="Água" tone="ceu" kind="bars" points={water} summary={avg(water, litros)} format={(n) => (n ? litros(n) : '0')} ticks={scale(max(water, waterGoalMl), [250, 500, 1000, 2000, 5000])} goal={waterGoalMl} />
          <Chart title="Sono" tone="uva" kind="bars" points={sleep} summary={avg(sleep, horas)} format={(n) => (n ? horas(n) : '0')} ticks={scale(max(sleep, sleepGoalH), [2, 3, 4, 6])} goal={sleepGoalH} />
          <Chart title="Movimento" tone="folha" kind="bars" points={move} summary={avg(move, (n) => fmtMin(Math.round(n)))} format={(n) => (n ? fmtMin(n) : '0')} ticks={scale(max(move, 30), [15, 30, 60, 120, 240, 480])} />
          <Chart title="Peso" tone="anil" kind="line" points={weight} summary={kgText} format={quilos} ticks={[0, 1, 2, 3, 4].map((i) => kgLo + i * kgStep)} />
        </div>}
      {any && <Button variant="ghost" small className="sau-swap" onClick={() => setTable(!table)}>{table ? 'Ver em gráficos' : 'Ver em tabela'}</Button>}
    </Section>
  );
}
