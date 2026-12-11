import { Test, TestingModule } from '@nestjs/testing';
import { DependentesController } from './dependentes.controller';
import { DependentesService } from './dependentes.service';

describe('DependentesController', () => {
  let controller: DependentesController;
  const mockService = {
    listar: jest.fn(),
    criar: jest.fn(),
    atualizar: jest.fn(),
    remover: jest.fn(),
  };
  const user = { id: 'resp-1' } as never;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DependentesController],
      providers: [{ provide: DependentesService, useValue: mockService }],
    }).compile();
    controller = module.get(DependentesController);
  });

  it('todas as rotas usam o id de quem está logado', async () => {
    const dto = {
      nomeCompleto: 'Theo Costa',
      cpf: '39053344705',
      dataNascimento: '2016-05-20',
    };
    await controller.listar(user);
    await controller.criar(user, dto);
    await controller.atualizar(user, 'dep-1', { genero: 'MASCULINO' });
    await controller.remover(user, 'dep-1');

    expect(mockService.listar).toHaveBeenCalledWith('resp-1');
    expect(mockService.criar).toHaveBeenCalledWith('resp-1', dto);
    expect(mockService.atualizar).toHaveBeenCalledWith('resp-1', 'dep-1', {
      genero: 'MASCULINO',
    });
    expect(mockService.remover).toHaveBeenCalledWith('resp-1', 'dep-1');
  });
});
