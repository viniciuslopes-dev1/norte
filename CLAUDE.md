# Norte

PWA de organização pessoal em pt-BR. React + TypeScript + Vite, sem backend próprio: local-first (memória + IndexedDB) com sincronização opcional por uma tabela no Supabase.

## Como o código se organiza
- `src/lib/types.ts`: todos os modelos. `store.ts`: `useCollection`, `useDoc`, `create`, `update`, `remove` (devolve o desfazer), `getAll`, `getDoc`, `useSettings`, `setSettings`, `uid`.
- `src/lib/dates.ts` (dias locais em texto, `money`, `relDay`, `fmt`, `plural`, `fold`, `useNow`), `recurrence.ts`, `dayItems.ts` (junta agenda, tarefas, aniversários, contas, documentos e casa), `actions.ts` (`toggleTask`, `newTask`, `setHabit`, `payBill`): use estas funções em vez de reescrever a regra.
- `src/ui/index.tsx`: kit de interface. `src/app/`: casca, navegação (`nav.ts`), janelas globais (`overlay.tsx`: `openEvent`, `openTask`, `openQuick`).
- `src/modules/<id>/index.tsx`: uma tela por módulo, `export default function View({ param })`. Rota `#id` ou `#id/param` (`go()` de `lib/router`).

## Regras
- Datas são texto local; nunca `toISOString()` para o dia. Dinheiro em centavos inteiros. Ids determinísticos onde `types.ts` indica (hábito+dia, dia…).
- Coleções vêm imutáveis: nunca altere um registro no lugar, `update()` com objeto novo.
- Excluir item comum: `const undo = remove(...)` + `toast('X excluído', { label: 'Desfazer', run: undo })`. `ask()` só para o irreversível.
- CSS de cada módulo em arquivo próprio com prefixo de classe do módulo. Só variáveis de `styles/tokens.css`, nunca cor fixa. Tom por registro: classe `tone-x` + `--tone`, `--tone-soft` (fundo), `--tone-ink` (texto), `--tone-on` (texto sobre `--tone`).

## Identidade
O nome é Norte; a ideia é o céu de um dia. Anil é a cor-mãe, o sol amarelo marca o agora e o concluído. Gabarito nos títulos, Onest no texto. Campos de cor chapada, sem degradê, sem sombra em cartão, sem grade de cartõezinhos iguais: prefira listas com linhas finas, faixas de cor cheia e números grandes. Um elemento marcante por tela, o resto quieto. Nada de rótulo em CAIXA ALTA, texto monoespaçado, seta no fim de botão, ponto do meio separando metadados, nem emoji como ícone de interface.
Textos: português do Brasil natural, frase curta, verbo no botão ("Salvar nota"), sem travessão, sem exclamação à toa. Vazio convida a agir.
Celular primeiro (390px), alvos de 44px, inputs de 16px, funciona de 360 a 1600px, claro e escuro, teclado e leitor de tela.

## Comandos
`npm run dev`, `npm run typecheck`, `npm test`, `npm run build`. `?demo` na URL carrega exemplos. `node scripts/shot.mjs <rota> [--dark] [--only=m|d] [--click="texto ou #seletor"] [--full] [--out=nome]` fotografa em `.shots/` (servidor em 5173).
