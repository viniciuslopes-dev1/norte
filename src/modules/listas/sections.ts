import { fold } from '@/lib/dates';

export const SECTIONS = ['Hortifruti', 'Padaria', 'Laticínios', 'Carnes', 'Mercearia', 'Limpeza', 'Higiene', 'Bebidas', 'Congelados', 'Pets', 'Outros'] as const;

const WORDS: Record<string, string> = {
  Hortifruti: 'abacate,abacaxi,abobora,abobrinha,acelga,agriao,alecrim fresco,alface,alho,alho poro,ameixa,amora,banana,batata,batata doce,berinjela,beterraba,brocolis,caju,caqui,cara,cebola,cebolinha,cenoura,cheiro verde,chuchu,coco,coentro,cogumelo,couve,couve flor,ervilha torta,espinafre,figo,fruta,gengibre,goiaba,hortela,inhame,jilo,kiwi,laranja,legume,limao,maca,mamao,mandioca,mandioquinha,aipim,macaxeira,manga,manjericao,maracuja,maxixe,melancia,melao,mexerica,tangerina,bergamota,mirtilo,morango,nabo,pepino,pera,pessego,pimenta,pimentao,quiabo,rabanete,repolho,rucula,salada,salsa,salsinha,tomate,uva,vagem,verdura,ovo',
  Padaria: 'pao,paozinho,baguete,bisnaguinha,bolo,broa,brioche,croissant,rosca,sonho,torrada,torta,panetone,ciabatta,rap10,salgado',
  'Laticínios': 'leite,leite fermentado,iogurte,queijo,mucarela,mussarela,muzzarella,parmesao,requeijao,ricota,cottage,cream cheese,creme de leite fresco,manteiga,margarina,nata,coalhada,kefir,danone,yakult,provolone,gorgonzola,prato fatiado,burrata,chantilly',
  Carnes: 'carne,acem,alcatra,bacon,bacalhau,bife,bisteca,calabresa,camarao,contrafile,costela,costelinha,coxa,coxao,sobrecoxa,cupim,file,fraldinha,frango,atum fresco,hamburguer,linguica,lombo,maminha,mortadela,musculo,patinho,peito,peixe,pernil,peru,picanha,presunto,salame,salmao,salsicha,sardinha fresca,tilapia,merluza,asa,porco,carne moida,figado,blanquet',
  Mercearia: 'acucar,adocante,achocolatado,amendoa,amendoim,amido,arroz,atum,aveia,azeite,azeitona,barra de cereal,batata palha,baunilha,biscoito,bolacha,cacau,cafe,caldo,canela,castanha,catchup,ketchup,cereal,cha,chia,chocolate,coco ralado,colorau,cominho,condimento,creme de avela,creme de leite,cuscuz,curcuma,doce,ervilha,ervas,extrato,farinha,farofa,feijao,fermento,flocao,fuba,gelatina,geleia,granola,grao de bico,lentilha,leite condensado,leite de coco,leite em po,linhaca,macarrao,maionese,massa,mel,milho,milho verde,miojo,macarrao instantaneo,molho,mostarda,nescau,noz,nutella,oleo,oregano,palmito,paprica,passas,uva passa,pimenta do reino,pipoca,polvilho,quinoa,rapadura,sal,salgadinho,sardinha,seleta,shoyu,soja,tapioca,tempero,toddy,torrone,trigo,vinagre,wafer,bala,chiclete,pacoca,tomate pelado,extrato de tomate,espaguete,lasanha seca,louro,gergelim,creme de cebola,pasta de amendoim,mistura para bolo,noz moscada',
  Limpeza: 'agua sanitaria,alcool,alvejante,amaciante,balde,bucha,cera,cloro,desengordurante,desinfetante,detergente,escova sanitaria,esponja,flanela,inseticida,lava roupa,lava loucas,limpa vidro,limpador,lixo,saco de lixo,lustra movel,luva,multiuso,pano,palha de aco,bombril,papel toalha,pastilha sanitaria,pedra sanitaria,rodo,sabao,sabao em po,tira mancha,vassoura,veja,guardanapo,papel aluminio,papel filme,papel manteiga,filtro de cafe,odorizador',
  Higiene: 'absorvente,acetona,algodao,aparelho de barbear,barbeador,condicionador,cotonete,haste flexivel,creme dental,creme de barbear,creme hidratante,creme de pentear,curativo,desodorante,enxaguante,escova de dente,escova dental,fio dental,fralda,gel,hidratante,lamina,lenco,lenco umedecido,papel higienico,pasta de dente,perfume,preservativo,protetor solar,repelente,sabonete,shampoo,xampu,talco,alcool em gel,esmalte',
  Bebidas: 'agua,agua de coco,agua com gas,cerveja,chopp,coca,coca cola,energetico,espumante,gin,guarana,isotonico,gatorade,refrigerante,refri,suco,tonica,vinho,vodka,cachaca,whisky,licor,kombucha,mate,cha gelado,gelo,fanta,sprite,polpa',
  Congelados: 'sorvete,pizza,lasanha,nugget,empanado,pao de queijo,batata frita,acai,picole,polpa de fruta,hamburguer vegetal,massa folhada,pastel',
  Pets: 'racao,areia higienica,areia,petisco,bifinho,sache,tapete higienico,antipulgas,coleira,osso,alpiste',
};

