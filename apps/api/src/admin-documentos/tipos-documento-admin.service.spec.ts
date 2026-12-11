import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TiposDocumentoAdminService } from './tipos-documento-admin.service';

const linha = (over: Record<string, unknown> = {}) => ({
  id: 't1',
  slug: 'carteira-federacao',
  nome: 'Carteira da federação',
  descricao: null,
  reaproveitavel: true,
  ativo: true,
  modalidades: [],
  turmas: [],
  ...over,
});

describe('TiposDocumentoAdminService', () => {
  let prisma: Record<string, any>;
  let service: TiposDocumentoAdminService;

  beforeEach(() => {
    prisma = {
      tipoDocumento: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        aggregate: jest.fn().mockResolvedValue({ _max: { ordem: 8 } }),
        create: jest.fn().mockResolvedValue(linha()),
        update: jest.fn().mockResolvedValue(linha()),
      },
    };
    service = new TiposDocumentoAdminService(prisma as never);
  });

  it('lista todos, inclusive os desativados, com onde cada um é pedido', async () => {
    prisma.tipoDocumento.findMany.mockResolvedValue([
      linha({
        modalidades: [{ modalidade: { nome: 'Surf', evento: { nome: 'Festival de Verão' } } }],
        turmas: [{ turma: { nome: 'Manhã', projeto: { nome: 'Escolinha de Vôlei' } } }],
      }),
    ]);
    const r = await service.listar();
    expect(prisma.tipoDocumento.findMany.mock.calls[0][0].where).toBeUndefined();
    expect(r).toEqual([
      {
        id: 't1',
        slug: 'carteira-federacao',
        nome: 'Carteira da federação',
        descricao: null,
        reaproveitavel: true,
        ativo: true,
        emUso: ['Surf (Festival de Verão)', 'Escolinha de Vôlei · Manhã'],
      },
    ]);
  });

  it('cria com slug do nome, no fim da ordem', async () => {
    await service.criar({ nome: '  Carteira da Federação ', descricao: ' Da federação estadual ', reaproveitavel: true });
    expect(prisma.tipoDocumento.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          slug: 'carteira-da-federacao',
          nome: 'Carteira da Federação',
          descricao: 'Da federação estadual',
          reaproveitavel: true,
          ordem: 9,
          ativo: true,
        },
      }),
    );
  });

  it('nome que já existe dá 409', async () => {
    prisma.tipoDocumento.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Unique', { code: 'P2002', clientVersion: '6' }));
    await expect(service.criar({ nome: 'Atestado médico', reaproveitavel: true })).rejects.toThrow(
      new ConflictException('Já existe um tipo de documento com esse nome.'),
    );
  });

  it('nome curto demais é recusado', async () => {
    await expect(service.criar({ nome: ' a ', reaproveitavel: true })).rejects.toThrow(BadRequestException);
    expect(prisma.tipoDocumento.create).not.toHaveBeenCalled();
  });

  it('edita nome e descrição sem trocar o slug', async () => {
    prisma.tipoDocumento.findUnique.mockResolvedValue(linha());
    await service.atualizar('t1', { nome: 'Carteira federativa', descricao: '' });
    expect(prisma.tipoDocumento.update.mock.calls[0][0].data).toEqual({ nome: 'Carteira federativa', descricao: null });
  });

  it('não desativa um tipo que alguma modalidade ou turma ainda pede', async () => {
    prisma.tipoDocumento.findUnique.mockResolvedValue(
      linha({ modalidades: [{ modalidade: { nome: 'Surf', evento: { nome: 'Festival de Verão' } } }] }),
    );
    await expect(service.atualizar('t1', { ativo: false })).rejects.toThrow(
      new ConflictException('Este documento ainda é pedido em: Surf (Festival de Verão). Tire de lá antes de desativar.'),
    );
    expect(prisma.tipoDocumento.update).not.toHaveBeenCalled();
  });

  it('desativa quando ninguém pede', async () => {
    prisma.tipoDocumento.findUnique.mockResolvedValue(linha());
    await service.atualizar('t1', { ativo: false });
    expect(prisma.tipoDocumento.update.mock.calls[0][0].data).toEqual({ ativo: false });
  });

  it('tipo que não existe dá 404', async () => {
    prisma.tipoDocumento.findUnique.mockResolvedValue(null);
    await expect(service.atualizar('x', { nome: 'Outro nome' })).rejects.toThrow(NotFoundException);
  });
});
