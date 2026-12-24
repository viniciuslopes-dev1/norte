import { describe, expect, it } from 'vitest';
import { mergeLines, scaleLine } from './ingredients';

describe('ingredientes', () => {
  it.each([
    ['500 g de frango', .5, '250 g de frango'], ['2 cenouras', .5, '1 cenoura'], ['1 1/2 xícara de leite', 2, '3 xícaras de leite'],
    ['½ xícara de leite', 3, '1 1/2 xícara de leite'], ['1,5 kg de carne', 2, '3 kg de carne'], ['2 a 3 dentes de alho', 2, '4 a 6 dentes de alho'],
    ['1½ litro de leite', 2, '3 litros de leite'], ['2 pães franceses', .5, '1 pão francês'], ['1.000 g de batata', .5, '500 g de batata'], ['Sal a gosto', 3, 'Sal a gosto'],
  ])('%s x %s', (line, f, out) => expect(scaleLine(line, f)).toBe(out));

  it('soma quando a unidade bate e guarda separado quando não bate', () => {
    const got = mergeLines(['500 g de frango', '0,6 kg de frango', '1 cenoura picada', '2 cenouras', 'Alho', '2 dentes de alho', '200 g de queijo', '2 fatias de queijo', '4 xícaras de água', 'Sal', 'Sal']);
    expect(got.map((i) => [i.text, i.qty])).toEqual([['Alho', '2 dentes'], ['Cenouras', '3'], ['Frango', '1,1 kg'], ['Queijo', '200 g'], ['Queijo', '2 fatias'], ['Sal', undefined]]);
  });
});
