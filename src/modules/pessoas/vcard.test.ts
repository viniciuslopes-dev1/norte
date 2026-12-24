import { describe, expect, it } from 'vitest';
import type { Person } from '@/lib/types';
import { waNumber } from './people';
import { decodeFile, matchCards, parseVCards, readBirthday } from './vcard';

const card = (...l: string[]) => ['BEGIN:VCARD', ...l, 'END:VCARD', ''].join('\r\n');
const person = (p: Partial<Person>): Person => ({ id: 'x', createdAt: 0, updatedAt: 0, name: 'X', tone: 'anil', ...p });

describe('parseVCards', () => {
  it('lê o cartão do iPhone, com grupo e ano omitido', () => {
    expect(parseVCards(card('VERSION:3.0', 'N:Ramos;Júlia;;;', 'FN:Júlia Ramos', 'item1.EMAIL;type=INTERNET;type=pref:julia@exemplo.com', 'item1.X-ABLabel:_$!<Home>!$_', 'TEL;type=HOME;type=VOICE:1130000000', 'TEL;type=CELL;type=VOICE;type=pref:+55 11 90000-0001', 'BDAY;X-APPLE-OMIT-YEAR=1604:1604-04-15'))).toEqual([{ name: 'Júlia Ramos', phone: '+55 11 90000-0001', email: 'julia@exemplo.com', birthday: '--04-15' }]);
  });
  it('lê o vCard 4 com tel: e parâmetro entre aspas', () => {
    expect(parseVCards(card('VERSION:4.0', 'FN:Pedro', 'TEL;VALUE=uri;TYPE="voice,cell":tel:+55-11-90000-0002', 'EMAIL;X="a:b;c":p@exemplo.com', 'BDAY:--0415'))[0]).toEqual({ name: 'Pedro', phone: '+55-11-90000-0002', email: 'p@exemplo.com', birthday: '--04-15' });
  });
  it('desdobra linhas e resolve escapes', () => {
    expect(parseVCards(card('FN:Maria Apa', ' recida\\, a do sítio', 'EMAIL:maria@exem', '\tplo.com'))[0]).toMatchObject({ name: 'Maria Aparecida, a do sítio', email: 'maria@exemplo.com' });
  });
  it('decodifica quoted-printable quebrado no meio de uma letra', () => {
    expect(parseVCards(card('VERSION:2.1', 'FN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:Jo=C3=', '=A3o Concei=C3=A7=C3=A3o', 'TEL;CELL:11900000003'))[0]).toMatchObject({ name: 'João Conceição', phone: '11900000003' });
    expect(parseVCards(card('FN;QUOTED-PRINTABLE;CHARSET=ISO-8859-1:Jos=E9'))[0].name).toBe('José');
  });
  it('usa N ou empresa sem FN, pula cartão sem nome e ignora foto', () => {
    const l = parseVCards(card('N:Silva;Ana;Paula;;', 'PHOTO;ENCODING=BASE64;JPEG:AAAA=', '', 'TEL:123') + card('ORG:Padaria\\; Pão;Vendas') + card('TEL:1'));
    expect(l.map((c) => c.name)).toEqual(['Ana Paula Silva', 'Padaria; Pão']); expect(l[0].phone).toBe('123');
  });
  it('arquivo que não é vCard não traz nada', () => expect(parseVCards('nome;telefone\nAna;1')).toEqual([]));
});

it('readBirthday entende os formatos', () => {
  for (const v of ['1990-04-15', '19900415', '1990-04-15T00:00:00Z', '19900415T000000']) expect(readBirthday(v)).toBe('1990-04-15');
  expect(readBirthday('--04-15')).toBe('--04-15'); expect(readBirthday('--0229')).toBe('--02-29'); expect(readBirthday('1604-02-29')).toBe('--02-29');
  for (const v of ['', '1990-13-01', '1991-02-29', '1990', '1990-04', 'abril']) expect(readBirthday(v)).toBeUndefined();
});
it('decodeFile aceita Latin-1 e UTF-16', () => {
  expect(decodeFile(new Uint8Array([74, 0xe9]).buffer)).toBe('Jé'); expect(decodeFile(new Uint8Array([0xff, 0xfe, 74, 0]).buffer)).toBe('J');
});
it('waNumber põe 55 só nos brasileiros', () => {
  for (const v of ['(11) 90000-0001', '011 90000-0001', '0 15 11 90000-0001', '+55 11 90000-0001', '5511900000001']) expect(waNumber(v)).toBe('5511900000001');
  expect(waNumber('+351 912 345 678')).toBe('351912345678'); expect(waNumber('90000-0001')).toBeUndefined();
});
describe('matchCards', () => {
  const people = [person({ id: '1', name: 'Júlia Ramos', phone: '(11) 90000-0001' }), person({ id: '2', name: 'Pedro' })];
  it('reconhece por nome sem acento, telefone e completa o que falta', () => {
    const r = matchCards([{ name: 'julia ramos', phone: '+5511900000001', birthday: '--04-15' }, { name: 'Ju', phone: '11 90000-0001', email: 'j@x.com' }, { name: 'Nova', phone: '11 95555-0000' }], people);
    expect(r.map((x) => [x.card.name, x.existing?.id, x.patch])).toEqual([['Ju', '1', undefined], ['julia ramos', '1', { birthday: '--04-15' }], ['Nova', undefined, undefined]]);
  });
  it('junta repetidos do arquivo, mas não homônimos com telefones diferentes', () => {
    const r = matchCards([{ name: 'Ana', phone: '11900000009' }, { name: 'ANA', email: 'a@x.com' }, { name: 'Ana', phone: '11900000008' }], []);
    expect(r).toHaveLength(2); expect(r[0].card).toEqual({ name: 'Ana', phone: '11900000009', email: 'a@x.com' });
  });
});
