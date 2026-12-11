import { CORES_ONDA } from '@festival-de-verao/shared-types';
import { FESTIVAL_2027 } from '../prisma/conteudo/festival-2027';
import {
  DadosEvento,
  DadosProjeto,
  semearEvento,
  semearProjeto,
} from '../prisma/conteudo/semear';
import { ID_FESTIVAL_2027 } from './common/constants/eventos.constants';

type Registro = Record<string, unknown>;

/**
 * Banco de mentira só com `upsert`: guarda os registros pela chave do `where` e aplica `create` ou `update` como o
 * Prisma faria. Qualquer outro método (deleteMany, update...) não existe e quebraria o teste.
 */
function bancoFalso() {
  let proximoId = 1;
  const tabelas: Record<string, Map<string, Registro>> = {};
  const modelo = (nome: string) => {
    const linhas = (tabelas[nome] = new Map<string, Registro>());
    return {
      linhas,
      upsert: jest.fn(
        async (args: { where: Registro; create: Registro; update: Registro }) => {
          const chave = JSON.stringify(args.where);
          const atual = linhas.get(chave);
          const nova = atual
            ? { ...atual, ...args.update }
            : { id: `id-${proximoId++}`, ...args.create };
          linhas.set(chave, nova);
          return nova;
        },
      ),
    };
  };
  return {
    evento: modelo('evento'),
    modalidade: modelo('modalidade'),
    categoria: modelo('categoria'),
    projeto: modelo('projeto'),
    turma: modelo('turma'),
  };
}

const EVENTO: DadosEvento = {
  slug: 'copa-teste-2027',
  nome: 'Copa Teste',
  edicao: '2027',
  resumo: 'Resumo do código.',
  periodo: '1 a 2 de março de 2027',
  local: 'Ginásio',
  dataInicio: '2027-03-01',
  dataFim: '2027-03-02',
  destaque: false,
  publicado: true,
  identidade: null,
  modalidades: [
    {
      slug: 'futsal',
      nome: 'Futsal',
      descricao: 'Equipes de 8 a 12.',
      local: 'Ginásio',
      dataResumo: '1 de março',
      horarioResumo: '19h',
      dataProva: '2027-03-01',
      contatoNome: 'Coordenação',
      contatoWhatsapp: null,
      cor: 'roxo',
      icone: 'bola',
      pictograma: null,
      documentos: ['identidade', 'atestado-medico'],
      categorias: [
        {
          slug: 'adulto',
          nome: 'Adulto',
          descricao: 'A partir de 18 anos',
          genero: 'masculino',
          atletasMin: 8,
          atletasMax: 12,
          limiteVagas: 16,
          idadeMinima: 18,
          idadeMaxima: null,
          inscricoesInicio: '2027-02-01T00:00:00-03:00',
          inscricoesFim: '2027-02-20T23:59:59-03:00',
        },
      ],
    },
  ],
};

const PROJETO: DadosProjeto = {
  slug: 'escolinha-teste',
  nome: 'Escolinha Teste',
  resumo: 'Resumo.',
  descricao: 'Descrição.',
  publico: 'Crianças',
  responsavel: 'Prof. Teste',
  contatoWhatsapp: '5522999990000',
  icone: 'ondas',
  ativo: true,
  turmas: [
    {
      nome: 'Turma A',
      diasSemana: ['terça', 'quinta'],
      horario: '8h às 9h',
      local: 'Praia',
      faixaEtaria: '7 a 11 anos',
      idadeMinima: 7,
      idadeMaxima: 11,
      vagas: 20,
      matriculasAbertas: true,
    },
  ],
};

