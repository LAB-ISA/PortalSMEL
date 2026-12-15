import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  const mockAuthService = {
    login: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('delega login único para AuthService', async () => {
    const dto = { email: 'admin@email.com', senha: 'senha123' };
    const resposta = {
      tipo: 'admin' as const,
      accessToken: 'tok',
      admin: {
        id: 'a1',
        nome: 'Admin',
        email: 'admin@email.com',
        role: 'ADMIN' as const,
      },
    };
    mockAuthService.login.mockResolvedValueOnce(resposta);

    await expect(controller.login(dto, '203.0.113.5')).resolves.toEqual(resposta);
    expect(mockAuthService.login).toHaveBeenCalledWith(dto, '203.0.113.5');
  });
});
