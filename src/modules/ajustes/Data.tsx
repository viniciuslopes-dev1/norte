import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Trash2, Upload } from 'lucide-react';
import { fmt, fold, plural, today } from '@/lib/dates';
import { go } from '@/lib/router';
import { clearAll, exportData, getAll, getDoc, importData, volatileStorage, wipeLocal } from '@/lib/store';
import { useSync } from '@/lib/sync';
import { COLLECTIONS, type Collection } from '@/lib/types';
import { Button, Field, Input, Sheet, toast } from '@/ui';
import { isIOS } from './device';
import { forgetReminders } from './reminders';

const NAMES: Record<Collection, string> = {
  events: 'Compromissos', tasks: 'Tarefas', projects: 'Projetos', notes: 'Notas', habits: 'Hábitos', habitLogs: 'Marcações de hábitos', goals: 'Metas', transactions: 'Lançamentos', budgets: 'Orçamentos', bills: 'Contas fixas', savings: 'Cofrinhos', focus: 'Sessões de foco', journal: 'Dias de diário', lists: 'Listas', health: 'Dias de saúde', meds: 'Remédios', medLogs: 'Remédios tomados', media: 'Itens da biblioteca', people: 'Pessoas', homeTasks: 'Cuidados da casa', docs: 'Documentos', recipes: 'Receitas', meals: 'Refeições', settings: 'Ajustes', reviews: 'Revisões', rewards: 'Recompensas', purchases: 'Trocas de sóis',
};
const LAST = 'norte:backup';
const lastBackup = () => { try { return localStorage.getItem(LAST) ?? ''; } catch { return ''; } };

export async function saveBackup() {
  const file = new File([JSON.stringify(exportData())], `norte-${today()}.json`, { type: 'application/json' });
  // no app instalado do iPhone o download não abre; a folha de compartilhar deixa salvar em Arquivos
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name === 'AbortError') return false; throw e; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
  }
  try { localStorage.setItem(LAST, today()); } catch { /* só um lembrete */ }
  return true;
}

interface Preview { raw: unknown; date?: string; lines: { c: Collection; total: number }[]; fresh: number; newer: number; same: number }
/** Diz o que importData() vai fazer, com a mesma regra: o registro mais recente vence. */
function inspect(raw: any): Preview {
  if (raw?.app !== 'norte' || !raw.data || typeof raw.data !== 'object') throw new Error('Este arquivo não é um backup do Norte.');
  const p: Preview = { raw, date: typeof raw.exportedAt === 'string' && !isNaN(Date.parse(raw.exportedAt)) ? raw.exportedAt : undefined, lines: [], fresh: 0, newer: 0, same: 0 };
  for (const c of COLLECTIONS) {
    const list = (Array.isArray(raw.data[c]) ? raw.data[c] : []).filter((d: any) => d && typeof d.id === 'string');
    if (list.length && c !== 'settings') p.lines.push({ c, total: list.length });
    for (const d of list) { const cur = getDoc(c, d.id); if (!cur) p.fresh++; else if (cur.updatedAt >= (d.updatedAt ?? 0)) p.same++; else p.newer++; }
  }
  p.lines.sort((a, b) => b.total - a.total); return p;
}

