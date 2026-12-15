import {
  BadRequestException,
  ForbiddenException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CODIGO_CADASTRO_RECUSADO } from '@festival-de-verao/shared-types';
import { UsersService } from './users.service';
import { bloqueioPorOrigem } from '../common/utils/bloqueio-login.util';

jest.mock('bcryptjs', () => {
  const actual = jest.requireActual('bcryptjs');
  return {
    ...actual,
    hash: jest.fn((...args: unknown[]) => actual.hash(...args)),
    compare: jest.fn((...args: unknown[]) => actual.compare(...args)),
  };
});

describe('UsersService', () => {
  let service: UsersService;

  const CPF_VALIDO = '52998224725';

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn().mockResolvedValue({ tentativasLogin: 1 }),
    },
    adminUser: {
      findUnique: jest.fn(),
    },
    tokenRevogado: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  };

  const mockJwtService = {
    sign: jest.fn(() => 'jwt.token.mock'),
    decode: jest.fn(),
  };

  const mockMailService = {
    enviarRecuperacaoSenha: jest.fn(),
    enviarConfirmacaoEmail: jest.fn(),
  };

  const sha256 = (texto: string) =>
    crypto.createHash('sha256').update(texto).digest('hex');

  const DADOS_CADASTRO = {
    nomeCompleto: 'Carlos Eduardo',
    cpf: CPF_VALIDO,
    email: 'carlos@email.com',
    dataNascimento: '1995-05-14',
    senha: 'SenhaForte123',
    aceiteTermos: true,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.adminUser.findUnique.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: MailService, useValue: mockMailService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('cadastrar', () => {
    it('cria conta sem token de acesso e envia o link de confirmação', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockImplementationOnce(async ({ data }) => ({
        id: 'user-1',
        nomeCompleto: data.nomeCompleto,
        email: data.email,
      }));
      const antes = Date.now();

      const res = await service.cadastrar({
        ...DADOS_CADASTRO,
        nomeCompleto: '  Carlos Eduardo  ',
        cpf: '529.982.247-25',
        email: '  Carlos@Email.com ',
      });

      expect(res).toEqual({
        message:
          'Conta criada. Enviamos um link de confirmação para o seu e-mail.',
      });
      expect(res).not.toHaveProperty('accessToken');
      expect(mockJwtService.sign).not.toHaveBeenCalled();

      const { data } = mockPrisma.user.create.mock.calls[0][0];
      expect(data.cpf).toBe(CPF_VALIDO);
      expect(data.email).toBe('carlos@email.com');
      expect(await bcrypt.compare('SenhaForte123', data.passwordHash)).toBe(
        true,
      );
      expect(data.emailConfirmacaoTokenHash).toHaveLength(64);
      const validade = data.emailConfirmacaoExpiraEm.getTime() - antes;
      expect(validade).toBeGreaterThanOrEqual(24 * 60 * 60 * 1000 - 1000);
      expect(validade).toBeLessThanOrEqual(24 * 60 * 60 * 1000 + 1000);
      expect(data.emailConfirmacaoEnviadoEm).toBeInstanceOf(Date);
      expect(data.aceiteTermosEm).toBeInstanceOf(Date);

      expect(mockMailService.enviarConfirmacaoEmail).toHaveBeenCalledTimes(1);
      const [email, nome, tokenCru] =
        mockMailService.enviarConfirmacaoEmail.mock.calls[0];
      expect(email).toBe('carlos@email.com');
      expect(nome).toBe('Carlos Eduardo');
      expect(sha256(tokenCru)).toBe(data.emailConfirmacaoTokenHash);
    });

    it('falha de SMTP não derruba o cadastro', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        email: 'carlos@email.com',
      });
      mockMailService.enviarConfirmacaoEmail.mockRejectedValueOnce(
        new Error('SMTP fora'),
      );

      await expect(service.cadastrar(DADOS_CADASTRO)).resolves.toHaveProperty(
        'message',
      );
      await new Promise((r) => setImmediate(r));
    });

    it('rejeita nome composto apenas por espaços em branco', async () => {
      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          nomeCompleto: '     ',
          email: 'teste@email.com',
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'Nome completo deve ter pelo menos 3 caracteres.',
        ),
      );
      expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
    });

    it('rejeita nome sem sobrenome', async () => {
      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          nomeCompleto: 'Carlos',
        }),
      ).rejects.toThrow(new BadRequestException('Informe nome e sobrenome.'));
      expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
    });

    it('deve rejeitar cadastro com CPF inválido', async () => {
      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          cpf: '111.111.111-11',
        }),
      ).rejects.toThrow('Informe um CPF válido.');

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('deve rejeitar cadastro de menor de 18 anos', async () => {
      const anoMenor = new Date().getUTCFullYear() - 15;

      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          nomeCompleto: 'Atleta Jovem',
          email: 'jovem@email.com',
          dataNascimento: `${anoMenor}-01-01`,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('deve executar hash dummy e lançar erro genérico sem enumeração quando e-mail ou CPF já existir', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce({ id: 'existente-1' });

      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          nomeCompleto: 'Outro Nome',
          email: 'outro@email.com',
          dataNascimento: '1990-01-10',
        }),
      ).rejects.toThrow(
        'Não foi possível concluir o cadastro. Verifique os dados ou faça login.',
      );

      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith({
        where: { OR: [{ email: 'outro@email.com' }, { cpf: CPF_VALIDO }] },
        select: { id: true },
      });
      expect(bcrypt.hash).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });

    it('o cadastro recusado leva o código CADASTRO_RECUSADO, igual para e-mail e CPF repetidos', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });

      const erro = await service
        .cadastrar({ ...DADOS_CADASTRO, email: 'outro@email.com' })
        .catch((e: unknown) => e);

      expect(erro).toBeInstanceOf(BadRequestException);
      expect((erro as BadRequestException).getResponse()).toEqual({
        message: 'Não foi possível concluir o cadastro. Verifique os dados ou faça login.',
        codigo: CODIGO_CADASTRO_RECUSADO,
      });
    });

    it('deve recusar cadastro com e-mail já usado por admin mantendo tempo constante e erro genérico', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce({ id: 'admin-1' });

      await expect(
        service.cadastrar({
          ...DADOS_CADASTRO,
          nomeCompleto: 'Outro Nome',
          email: 'admin@saquarema.rj.gov.br',
          dataNascimento: '1990-01-10',
        }),
      ).rejects.toThrow(
        'Não foi possível concluir o cadastro. Verifique os dados ou faça login.',
      );

      expect(bcrypt.hash).toHaveBeenCalledTimes(1);
      expect(mockPrisma.user.create).not.toHaveBeenCalled();
    });
  });

  describe('login', () => {
    it('deve autenticar usuário ativo com senha correta e retornar accessToken sem campos sensíveis', async () => {
      const hash = await bcrypt.hash('SenhaCorreta123', 10);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        cpf: CPF_VALIDO,
        email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
        telefone: '22998765432',
        cidade: 'Saquarema',
        genero: 'FEMININO',
        passwordHash: hash,
        ativo: true,
        emailConfirmadoEm: new Date('2026-12-01T10:00:00.000Z'),
      });

      const res = await service.login({
        email: 'CARLOS@email.com',
        senha: 'SenhaCorreta123',
      });

      expect(res.accessToken).toBe('jwt.token.mock');
      expect(res.user).toEqual({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        cpf: CPF_VALIDO,
        email: 'carlos@email.com',
        dataNascimento: '1995-05-14',
        telefone: '22998765432',
        cidade: 'Saquarema',
        genero: 'FEMININO',
      });
      expect((res.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();
    });

    describe('bloqueio por tentativas', () => {
      const conta = async (over: Record<string, unknown> = {}) => ({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        cpf: CPF_VALIDO,
        email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
        telefone: null,
        cidade: null,
        genero: null,
        passwordHash: await bcrypt.hash('SenhaCorreta123', 4),
        ativo: true,
        emailConfirmadoEm: new Date('2026-12-01T10:00:00.000Z'),
        tentativasLogin: 0,
        loginBloqueadoAte: null,
        ...over,
      });

      it('conta bloqueada responde 429 mesmo com a senha certa e não gera sessão', async () => {
        mockPrisma.user.findUnique.mockResolvedValueOnce(
          await conta({ loginBloqueadoAte: new Date(Date.now() + 10 * 60_000) }),
        );
        await expect(
          service.login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' }),
        ).rejects.toMatchObject({ status: 429 });
        expect(mockPrisma.user.update).not.toHaveBeenCalled();
      });

      it('5 senhas erradas do mesmo IP bloqueiam só esse IP; a dona da conta entra de outro lugar', async () => {
        const errada = await conta();
        for (let i = 0; i < 5; i += 1) {
          mockPrisma.user.findUnique.mockResolvedValueOnce(errada);
          mockPrisma.user.update.mockResolvedValueOnce({ tentativasLogin: i + 1 });
          await expect(
            service.login({ email: 'carlos@email.com', senha: 'Errada123' }, '198.51.100.7'),
          ).rejects.toBeInstanceOf(UnauthorizedException);
        }
        // Nem a senha certa passa por esse IP agora (429), e a conta continua sem bloqueio no banco.
        mockPrisma.user.findUnique.mockResolvedValueOnce(await conta({ tentativasLogin: 5 }));
        await expect(
          service.login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' }, '198.51.100.7'),
        ).rejects.toMatchObject({ status: 429 });
        expect(mockPrisma.user.update.mock.calls.every(([arg]) => !arg.data.loginBloqueadoAte)).toBe(true);

        mockPrisma.user.findUnique.mockResolvedValueOnce(await conta({ tentativasLogin: 5 }));
        await expect(
          service.login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' }, '198.51.100.8'),
        ).resolves.toMatchObject({ accessToken: 'jwt.token.mock' });
      });

      it('a 50ª senha errada seguida (de vários IPs) bloqueia a conta por 15 minutos', async () => {
        mockPrisma.user.findUnique.mockResolvedValueOnce(await conta({ tentativasLogin: 49 }));
        mockPrisma.user.update.mockResolvedValueOnce({ tentativasLogin: 50 }).mockResolvedValueOnce({ tentativasLogin: 0 });
        await expect(
          service.login({ email: 'carlos@email.com', senha: 'Errada123' }, '198.51.100.9'),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        expect(mockPrisma.user.update.mock.calls[0][0].data).toEqual({ tentativasLogin: { increment: 1 } });
        const bloqueio = mockPrisma.user.update.mock.calls[1][0].data;
        expect(bloqueio.tentativasLogin).toBe(0);
        expect(bloqueio.loginBloqueadoAte.getTime()).toBeGreaterThan(Date.now() + 14 * 60_000);
      });

      it('senha certa depois de erros zera o contador; bloqueio vencido não impede o login', async () => {
        mockPrisma.user.findUnique.mockResolvedValueOnce(
          await conta({ tentativasLogin: 3, loginBloqueadoAte: new Date(Date.now() - 60_000) }),
        );
        await expect(
          service.login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' }),
        ).resolves.toMatchObject({ accessToken: 'jwt.token.mock' });
        expect(mockPrisma.user.update.mock.calls[0][0].data).toEqual({ tentativasLogin: 0, loginBloqueadoAte: null });
      });
    });

    it('deve executar bcrypt.compare com dummy hash e lançar a mesma mensagem quando e-mail não existir, estiver inativo ou senha errada', async () => {
      const hash = await bcrypt.hash('SenhaCorreta123', 10);
      (bcrypt.compare as jest.Mock).mockClear();

      // Caso 1: e-mail não existe
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(
        service.login({ email: 'naoexiste@email.com', senha: '123' }),
      ).rejects.toThrow('E-mail ou senha inválidos.');
      expect(bcrypt.compare).toHaveBeenCalledTimes(1);

      // Caso 2: usuário inativo com senha certa
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-2',
        nomeCompleto: 'Inativo',
        email: 'inativo@email.com',
        dataNascimento: new Date('1990-01-01T00:00:00.000Z'),
        passwordHash: hash,
        ativo: false,
      });
      await expect(
        service.login({ email: 'inativo@email.com', senha: 'SenhaCorreta123' }),
      ).rejects.toThrow('E-mail ou senha inválidos.');

      // Caso 3: usuário ativo com senha incorreta
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        nomeCompleto: 'Carlos',
        email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
        passwordHash: hash,
        ativo: true,
      });
      await expect(
        service.login({ email: 'carlos@email.com', senha: 'Errada' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('conta não confirmada com senha certa responde 403 com codigo EMAIL_NAO_CONFIRMADO', async () => {
      const hash = await bcrypt.hash('SenhaCorreta123', 10);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        cpf: CPF_VALIDO,
        email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
        passwordHash: hash,
        ativo: true,
        emailConfirmadoEm: null,
      });

      const erro = await service
        .login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' })
        .catch((e) => e);

      expect(erro).toBeInstanceOf(ForbiddenException);
      expect(erro.getResponse()).toMatchObject({
        message:
          'Confirme seu e-mail para entrar. Se não achar o link, peça outro.',
        codigo: 'EMAIL_NAO_CONFIRMADO',
      });
      expect(mockJwtService.sign).not.toHaveBeenCalled();
    });

    it('conta não confirmada com senha errada responde 401 genérico', async () => {
      const hash = await bcrypt.hash('SenhaCorreta123', 10);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        passwordHash: hash,
        ativo: true,
        emailConfirmadoEm: null,
      });

      await expect(
        service.login({ email: 'carlos@email.com', senha: 'Errada123' }),
      ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos.'));
    });
  });

  describe('confirmarEmail', () => {
    it('token válido marca emailConfirmadoEm, limpa o hash e devolve accessToken', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-1',
        nomeCompleto: 'Carlos Eduardo',
        cpf: CPF_VALIDO,
        email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
        telefone: null,
        cidade: null,
        genero: null,
      });
      const token = 'a'.repeat(64);

      const res = await service.confirmarEmail({ token });

      const busca = mockPrisma.user.findFirst.mock.calls[0][0];
      expect(busca.where.emailConfirmacaoTokenHash).toBe(sha256(token));
      expect(busca.where.emailConfirmacaoExpiraEm.gt).toBeInstanceOf(Date);
      const { data } = mockPrisma.user.update.mock.calls[0][0];
      expect(data.emailConfirmadoEm).toBeInstanceOf(Date);
      expect(data.emailConfirmacaoTokenHash).toBeNull();
      expect(data.emailConfirmacaoExpiraEm).toBeNull();
      expect(res.accessToken).toBe('jwt.token.mock');
      expect(res.user.dataNascimento).toBe('1995-05-14');
    });

    it('token vencido ou desconhecido responde 400', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.confirmarEmail({ token: 'b'.repeat(64) }),
      ).rejects.toThrow(
        new BadRequestException('Link de confirmação inválido ou expirado.'),
      );
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('reenviarConfirmacao', () => {
    const MENSAGEM =
      'Se o e-mail estiver cadastrado e ainda não confirmado, enviamos um novo link.';

    it('e-mail inexistente devolve a mesma mensagem e não envia nada', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);

      await expect(
        service.reenviarConfirmacao({ email: 'ninguem@email.com' }),
      ).resolves.toEqual({ message: MENSAGEM });
      expect(mockMailService.enviarConfirmacaoEmail).not.toHaveBeenCalled();
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('conta já confirmada não envia', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        nomeCompleto: 'Carlos',
        ativo: true,
        emailConfirmadoEm: new Date(),
        emailConfirmacaoEnviadoEm: null,
      });

      await expect(
        service.reenviarConfirmacao({ email: 'carlos@email.com' }),
      ).resolves.toEqual({ message: MENSAGEM });
      expect(mockMailService.enviarConfirmacaoEmail).not.toHaveBeenCalled();
    });

    it('pedido com menos de 60 s do anterior não envia', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        nomeCompleto: 'Carlos',
        ativo: true,
        emailConfirmadoEm: null,
        emailConfirmacaoEnviadoEm: new Date(Date.now() - 30_000),
      });

      await expect(
        service.reenviarConfirmacao({ email: 'carlos@email.com' }),
      ).resolves.toEqual({ message: MENSAGEM });
      expect(mockMailService.enviarConfirmacaoEmail).not.toHaveBeenCalled();
    });

    it('conta não confirmada recebe novo token e e-mail', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        nomeCompleto: 'Carlos',
        ativo: true,
        emailConfirmadoEm: null,
        emailConfirmacaoEnviadoEm: new Date(Date.now() - 120_000),
      });

      await service.reenviarConfirmacao({ email: 'Carlos@email.com ' });

      const { data } = mockPrisma.user.update.mock.calls[0][0];
      const [, , tokenCru] = mockMailService.enviarConfirmacaoEmail.mock.calls[0];
      expect(sha256(tokenCru)).toBe(data.emailConfirmacaoTokenHash);
    });
  });

  describe('perfil', () => {
    const LINHA = {
      id: 'user-1',
      nomeCompleto: 'Carlos Eduardo',
      cpf: CPF_VALIDO,
      email: 'carlos@email.com',
      dataNascimento: new Date('1995-05-14T00:00:00.000Z'),
      telefone: '22998765432',
      cidade: 'Saquarema',
      genero: 'MASCULINO',
    };

    it('buscarPerfil devolve telefone, cidade, gênero e data AAAA-MM-DD', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({ ...LINHA, ativo: true });

      await expect(service.buscarPerfil('user-1')).resolves.toEqual({
        ...LINHA,
        dataNascimento: '1995-05-14',
      });
    });

    it('atualizarPerfil grava só os campos enviados e devolve o perfil', async () => {
      mockPrisma.user.update.mockResolvedValueOnce({ ...LINHA, cidade: 'Araruama' });

      const res = await service.atualizarPerfil('user-1', { cidade: ' Araruama ' });

      const args = mockPrisma.user.update.mock.calls[0][0];
      expect(args.where).toEqual({ id: 'user-1' });
      expect(args.data).toEqual({ cidade: 'Araruama' });
      expect(res.cidade).toBe('Araruama');
      expect(res.dataNascimento).toBe('1995-05-14');
    });

    it('atualizarPerfil: bairro é opcional (espaços extras saem, vazio apaga)', async () => {
      mockPrisma.user.update.mockResolvedValue({ ...LINHA, bairro: 'Porto da Roça' });
      await service.atualizarPerfil('user-1', { bairro: '  Porto  da Roça ' });
      expect(mockPrisma.user.update.mock.calls[0][0].data).toEqual({ bairro: 'Porto da Roça' });
      await service.atualizarPerfil('user-1', { bairro: '   ' });
      expect(mockPrisma.user.update.mock.calls[1][0].data).toEqual({ bairro: null });
    });

    it('atualizarPerfil guarda o telefone só com dígitos', async () => {
      mockPrisma.user.update.mockResolvedValueOnce(LINHA);

      await service.atualizarPerfil('user-1', { telefone: '(22) 99876-5432' });

      expect(mockPrisma.user.update.mock.calls[0][0].data).toEqual({
        telefone: '22998765432',
      });
    });

    it('atualizarPerfil com telefone sem DDD responde 400', async () => {
      await expect(
        service.atualizarPerfil('user-1', { telefone: '9876-5432' }),
      ).rejects.toThrow(new BadRequestException('Informe o telefone com DDD.'));
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('atualizarPerfil com nome de uma palavra responde 400', async () => {
      await expect(
        service.atualizarPerfil('user-1', { nomeCompleto: 'Carlos' }),
      ).rejects.toThrow(new BadRequestException('Informe nome e sobrenome.'));
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('recuperação de senha', () => {
    it('deve gravar token hash SHA-256 com expiração e enviar e-mail quando conta existir', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        nomeCompleto: 'Carlos Eduardo',
        ativo: true,
      });
      mockPrisma.user.update.mockResolvedValueOnce({});

      const res = await service.solicitarRecuperacaoSenha({
        email: 'Carlos@Email.com',
      });

      expect(res.message).toContain('Se o e-mail estiver cadastrado');
      expect(mockPrisma.user.update).toHaveBeenCalledTimes(1);
      expect(mockMailService.enviarRecuperacaoSenha).toHaveBeenCalledTimes(1);

      const [emailArg, nomeArg, rawToken] =
        mockMailService.enviarRecuperacaoSenha.mock.calls[0];
      expect(emailArg).toBe('carlos@email.com');
      expect(nomeArg).toBe('Carlos Eduardo');
      expect(rawToken).toHaveLength(64);

      const expectedHash = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');
      const updateData = mockPrisma.user.update.mock.calls[0][0].data;
      expect(updateData.resetPasswordTokenHash).toBe(expectedHash);
      expect(updateData.resetPasswordExpiresAt.getTime()).toBeGreaterThan(
        Date.now(),
      );
    });

    it('deve retornar a mesma mensagem sem chamar MailService quando e-mail não existir', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);

      const res = await service.solicitarRecuperacaoSenha({
        email: 'fantasma@email.com',
      });

      expect(res.message).toContain('Se o e-mail estiver cadastrado');
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
      expect(mockMailService.enviarRecuperacaoSenha).not.toHaveBeenCalled();
    });

    it('deve manter resposta HTTP 200 idêntica mesmo quando o envio SMTP falhar', async () => {
      const errorSpy = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'user-1',
        email: 'carlos@email.com',
        nomeCompleto: 'Carlos Eduardo',
        ativo: true,
      });
      mockPrisma.user.update.mockResolvedValueOnce({});
      mockMailService.enviarRecuperacaoSenha.mockRejectedValueOnce(
        new Error('SMTP timeout'),
      );

      const res = await service.solicitarRecuperacaoSenha({
        email: 'carlos@email.com',
      });
      await new Promise((resolve) => setImmediate(resolve));

      expect(res.message).toContain('Se o e-mail estiver cadastrado');
      expect(errorSpy).toHaveBeenCalledTimes(1);
      errorSpy.mockRestore();
    });

    it('deve redefinir a senha e limpar campos de reset quando token for válido e não expirado', async () => {
      const rawToken = 'a'.repeat(64);
      const expectedHash = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');

      mockPrisma.user.findFirst.mockResolvedValueOnce({ id: 'user-1' });
      mockPrisma.user.update.mockResolvedValueOnce({});
      // A própria pessoa errou 5 vezes do celular: redefinir a senha libera esse IP também.
      for (let i = 0; i < 5; i += 1) bloqueioPorOrigem.registrarErro('user:user-1', '203.0.113.88');

      const res = await service.redefinirSenha({
        token: rawToken,
        novaSenha: 'NovaSenha123',
      });

      expect(res.message).toBe('Senha redefinida com sucesso.');
      expect(() => bloqueioPorOrigem.exigirLiberado('user:user-1', '203.0.113.88')).not.toThrow();
      expect(mockPrisma.user.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            resetPasswordTokenHash: expectedHash,
            ativo: true,
          }),
        }),
      );

      const updateData = mockPrisma.user.update.mock.calls[0][0].data;
      expect(updateData.resetPasswordTokenHash).toBeNull();
      expect(updateData.resetPasswordExpiresAt).toBeNull();
      // Derruba as sessões antigas e, como o link chegou pelo e-mail, confirma o e-mail ainda não confirmado.
      expect(updateData.senhaAlteradaEm).toBeInstanceOf(Date);
      // Quem redefine a senha sai do bloqueio por tentativas.
      expect(updateData.tentativasLogin).toBe(0);
      expect(updateData.loginBloqueadoAte).toBeNull();
      expect(updateData.emailConfirmadoEm).toBeInstanceOf(Date);
      expect(
        await bcrypt.compare('NovaSenha123', updateData.passwordHash),
      ).toBe(true);
    });

    it('deve lançar BadRequestException quando token for inválido ou expirado', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);

      await expect(
        service.redefinirSenha({
          token: 'b'.repeat(64),
          novaSenha: 'NovaSenha123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('sair de todos os aparelhos', () => {
    it('marca a data: tokens emitidos antes deixam de valer', async () => {
      mockPrisma.user.update.mockResolvedValueOnce({});
      await service.sairDeTodos('user-1');
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { sessoesEncerradasEm: expect.any(Date) },
      });
    });
  });

  describe('sair', () => {
    it('o token de login ganha um identificador próprio de sessão', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-1', nomeCompleto: 'Carlos Eduardo', cpf: CPF_VALIDO, email: 'carlos@email.com',
        dataNascimento: new Date('1995-05-14T00:00:00.000Z'), telefone: null, cidade: null, bairro: null, genero: null,
        passwordHash: await bcrypt.hash('SenhaCorreta123', 4), ativo: true,
        emailConfirmadoEm: new Date(), tentativasLogin: 0, loginBloqueadoAte: null,
      });
      await service.login({ email: 'carlos@email.com', senha: 'SenhaCorreta123' }, '203.0.113.50');
      expect(mockJwtService.sign).toHaveBeenLastCalledWith(
        expect.objectContaining({ sub: 'u-1', type: 'USER' }),
        { jwtid: expect.stringMatching(/^[0-9a-f-]{36}$/) },
      );
    });

    it('"Sair" encerra a sessão atual na API', async () => {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      mockJwtService.decode.mockReturnValueOnce({ sub: 'u-1', jti: 'sessao-1', exp });
      await service.sair('Bearer token.do.portal');
      expect(mockJwtService.decode).toHaveBeenCalledWith('token.do.portal');
      expect(mockPrisma.tokenRevogado.createMany).toHaveBeenCalledWith({
        data: [{ jti: 'sessao-1', expiraEm: new Date(exp * 1000) }],
        skipDuplicates: true,
      });
    });

    it('cabeçalho sem token não grava nada', async () => {
      await service.sair(undefined);
      expect(mockPrisma.tokenRevogado.createMany).not.toHaveBeenCalled();
    });
  });
});
