import { Test, TestingModule } from '@nestjs/testing';
import { ModalidadesController } from './modalidades.controller';
import { ModalidadesService } from './modalidades.service';

describe('ModalidadesController', () => {
  let controller: ModalidadesController;
  const mockService = {
    listarPublicas: jest.fn(),
    buscarPublicaPorSlug: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ModalidadesController],
      providers: [
        {
          provide: ModalidadesService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<ModalidadesController>(ModalidadesController);
  });

  it('deve delegar listagem pública para o ModalidadesService', async () => {
    const fakeList = [{ id: '1', slug: 'surf', nome: 'Surf', categorias: [] }];
    mockService.listarPublicas.mockResolvedValueOnce(fakeList);

    const res = await controller.listarPublicas();
    expect(res).toEqual(fakeList);
    expect(mockService.listarPublicas).toHaveBeenCalledTimes(1);
  });

  it('deve delegar busca por slug para o ModalidadesService', async () => {
    const fakeItem = { id: '1', slug: 'surf', nome: 'Surf', categorias: [] };
    mockService.buscarPublicaPorSlug.mockResolvedValueOnce(fakeItem);

    const res = await controller.buscarPorSlug('surf');
    expect(res).toEqual(fakeItem);
    expect(mockService.buscarPublicaPorSlug).toHaveBeenCalledWith('surf');
  });
});
