import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;

  const mockUsersService = {
    cadastrar: jest.fn(),
    login: jest.fn(),
    buscarPerfil: jest.fn(),
    solicitarRecuperacaoSenha: jest.fn(),
    redefinirSenha: jest.fn(),
    confirmarEmail: jest.fn(),
    reenviarConfirmacao: jest.fn(),
    atualizarPerfil: jest.fn(),
    sair: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('deve delegar cadastro para UsersService', async () => {
    const dto = {
      nomeCompleto: 'Carlos Eduardo',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: '1995-05-14',
      senha: 'SenhaForte123',
      aceiteTermos: true,
    };
    const expected = { message: 'Conta criada.' };
    mockUsersService.cadastrar.mockResolvedValueOnce(expected);

    await expect(controller.cadastrar(dto)).resolves.toEqual(expected);
    expect(mockUsersService.cadastrar).toHaveBeenCalledWith(dto);
  });

  it('aplica rate limit dedicado em cadastro e login', () => {
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', UsersController.prototype.cadastrar),
    ).toBe(5);
    expect(
      Reflect.getMetadata('THROTTLER:TTLdefault', UsersController.prototype.cadastrar),
    ).toBe(900_000);
    expect(
      Reflect.getMetadata('THROTTLER:LIMITdefault', UsersController.prototype.login),
    ).toBe(10);
    expect(
      Reflect.getMetadata('THROTTLER:TTLdefault', UsersController.prototype.login),
    ).toBe(900_000);
  });

  it('deve delegar login para UsersService', async () => {
    const dto = { email: 'carlos@email.com', senha: 'SenhaForte123' };
    const expected = { accessToken: 'tok', user: { id: 'u1' } };
    mockUsersService.login.mockResolvedValueOnce(expected);

    await expect(controller.login(dto, '203.0.113.5')).resolves.toEqual(expected);
    expect(mockUsersService.login).toHaveBeenCalledWith(dto, '203.0.113.5');
  });

  it('deve delegar perfil (/me) para UsersService usando id do usuário logado', async () => {
    const currentUser = {
      id: 'u1',
      nomeCompleto: 'Carlos',
      cpf: '52998224725',
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
    };
    mockUsersService.buscarPerfil.mockResolvedValueOnce(currentUser);

    await expect(controller.perfil(currentUser)).resolves.toEqual(currentUser);
    expect(mockUsersService.buscarPerfil).toHaveBeenCalledWith('u1');
  });

  it('deve delegar esqueci-senha e redefinir-senha para UsersService', async () => {
    mockUsersService.solicitarRecuperacaoSenha.mockResolvedValueOnce({
      message: 'ok',
    });
    mockUsersService.redefinirSenha.mockResolvedValueOnce({
      message: 'redefinida',
    });

    await expect(
      controller.esqueciSenha({ email: 'carlos@email.com' }),
    ).resolves.toEqual({ message: 'ok' });

    await expect(
      controller.redefinirSenha({ token: 'x'.repeat(64), novaSenha: 'NovaSenha123' }),
    ).resolves.toEqual({ message: 'redefinida' });
  });

  it('delega confirmar-email e reenviar-confirmacao para UsersService', async () => {
    mockUsersService.confirmarEmail.mockResolvedValueOnce({ accessToken: 't' });
    mockUsersService.reenviarConfirmacao.mockResolvedValueOnce({ message: 'ok' });

    await expect(
      controller.confirmarEmail({ token: 'a'.repeat(64) }),
    ).resolves.toEqual({ accessToken: 't' });
    await expect(
      controller.reenviarConfirmacao({ email: 'a@b.com' }),
    ).resolves.toEqual({ message: 'ok' });
    expect(mockUsersService.confirmarEmail).toHaveBeenCalledWith({
      token: 'a'.repeat(64),
    });
    expect(mockUsersService.reenviarConfirmacao).toHaveBeenCalledWith({
      email: 'a@b.com',
    });
  });

  it('PATCH /me delega atualizarPerfil com o id do usuário logado', async () => {
    mockUsersService.atualizarPerfil.mockResolvedValueOnce({ id: 'u1' });
    const user = { id: 'u1' } as never;

    await controller.atualizarPerfil(user, { cidade: 'Saquarema' });

    expect(mockUsersService.atualizarPerfil).toHaveBeenCalledWith('u1', {
      cidade: 'Saquarema',
    });
  });

  it('"Sair" manda o token desta sessão para ser encerrado na API', async () => {
    mockUsersService.sair.mockResolvedValueOnce(undefined);
    await controller.sair('Bearer abc.def.ghi');
    expect(mockUsersService.sair).toHaveBeenCalledWith('Bearer abc.def.ghi');
  });
});