describe('semearEvento', () => {
  it('o update do evento só leva aparência, destaque e publicado', async () => {
    const banco = bancoFalso();
    await semearEvento(banco as never, EVENTO);

    const args = banco.evento.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ slug: 'copa-teste-2027' });
    expect(args.create).toMatchObject({ slug: 'copa-teste-2027', resumo: 'Resumo do código.' });
    expect((args.create.dataInicio as Date).toISOString().slice(0, 10)).toBe('2027-03-01');
    for (const campo of ['nome', 'edicao', 'resumo', 'periodo', 'local', 'dataInicio', 'dataFim']) {
      expect(args.update).not.toHaveProperty(campo);
    }
    expect(args.update).toMatchObject({ destaque: false, publicado: true, corPrincipal: null });
  });

  it('o update da modalidade só leva a aparência; os documentos entram só na criação', async () => {
    const banco = bancoFalso();
    await semearEvento(banco as never, EVENTO);

    const args = banco.modalidade.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ eventoId_slug: { eventoId: 'id-1', slug: 'futsal' } });
    for (const campo of ['nome', 'descricao', 'local', 'dataResumo', 'horarioResumo', 'dataProva', 'documentos']) {
      expect(args.update).not.toHaveProperty(campo);
    }
    expect(args.update).toEqual({ cor: 'roxo', icone: 'bola', pictograma: null });
    expect(args.create.documentos).toEqual({
      create: [
        { ordem: 1, tipo: { connect: { slug: 'identidade' } } },
        { ordem: 2, tipo: { connect: { slug: 'atestado-medico' } } },
      ],
    });
  });

  it('o update da categoria não leva nada que o painel edita', async () => {
    const banco = bancoFalso();
    await semearEvento(banco as never, EVENTO);

    const args = banco.categoria.upsert.mock.calls[0][0];
    expect(args.where).toEqual({ modalidadeId_slug: { modalidadeId: 'id-2', slug: 'adulto' } });
    for (const campo of [
      'nome',
      'descricao',
      'genero',
      'limiteVagas',
      'atletasMin',
      'atletasMax',
      'idadeMinima',
      'idadeMaxima',
      'preco',
      'inscricoesInicio',
      'inscricoesFim',
    ]) {
      expect(args.update).not.toHaveProperty(campo);
    }
    expect(args.create).toMatchObject({ genero: 'MASCULINO', atletasMin: 8, atletasMax: 12, limiteVagas: 16 });
  });

  it('rodar de novo com um evento novo não desfaz o que a organização editou nem toca categoria criada pelo painel', async () => {
    const banco = bancoFalso();
    await semearEvento(banco as never, EVENTO);

    // A organização edita o resumo do evento e as vagas da categoria, e cria uma categoria pelo painel.
    const [chaveEvento, evento] = [...banco.evento.linhas.entries()][0];
    banco.evento.linhas.set(chaveEvento, { ...evento, resumo: 'Resumo editado no painel.' });
    const [chaveCategoria, categoria] = [...banco.categoria.linhas.entries()][0];
    banco.categoria.linhas.set(chaveCategoria, { ...categoria, limiteVagas: 40 });
    const doPainel = { id: 'cat-painel', slug: 'sub-17', limiteVagas: 10 };
    banco.categoria.linhas.set('painel', doPainel);

    // A equipe adiciona um evento novo ao seed e roda tudo de novo.
    await semearEvento(banco as never, EVENTO);
    await semearEvento(banco as never, { ...EVENTO, slug: 'outro-evento', modalidades: [] });

    expect(banco.evento.linhas.get(chaveEvento)).toMatchObject({ resumo: 'Resumo editado no painel.' });
    expect(banco.categoria.linhas.get(chaveCategoria)).toMatchObject({ limiteVagas: 40 });
    expect(banco.categoria.linhas.get('painel')).toBe(doPainel);
    expect(banco.evento.linhas.size).toBe(2);
    expect(banco.modalidade.linhas.size).toBe(1);
    expect(banco.categoria.linhas.size).toBe(2);
  });
});

describe('semearProjeto', () => {
  it('o update do projeto só leva ícone e ativo; o da turma não leva vagas nem matrícula', async () => {
    const banco = bancoFalso();
    await semearProjeto(banco as never, PROJETO);

    const projeto = banco.projeto.upsert.mock.calls[0][0];
    expect(projeto.where).toEqual({ slug: 'escolinha-teste' });
    for (const campo of ['nome', 'resumo', 'descricao', 'publico', 'responsavel', 'contatoWhatsapp']) {
      expect(projeto.update).not.toHaveProperty(campo);
    }
    expect(projeto.update).toEqual({ icone: 'ondas', ativo: true });

    const turma = banco.turma.upsert.mock.calls[0][0];
    expect(turma.where).toEqual({ projetoId_nome: { projetoId: 'id-1', nome: 'Turma A' } });
    expect(turma.update).not.toHaveProperty('vagas');
    expect(turma.update).not.toHaveProperty('matriculasAbertas');
    expect(turma.create).toMatchObject({ vagas: 20, matriculasAbertas: true, ordem: 1 });
  });
});

describe('Festival 2027 no seed', () => {
  it('usa o id fixo, a identidade do Festival e as datas das provas', () => {
    expect(FESTIVAL_2027).toMatchObject({
      id: ID_FESTIVAL_2027,
      slug: 'festival-de-verao-2027',
      nome: 'Festival de Verão Saquarema',
      edicao: '2027',
      local: 'Praias de Saquarema, RJ',
      destaque: true,
      identidade: { corPrincipal: '#ec1270', corTexto: '#ffffff', logo: '/marca/logo-festival.png' },
      dataInicio: '2027-01-10',
      dataFim: '2027-02-08',
      periodo: '10 de janeiro a 8 de fevereiro de 2027',
    });
  });

  it('dá a cada modalidade a data da prova, a cor em rodízio, o pictograma conhecido e o ícone bola', () => {
    const mods = FESTIVAL_2027.modalidades;
    expect(mods.find((m) => m.slug === 'altinha')).toMatchObject({ dataProva: '2027-01-10', pictograma: 'altinha' });
    expect(mods.find((m) => m.slug === 'beach-tennis')).toMatchObject({ dataProva: '2027-01-17', pictograma: 'beach-tennis' });
    expect(mods.find((m) => m.slug === 'surf')).toMatchObject({ dataProva: '2027-02-01', pictograma: 'surf' });
    // Toda modalidade do Festival tem desenho próprio: nenhuma cai no ícone genérico.
    expect(mods.filter((m) => m.pictograma === null).map((m) => m.slug)).toEqual([]);
    mods.forEach((m, i) => {
      expect(m.cor).toBe(CORES_ONDA[i % CORES_ONDA.length]);
      expect(m.icone).toBe('bola');
      expect(m.documentos.length).toBeGreaterThan(0);
    });
  });
});
