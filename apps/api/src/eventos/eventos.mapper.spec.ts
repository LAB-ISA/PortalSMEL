import {
  CategoriaRow,
  EventoRow,
  ModalidadeRow,
  faixaEtaria,
  mapEvento,
  mapModalidade,
  situacaoEvento,
  situacaoModalidade,
} from './eventos.mapper';

const AGORA = new Date('2027-01-10T15:00:00Z');
const HOJE = '2027-01-10';

function cat(p: Partial<CategoriaRow> = {}): CategoriaRow {
  return {
    id: 'c1',
    slug: 'livre',
    nome: 'Livre',
    descricao: null,
    genero: 'LIVRE',
    atletasMin: 1,
    atletasMax: 1,
    limiteVagas: 10,
    idadeMinima: null,
    idadeMaxima: null,
    inscricoesInicio: null,
    inscricoesFim: null,
    inscricoesAbertas: true,
    inscricoes: [],
    ...p,
  };
}

function mod(p: Partial<ModalidadeRow> = {}): ModalidadeRow {
  return {
    id: 'm1',
    slug: 'surf',
    nome: 'Surf',
    descricao: null,
    local: 'Itaúna',
    dataResumo: '12 de jan',
    horarioResumo: '9h',
    dataProva: new Date('2027-01-12T00:00:00Z'),
    contatoNome: null,
    cor: 'turquesa',
    icone: 'ondas',
    pictograma: 'surf',
    tipo: 'competicao',
    imagem: null,
    imagemDescricao: null,
    categorias: [cat()],
    documentos: [],
    ...p,
  };
}

function evento(p: Partial<EventoRow> = {}): EventoRow {
  return {
    id: 'e1',
    slug: 'festival',
    nome: 'Festival',
    edicao: '2027',
    resumo: 'r',
    periodo: 'jan',
    local: 'Saquarema',
    dataInicio: new Date('2027-01-08T00:00:00Z'),
    dataFim: new Date('2027-01-20T00:00:00Z'),
    destaque: true,
    publicado: true,
    imagem: null,
    corPrincipal: null,
    corTexto: null,
    logo: null,
    inscricoesInicio: null,
    inscricoesFim: null,
    modalidades: [mod()],
    ...p,
  };
}

const ctx = { hoje: HOJE, agora: AGORA, urlImagem: (n: string | null) => (n ? `/p/${n}` : null) };

describe('faixaEtaria', () => {
  it('formata os quatro casos', () => {
    expect(faixaEtaria(12, 16)).toBe('12 a 16');
    expect(faixaEtaria(18, null)).toBe('18+');
    expect(faixaEtaria(null, 10)).toBe('até 10');
    expect(faixaEtaria(null, null)).toBe('livre');
  });
});

describe('situacaoModalidade', () => {
  it('aberta se alguma categoria está efetivamente aberta', () => {
    const m = mod({ categorias: [cat({ inscricoesAbertas: false }), cat()] });
    expect(situacaoModalidade(m, evento().dataFim, HOJE, AGORA)).toBe('aberta');
  });

  it('encerrada se o evento acabou', () => {
    expect(
      situacaoModalidade(mod({ categorias: [cat({ inscricoesAbertas: false })] }), new Date('2027-01-09T00:00:00Z'), HOJE, AGORA),
    ).toBe('encerrada');
  });

  it('evento que termina hoje não encerra a modalidade', () => {
    expect(
      situacaoModalidade(mod({ categorias: [cat({ inscricoesAbertas: false })] }), new Date('2027-01-10T00:00:00Z'), HOJE, AGORA),
    ).toBe('em_breve');
  });

  it('encerrada se todas as categorias têm prazo vencido', () => {
    const vencida = cat({ inscricoesFim: new Date('2027-01-09T00:00:00Z') });
    expect(situacaoModalidade(mod({ categorias: [vencida] }), evento().dataFim, HOJE, AGORA)).toBe('encerrada');
  });

  it('categoria sem inscricoesFim nunca deixa a modalidade encerrada', () => {
    const fechada = cat({ inscricoesAbertas: false });
    const vencida = cat({ inscricoesFim: new Date('2027-01-09T00:00:00Z') });
    expect(situacaoModalidade(mod({ categorias: [fechada, vencida] }), evento().dataFim, HOJE, AGORA)).toBe('em_breve');
  });

  it('em_breve se a janela ainda não abriu', () => {
    const futura = cat({ inscricoesInicio: new Date('2027-01-15T00:00:00Z') });
    expect(situacaoModalidade(mod({ categorias: [futura] }), evento().dataFim, HOJE, AGORA)).toBe('em_breve');
  });
});

