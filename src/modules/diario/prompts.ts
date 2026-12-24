import { diffDays } from '@/lib/dates';
import type { Day } from '@/lib/types';

const PROMPTS = [
  'O que ocupou mais espaço na sua cabeça hoje?',
  'Que momento de hoje você guardaria numa caixinha?',
  'O que foi mais leve do que você esperava?',
  'Com quem você gostou de estar hoje?',
  'O que você aprendeu, mesmo que pequeno?',
  'O que você faria diferente se o dia recomeçasse?',
  'Que conversa ficou com você?',
  'O que você está adiando, e o que torna isso difícil?',
  'Onde o seu corpo sentiu o dia de hoje?',
  'O que te fez rir?',
  'O que você fez hoje só porque quis?',
  'Que cheiro, som ou gosto marcou o dia?',
  'A que você disse não hoje? E a que gostaria de ter dito?',
  'O que você quer lembrar deste dia daqui a um ano?',
  'O que te deu energia, e o que te tirou?',
  'Que gentileza você recebeu ou ofereceu?',
  'O que está mudando em você ultimamente?',
  'Se o dia tivesse um título, qual seria?',
  'O que você resolveu hoje que antes parecia complicado?',
  'De que você sentiu falta?',
  'O que te surpreendeu?',
  'Que preocupação de um mês atrás já não importa mais?',
  'O que você quer deixar em hoje e não levar para amanhã?',
  'O que você diria a um amigo que tivesse vivido o seu dia?',
  'Que lugar por onde você passou merece uma descrição?',
  'O que você tem feito bem e quase nunca reconhece?',
  'Pelo que você está esperando?',
  'Que decisão está pedindo a sua atenção?',
  'O que tornaria o dia de amanhã bom o bastante?',
  'Que música combinou com o dia?',
  'O que você viu hoje que quase ninguém deve ter reparado?',
  'Em que momento você se sentiu mais você?',
  'O que você gostaria de ter tido mais tempo para fazer?',
  'Quem merece um agradecimento seu, e por quê?',
  'O que você está construindo aos poucos?',
  'Qual foi a melhor coisa que você comeu, e onde estava?',
];
/** 5 e 36 não têm divisor comum: a sequência passa por todas antes de repetir. */
export const promptFor = (day: Day, skip: number) => {
  const n = diffDays(day, '2024-01-01') * 5 + skip;
  return PROMPTS[((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
};
