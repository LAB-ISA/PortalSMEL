import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  AdminRole,
  DocumentoPessoaStatus,
  InscricaoStatus,
  MatriculaStatus,
} from '@prisma/client';
import { StorageService } from '../common/storage/storage.service';
import { InscricoesService } from '../inscricoes/inscricoes.service';
import { PrazosService } from '../inscricoes/prazos.service';
import { MailService } from '../mail/mail.service';
import { MatriculasService } from '../matriculas/matriculas.service';
import { PrismaService } from '../prisma/prisma.service';
import { AdminDocumentosService } from './admin-documentos.service';

describe('AdminDocumentosService', () => {
  let service: AdminDocumentosService;

  const admin = {
    id: 'adm-1',
    nome: 'Admin',
    email: 'admin@saquarema.rj.gov.br',
    role: AdminRole.ADMIN,
  };
  const gestor = {
    id: 'gestor-1',
    nome: 'Gestor Surf',
    email: 'surf@saquarema.rj.gov.br',
    role: AdminRole.GESTOR_MODALIDADE,
  };

  const txMock = { documentoPessoa: { update: jest.fn() } };
  const prisma = {
    documentoPessoa: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    inscricao: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
    matricula: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(txMock)),
  };

  const storage = { abrirStreamLeitura: jest.fn() };
  const inscricoes = { recalcularDoDono: jest.fn() };
  const prazos = { inscricoesAntesDaRecusa: jest.fn(), avisarRecusa: jest.fn() };
  const matriculas = { recalcularDoDono: jest.fn() };
  const mail = { avisar: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    prazos.inscricoesAntesDaRecusa.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(async (cb: (tx: unknown) => unknown) => cb(txMock));
    const mod = await Test.createTestingModule({
      providers: [
        AdminDocumentosService,
        { provide: PrismaService, useValue: prisma },
        { provide: StorageService, useValue: storage },
        { provide: InscricoesService, useValue: inscricoes },
        { provide: PrazosService, useValue: prazos },
        { provide: MatriculasService, useValue: matriculas },
        { provide: MailService, useValue: mail },
      ],
    }).compile();
    service = mod.get(AdminDocumentosService);
  });

  it('resolve nome de menor sem conta (C:<cpf>) e vínculos de inscrições na listagem', async () => {
    prisma.inscricao.findMany
      .mockResolvedValueOnce([
        {
          id: 'insc-1',
          integrantes: [
            { userId: null, dependenteId: null, cpf: '11122233344' },
          ],
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'insc-1',
          protocolo: 'FV27-ABC123',
          integrantes: [
            {
              userId: null,
              dependenteId: null,
              cpf: '11122233344',
              nomeCompleto: 'Lucas Menor',
            },
          ],
          categoria: {
            nome: 'Sub-17',
            modalidade: { nome: 'Surf', evento: { nome: 'Festival de Verão 2027' } },
          },
        },
      ]);

    prisma.documentoPessoa.findMany.mockResolvedValueOnce([
      {
        id: 'doc-menor',
        donoChave: 'C:11122233344',
        cpfAvulso: '11122233344',
        escopo: 'PERFIL',
        tipoId: 'tipo-rg',
        status: DocumentoPessoaStatus.EM_ANALISE,
        motivoRecusa: null,
        mimeType: 'application/pdf',
        nomeArquivo: 'rg-lucas.pdf',
        updatedAt: new Date('2026-12-08T10:00:00Z'),
        tipo: { nome: 'Documento com foto' },
        usuario: null,
        dependente: null,
      },
    ]);

    const res = await service.listar(gestor, {
      eventoSlug: 'festival-de-verao-2027',
    });

    expect(res).toHaveLength(1);
    expect(res[0].atleta).toBe('Lucas Menor (menor autorizado)');
    expect(res[0].escopo).toBe('PERFIL');
    expect(res[0].vinculos).toEqual(['FV27-ABC123 · Surf · Sub-17']);
    // Na mesa de um evento, a área é só a modalidade (o evento já está na tela).
    expect(res[0].areas).toEqual(['Surf']);
  });

  it('na mesa geral, a área junta evento e modalidade, ou o projeto da matrícula, sem repetir', async () => {
    prisma.documentoPessoa.findMany.mockResolvedValueOnce([
      {
        id: 'doc-rg',
        donoChave: 'U:user-1',
        cpfAvulso: null,
        escopo: 'PERFIL',
        tipoId: 'tipo-rg',
        status: DocumentoPessoaStatus.EM_ANALISE,
        motivoRecusa: null,
        mimeType: 'image/jpeg',
        nomeArquivo: 'rg.jpg',
        updatedAt: new Date('2026-12-08T10:00:00Z'),
        tipo: { nome: 'Documento com foto' },
        usuario: { nomeCompleto: 'Marina' },
        dependente: null,
      },
    ]);
    const surf = { nome: 'Surf', evento: { nome: 'Festival de Verão 2027' } };
    const marina = { userId: 'user-1', dependenteId: null, cpf: '1', nomeCompleto: 'Marina' };
    prisma.inscricao.findMany.mockResolvedValueOnce([
      { id: 'insc-1', protocolo: 'FV27-AAA111', integrantes: [marina], categoria: { nome: 'Open', modalidade: surf } },
      { id: 'insc-2', protocolo: 'FV27-BBB222', integrantes: [marina], categoria: { nome: 'Dupla', modalidade: surf } },
    ]);
    prisma.matricula.findMany.mockResolvedValueOnce([
      {
        id: 'mat-1',
        protocolo: 'PJ-CCC333',
        userId: 'user-1',
        dependenteId: null,
        turma: { nome: 'Manhã', projeto: { nome: 'Escolinha de Vôlei' } },
      },
    ]);

    const res = await service.listar(admin);

    expect(res[0].areas).toEqual(['Festival de Verão 2027 · Surf', 'Escolinha de Vôlei']);
  });

  it('bloqueia GESTOR_MODALIDADE fora das suas modalidades (403) ao tentar avaliar', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({
      id: 'doc-1',
      donoChave: 'U:user-2',
      escopo: 'PERFIL',
    });
    prisma.inscricao.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.avaliar(gestor, 'doc-1', { status: 'APROVADO' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.documentoPessoa.update).not.toHaveBeenCalled();
  });

  it('documento de uma inscrição só libera o GESTOR pela própria inscrição, não por outra do mesmo dono', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({
      id: 'doc-escopo',
      donoChave: 'U:user-2',
      escopo: 'insc-de-outra-modalidade',
    });
    prisma.inscricao.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.avaliar(gestor, 'doc-escopo', { status: 'APROVADO' }),
    ).rejects.toThrow(ForbiddenException);
    const where = prisma.inscricao.findFirst.mock.calls[0][0].where;
    expect(where.id).toBe('insc-de-outra-modalidade');
    expect(where.OR).toBeUndefined();
  });

  it('permite GESTOR_MODALIDADE avaliar documento de adulto convidado ou menor da sua modalidade', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({
      id: 'doc-conv',
      donoChave: 'U:convidado-1',
      escopo: 'PERFIL',
    });
    prisma.inscricao.findFirst.mockResolvedValueOnce({ id: 'insc-surf' });
    txMock.documentoPessoa.update.mockResolvedValueOnce({
      id: 'doc-conv',
      donoChave: 'U:convidado-1',
      cpfAvulso: null,
      escopo: 'PERFIL',
      tipoId: 'tipo-1',
      status: DocumentoPessoaStatus.APROVADO,
      motivoRecusa: null,
      mimeType: 'image/png',
      nomeArquivo: 'rg.png',
      updatedAt: new Date('2026-12-08T10:00:00Z'),
      tipo: { nome: 'RG' },
      usuario: { nomeCompleto: 'Parceiro Convidado' },
      dependente: null,
    });
    prisma.inscricao.findMany
      .mockResolvedValueOnce([{ id: 'insc-surf' }]) // inscAntes
      .mockResolvedValueOnce([
        {
          id: 'insc-surf',
          protocolo: 'FV27-SURF01',
          user: { email: 'cap@test.com', nomeCompleto: 'Capitão' },
          categoria: {
            nome: 'Dupla Open',
            modalidade: { nome: 'Surf', evento: {}, documentos: [] },
          },
        },
      ]) // confirmadas
      .mockResolvedValueOnce([]); // carregarContexto
    prisma.matricula.findMany
      .mockResolvedValueOnce([{ id: 'mat-1' }]) // matsAntes
      .mockResolvedValueOnce([
        {
          id: 'mat-1',
          protocolo: 'MT26-000001',
          alunoNome: 'Parceiro Convidado',
          user: { email: 'parceiro@test.com', nomeCompleto: 'Parceiro Convidado' },
          turma: { nome: 'Manhã', projeto: { nome: 'Escolinha' } },
        },
      ]) // confirmadas mat
      .mockResolvedValueOnce([]); // carregarContexto

    const res = await service.avaliar(gestor, 'doc-conv', {
      status: 'APROVADO',
    });

    expect(res.status).toBe('APROVADO');
    expect(inscricoes.recalcularDoDono).toHaveBeenCalledWith(
      txMock,
      'U:convidado-1',
      null,
      expect.any(Date),
    );
    expect(matriculas.recalcularDoDono).toHaveBeenCalledWith(
      txMock,
      'U:convidado-1',
      expect.any(Date),
    );
    expect(mail.avisar).toHaveBeenCalledTimes(2);
    expect(mail.avisar).toHaveBeenCalledWith(
      expect.objectContaining({ assunto: 'Inscrição confirmada' }),
    );
    expect(mail.avisar).toHaveBeenCalledWith(
      expect.objectContaining({ assunto: 'Matrícula confirmada' }),
    );
  });

  it('ao recusar documento recalcula inscrições e matrículas na transação e depois avisa (inscrições pelo PrazosService, matrícula por e-mail)', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({
      id: 'doc-2',
      donoChave: 'D:dep-1',
      escopo: 'PERFIL',
    });
    txMock.documentoPessoa.update.mockResolvedValueOnce({
      id: 'doc-2',
      donoChave: 'D:dep-1',
      cpfAvulso: null,
      escopo: 'PERFIL',
      tipoId: 'tipo-atestado',
      status: DocumentoPessoaStatus.RECUSADO,
      motivoRecusa: 'Foto desfocada e ilegível',
      mimeType: 'image/jpeg',
      nomeArquivo: 'atestado.jpg',
      updatedAt: new Date('2026-12-08T10:00:00Z'),
      tipo: { nome: 'Atestado médico' },
      usuario: null,
      dependente: {
        nomeCompleto: 'Theo',
        responsavel: { nomeCompleto: 'Marina' },
      },
    });
    prisma.matricula.findMany
      .mockResolvedValueOnce([{ id: 'mat-2', status: MatriculaStatus.EM_ANALISE }]) // matsAntes
      .mockResolvedValueOnce([
        {
          id: 'mat-2',
          protocolo: 'MT26-THEO01',
          user: { email: 'marina@test.com', nomeCompleto: 'Marina' },
          turma: { nome: 'Infantil', projeto: { nome: 'Natação' } },
        },
      ]) // matsAfetadas
      .mockResolvedValueOnce([]); // carregarContexto
    prisma.inscricao.findMany.mockResolvedValueOnce([]); // carregarContexto

    const res = await service.avaliar(admin, 'doc-2', {
      status: 'RECUSADO',
      motivoRecusa: 'Foto desfocada e ilegível',
    });

    expect(res.status).toBe('RECUSADO');
    expect(prazos.inscricoesAntesDaRecusa).toHaveBeenCalledWith('D:dep-1');
    expect(inscricoes.recalcularDoDono).toHaveBeenCalledWith(txMock, 'D:dep-1', null, expect.any(Date));
    expect(prazos.avisarRecusa).toHaveBeenCalledWith(expect.objectContaining({ id: 'doc-2', motivoRecusa: 'Foto desfocada e ilegível' }), []);
    expect(matriculas.recalcularDoDono).toHaveBeenCalledWith(
      txMock,
      'D:dep-1',
      expect.any(Date),
    );
    expect(mail.avisar).toHaveBeenCalledWith(
      expect.objectContaining({
        para: 'marina@test.com',
        assunto: 'Um documento da matrícula precisa ser enviado de novo',
      }),
    );
  });

  it('avaliar grava o documento e recalcula tudo numa transação só; se o recálculo falha, nada fica salvo e ninguém recebe e-mail', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({ id: 'doc-3', donoChave: 'U:user-1', escopo: 'PERFIL' });
    prisma.inscricao.findMany.mockResolvedValueOnce([{ id: 'insc-1' }]); // inscAntes
    prisma.matricula.findMany.mockResolvedValueOnce([]); // matsAntes
    const ordem: string[] = [];
    prisma.$transaction.mockImplementationOnce(async (cb: (tx: unknown) => unknown, opcoes?: unknown) => {
      ordem.push(`transacao ${JSON.stringify(opcoes)}`);
      return cb(txMock);
    });
    txMock.documentoPessoa.update.mockImplementationOnce(async () => {
      ordem.push('update');
      return { id: 'doc-3' };
    });
    inscricoes.recalcularDoDono.mockImplementationOnce(async () => {
      ordem.push('recalcula');
      throw new Error('deadlock');
    });

    await expect(service.avaliar(admin, 'doc-3', { status: 'APROVADO' })).rejects.toThrow('deadlock');
    expect(ordem).toEqual(['transacao {"timeout":60000,"maxWait":10000}', 'update', 'recalcula']);
    expect(prisma.documentoPessoa.update).not.toHaveBeenCalled();
    expect(mail.avisar).not.toHaveBeenCalled();
    expect(prazos.avisarRecusa).not.toHaveBeenCalled();
  });

  it('rejeita recusa sem motivo >= 5 caracteres e retorna 404 para documento inexistente', async () => {
    await expect(
      service.avaliar(admin, 'doc-x', { status: 'RECUSADO', motivoRecusa: 'oi' }),
    ).rejects.toThrow(BadRequestException);

    prisma.documentoPessoa.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.avaliar(admin, 'doc-x', { status: 'APROVADO' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('não quebra quando documento específico de inscrição (escopo != PERFIL) é aprovado', async () => {
    prisma.documentoPessoa.findUnique.mockResolvedValueOnce({
      id: 'doc-esp',
      donoChave: 'U:user-1',
      escopo: 'insc-esp-1',
    });
    txMock.documentoPessoa.update.mockResolvedValueOnce({
      id: 'doc-esp',
      donoChave: 'U:user-1',
      cpfAvulso: null,
      escopo: 'insc-esp-1',
      tipoId: 'tipo-termo',
      status: DocumentoPessoaStatus.APROVADO,
      motivoRecusa: null,
      mimeType: 'application/pdf',
      nomeArquivo: 'termo.pdf',
      updatedAt: new Date('2026-12-08T10:00:00Z'),
      tipo: { nome: 'Termo de responsabilidade' },
      usuario: { nomeCompleto: 'Marina' },
      dependente: null,
    });
    prisma.inscricao.findMany
      .mockResolvedValueOnce([]) // inscAntes
      .mockResolvedValueOnce([
        {
          id: 'insc-esp-1',
          protocolo: 'FV27-TERM01',
          integrantes: [],
          categoria: { nome: 'Open', modalidade: { nome: 'Corrida', evento: { nome: 'Corrida de Saquarema' } } },
        },
      ]); // carregarContexto
    prisma.matricula.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const res = await service.avaliar(admin, 'doc-esp', { status: 'APROVADO' });
    expect(inscricoes.recalcularDoDono).toHaveBeenCalledWith(
      txMock,
      'U:user-1',
      'insc-esp-1',
      expect.any(Date),
    );
    expect(res.escopo).toBe('INSCRICAO');
    expect(res.vinculos).toEqual(['FV27-TERM01 · Corrida · Open']);
    expect(res.areas).toEqual(['Corrida de Saquarema · Corrida']);
  });
});
