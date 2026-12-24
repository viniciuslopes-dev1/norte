import { plural } from '@/lib/dates';
import { ZONES, type Filter, type Zone } from './care';

/** Áreas clicáveis no sistema do desenho (390 x 372). */
const BOX: Record<Zone, [x: number, y: number, w: number, h: number]> = {
  telhado: [100, 60, 112, 46], quarto: [16, 118, 96, 90], banheiro: [118, 118, 78, 90], escritorio: [202, 118, 94, 90],
  sala: [16, 214, 100, 90], cozinha: [122, 214, 80, 90], lavanderia: [208, 214, 88, 90], garagem: [308, 220, 74, 84], quintal: [0, 308, 390, 64],
};
const W = 390, H = 372;
const pct = (n: number, of: number) => `${(n / of) * 100}%`;
export interface Count { now: number; total: number }

/** A casa em corte. Cômodo com a luz acesa tem tarefa esperando. */
export function House({ counts, value, onPick }: { counts: Record<string, Count>; value: Filter; onPick: (z: Zone) => void }) {
  return <div className="casa-house" role="group" aria-label="Cômodos da casa">
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <path d="M12 62a11 11 0 0 1 11-11 16 16 0 0 1 30-3 12 12 0 0 1 14 14z" fill="var(--bg)" />
      <path d="M338 130h9v178h-9z" fill="var(--pedra)" /><circle cx="342" cy="112" r="38" fill="var(--folha)" /><circle cx="318" cy="134" r="22" fill="var(--folha)" />
      <path d="M228 26h22v60h-22z" fill="var(--anil)" /><path d="M0 114 156 6l156 108z" fill="var(--coral)" />
      <path d="M10 112h292v196H10z" fill="var(--anil)" /><path d="M302 214h86v94h-86z" fill="var(--anil)" /><path d="M298 206h92v10h-92z" fill="var(--coral)" />
      <path d="M0 308h390v64H0z" fill="var(--folha)" /><path d="M190 308h38l26 64h-68z" fill="var(--folha-soft)" />
      {ZONES.map(({ id }) => { const [x, y, w, h] = BOX[id]; return id !== 'quintal' && <rect key={id} x={x} y={y} width={w} height={h} rx="3" fill={counts[id]?.now ? 'var(--sun)' : 'var(--anil-soft)'} />; })}
      {/* quarto: cama e quadro */}
      <path d="M20 170h6v38h-6z" fill="var(--uva)" /><path d="M26 186h56a8 8 0 0 1 8 8v8H26z" fill="var(--uva)" /><rect x="29" y="179" width="20" height="9" rx="4" fill="var(--bg)" /><path d="M84 202h6v6h-6z" fill="var(--uva)" />
      {/* banheiro: banheira */}
      <path d="M123 184h48v8a13 13 0 0 1-13 13h-22a13 13 0 0 1-13-13z" fill="var(--ceu)" /><path d="M127 184v-18a6 6 0 0 1 12 0" fill="none" stroke="var(--pedra)" strokeWidth="3" /><path d="M130 204h5v4h-5zM159 204h5v4h-5z" fill="var(--pedra)" />
      {/* escritório: mesa e tela */}
      <path d="M208 184h58v5h-58zM212 189h4v19h-4zM258 189h4v19h-4z" fill="var(--rosa)" /><rect x="222" y="163" width="28" height="17" rx="2" fill="var(--anil)" /><path d="M234 180h4v4h-4z" fill="var(--anil)" />
      {/* sala: sofá e luminária */}
      <path d="M22 276a6 6 0 0 1 12 0v6h34v-6a6 6 0 0 1 12 0v24H22z" fill="var(--coral)" /><path d="M34 264h34v18H34z" fill="var(--coral)" /><path d="M25 300h5v4h-5zM72 300h5v4h-5z" fill="var(--pedra)" /><path d="M91 262h3v42h-3z" fill="var(--pedra)" /><path d="m87 250-4 13h19l-4-13z" fill="var(--uva)" />
      {/* cozinha: geladeira e fogão */}
      <rect x="126" y="250" width="22" height="54" rx="3" fill="var(--folha)" /><path d="M126 268h22v2h-22z" fill="var(--anil-soft)" /><path d="M151 276h24v28h-24z" fill="var(--pedra)" /><rect x="155" y="284" width="16" height="12" rx="2" fill="var(--anil-soft)" /><path d="M156 268h13v8h-13z" fill="var(--coral)" />
      {/* lavanderia: máquina */}
      <rect x="214" y="264" width="36" height="40" rx="4" fill="var(--pedra)" /><circle cx="232" cy="287" r="11" fill="var(--ceu)" /><path d="M219 268h9v4h-9z" fill="var(--bg)" />
      {/* garagem: carro */}
      <path d="M312 284l5-3 8-15h22l8 15 3 3v14h-46z" fill="var(--rosa)" /><path d="m323 281 5-10h7v10zM339 271h6l5 10h-11z" fill="var(--bg)" /><circle cx="323" cy="298" r="6" fill="var(--pedra-on)" /><circle cx="348" cy="298" r="6" fill="var(--pedra-on)" />
      {/* quintal: moitas */}
      <path d="M262 372a17 17 0 0 1 34 0zM288 372a24 24 0 0 1 48 0z" fill="var(--folha-ink)" />
    </svg>
    {ZONES.map((z) => {
      const [x, y, w, h] = BOX[z.id]; const c = counts[z.id] ?? { now: 0, total: 0 };
      return <button type="button" key={z.id} className={`casa-room casa-z-${z.id}`} data-lit={c.now > 0 || undefined} aria-pressed={value === z.id} onClick={() => onPick(z.id)}
        aria-label={`${z.label}: ${c.now ? plural(c.now, 'tarefa esperando', 'tarefas esperando') : c.total ? 'em dia' : 'sem cuidados'}`}
        style={{ left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) }}>
        <span>{z.label}</span>{c.now > 0 && <b className="num">{c.now}</b>}
      </button>;
    })}
  </div>;
}
