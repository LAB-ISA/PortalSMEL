import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { AdminModalidadesController } from './admin-modalidades.controller';
import { HistoricoService } from '../historico/historico.service';
import { ModalidadesService } from './modalidades.service';

describe('AdminModalidadesController', () => {
  let controller: AdminModalidadesController;
  const reflector = new Reflector();

  const mockModalidadesService = {
    listarAdmin: jest.fn(),
    criarModalidade: jest.fn(),
    atualizarModalidade: jest.fn(),
    criarCategoria: jest.fn(),
    atualizarCategoria: jest.fn(),
    removerCategoria: jest.fn(),
  };

  const historico = {
    registrar: jest.fn(),
    documentosDaModalidade: jest.fn(),
    vagasDaCategoria: jest.fn().mockResolvedValue(null),
    nomesDosTipos: jest.fn(),
  };

  const adminGeral: AuthenticatedAdmin = {
    id: 'admin-1',
    nome: 'Administrador Geral',
    email: 'admin@email.com',
    role: AdminRole.ADMIN,
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminModalidadesController],
      providers: [
        { provide: ModalidadesService, useValue: mockModalidadesService },
        { provide: HistoricoService, useValue: historico },
      ],
    }).compile();

    controller = module.get<AdminModalidadesController>(
      AdminModalidadesController,
    );
  });

  it('configura RBAC: criar modalidade só ADMIN; listar, editar modalidade e categorias também para GESTOR_MODALIDADE (dono checado no serviço)', () => {
    expect(
      reflector.get(ADMIN_ROLES_KEY, AdminModalidadesController.prototype.listar),
    ).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.criarModalidade,
      ),
    ).toEqual([AdminRole.ADMIN]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.atualizarModalidade,
      ),
    ).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.criarCategoria,
      ),
    ).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.atualizarCategoria,
      ),
    ).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);
  });

  it('foto de capa: trocar e remover liberados para ADMIN e GESTOR_MODALIDADE, e o serviço recebe quem pediu', async () => {
    for (const rota of ['trocarImagem', 'removerImagem'] as const) {
      expect(reflector.get(ADMIN_ROLES_KEY, AdminModalidadesController.prototype[rota])).toEqual([
        AdminRole.ADMIN,
        AdminRole.GESTOR_MODALIDADE,
      ]);
    }
    const arquivo = { buffer: Buffer.from('foto') };
    (mockModalidadesService as Record<string, jest.Mock>).trocarImagem = jest.fn().mockResolvedValue({ imagem: '/x.webp', imagemDescricao: 'd' });
    (mockModalidadesService as Record<string, jest.Mock>).removerImagem = jest.fn().mockResolvedValue(undefined);
    await controller.trocarImagem('mod-1', { descricao: 'd' }, adminGeral, arquivo as never);
    expect((mockModalidadesService as Record<string, jest.Mock>).trocarImagem).toHaveBeenCalledWith('mod-1', arquivo, 'd', adminGeral);
    await controller.removerImagem('mod-1', adminGeral);
    expect((mockModalidadesService as Record<string, jest.Mock>).removerImagem).toHaveBeenCalledWith('mod-1', adminGeral);
  });

  it('removerCategoria é liberado para ADMIN e GESTOR_MODALIDADE', () => {
    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.removerCategoria,
      ),
    ).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);
  });

  it('delega todas as rotas administrativas para ModalidadesService', async () => {
    mockModalidadesService.listarAdmin.mockResolvedValueOnce([{ id: 'm1' }]);
    mockModalidadesService.criarModalidade.mockResolvedValueOnce({ id: 'm2' });
    mockModalidadesService.atualizarModalidade.mockResolvedValueOnce({
      id: 'm2',
      nome: 'Surf',
    });
    mockModalidadesService.criarCategoria.mockResolvedValueOnce({ id: 'c1' });
    mockModalidadesService.atualizarCategoria.mockResolvedValueOnce({
      id: 'c1',
      limiteVagas: 20,
      inscricoesPromovidas: [],
    });

    await expect(
      controller.listar(adminGeral, { evento: 'festival-de-verao' }),
    ).resolves.toEqual([{ id: 'm1' }]);
    expect(mockModalidadesService.listarAdmin).toHaveBeenCalledWith(
      adminGeral,
      'festival-de-verao',
    );

    const createModDto = {
      eventoId: 'ev-1',
      nome: 'Beach Tennis',
      local: 'Itaúna',
      dataResumo: '24/01',
      horarioResumo: '08:00h',
    };
    await expect(controller.criarModalidade(createModDto)).resolves.toEqual({
      id: 'm2',
    });
    expect(mockModalidadesService.criarModalidade).toHaveBeenCalledWith(
      createModDto,
    );

    await expect(
      controller.atualizarModalidade('m2', { nome: 'Surf' }, adminGeral),
    ).resolves.toEqual({ id: 'm2', nome: 'Surf' });
    expect(mockModalidadesService.atualizarModalidade).toHaveBeenCalledWith(
      'm2',
      { nome: 'Surf' },
      adminGeral,
    );

    const createCatDto = {
      nome: 'Dupla Mista',
      genero: 'misto' as const,
      atletasMin: 2, atletasMax: 2,
      limiteVagas: 16,
    };
    await expect(
      controller.criarCategoria('m2', createCatDto, adminGeral),
    ).resolves.toEqual({ id: 'c1' });
    expect(mockModalidadesService.criarCategoria).toHaveBeenCalledWith(
      'm2',
      createCatDto,
      adminGeral,
    );

    await expect(
      controller.atualizarCategoria(
        'c1',
        { limiteVagas: 20, confirmarPromocaoFila: true },
        adminGeral,
      ),
    ).resolves.toEqual({
      id: 'c1',
      limiteVagas: 20,
      inscricoesPromovidas: [],
    });
    expect(mockModalidadesService.atualizarCategoria).toHaveBeenCalledWith(
      'c1',
      { limiteVagas: 20, confirmarPromocaoFila: true },
      adminGeral,
    );

    mockModalidadesService.removerCategoria.mockResolvedValueOnce(undefined);
    await controller.removerCategoria('c1', adminGeral);
    expect(mockModalidadesService.removerCategoria).toHaveBeenCalledWith(
      'c1',
      adminGeral,
    );
  });

  it('registra no histórico só quando vagas ou documentos mudam de verdade', async () => {
    historico.vagasDaCategoria.mockResolvedValueOnce(16);
    mockModalidadesService.atualizarCategoria.mockResolvedValueOnce({
      id: 'c1',
      nome: 'Dupla Mista',
      limiteVagas: 20,
      inscricoesPromovidas: [{ id: 'i-9' }],
    });
    await controller.atualizarCategoria('c1', { limiteVagas: 20 }, adminGeral);
    expect(historico.registrar).toHaveBeenCalledWith(adminGeral, {
      tipo: 'vagas_alteradas',
      alvo: 'categoria',
      alvoId: 'c1',
      descricao: 'Vagas de Dupla Mista: de 16 para 20 (1 da fila ganharam a vaga)',
    });

    historico.registrar.mockClear();
    historico.documentosDaModalidade.mockResolvedValueOnce(['rg']);
    mockModalidadesService.atualizarModalidade.mockResolvedValueOnce({ id: 'm2', nome: 'Surf', documentos: ['rg'] });
    await controller.atualizarModalidade('m2', { documentos: ['rg'] }, adminGeral);
    expect(historico.registrar).not.toHaveBeenCalled();

    historico.documentosDaModalidade.mockResolvedValueOnce(['rg']);
    historico.nomesDosTipos.mockResolvedValueOnce(['RG', 'Atestado']);
    mockModalidadesService.atualizarModalidade.mockResolvedValueOnce({
      id: 'm2',
      nome: 'Surf',
      documentos: ['rg', 'atestado'],
    });
    await controller.atualizarModalidade('m2', { documentos: ['rg', 'atestado'] }, adminGeral);
    expect(historico.registrar).toHaveBeenCalledWith(adminGeral, {
      tipo: 'documentos_alterados',
      alvo: 'modalidade',
      alvoId: 'm2',
      descricao: 'Documentos pedidos em Surf: RG, Atestado',
    });
  });
});