/** Singular aproximado: as duas pontas da comparação passam por aqui, então basta ser consistente. */
const singular = (w: string) => w.length < 4 ? w : w
  .replace(/(oes|aes)$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/ns$/, 'm').replace(/([rz])es$/, '$1').replace(/s$/, '');
const tokens = (s: string) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(singular);

const INDEX = new Map<string, string>();
for (const [section, words] of Object.entries(WORDS)) for (const w of words.split(',')) INDEX.set(tokens(w).join(' '), section);

const PET = new Set(['cachorro', 'cao', 'gato', 'pet', 'passarinho']);

/** Vale a primeira palavra conhecida, com a expressão mais longa: "suco de uva" é bebida, não fruta. */
export function sectionOf(text: string): string {
  const t = tokens(text);
  if (t.some((w) => PET.has(w)) && !t.includes('quente')) return 'Pets';
  if (t.some((w) => /^congelad[oa]$/.test(w))) return 'Congelados';
  for (let i = 0; i < t.length; i++) for (let n = Math.min(4, t.length - i); n > 0; n--) {
    const s = INDEX.get(t.slice(i, i + n).join(' ')); if (s) return s;
  }
  return 'Outros';
}

const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+(?:[.,\/]\d+)?|[½¼¾]|meia|meio|uma?|dois|duas|tr[eê]s)`;
const DIGIT = String.raw`(?:\d+(?:[.,\/]\d+)?)`;
const UNIT = String.raw`(?:kg|quilos?|kilos?|gramas?|gr?|mg|ml|litros?|lt?s?|un|und|unid|unidades?|pcts?|pacotes?|cx|caixas?|latas?|garrafas?|dz|d[uú]zias?|ma[cç]os?|p[eé]s?|bandejas?|fardos?|sacos?|rolos?|potes?|dentes?|x[ií]caras?|colher(?:es)?(?:\s+(?:de|\()\s*(?:sopa|ch[aá]|sobremesa|caf[eé])\)?)?|fatias?|vidros?|barras?|cabe[cç]as?|ramos?)\.?`;
const END = String.raw`(?=\s|$)`;
const LEAD = new RegExp(String.raw`^(${DIGIT}|${NUM})(?:\s*(${UNIT})${END}|\s*x${END}|${END})\s*(?:de\s+)?(.+)$`, 'i');
const TAIL = new RegExp(String.raw`^(.+?)[\s,:(-]+(?:x\s*)?(${DIGIT})\s*(?:(${UNIT})|x)?\)?$`, 'i');
const WORD_NUM = /^[a-zê]/i;

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('pt-BR') + s.slice(1);

/** Separa a quantidade digitada junto: "2 kg arroz", "leite 3", "500g de frango". */
export function parseItem(raw: string): { text: string; qty?: string; section: string } {
  const s = raw.trim().replace(/\s+/g, ' ');
  const done = (text: string, qty?: string) => ({ text: cap(text.trim()), ...(qty && { qty }), section: sectionOf(text) });
  const join = (n: string, u?: string) => (u ? `${n} ${u}` : n);
  const a = LEAD.exec(s);
  if (a && !(WORD_NUM.test(a[1]) && !a[2])) {
    // "2 sacos de lixo": o saco é o produto, não a medida
    if (a[2] && /^lixo\b/i.test(a[3])) return done(`${a[2]} de ${a[3]}`, a[1]);
    return done(a[3], join(a[1], a[2]));
  }
  const b = TAIL.exec(s);
  if (b) return done(b[1], join(b[2], b[3]));
  return done(s);
}
