import { clearAll, getAll } from '@/lib/store';

const DAILY = ['budgets', 'journal', 'health', 'meals'] as const;
/**
 * clearDemo() da lib apaga TODO o diário, saúde, cardápio e orçamentos, porque esses exemplos não têm id 'demo-'.
 * Aqui eles são reconhecidos por terem nascido junto com os outros exemplos e nunca terem sido editados.
 */
export function removeExamples() {
  const births = (['events', 'tasks', 'notes', 'habits', 'transactions', 'people', 'recipes'] as const).flatMap((c) => getAll(c).filter((x) => x.id.startsWith('demo-')).map((x) => x.createdAt));
  const from = births.reduce((a, b) => Math.min(a, b), Infinity); const to = from + 5000;
  const ids = new Set(DAILY.flatMap((c) => getAll(c).filter((x) => x.createdAt >= from && x.createdAt <= to && x.updatedAt <= to).map((x) => `${c}/${x.id}`)));
  clearAll((id, c) => id.startsWith('demo-') || ids.has(`${c}/${id}`));
}
