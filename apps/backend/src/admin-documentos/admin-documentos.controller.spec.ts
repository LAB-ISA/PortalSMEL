import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminDocumentosPessoaController } from './admin-documentos.controller';
import { AdminDocumentosService } from './admin-documentos.service';

describe('AdminDocumentosPessoaController', () => {
  let controller: AdminDocumentosPessoaController;
  const service = {
    listar: jest.fn(),
    obterArquivo: jest.fn(),
    avaliar: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [AdminDocumentosPessoaController],
      providers: [{ provide: AdminDocumentosService, useValue: service }],
    }).compile();
    controller = mod.get(AdminDocumentosPessoaController);
  });

  it('exige ADMIN ou GESTOR_MODALIDADE na classe', () => {
    const roles = new Reflector().get(
      ADMIN_ROLES_KEY,
      AdminDocumentosPessoaController,
    );
    expect(roles).toEqual([AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE]);
  });

  it('repassa eventoSlug na listagem e payload na avaliação', async () => {
    const admin = {
      id: 'a-1',
      nome: 'Admin',
      email: 'admin@test.com',
      role: AdminRole.ADMIN,
    };
    service.listar.mockResolvedValueOnce([]);
    await controller.listar(admin, { eventoSlug: 'festival-de-verao-2027' });
    expect(service.listar).toHaveBeenCalledWith(admin, {
      eventoSlug: 'festival-de-verao-2027',
    });

    service.avaliar.mockResolvedValueOnce({ id: 'd-1', status: 'APROVADO' });
    await controller.avaliar(admin, 'd-1', { status: 'APROVADO' });
    expect(service.avaliar).toHaveBeenCalledWith(admin, 'd-1', {
      status: 'APROVADO',
    });
  });
});
