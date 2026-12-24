import { Segmented } from '@/ui';
import { go } from '@/lib/router';
import { Recipes } from './Recipes';
import { Week } from './Week';
import './cardapio.css';

export default function View({ param }: { param?: string }) {
  const tabs = <Segmented label="Parte do cardápio" value={param ? 'receitas' : 'semana'} onChange={(v) => go(v === 'semana' ? 'cardapio' : 'cardapio/receitas')} options={[{ value: 'semana', label: 'Semana' }, { value: 'receitas', label: 'Receitas' }]} />;
  return param ? <Recipes id={param === 'receitas' ? undefined : param} tabs={tabs} /> : <Week tabs={tabs} />;
}
