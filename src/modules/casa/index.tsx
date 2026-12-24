import { useState } from 'react';
import { Plus } from 'lucide-react';
import { go } from '@/lib/router';
import { Button, Page, Segmented } from '@/ui';
import Documentos from './Documentos';
import Manutencao from './Manutencao';
import './casa.css';

/** Quem pediu para criar: cada tela abre a própria janela. */
export default function View({ param }: { param?: string }) {
  const tab = param?.startsWith('documentos') ? 'documentos' : 'casa';
  const [adding, setAdding] = useState(false);
  const Tela = tab === 'casa' ? Manutencao : Documentos;
  return <Page title="Casa" actions={<Button icon={Plus} onClick={() => setAdding(true)}>{tab === 'casa' ? 'Novo cuidado' : 'Novo documento'}</Button>}>
    <Segmented label="O que ver" value={tab} onChange={(v) => { setAdding(false); go(v === 'casa' ? 'casa' : 'casa/documentos'); }}
      options={[{ value: 'casa', label: 'Manutenção' }, { value: 'documentos', label: 'Documentos' }]} />
    <Tela key={tab} adding={adding} onAdding={setAdding} />
  </Page>;
}
