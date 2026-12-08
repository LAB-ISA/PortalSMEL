import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { AdminModalidadesController } from './admin-modalidades.controller';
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
});
