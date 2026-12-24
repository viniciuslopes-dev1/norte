import { describe, expect, it } from 'vitest';
import { parse, parseItems, type Parsed } from './parse';

// quarta-feira, 11 de março de 2026, 10h
const NOW = new Date(2026, 2, 11, 10, 0);
const D = (d: number) => `2026-03-${String(d).padStart(2, '0')}`;
const wk = (...byDay: number[]) => ({ freq: 'weekly', interval: 1, byDay });

const CASES: [string, Partial<Parsed>][] = [
  ['dentista amanhã 15h', { kind: 'compromisso', title: 'Dentista', day: D(12), time: '15:00', eventKind: 'consulta', tone: 'coral' }],
  ['reunião sexta das 14 às 15:30', { kind: 'compromisso', title: 'Reunião', day: D(13), time: '14:00', endTime: '15:30', eventKind: 'reuniao' }],
  ['academia toda segunda e quarta 7h', { kind: 'compromisso', title: 'Academia', day: D(16), time: '07:00', recurrence: wk(1, 3) as any, eventKind: 'treino' }],
  ['pagar luz dia 10', { kind: 'tarefa', title: 'Pagar luz', day: '2026-04-10', time: undefined }],
  ['comprar pão !', { kind: 'tarefa', title: 'Comprar pão', priority: 2, day: undefined }],
  ['comprar pão!!', { kind: 'tarefa', title: 'Comprar pão', priority: 1 }],
  ['gastei 45,90 no mercado', { kind: 'gasto', title: 'Mercado', cents: 4590, flow: 'saida', category: 'mercado' }],
  ['recebi 200 do João', { kind: 'gasto', title: 'João', cents: 20000, flow: 'entrada', category: 'extra' }],
  ['ideia: app de receitas da família', { kind: 'nota', title: 'App de receitas da família', tags: ['ideia'] }],
  ['leite, ovos e pão na lista do mercado', { kind: 'lista', listName: 'Mercado', items: [{ text: 'Leite' }, { text: 'Ovos' }, { text: 'Pão' }] as any }],
  ['estudar 1h amanhã #estudos', { kind: 'tarefa', title: 'Estudar', minutes: 60, day: D(12), tags: ['estudos'], time: undefined }],
  // dias
  ['levar o carro na oficina hoje', { kind: 'tarefa', title: 'Levar o carro na oficina', day: D(11) }],
  ['entregar relatório depois de amanhã', { title: 'Entregar relatório', day: D(13) }],
  ['revisar contrato até sexta', { kind: 'tarefa', title: 'Revisar contrato', day: D(13) }],
  ['ligar para o banco na segunda', { title: 'Ligar para o banco', day: D(16) }],
  ['reunião quarta 9h', { day: D(18), time: '09:00' }],
  ['reunião sexta que vem 9h', { title: 'Reunião', day: D(20), time: '09:00' }],
  ['mandar proposta segunda que vem', { title: 'Mandar proposta', day: D(16) }],
  ['organizar armário semana que vem', { title: 'Organizar armário', day: D(16) }],
  ['consulta 12/03 às 8h', { kind: 'compromisso', title: 'Consulta', day: D(12), time: '08:00' }],
  ['renovar seguro 10/02', { day: '2027-02-10', title: 'Renovar seguro' }],
  ['renovar CNH 05/06/2027', { day: '2027-06-05', title: 'Renovar CNH' }],
  ['show do Djavan 12 de março às 21h', { kind: 'compromisso', title: 'Show do Djavan', day: D(12), time: '21:00' }],
  ['prova dia 20 de maio', { kind: 'compromisso', title: 'Prova', day: '2026-05-20' }],
  ['cancelar plano daqui a 3 dias', { title: 'Cancelar plano', day: D(14) }],
  ['trocar óleo daqui duas semanas', { title: 'Trocar óleo', day: D(25) }],
  ['tirar bolo do forno daqui a 40 minutos', { title: 'Tirar bolo do forno', day: D(11), time: '10:40' }],
  ['pagar aluguel dia 5 do mês que vem', { title: 'Pagar aluguel', day: '2026-04-05' }],
  ['segunda via do boleto', { kind: 'tarefa', title: 'Segunda via do boleto', day: undefined }],
  ['pagar conta 31/02', { title: 'Pagar conta 31/02', day: undefined }],
  ['dentista sexta, dia 13 às 10h', { title: 'Dentista', day: D(13), time: '10:00' }],
  // horas
  ['barbeiro 15h30', { kind: 'compromisso', title: 'Barbeiro', day: D(11), time: '15:30' }],
  ['barbeiro 15:30', { time: '15:30', day: D(11) }],
  ['barbeiro 9h', { time: '09:00', day: D(12) }],
  ['almoço com a Júlia amanhã meio-dia', { kind: 'compromisso', title: 'Almoço com a Júlia', day: D(12), time: '12:00' }],
  ['almoço amanhã ao meio dia e meia', { title: 'Almoço', time: '12:30' }],
  ['café com Ana às 3 da tarde', { kind: 'compromisso', title: 'Café com Ana', time: '15:00' }],
  ['buscar as crianças às 3', { kind: 'tarefa', title: 'Buscar as crianças', time: '15:00' }],
  ['jantar às oito da noite', { kind: 'compromisso', title: 'Jantar', time: '20:00' }],
  ['aula amanhã de manhã', { title: 'Aula', day: D(12), time: '09:00' }],
  ['cinema sábado à noite', { kind: 'compromisso', title: 'Cinema', day: D(14), time: '20:00' }],
  ['jantar amanhã à noite às 8', { title: 'Jantar', time: '20:00', day: D(12) }],
  ['reunião amanhã das 2 às 4', { time: '14:00', endTime: '16:00' }],
  ['plantão sexta das 22h às 6h', { time: '22:00', endTime: '06:00', title: 'Plantão' }],
  ['treino hoje 18h-19h30', { time: '18:00', endTime: '19:30', title: 'Treino' }],
  ['acordar 6h amanhã', { kind: 'tarefa', title: 'Acordar', time: '06:00', minutes: undefined }],
  ['reunião de equipe amanhã 10h por 45 min', { title: 'Reunião de equipe', time: '10:00', minutes: 45 }],
  ['ler contrato por 1h30', { kind: 'tarefa', title: 'Ler contrato', minutes: 90 }],
  ['revisar slides meia hora', { title: 'Revisar slides', minutes: 30 }],
  ['dentista amanhã 15h avisar 30 min antes', { title: 'Dentista', time: '15:00', reminder: 30 }],
  // repetição
  ['tomar vitamina todo dia 8h', { kind: 'tarefa', title: 'Tomar vitamina', time: '08:00', day: D(12), recurrence: { freq: 'daily', interval: 1 } }],
  ['pagar internet todo dia 10', { title: 'Pagar internet', day: '2026-04-10', recurrence: { freq: 'monthly', interval: 1 } }],
  ['regar plantas a cada 3 dias', { title: 'Regar plantas', recurrence: { freq: 'daily', interval: 3 } }],
  ['inglês terças e quintas 19h', { kind: 'compromisso', title: 'Inglês', day: D(12), time: '19:00', recurrence: wk(2, 4) as any }],
  ['trabalho de segunda a sexta das 9 às 18', { kind: 'compromisso', title: 'Trabalho', time: '09:00', endTime: '18:00', recurrence: wk(1, 2, 3, 4, 5) as any }],
  ['fisioterapia toda terça 8h até 30/04', { title: 'Fisioterapia', recurrence: { ...wk(2), until: '2026-04-30' } as any }],
  ['aniversário da Ana 22/08', { kind: 'compromisso', title: 'Aniversário da Ana', day: '2026-08-22', recurrence: { freq: 'yearly', interval: 1 } }],
  ['viagem de 12 a 15 de abril', { kind: 'compromisso', title: 'Viagem', day: '2026-04-12', endDay: '2026-04-15', eventKind: 'viagem' }],
  ['praia de sexta a domingo', { kind: 'compromisso', title: 'Praia', day: D(13), endDay: D(15) }],
  // dinheiro
  ['paguei R$ 1.200 de aluguel', { kind: 'gasto', title: 'Aluguel', cents: 120000, category: 'moradia' }],
  ['50 reais uber', { kind: 'gasto', title: 'Uber', cents: 5000, category: 'transporte' }],
  ['gastei 50 conto no bar ontem', { kind: 'gasto', title: 'Bar', cents: 5000, day: D(10), category: 'comer-fora' }],
  ['almoço 32,50 no cartão', { kind: 'gasto', title: 'Almoço', cents: 3250, account: 'Cartão' }],
  ['comprei 2 camisas por 80', { kind: 'gasto', title: '2 camisas', cents: 8000, category: 'compras' }],
  ['gastei 20 com sorvete na sexta', { title: 'Sorvete', cents: 2000, day: D(6) }],
  ['recebi 6,2 mil de salário', { flow: 'entrada', category: 'salario', cents: 620000, title: 'Salário' }],
  ['gastei 12 reais e 50 centavos na padaria', { cents: 1250, title: 'Padaria' }],
  ['pagar 200 reais pro João amanhã', { kind: 'tarefa', title: 'Pagar 200 reais pro João', day: D(12) }],
  ['uber 23', { kind: 'gasto', title: 'Uber', cents: 2300 }],
  ['uber 23,50 ontem', { kind: 'gasto', title: 'Uber', cents: 2350, day: D(10) }],
  ['recebi 1500', { kind: 'gasto', title: 'Recebimento', cents: 150000, flow: 'entrada' }],
  ['recebi ligação do banco', { kind: 'tarefa' }],
  // outros
  ['lista mercado: 2 kg de carne, 6 ovos e café', { kind: 'lista', listName: 'Mercado', items: [{ text: 'Carne', qty: '2 kg' }, { text: 'Ovos', qty: '6' }, { text: 'Café' }] as any }],
  ['adicionar leite na lista de compras', { kind: 'lista', listName: 'Compras', items: [{ text: 'Leite' }] as any }],
  ['hábito: beber 8 copos de água', { kind: 'habito', title: 'Beber água', target: 8, unit: 'copos' }],
  ['hábito meditar todo dia 7h', { kind: 'habito', title: 'Meditar', time: '07:00' }],
  ['me lembra de ligar para a mãe amanhã 18h', { kind: 'tarefa', title: 'Ligar para a mãe', day: D(12), time: '18:00' }],
  ['agendar reunião com o time quinta 10h', { kind: 'compromisso', title: 'Reunião com o time', day: D(12), time: '10:00' }],
  ['assistir 101 Dálmatas', { kind: 'tarefa', title: 'Assistir 101 Dálmatas', day: undefined }],
  ['', { kind: 'tarefa', title: '' }],
];

describe('parse', () => {
  it.each(CASES)('%s', (text, want) => { expect(parse(text, NOW)).toMatchObject(want); });
  it('relê como o tipo escolhido', () => {
    expect(parse('comprar leite, ovos e pão', NOW, 'lista').items).toHaveLength(3);
    expect(parse('dentista amanhã 15h', NOW, 'tarefa')).toMatchObject({ kind: 'tarefa', title: 'Dentista', time: '15:00' });
    expect(parse('uber 23', NOW, 'gasto')).toMatchObject({ kind: 'gasto', cents: 2300, title: 'Uber' });
    expect(parse('dentista amanhã 15h', NOW, 'nota')).toMatchObject({ kind: 'nota', title: 'Dentista amanhã 15h' });
  });
  it('aponta os trechos entendidos', () => { const t = 'dentista amanhã 15h'; expect(parse(t, NOW).spans.map(([a, b]) => t.slice(a, b))).toEqual(['amanhã 15h']); });
  it('separa quantidade', () => { expect(parseItems('3 maçãs, arroz 5 kg')).toMatchObject([{ text: 'Maçãs', qty: '3' }, { text: 'Arroz', qty: '5 kg' }]); });
});