function useStorage() {
  const [s, set] = useState<{ usage?: number; persisted?: boolean }>({});
  useEffect(() => { let on = true; Promise.all([navigator.storage?.estimate?.(), navigator.storage?.persisted?.()]).then(([e, persisted]) => on && set({ usage: e?.usage, persisted })).catch(() => {}); return () => { on = false; }; }, []);
  return s;
}
const size = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`);

export function DataRows({ demo, onClearDemo }: { demo: boolean; onClearDemo: () => void }) {
  const file = useRef<HTMLInputElement>(null); const [preview, setPreview] = useState<Preview | null>(null); const [wiping, setWiping] = useState(false); const [last, setLast] = useState(lastBackup);
  const st = useStorage(); const count = COLLECTIONS.reduce((n, c) => n + (c === 'settings' ? 0 : getAll(c).length), 0);
  const save = () => saveBackup().then((ok) => { if (ok) { setLast(lastBackup()); toast('Backup salvo'); } }).catch(() => toast('Não consegui salvar o arquivo'));
  const read = async (f?: File) => { if (!f) return; try { let raw; try { raw = JSON.parse(await f.text()); } catch { throw new Error('Não consegui ler este arquivo. Escolha o .json salvo pelo Norte.'); } setPreview(inspect(raw)); } catch (e) { toast((e as Error).message); } };
  return <>
    <Row title="Salvar uma cópia" text={last ? `Último backup neste aparelho: ${fmt(last, "d 'de' MMMM")}` : 'Um arquivo .json com tudo, para guardar onde quiser'}><Button variant="soft" icon={Download} onClick={save}>Salvar backup</Button></Row>
    <Row title="Trazer de uma cópia" text="Você confere o que tem no arquivo antes de confirmar"><Button variant="soft" icon={Upload} onClick={() => file.current?.click()}>Escolher arquivo</Button><input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ''; }} /></Row>
    <Row title="Espaço usado" text={volatileStorage ? 'O navegador não está deixando gravar' : st.persisted ? 'O navegador se comprometeu a não apagar sozinho' : 'Com pouco espaço, o navegador pode apagar. Tenha conta ou backup'}><span className="aj-value num">{st.usage != null && <b>{size(st.usage)}</b>}<span>{plural(count, 'registro', 'registros')}</span></span></Row>
    {demo && <Row title="Itens de exemplo" text="O que você criou ou editou no diário, saúde, cardápio e orçamento continua"><Button variant="soft" icon={Eraser} onClick={onClearDemo}>Apagar exemplos</Button></Row>}
    <Row title="Apagar tudo" text="Recomeça do zero. Não dá para desfazer"><Button variant="danger" icon={Trash2} onClick={() => setWiping(true)}>Apagar tudo</Button></Row>
    <ImportSheet preview={preview} onClose={() => setPreview(null)} />
    <WipeSheet open={wiping} onClose={() => setWiping(false)} onBackup={save} count={count} />
  </>;
}

export function Row({ title, text, children, stack }: { title: string; text?: string; children: React.ReactNode; stack?: boolean }) {
  return <div className={stack ? 'aj-row is-stack' : 'aj-row'}><div className="aj-row-text"><h3>{title}</h3>{text && <p>{text}</p>}</div><div className="aj-row-control">{children}</div></div>;
}

function ImportSheet({ preview: p, onClose }: { preview: Preview | null; onClose: () => void }) {
  const { user } = useSync(); const n = p ? p.fresh + p.newer : 0;
  const run = () => { try { const done = importData(p!.raw); onClose(); toast(plural(done, 'registro importado', 'registros importados')); } catch (e) { toast((e as Error).message); } };
  return <Sheet open={!!p} onClose={onClose} title="Conferir backup" footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button disabled={!n} onClick={run}>{n ? `Importar ${plural(n, 'registro', 'registros')}` : 'Nada novo para importar'}</Button></>}>
    {p && <>
      {p.date && <p className="muted">Arquivo salvo em {fmt(new Date(p.date), "d 'de' MMMM 'de' yyyy 'às' HH:mm")}.</p>}
      <div className="aj-sum"><div><b className="num">{p.fresh}</b><span>{p.fresh === 1 ? 'entra' : 'entram'}</span></div><div><b className="num">{p.newer}</b><span>{p.newer === 1 ? 'atualiza o daqui' : 'atualizam os daqui'}</span></div><div><b className="num">{p.same}</b><span>{p.same === 1 ? 'já está em dia' : 'já estão em dia'}</span></div></div>
      <ul className="aj-lines">{p.lines.map((l) => <li key={l.c}><span>{NAMES[l.c]}</span><b className="num">{l.total}</b></li>)}</ul>
      <p className="small muted">Nada do que está aqui é apagado, e o registro mais recente vence. Itens que você excluiu e estão no arquivo voltam.{user ? ' O que entrar também vai para a sua conta.' : ''}</p>
    </>}
  </Sheet>;
}

function WipeSheet({ open, onClose, onBackup, count }: { open: boolean; onClose: () => void; onBackup: () => void; count: number }) {
  const { user } = useSync(); const [word, setWord] = useState(''); const [busy, setBusy] = useState(false); const ok = fold(word.trim()) === 'apagar';
  const close = () => { setWord(''); onClose(); };
  const run = async () => {
    if (!ok || busy) return; setBusy(true); forgetReminders();
    clearAll(); // conectado, as exclusões seguem para a nuvem; também avisa as outras abas
    if (user) { close(); setBusy(false); go('hoje'); toast('Tudo apagado'); return; }
    await wipeLocal(); location.hash = '#hoje'; location.reload();
  };
  return <Sheet open={open} onClose={close} title="Apagar tudo" onSubmit={() => void run()} footer={<><Button variant="ghost" onClick={close}>Cancelar</Button><Button type="submit" variant="danger" disabled={!ok || busy}>Apagar tudo</Button></>}>
    <p>{plural(count, 'registro some', 'registros somem')} de vez, junto com os seus ajustes.</p>
    <div className="aj-warn"><p>{user
      ? <><b>Você está conectado.</b> Isso apaga também da nuvem e de todos os aparelhos em que você usa {user.email}. Se quer limpar só este aparelho, use “Sair da conta”.</>
      : <><b>Vale só para este aparelho.</b> Se você já sincronizou antes, a cópia da nuvem continua lá e volta quando você entrar na conta.</>}</p></div>
    <Button variant="soft" icon={Download} onClick={onBackup}>Salvar backup antes</Button>
    <Field label="Para confirmar, digite apagar"><Input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} /></Field>
  </Sheet>;
}
