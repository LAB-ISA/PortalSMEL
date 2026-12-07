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

  it('configura RBAC corretamente: listar liberado para ADMIN e GESTOR_MODALIDADE; mutações exclusivas de ADMIN', () => {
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
    ).toEqual([AdminRole.ADMIN]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.criarCategoria,
      ),
    ).toEqual([AdminRole.ADMIN]);

    expect(
      reflector.get(
        ADMIN_ROLES_KEY,
        AdminModalidadesController.prototype.atualizarCategoria,
      ),
    ).toEqual([AdminRole.ADMIN]);
  });

  it('delega todas as rotas administrativas para ModalidadesService', async () => {
    mockModalidadesService.listarAdmin.mockResolvedValueOnce([{ id: 'm1' }]);
    mockModalidadesService.criarModalidade.mockResolvedValueOnce({ id: 'm2' });
    mockModalidadesService.atualizarModalidade.mockResolvedValueOnce({
      id: 'm2',
      ativa: false,
    });
    mockModalidadesService.criarCategoria.mockResolvedValueOnce({ id: 'c1' });
    mockModalidadesService.atualizarCategoria.mockResolvedValueOnce({
      id: 'c1',
      limiteVagas: 20,
      inscricoesPromovidas: [],
    });

    await expect(controller.listar(adminGeral)).resolves.toEqual([
      { id: 'm1' },
    ]);
    expect(mockModalidadesService.listarAdmin).toHaveBeenCalledWith(adminGeral);

    const createModDto = {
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
      controller.atualizarModalidade('m2', { ativa: false }),
    ).resolves.toEqual({ id: 'm2', ativa: false });
    expect(mockModalidadesService.atualizarModalidade).toHaveBeenCalledWith(
      'm2',
      { ativa: false },
    );

    const createCatDto = {
      nome: 'Dupla Mista',
      atletasMin: 2, atletasMax: 2,
      limiteVagas: 16,
    };
    await expect(
      controller.criarCategoria('m2', createCatDto),
    ).resolves.toEqual({ id: 'c1' });
    expect(mockModalidadesService.criarCategoria).toHaveBeenCalledWith(
      'm2',
      createCatDto,
    );

    await expect(
      controller.atualizarCategoria('c1', {
        limiteVagas: 20,
        confirmarPromocaoFila: true,
      }),
    ).resolves.toEqual({
      id: 'c1',
      limiteVagas: 20,
      inscricoesPromovidas: [],
    });
    expect(mockModalidadesService.atualizarCategoria).toHaveBeenCalledWith(
      'c1',
      { limiteVagas: 20, confirmarPromocaoFila: true },
    );
  });
});
