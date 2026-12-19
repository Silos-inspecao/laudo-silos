/* Roteiro de inspeção: mesmo conteúdo do app web (fonte/roteiro.js). */
export type Item = { id: string; t: string; ver: string; foto: boolean };
export type Secao = { sec: string; cond?: string; aviso?: string; itens: Item[] };
type SecaoBruta = { sec: string; cond?: string; aviso?: string; itens: (string | number)[][] };

const BRUTO: SecaoBruta[] = [
  { sec: 'Geral', itens: [
    ['vista', 'Vista geral do silo', 'Fotos do silo inteiro por fora. Vão para a capa e para o registro fotográfico.', 1]
  ] },
  { sec: 'Base', itens: [
    ['base', 'Base e anel de concreto', 'Trincas, fissuras, desnível (causa deformação no corpo do silo), concreto quebrado, água empoçada encostada no silo.'],
    ['chumb', 'Chumbadores, cantoneira e vedação da base', 'Porca solta ou faltando, chumbador enferrujado ou rompido, cantoneira levantando, infiltração de água entre a base e a primeira chapa.']
  ] },
  { sec: 'Funil e sustentação', cond: 'elev', itens: [
    ['colunas', 'Colunas de sustentação e contraventamentos', 'Colunas tortas ou amassadas, travamentos soltos ou faltando, corrosão no pé das colunas, chumbadores das colunas.'],
    ['funil', 'Funil (tremonha) e anel de transição', 'Chapas do funil deformadas, furadas ou com ferrugem; anel de transição entre corpo e funil deformado; vazamento de grão.']
  ] },
  { sec: 'Externo', itens: [
    ['chapext', 'Chaparia do costado', 'Ferrugem, amassados, enrugamento nos primeiros anéis, furos, chapa recortada ou com solda improvisada, grão vazando, mancha de infiltração.'],
    ['paraf', 'Parafusos e emendas', 'Parafusos enferrujados, faltando ou frouxos; arruelas de vedação ressecadas; furos rasgados ou alongados.'],
    ['montext', 'Montantes externos', 'Montante torto, emenda aberta, parafusos faltando.'],
    ['porta', 'Portas de inspeção', 'Porta inferior e intermediária: travas, dobradiças, vedação, quadro empenado.'],
    ['escada', 'Escada, plataformas e acesso do vigia', 'Degraus, guarda-corpo, gaiola, linha de vida. Existe patamar para o vigia acompanhar o trabalho dentro do silo (NR-33)?']
  ] },
  { sec: 'Teto', itens: [
    ['teto', 'Chapas do teto', 'Ferrugem, furos, amassados, parafusos soltos, deformação junto à escada.'],
    ['anel', 'Anel central, respiros e tampa central', 'Anel deformado, respiro entupido, tampa sem trava ou sem vedação.'],
    ['passteto', 'Escada do teto, passarela e proteção da borda', 'Escada sobre o telhado, plataforma, guarda-corpo da borda do teto, apoios da passarela e das canalizações.']
  ] },
  { sec: 'Interno', aviso: 'Antes de entrar: silo vazio, descarga, rosca, transportadores e aeração bloqueados e etiquetados, PET emitida com medição de gases, vigia do lado de fora e ancoragem para resgate (NR-33, NR-35, NR-31). Nunca entrar sozinho nem andar sobre grão.', itens: [
    ['chapint', 'Chaparia interna', 'Ferrugem, chapas deformadas, recortes ou soldas, produto acumulado entre as chapas, luz passando pelas chapas (olhe com o silo fechado e escuro).'],
    ['montint', 'Montantes internos', 'Montante torto ou desalinhado, montante que não vai até em cima, emenda faltando, vão entre montantes maior que nos outros trechos.'],
    ['estcob', 'Estrutura do teto por dentro', 'Vigas e elementos de sustentação do teto deformados ao longo do perímetro; ligação do teto com o costado.'],
    ['vedcob', 'Vedação do teto', 'Pontos de luz passando pelo teto (entrada de água da chuva), sobreposições abertas.']
  ] }
];

export const PONTOS: Secao[] = BRUTO.map(s => ({ ...s, itens: s.itens.map(i => ({ id: String(i[0]), t: String(i[1]), ver: String(i[2]), foto: !!i[3] })) }));

type ComForma = { forma?: string; modelo?: string; base?: string; fundo?: string } | null | undefined;
export const formaDe = (s: ComForma): string => {
  if (!s) return '';
  if (s.forma) return s.forma;
  if (/melita/i.test(s.modelo || '')) return 'Melita';
  if (s.base === 'Elevada' || s.base === 'Expedição' || /funil/i.test(s.fundo || '') || /elevado/i.test(s.modelo || '')) return 'Elevado';
  if (s.base || s.fundo || /plano/i.test(s.modelo || '')) return 'Plano';
  return '';
};
export const siloElevado = (s: ComForma) => ['Elevado', 'Melita'].includes(formaDe(s));
export const pontosDoSilo = (s: ComForma): Secao[] => {
  const f = formaDe(s);
  return PONTOS.filter(sec => !sec.cond || siloElevado(s)).map(sec => (sec.cond ? { ...sec, itens: sec.itens.filter(i => f !== 'Melita' || i.id !== 'colunas') } : sec));
};

export type EstadoK = 'ok' | 'pr' | 'ur' | 'na';
export const ESTADOS: { k: EstadoK; t: string; l: string; c: string }[] = [
  { k: 'ok', t: 'Conforme', l: 'Conforme', c: '#1b7a43' },
  { k: 'pr', t: 'Não conforme', l: 'Não conforme', c: '#c25400' },
  { k: 'ur', t: 'Atenção imediata', l: 'Requer atenção imediata', c: '#b71c1c' },
  { k: 'na', t: 'Não aplicável', l: 'Não aplicável', c: '#607d8b' },
];
// estados antigos (Média/Alta/Crítica) viram Não conforme/Atenção imediata
export const normEst = (k?: string): string => ({ me: 'pr', al: 'pr', cr: 'ur' } as Record<string, string>)[k || ''] || k || '';

export const PARECER = [
  { k: 'lib', t: 'Liberado', d: 'Pode operar normalmente', c: '#1b7a43' },
  { k: 'parc', t: 'Liberado com restrição', d: 'Opera com limite', c: '#b87800' },
  { k: 'nao', t: 'Não liberado', d: 'Crítico, não pode operar', c: '#b71c1c' },
];

export const OPC = {
  forma: ['Plano', 'Elevado', 'Melita'],
  fab: ['', 'Armco', 'CASP', 'Comil', 'Consilos', 'Entringer', 'GSI / AGI', 'Kepler Weber', 'Projeto Metalurgia', 'SMA', 'Outro'],
};
export const FORMA_D: Record<string, string> = { Plano: 'Fundo reto, apoiado no chão', Elevado: 'Sobre estrutura, com funil', Melita: 'Fundo cônico para baixo, enterrado' };
