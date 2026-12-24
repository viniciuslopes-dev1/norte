import type { CSSProperties } from 'react';
import type { MediaItem } from '@/lib/types';
import { cx } from '@/ui';
import { hash, typeOf } from './meta';

type Art = Pick<MediaItem, 'type' | 'title' | 'author' | 'tone'>;

/** Corpo do título em % da largura da capa: cabe a palavra mais longa e o bloco todo. */
function titleSize({ type, title }: Art) {
  const longest = Math.max(4, ...title.split(/\s+/).map((w) => w.length));
  const area = { livro: 5600, filme: 4300, serie: 3300, curso: 3700, jogo: 3900, artigo: 4500 }[type];
  const width = { livro: 74, filme: 82, serie: 80, curso: 60, jogo: 70, artigo: 78 }[type];
  return Math.max(11, Math.min(20, width / (longest * 0.59), Math.sqrt(area / (title.length * 0.72))));
}
/** Capa tipográfica. O tamanho vem de --bib-k no elemento pai (1 = altura de estante). Decorativa: quem usa dá o nome acessível. */
export function Cover({ item }: { item: Art }) {
  const title = item.title.trim() || typeOf(item.type).label;
  return <span className={cx('bib-cover', `is-${item.type}`, `tone-${item.tone}`, item.type === 'livro' && `v${hash(title) % 3}`)} aria-hidden>
    <span className="bib-face" style={{ '--fs': `${titleSize({ ...item, title })}cqw` } as CSSProperties}>
      <i className="bib-art" /><b lang="pt-BR">{title}</b>{item.author && <small>{item.author}</small>}
    </span>
  </span>;
}

export function Spine({ item, onClick }: { item: MediaItem; onClick: () => void }) {
  const t = typeOf(item.type); const long = item.title.length > 11;
  const h = Math.min(172, 72 + (long ? Math.min(11, item.title.length / 2 + 3) : item.title.length) * 8.6 + (hash(item.id + item.title) % 4) * 6);
  return <button type="button" className={cx('bib-spine', `is-${item.type}`, `tone-${item.tone}`, long && 'is-long', item.status === 'larguei' && 'is-off')} style={{ height: h }} onClick={onClick}
    title={item.title} aria-label={`${item.title}, ${t.label.toLowerCase()}${item.rating ? `, nota ${item.rating} de 5` : ''}`}>
    {item.rating ? <span className="bib-spine-n num" aria-hidden>{item.rating}</span> : null}<b aria-hidden>{item.title}</b><t.icon size={15} aria-hidden />
  </button>;
}
