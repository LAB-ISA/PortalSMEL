import { AdminRole } from '@prisma/client';
import { agrupar, faixaEtaria, resumir, topBairros, type AtletaParaRelatorio } from './prestacao-contas.regras';
import { atletasDa, PrestacaoContasService } from './prestacao-contas.service';

const INICIO = new Date('2027-01-10T00:00:00Z');
const nasc = (anos: number) => new Date(Date.UTC(2027 - anos, 0, 1));

function atleta(over: Partial<AtletaParaRelatorio> = {}): AtletaParaRelatorio {
  return {
    inscricaoId: 'i-1',
    modalidade: 'Surf',
    presenca: 'PRESENTE',
    nascimento: nasc(25),
    genero: 'FEMININO',
    cidade: 'Saquarema',
    bairro: 'Bacaxá',
    ...over,
  };
}

describe('regras da prestação de contas', () => {
  it('faixas etárias nas bordas', () => {
    expect([11, 12, 17, 18, 59, 60].map(faixaEtaria)).toEqual([
      'Até 11 anos',
      '12 a 17',
      '12 a 17',
      '18 a 29',
      '50 a 59',
      '60 ou mais',
    ]);
  });

  it('agrupa sem diferenciar acento, espaço e maiúscula, do maior para o menor', () => {
    const linhas = agrupar(
      [atleta(), atleta({ bairro: ' bacaxa ', presenca: 'FALTOU' }), atleta({ bairro: 'Itaúna', presenca: 'PENDENTE' })],
      (a) => a.bairro ?? '',
    );
    expect(linhas).toEqual([
      { rotulo: 'Bacaxá', inscritos: 2, presentes: 1, faltas: 1 },
      { rotulo: 'Itaúna', inscritos: 1, presentes: 0, faltas: 0 },
    ]);
  });

  it('bairros: os maiores, "Outros bairros" somado e "Não informado" no fim', () => {
    const l = (rotulo: string, inscritos: number) => ({ rotulo, inscritos, presentes: 0, faltas: 0 });
    expect(topBairros([l('Não informado', 9), l('A', 5), l('B', 3), l('C', 2), l('D', 1)], 2).map((x) => [x.rotulo, x.inscritos])).toEqual([
      ['A', 5],
      ['B', 3],
      ['Outros bairros', 3],
      ['Não informado', 9],
    ]);
  });

  it('resumo conta atletas, inscrições, presença, gênero, menores (idade no evento) e moradores', () => {
    const r = resumir(
      { slug: 'fv-2027', nome: 'Festival', edicao: '2027', periodo: 'jan', dataInicio: INICIO },
      [
        atleta(),
        atleta({ genero: 'MASCULINO', nascimento: nasc(15), presenca: 'FALTOU', cidade: 'Araruama' }),
        atleta({ inscricaoId: 'i-2', genero: null, presenca: 'PENDENTE', cidade: ' saquarema ' }),
      ],
      4,
      true,
    );
    expect(r).toMatchObject({
      inscricoes: 2,
      inscritos: 3,
      presentes: 1,
      faltas: 1,
      semRegistro: 1,
      feminino: 1,
      masculino: 1,
      menores: 1,
      moradoresSaquarema: 2,
      modalidades: 4,
    });
  });
});

describe('PrestacaoContasService', () => {
  const insc = (over: Record<string, unknown> = {}) => ({
    id: 'i-1',
    presencaDia: 'PRESENTE',
    categoria: { modalidade: { nome: 'Surf' } },
    user: { dataNascimento: nasc(40), genero: 'MASCULINO', cidade: 'Saquarema', bairro: 'Centro' },
    integrantes: [],
    ...over,
  });

  it('dependente mora na casa do responsável; inscrição antiga sem integrantes usa o responsável', () => {
    const [dep] = atletasDa(
      insc({
        integrantes: [
          {
            dataNascimento: nasc(9),
            user: null,
            dependente: { genero: 'FEMININO', responsavel: { cidade: 'Saquarema', bairro: 'Jaconé' } },
          },
        ],
      }) as never,
    );
    expect(dep).toMatchObject({ genero: 'FEMININO', bairro: 'Jaconé' });
    expect(atletasDa(insc() as never)).toEqual([
      expect.objectContaining({ genero: 'MASCULINO', bairro: 'Centro', presenca: 'PRESENTE' }),
    ]);
  });

  it('compara as edições de mesmo nome e restringe o gestor às modalidades dele', async () => {
    const ev = (id: string, edicao: string) => ({
      id,
      slug: `fv-${edicao}`,
      nome: 'Festival de Verão',
      edicao,
      periodo: edicao,
      dataInicio: new Date(`${edicao}-01-10T00:00:00Z`),
    });
    const prisma = {
      evento: {
        findUnique: jest.fn().mockResolvedValue(ev('e-27', '2027')),
        findMany: jest.fn().mockResolvedValue([ev('e-26', '2026'), ev('e-27', '2027')]),
      },
      inscricao: {
        findMany: jest.fn(({ where }) =>
          Promise.resolve(where.categoria.modalidade.eventoId === 'e-27' ? [insc(), insc({ id: 'i-2' })] : [insc()]),
        ),
      },
      modalidade: { count: jest.fn().mockResolvedValue(3) },
    };
    const service = new PrestacaoContasService(prisma as never);
    const r = await service.gerar({ id: 'g-1', nome: 'G', email: 'g@x', role: AdminRole.GESTOR_MODALIDADE }, 'fv-2027');
    expect(prisma.inscricao.findMany.mock.calls[0][0].where).toEqual({
      status: 'CONFIRMADA',
      categoria: { modalidade: { eventoId: 'e-26', coordenadorId: 'g-1' } },
    });
    expect(r.edicoes.map((e) => [e.edicao, e.inscritos, e.atual])).toEqual([
      ['2026', 1, false],
      ['2027', 2, true],
    ]);
    expect(r.resumo.edicao).toBe('2027');
    expect(r.porBairro).toEqual([{ rotulo: 'Centro', inscritos: 2, presentes: 2, faltas: 0 }]);
    expect(r.porFaixaEtaria).toHaveLength(7);
  });
});
