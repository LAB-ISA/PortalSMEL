import {
  DocumentoStatus,
  DocumentoTipo,
  InscricaoStatus,
  Prisma,
} from '@festival-de-verao/database';
import { FilaEsperaService } from './fila-espera.service';

describe('FilaEsperaService', () => {
  let service: FilaEsperaService;

  const criarTxMock = () => ({
    inscricao: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
  });

  beforeEach(() => {
    service = new FilaEsperaService();
  });

  it('retorna lista vazia sem consultar o banco quando quantidadeMaxima <= 0 ou não inteira', async () => {
    const tx = criarTxMock();

    await expect(
      service.promoverProximos(
        tx as unknown as Prisma.TransactionClient,
        'cat-1',
        0,
      ),
    ).resolves.toEqual([]);
    await expect(
      service.promoverProximos(
        tx as unknown as Prisma.TransactionClient,
        'cat-1',
        -2,
      ),
    ).resolves.toEqual([]);
    await expect(
      service.promoverProximos(
        tx as unknown as Prisma.TransactionClient,
        'cat-1',
        1.5,
      ),
    ).resolves.toEqual([]);

    expect(tx.inscricao.findMany).not.toHaveBeenCalled();
    expect(tx.inscricao.update).not.toHaveBeenCalled();
  });

  it('retorna lista vazia quando não há inscrições na fila de espera', async () => {
    const tx = criarTxMock();
    tx.inscricao.findMany.mockResolvedValue([]);

    const result = await service.promoverProximos(
      tx as unknown as Prisma.TransactionClient,
      'cat-1',
      2,
    );

    expect(result).toEqual([]);
    expect(tx.inscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          categoriaId: 'cat-1',
          status: InscricaoStatus.LISTA_DE_ESPERA,
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 2,
      }),
    );
    expect(tx.inscricao.update).not.toHaveBeenCalled();
  });

  it('promove candidatos na ordem da fila calculando corretamente os 4 status possíveis', async () => {
    const tx = criarTxMock();
    tx.inscricao.update.mockResolvedValue({});

    tx.inscricao.findMany.mockResolvedValue([
      // 1) Sem documentos enviados -> PENDENTE_DOCUMENTOS
      {
        id: 'insc-1',
        protocolo: 'FV2027-AAAAAA',
        representanteNaEquipe: true,
        categoria: { exigeDeclaracaoCategoria: false },
        integrantes: [{ id: 'int-1', isMenorIdade: false }],
        documentos: [],
      },
      // 2) Todos obrigatórios enviados como PENDENTE (inclui representante externo e menor) -> PENDENTE_ANALISE
      {
        id: 'insc-2',
        protocolo: 'FV2027-BBBBBB',
        representanteNaEquipe: false,
        categoria: { exigeDeclaracaoCategoria: true },
        integrantes: [{ id: 'int-2', isMenorIdade: true }],
        documentos: [
          {
            alvoChave: 'REPRESENTANTE',
            tipo: DocumentoTipo.IDENTIDADE,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'REPRESENTANTE',
            tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'int-2',
            tipo: DocumentoTipo.IDENTIDADE,
            status: DocumentoStatus.PENDENTE,
          },
          {
            alvoChave: 'int-2',
            tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'int-2',
            tipo: DocumentoTipo.TERMO_MENOR,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'int-2',
            tipo: DocumentoTipo.DOC_RESPONSAVEL,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'int-2',
            tipo: DocumentoTipo.DECLARACAO_CATEGORIA,
            status: DocumentoStatus.APROVADO,
          },
        ],
      },
      // 3) Com um documento RECUSADO -> PENDENTE_CORRECAO
      {
        id: 'insc-3',
        protocolo: 'FV2027-CCCCCC',
        representanteNaEquipe: true,
        categoria: { exigeDeclaracaoCategoria: false },
        integrantes: [{ id: 'int-3', isMenorIdade: false }],
        documentos: [
          {
            alvoChave: 'int-3',
            tipo: DocumentoTipo.IDENTIDADE,
            status: DocumentoStatus.RECUSADO,
          },
        ],
      },
      // 4) Todos os obrigatórios APROVADO -> CONFIRMADA
      {
        id: 'insc-4',
        protocolo: 'FV2027-DDDDDD',
        representanteNaEquipe: true,
        categoria: { exigeDeclaracaoCategoria: false },
        integrantes: [{ id: 'int-4', isMenorIdade: false }],
        documentos: [
          {
            alvoChave: 'int-4',
            tipo: DocumentoTipo.IDENTIDADE,
            status: DocumentoStatus.APROVADO,
          },
          {
            alvoChave: 'int-4',
            tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
            status: DocumentoStatus.APROVADO,
          },
        ],
      },
    ]);

    const result = await service.promoverProximos(
      tx as unknown as Prisma.TransactionClient,
      'cat-1',
      4,
    );

    expect(result).toEqual([
      {
        inscricaoId: 'insc-1',
        protocolo: 'FV2027-AAAAAA',
        novoStatus: InscricaoStatus.PENDENTE_DOCUMENTOS,
      },
      {
        inscricaoId: 'insc-2',
        protocolo: 'FV2027-BBBBBB',
        novoStatus: InscricaoStatus.PENDENTE_ANALISE,
      },
      {
        inscricaoId: 'insc-3',
        protocolo: 'FV2027-CCCCCC',
        novoStatus: InscricaoStatus.PENDENTE_CORRECAO,
      },
      {
        inscricaoId: 'insc-4',
        protocolo: 'FV2027-DDDDDD',
        novoStatus: InscricaoStatus.CONFIRMADA,
      },
    ]);

    expect(tx.inscricao.update).toHaveBeenCalledTimes(4);
    expect(tx.inscricao.update).toHaveBeenNthCalledWith(4, {
      where: { id: 'insc-4' },
      data: { status: InscricaoStatus.CONFIRMADA },
    });
  });
});
