import { useEffect, useState } from 'react';
import { go } from '@/lib/router';
import { useDoc } from '@/lib/store';
import { Button, Empty, Page } from '@/ui';
import { Detail } from './Detail';
import { List, type Filter } from './List';
import { Wizard } from './Wizard';
import './metas.css';

export default function View({ param }: { param?: string }) {
  const [filter, setFilter] = useState<Filter>({ status: 'ativa' });
  const creating = param === 'nova' || param?.startsWith('nova/');
  const goal = useDoc('goals', creating ? undefined : param);
  useEffect(() => { scrollTo(0, 0); }, [param]);
  if (creating) return <Wizard key={param} template={param!.slice(5)} />;
  if (goal) return <Detail key={goal.id} goal={goal} />;
  if (param) return <Page><Empty title="Esta meta não está mais aqui" action={<Button onClick={() => go('metas')}>Ver todas as metas</Button>}>Ela pode ter sido excluída.</Empty></Page>;
  return <List filter={filter} setFilter={setFilter} />;
}
