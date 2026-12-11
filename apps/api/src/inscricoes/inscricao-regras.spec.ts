import {
  calcularStatus,
  cabeNaCategoria,
  documentosExigidos,
  novoPrazo,
  prazoAposMudanca,
  PRAZO_DIAS,
} from './inscricao-regras';

const DIA = 24 * 60 * 60 * 1000;
const AGORA = new Date('2027-01-10T12:00:00Z');
const nasc = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('cabeNaCategoria (idade esportiva pelo ano do evento)', () => {
  const cat = { idadeMinima: 15, idadeMaxima: 17 };

  it('aceita quem faz a idade mínima e a máxima no ano', () => {
    expect(cabeNaCategoria('Ana', nasc('2012-12-31'), cat, 2027)).toBeNull();
    expect(cabeNaCategoria('Ana', nasc('2010-01-01'), cat, 2027)).toBeNull();
  });

  it('recusa abaixo da mínima e acima da máxima com o nome na mensagem', () => {
    expect(cabeNaCategoria('Ana', nasc('2013-01-01'), cat, 2027)).toMatch(/Ana.*mínima.*15/);
    expect(cabeNaCategoria('Ana', nasc('2009-12-31'), cat, 2027)).toMatch(/Ana.*máxima.*17/);
  });

  it('sem limites aceita qualquer idade', () => {
    expect(cabeNaCategoria('Ana', nasc('1950-05-05'), { idadeMinima: null, idadeMaxima: null }, 2027)).toBeNull();
  });
});

describe('documentosExigidos', () => {
  const tipos = [
    { id: 't-rg', slug: 'identidade', nome: 'Documento de identidade', reaproveitavel: true },
    { id: 't-termo', slug: 'termo', nome: 'Termo da prova', reaproveitavel: false },
  ];

  it('reaproveitável do perfil conta; não reaproveitável só vale com o escopo da inscrição', () => {
    const docs = [
      { id: 'd1', tipoId: 't-rg', escopo: 'PERFIL', status: 'APROVADO' as const, motivoRecusa: null },
      { id: 'd2', tipoId: 't-termo', escopo: 'outra-inscricao', status: 'APROVADO' as const, motivoRecusa: null },
    ];
    expect(documentosExigidos(tipos, docs, 'insc-1')).toEqual([
      { tipoSlug: 'identidade', tipo: 'Documento de identidade', reaproveitavel: true, status: 'aprovado', documentoId: 'd1' },
      { tipoSlug: 'termo', tipo: 'Termo da prova', reaproveitavel: false, status: 'pendente' },
    ]);
  });

  it('mostra recusado com o motivo e em análise', () => {
    const docs = [
      { id: 'd1', tipoId: 't-rg', escopo: 'PERFIL', status: 'RECUSADO' as const, motivoRecusa: 'Ilegível' },
      { id: 'd3', tipoId: 't-termo', escopo: 'insc-1', status: 'EM_ANALISE' as const, motivoRecusa: null },
    ];
    const r = documentosExigidos(tipos, docs, 'insc-1');
    expect(r[0]).toMatchObject({ status: 'recusado', motivo: 'Ilegível', documentoId: 'd1' });
    expect(r[1]).toMatchObject({ status: 'em_analise', documentoId: 'd3' });
  });
});

describe('calcularStatus', () => {
  const base = {
    atual: 'PENDENTE_DOCUMENTOS' as const,
    atletasMin: 2,
    integrantes: [{ situacao: 'CONFIRMADO' as const }, { situacao: 'CONFIRMADO' as const }],
    documentos: ['aprovado' as const, 'aprovado' as const],
  };

  it('cancelada, recusada e lista de espera não mudam sozinhas', () => {
    for (const atual of ['CANCELADA', 'RECUSADA', 'LISTA_ESPERA'] as const) {
      expect(calcularStatus({ ...base, atual })).toBe(atual);
    }
  });

  it('menos atletas que o mínimo: aguardando equipe', () => {
    expect(calcularStatus({ ...base, integrantes: [{ situacao: 'CONFIRMADO' }] })).toBe('AGUARDANDO_EQUIPE');
  });

  it('quem espera autorização conta para o mínimo, mas segura a inscrição', () => {
    expect(
      calcularStatus({ ...base, integrantes: [{ situacao: 'CONFIRMADO' }, { situacao: 'AGUARDANDO_AUTORIZACAO' }] }),
    ).toBe('AGUARDANDO_AUTORIZACAO');
  });

  it('documento pendente ou recusado: pendente de documentos', () => {
    expect(calcularStatus({ ...base, documentos: ['aprovado', 'pendente'] })).toBe('PENDENTE_DOCUMENTOS');
    expect(calcularStatus({ ...base, documentos: ['aprovado', 'recusado'] })).toBe('PENDENTE_DOCUMENTOS');
  });

  it('tudo enviado e algum em análise: em análise; tudo aprovado: confirmada', () => {
    expect(calcularStatus({ ...base, documentos: ['aprovado', 'em_analise'] })).toBe('EM_ANALISE');
    expect(calcularStatus(base)).toBe('CONFIRMADA');
  });

  it('sem documentos exigidos e equipe completa: confirmada', () => {
    expect(calcularStatus({ ...base, documentos: [] })).toBe('CONFIRMADA');
  });
});

describe('prazo de 7 dias', () => {
  it('novoPrazo soma 7 dias', () => {
    expect(PRAZO_DIAS).toBe(7);
    expect(novoPrazo(AGORA).getTime() - AGORA.getTime()).toBe(7 * DIA);
  });

  it('para de contar em análise e confirmada', () => {
    expect(prazoAposMudanca('PENDENTE_DOCUMENTOS', 'EM_ANALISE', novoPrazo(AGORA), AGORA)).toBeNull();
    expect(prazoAposMudanca('EM_ANALISE', 'CONFIRMADA', null, AGORA)).toBeNull();
  });

  it('documento recusado depois da análise dá prazo novo', () => {
    expect(prazoAposMudanca('EM_ANALISE', 'PENDENTE_DOCUMENTOS', null, AGORA)).toEqual(novoPrazo(AGORA));
    expect(prazoAposMudanca('CONFIRMADA', 'PENDENTE_DOCUMENTOS', null, AGORA)).toEqual(novoPrazo(AGORA));
  });

  it('entre etapas antes da análise o prazo continua o mesmo (recusa não reinicia)', () => {
    const prazo = new Date(AGORA.getTime() + 2 * DIA);
    expect(prazoAposMudanca('AGUARDANDO_EQUIPE', 'PENDENTE_DOCUMENTOS', prazo, AGORA)).toBe(prazo);
  });

  it('saindo da fila ou de status sem prazo, ganha prazo novo', () => {
    expect(prazoAposMudanca('LISTA_ESPERA', 'AGUARDANDO_EQUIPE', null, AGORA)).toEqual(novoPrazo(AGORA));
  });

  it('cancelada, recusada e fila não têm prazo', () => {
    expect(prazoAposMudanca('PENDENTE_DOCUMENTOS', 'CANCELADA', novoPrazo(AGORA), AGORA)).toBeNull();
    expect(prazoAposMudanca('PENDENTE_DOCUMENTOS', 'LISTA_ESPERA', novoPrazo(AGORA), AGORA)).toBeNull();
  });
});
