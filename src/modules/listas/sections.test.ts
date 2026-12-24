import { describe, expect, it } from 'vitest';
import { parseItem, sectionOf } from './sections';

describe('parseItem', () => {
  it.each([
    ['2 kg arroz', 'Arroz', '2 kg', 'Mercearia'],
    ['leite 3', 'Leite', '3', 'Laticínios'],
    ['500g de frango', 'Frango', '500 g', 'Carnes'],
    ['2 cenouras', 'Cenouras', '2', 'Hortifruti'],
    ['3 limões', 'Limões', '3', 'Hortifruti'],
    ['1,5 l de água', 'Água', '1,5 l', 'Bebidas'],
    ['coca 2L', 'Coca', '2 L', 'Bebidas'],
    ['3x detergente', 'Detergente', '3', 'Limpeza'],
    ['meia dúzia de ovos', 'Ovos', 'meia dúzia', 'Hortifruti'],
    ['1/2 xícara de açúcar', 'Açúcar', '1/2 xícara', 'Mercearia'],
    ['2 colheres de sopa de azeite', 'Azeite', '2 colheres de sopa', 'Mercearia'],
    ['1 pé de alface', 'Alface', '1 pé', 'Hortifruti'],
    ['2 sacos de lixo', 'Sacos de lixo', '2', 'Limpeza'],
    ['queijo minas (300 g)', 'Queijo minas', '300 g', 'Laticínios'],
  ])('%s', (raw, text, qty, section) => expect(parseItem(raw)).toEqual({ text, qty, section }));
  it('deixa em paz o que não tem quantidade', () => {
    expect(parseItem('  pão  integral ')).toEqual({ text: 'Pão integral', section: 'Padaria' });
    expect(parseItem('uma coisa')).toEqual({ text: 'Uma coisa', section: 'Outros' });
    expect(parseItem('3')).toEqual({ text: '3', section: 'Outros' });
  });
});

describe('sectionOf', () => {
  it.each([
    ['Suco de laranja', 'Bebidas'], ['Molho de tomate', 'Mercearia'], ['Leite condensado', 'Mercearia'], ['Água sanitária', 'Limpeza'],
    ['Papel higiênico', 'Higiene'], ['Pães', 'Padaria'], ['Pão de queijo', 'Congelados'], ['Ração para gato', 'Pets'], ['Shampoo para cachorro', 'Pets'],
    ['Pão de cachorro quente', 'Padaria'], ['Legumes congelados', 'Congelados'], ['Batata palha', 'Mercearia'], ['Maçãs', 'Hortifruti'], ['Pilha', 'Outros'],
    ['Creme dental', 'Higiene'], ['Lava-louças', 'Limpeza'], ['Peito de frango', 'Carnes'],
  ])('%s', (t, s) => expect(sectionOf(t)).toBe(s));
});