describe('situacaoEvento', () => {
  it('encerrado se dataFim é anterior a hoje', () => {
    expect(situacaoEvento(evento({ dataFim: new Date('2027-01-09T00:00:00Z') }), HOJE, AGORA)).toBe('encerrado');
  });

  it('dataFim igual a hoje continua aberto', () => {
    expect(situacaoEvento(evento({ dataFim: new Date('2027-01-10T00:00:00Z') }), HOJE, AGORA)).toBe('aberto');
  });

  it('dataFim igual a hoje sem categoria aberta é em_breve', () => {
    const e = evento({
      dataFim: new Date('2027-01-10T00:00:00Z'),
      modalidades: [mod({ categorias: [cat({ inscricoesAbertas: false })] })],
    });
    expect(situacaoEvento(e, HOJE, AGORA)).toBe('em_breve');
  });

  it('em_breve sem modalidades', () => {
    expect(situacaoEvento(evento({ modalidades: [] }), HOJE, AGORA)).toBe('em_breve');
  });
});

describe('mapModalidade', () => {
  const ev = evento();

  it('deriva formato, atletas, idade, documentos e campos de texto', () => {
    const m = mod({
      contatoNome: 'Carla',
      categorias: [
        cat({ id: 'a', atletasMin: 1, atletasMax: 2, idadeMinima: 16 }),
        cat({ id: 'b', atletasMin: 2, atletasMax: 4, idadeMinima: 12 }),
      ],
      documentos: [
        { ordem: 2, tipo: { nome: 'Termo' } },
        { ordem: 1, tipo: { nome: 'RG' } },
      ],
    });
    const r = mapModalidade(m, ev, ctx);
    expect(r).toMatchObject({
      formato: 'equipe',
      atletasMin: 1,
      atletasMax: 4,
      idadeMinima: 12,
      documentos: ['RG', 'Termo'],
      responsavel: 'Carla',
      data: '12 de jan',
      horario: '9h',
      dataISO: '2027-01-12',
      eventoSlug: 'festival',
      descricao: '',
    });
  });

  it('formato individual e dupla', () => {
    expect(mapModalidade(mod(), ev, ctx).formato).toBe('individual');
    expect(mapModalidade(mod({ categorias: [cat({ atletasMax: 2 })] }), ev, ctx).formato).toBe('dupla');
  });

  it('foto de capa do painel vira URL com a descrição; sem foto, os dois ficam nulos', () => {
    expect(mapModalidade(mod(), ev, ctx)).toMatchObject({ imagem: null, imagemDescricao: null });
    const r = mapModalidade(mod({ imagem: 'abc.webp', imagemDescricao: 'Surfista' }), ev, ctx);
    expect(r.imagem).toBe(ctx.urlImagem('abc.webp'));
    expect(r.imagemDescricao).toBe('Surfista');
  });

  it('tipo: aulão ou competição (valor desconhecido vira competição)', () => {
    expect(mapModalidade(mod(), ev, ctx).tipo).toBe('competicao');
    expect(mapModalidade(mod({ tipo: 'aulao' }), ev, ctx).tipo).toBe('aulao');
    expect(mapModalidade(mod({ tipo: 'outro' }), ev, ctx).tipo).toBe('competicao');
  });

  it('sem idade mínima nas categorias, idadeMinima é 0 e responsável vazio', () => {
    const r = mapModalidade(mod(), ev, ctx);
    expect(r.idadeMinima).toBe(0);
    expect(r.responsavel).toBe('');
  });

  it('conta inscritos e lista de espera', () => {
    const c = cat({
      inscricoes: [
        { status: 'CONFIRMADA' },
        { status: 'EM_ANALISE' },
        { status: 'LISTA_ESPERA' },
        { status: 'CANCELADA' },
      ],
    });
    const [r] = mapModalidade(mod({ categorias: [c] }), ev, ctx).categorias;
    expect(r.inscritos).toBe(2);
    expect(r.listaEspera).toBe(1);
    expect(r.vagas).toBe(10);
    expect(r.genero).toBe('livre');
    expect(r.faixaEtaria).toBe('livre');
  });
});

describe('mapEvento', () => {
  it('inscricoesAte é o maior inscricoesFim, em AAAA-MM-DD; null sem prazos', () => {
    const e = evento({
      modalidades: [
        mod({
          categorias: [
            cat({ inscricoesFim: new Date('2027-01-15T12:00:00Z') }),
            cat({ id: 'x', inscricoesFim: new Date('2027-01-18T12:00:00Z') }),
          ],
        }),
      ],
    });
    expect(mapEvento(e, ctx).inscricoesAte).toBe('2027-01-18');
    expect(mapEvento(evento(), ctx).inscricoesAte).toBeNull();
  });

  it('inscricoesAte usa o dia de Saquarema: 23:59 de 20/12 em São Paulo ainda é 20/12', () => {
    // 02:59 UTC do dia 21 = 23:59 do dia 20 em São Paulo (UTC−3).
    const e = evento({ modalidades: [mod({ categorias: [cat({ inscricoesFim: new Date('2026-12-21T02:59:00Z') })] })] });
    expect(mapEvento(e, ctx).inscricoesAte).toBe('2026-12-20');
  });

  it('identidade só existe com as duas cores; imagem vira URL', () => {
    expect(mapEvento(evento(), ctx).identidade).toBeNull();
    const r = mapEvento(
      evento({ corPrincipal: '#fff', corTexto: '#000', logo: '/marca/l.png', imagem: 'a.webp' }),
      ctx,
    );
    expect(r.identidade).toEqual({ corPrincipal: '#fff', corTexto: '#000', logo: '/marca/l.png' });
    expect(r.imagem).toBe('/p/a.webp');
    expect(r.dataInicio).toBe('2027-01-08');
  });
});

describe('abertura das inscrições do evento', () => {
  const ABRE = new Date('2027-01-10T18:00:00.000Z'); // 3 horas depois do AGORA

  it('categoria sem datas herda a abertura do evento (janela efetiva na categoria pública)', () => {
    const e = mapEvento(evento({ inscricoesInicio: ABRE }), ctx);
    expect(e.modalidades[0].categorias[0]).toEqual(
      expect.objectContaining({ abreEm: '2027-01-10T18:00:00.000Z', fechaEm: null, inscricoesAbertas: true }),
    );
    expect(e.abreEm).toBe('2027-01-10T18:00:00.000Z');
    expect(e.fechaEm).toBeNull();
  });

  it('antes da abertura do evento, modalidade e evento ficam em_breve', () => {
    const e = mapEvento(evento({ inscricoesInicio: ABRE }), ctx);
    expect(e.modalidades[0].situacao).toBe('em_breve');
    expect(e.situacao).toBe('em_breve');
  });

  it('depois da abertura do evento, ficam abertos', () => {
    const e = mapEvento(evento({ inscricoesInicio: ABRE }), { ...ctx, agora: new Date('2027-01-10T18:00:00.000Z') });
    expect(e.modalidades[0].situacao).toBe('aberta');
    expect(e.situacao).toBe('aberto');
  });

  it('inscricoesAte considera também o fim do evento', () => {
    const e = mapEvento(evento({ inscricoesFim: new Date('2027-01-15T23:00:00.000Z') }), ctx);
    expect(e.inscricoesAte).toBe('2027-01-15');
    expect(e.fechaEm).toBe('2027-01-15T23:00:00.000Z');
  });

  it('categoria fechada à mão continua fechada no conteúdo público', () => {
    const e = mapEvento(evento({ modalidades: [mod({ categorias: [cat({ inscricoesAbertas: false })] })] }), ctx);
    expect(e.modalidades[0].categorias[0].inscricoesAbertas).toBe(false);
  });
});
