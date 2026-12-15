import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import {
  AuthUsuarioResposta,
  CODIGO_CADASTRO_RECUSADO,
  CODIGO_EMAIL_NAO_CONFIRMADO,
  MensagemApi,
  PerfilUsuario,
} from '@festival-de-verao/shared-types';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { limparCpf, validarCpf } from '../common/utils/cpf.util';
import {
  DESBLOQUEAR_LOGIN,
  bloqueioPorOrigem,
  exigirLoginLiberado,
  registrarLoginCerto,
  registrarSenhaErrada,
  SELECT_BLOQUEIO_LOGIN,
} from '../common/utils/bloqueio-login.util';
import { revogarToken, tokenDoCabecalho } from '../common/utils/token-revogado.util';
import {
  calcularIdadeExataEmData,
  parseDataNascimentoUtc,
} from '../common/utils/idade.util';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfirmarEmailDto } from './dtos/confirmar-email.dto';
import { AtualizarPerfilDto } from './dtos/atualizar-perfil.dto';
import { CreateUserDto } from './dtos/create-user.dto';
import { ForgotPasswordDto } from './dtos/forgot-password.dto';
import { LoginUserDto } from './dtos/login-user.dto';
import { ReenviarConfirmacaoDto } from './dtos/reenviar-confirmacao.dto';
import { ResetPasswordDto } from './dtos/reset-password.dto';
import { UserJwtPayload } from './strategies/user-jwt.strategy';

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  'dummy-timing-protection',
  BCRYPT_ROUNDS,
);
const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const CONFIRMACAO_TTL_MS = 24 * 60 * 60 * 1000;
const INTERVALO_REENVIO_MS = 60 * 1000;

const MENSAGEM_REENVIO =
  'Se o e-mail estiver cadastrado e ainda não confirmado, enviamos um novo link.';

/** Campos do usuário que viram `PerfilUsuario`. */
const SELECT_PERFIL = {
  id: true,
  nomeCompleto: true,
  cpf: true,
  email: true,
  dataNascimento: true,
  telefone: true,
  cidade: true,
  bairro: true,
  genero: true,
} as const;

type UsuarioPerfil = Prisma.UserGetPayload<{ select: typeof SELECT_PERFIL }>;

export interface ContaCriada {
  id: string;
  nomeCompleto: string;
  email: string;
  cpf: string;
  dataNascimento: Date;
}

/** E-mail ou CPF já cadastrados: resposta igual em todos os casos (anti-enumeração), com código para a tela oferecer o reenvio. */
function cadastroRecusado(): BadRequestException {
  return new BadRequestException({
    message: 'Não foi possível concluir o cadastro. Verifique os dados ou faça login.',
    codigo: CODIGO_CADASTRO_RECUSADO,
  });
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  async cadastrar(dto: CreateUserDto): Promise<MensagemApi> {
    await this.criarConta(dto);
    return {
      message:
        'Conta criada. Enviamos um link de confirmação para o seu e-mail.',
    };
  }

  /** Cria a conta (sem login: o e-mail precisa ser confirmado) e manda o link de confirmação. */
  async criarConta(dto: CreateUserDto): Promise<ContaCriada> {
    const nomeCompleto = dto.nomeCompleto.trim().replace(/\s+/g, ' ');
    if (nomeCompleto.length < 3) {
      throw new BadRequestException(
        'Nome completo deve ter pelo menos 3 caracteres.',
      );
    }
    if (nomeCompleto.split(' ').length < 2) {
      throw new BadRequestException('Informe nome e sobrenome.');
    }

    if (!validarCpf(dto.cpf)) {
      throw new BadRequestException('Informe um CPF válido.');
    }

    const dataNascimento = parseDataNascimentoUtc(dto.dataNascimento);
    const idade = calcularIdadeExataEmData(dataNascimento, new Date());

    if (idade < 18) {
      throw new BadRequestException(
        'Apenas maiores de 18 anos podem criar conta de representante.',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const cpf = limparCpf(dto.cpf);
    const [existente, adminExistente] = await Promise.all([
      this.prisma.user.findFirst({
        where: {
          OR: [{ email }, { cpf }],
        },
        select: { id: true },
      }),
      this.prisma.adminUser.findUnique({
        where: { email },
        select: { id: true },
      }),
    ]);

    if (existente || adminExistente) {
      // Tempo constante mesmo quando o e-mail (cidadão ou organização) ou CPF já está cadastrado (anti-enumeração)
      await bcrypt.hash(dto.senha, BCRYPT_ROUNDS);
      throw cadastroRecusado();
    }

    const passwordHash = await bcrypt.hash(dto.senha, BCRYPT_ROUNDS);
    const token = this.gerarToken();
    const agora = new Date();

    try {
      const user = await this.prisma.user.create({
        data: {
          nomeCompleto,
          cpf,
          email,
          passwordHash,
          dataNascimento,
          emailConfirmacaoTokenHash: token.hash,
          emailConfirmacaoExpiraEm: new Date(
            agora.getTime() + CONFIRMACAO_TTL_MS,
          ),
          emailConfirmacaoEnviadoEm: agora,
          aceiteTermosEm: agora,
        },
        select: {
          id: true,
          nomeCompleto: true,
          email: true,
          cpf: true,
          dataNascimento: true,
        },
      });

      this.enviarConfirmacaoSemBloquear(
        user.email,
        user.nomeCompleto,
        token.cru,
      );

      return user;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw cadastroRecusado();
      }
      throw error;
    }
  }

  async login(dto: LoginUserDto, ip?: string): Promise<AuthUsuarioResposta> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...SELECT_PERFIL,
        passwordHash: true,
        ativo: true,
        emailConfirmadoEm: true,
        ...SELECT_BLOQUEIO_LOGIN,
      },
    });

    // Comparação sempre executada para evitar enumeração por tempo de resposta
    const senhaValida = await bcrypt.compare(
      dto.senha,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!user || !user.ativo) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    await this.conferirSenha(user, senhaValida, ip);

    // Só depois da senha certa: não revela a quem não sabe a senha que a conta existe
    if (!user.emailConfirmadoEm) {
      throw new ForbiddenException({
        message:
          'Confirme seu e-mail para entrar. Se não achar o link, peça outro.',
        codigo: CODIGO_EMAIL_NAO_CONFIRMADO,
      });
    }

    return this.montarAuthResponse(user);
  }

  /**
   * Bloqueio por tentativas da conta do portal (também usado pelo login único): conta bloqueada responde 429; senha
   * errada soma uma tentativa e responde 401; senha certa zera o contador.
   */
  async conferirSenha(
    user: { id: string; tentativasLogin: number; loginBloqueadoAte: Date | null },
    senhaValida: boolean,
    ip?: string,
  ): Promise<void> {
    const chave = `user:${user.id}`;
    exigirLoginLiberado(user);
    bloqueioPorOrigem.exigirLiberado(chave, ip);
    const atualizar = (data: Prisma.UserUpdateInput) =>
      this.prisma.user.update({ where: { id: user.id }, data, select: { tentativasLogin: true } });
    if (!senhaValida) {
      bloqueioPorOrigem.registrarErro(chave, ip);
      if (await registrarSenhaErrada(atualizar)) {
        this.logger.warn(`Conta do portal bloqueada por senhas erradas de vários lugares: ${user.id}`);
      }
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    bloqueioPorOrigem.limpar(chave, ip);
    await registrarLoginCerto(user, atualizar);
  }

  async confirmarEmail(dto: ConfirmarEmailDto): Promise<AuthUsuarioResposta> {
    const user = await this.prisma.user.findFirst({
      where: {
        emailConfirmacaoTokenHash: this.hashToken(dto.token),
        ativo: true,
        emailConfirmacaoExpiraEm: { gt: new Date() },
      },
      select: { id: true },
    });

    if (!user) {
      throw new BadRequestException('Link de confirmação inválido ou expirado.');
    }

    const confirmado = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailConfirmadoEm: new Date(),
        emailConfirmacaoTokenHash: null,
        emailConfirmacaoExpiraEm: null,
      },
      select: SELECT_PERFIL,
    });

    return this.montarAuthResponse(confirmado);
  }

  async reenviarConfirmacao(dto: ReenviarConfirmacaoDto): Promise<MensagemApi> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        nomeCompleto: true,
        ativo: true,
        emailConfirmadoEm: true,
        emailConfirmacaoEnviadoEm: true,
      },
    });

    const recente =
      user?.emailConfirmacaoEnviadoEm &&
      Date.now() - user.emailConfirmacaoEnviadoEm.getTime() <
        INTERVALO_REENVIO_MS;

    if (user && user.ativo && !user.emailConfirmadoEm && !recente) {
      const token = this.gerarToken();
      const agora = new Date();
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          emailConfirmacaoTokenHash: token.hash,
          emailConfirmacaoExpiraEm: new Date(
            agora.getTime() + CONFIRMACAO_TTL_MS,
          ),
          emailConfirmacaoEnviadoEm: agora,
        },
      });
      this.enviarConfirmacaoSemBloquear(user.email, user.nomeCompleto, token.cru);
    }

    return { message: MENSAGEM_REENVIO };
  }

  /**
   * Link novo de confirmação pedido pelo atendimento do painel (a pessoa ligou dizendo que não recebeu). Sem o
   * intervalo de 1 minuto do reenvio público: quem chama já conferiu que a conta existe e falta confirmar.
   */
  async reenviarConfirmacaoPeloAtendimento(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, nomeCompleto: true },
    });
    if (!user) return;
    const token = this.gerarToken();
    const agora = new Date();
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailConfirmacaoTokenHash: token.hash,
        emailConfirmacaoExpiraEm: new Date(agora.getTime() + CONFIRMACAO_TTL_MS),
        emailConfirmacaoEnviadoEm: agora,
      },
    });
    this.enviarConfirmacaoSemBloquear(user.email, user.nomeCompleto, token.cru);
  }

  /** Encerra todas as sessões da conta, inclusive a atual e um token que tenha vazado. */
  async sairDeTodos(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { sessoesEncerradasEm: new Date() },
    });
  }

  async buscarPerfil(userId: string): Promise<PerfilUsuario> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { ...SELECT_PERFIL, ativo: true },
    });

    if (!user || !user.ativo) {
      throw new UnauthorizedException('Sessão inválida.');
    }

    return this.serializarPerfil(user);
  }

  async atualizarPerfil(
    userId: string,
    dto: AtualizarPerfilDto,
  ): Promise<PerfilUsuario> {
    const data: Prisma.UserUpdateInput = {};

    if (dto.nomeCompleto !== undefined) {
      const nome = dto.nomeCompleto.trim().replace(/\s+/g, ' ');
      if (nome.split(' ').length < 2) {
        throw new BadRequestException('Informe nome e sobrenome.');
      }
      data.nomeCompleto = nome;
    }

    if (dto.telefone !== undefined) {
      const digitos = dto.telefone.replace(/\D/g, '');
      if (digitos.length !== 10 && digitos.length !== 11) {
        throw new BadRequestException('Informe o telefone com DDD.');
      }
      data.telefone = digitos;
    }

    if (dto.cidade !== undefined) {
      const cidade = dto.cidade.trim();
      if (cidade.length < 2) {
        throw new BadRequestException('Informe sua cidade.');
      }
      data.cidade = cidade;
    }

    if (dto.bairro !== undefined) {
      data.bairro = dto.bairro?.trim().replace(/\s+/g, ' ') || null;
    }

    if (dto.genero !== undefined) {
      data.genero = dto.genero;
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      select: SELECT_PERFIL,
    });

    return this.serializarPerfil(user);
  }

  async solicitarRecuperacaoSenha(
    dto: ForgotPasswordDto,
  ): Promise<{ message: string }> {
    const mensagemPadrao = {
      message:
        'Se o e-mail estiver cadastrado, enviaremos as instruções para redefinir sua senha.',
    };

    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        nomeCompleto: true,
        ativo: true,
      },
    });

    const { cru: rawToken, hash: tokenHash } = this.gerarToken();

    if (user && user.ativo) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordTokenHash: tokenHash,
          resetPasswordExpiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
        },
      });

      void Promise.resolve(
        this.mailService.enviarRecuperacaoSenha(
          user.email,
          user.nomeCompleto,
          rawToken,
        ),
      ).catch(() => {
        // SMTP indisponível nunca pode alterar status HTTP nem vazar token em logs
        this.logger.error(
          'Falha operacional ao enviar e-mail de recuperação de senha.',
        );
      });
    }

    return mensagemPadrao;
  }

  async redefinirSenha(dto: ResetPasswordDto): Promise<{ message: string }> {
    const tokenHash = this.hashToken(dto.token);

    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordTokenHash: tokenHash,
        ativo: true,
        resetPasswordExpiresAt: {
          gt: new Date(),
        },
      },
      select: { id: true, emailConfirmadoEm: true },
    });

    if (!user) {
      throw new BadRequestException(
        'Link de recuperação inválido ou expirado.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.novaSenha, BCRYPT_ROUNDS);
    const agora = new Date();

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
        // Derruba as sessões abertas com a senha antiga (quem pediu o reset pode ter perdido o acesso).
        senhaAlteradaEm: agora,
        // Quem redefiniu a senha prova que é dono da conta: tira o bloqueio por tentativas.
        ...DESBLOQUEAR_LOGIN,
        // O link chegou pelo e-mail da conta: isso também confirma o e-mail.
        ...(user.emailConfirmadoEm
          ? {}
          : {
              emailConfirmadoEm: agora,
              emailConfirmacaoTokenHash: null,
              emailConfirmacaoExpiraEm: null,
            }),
      },
    });
    bloqueioPorOrigem.limparConta(`user:${user.id}`);

    return { message: 'Senha redefinida com sucesso.' };
  }

  private gerarToken(): { cru: string; hash: string } {
    const cru = crypto.randomBytes(32).toString('hex');
    return { cru, hash: this.hashToken(cru) };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private enviarConfirmacaoSemBloquear(
    email: string,
    nomeCompleto: string,
    tokenCru: string,
  ): void {
    void Promise.resolve()
      .then(() =>
        this.mailService.enviarConfirmacaoEmail(email, nomeCompleto, tokenCru),
      )
      .catch(() => {
        // SMTP indisponível nunca pode alterar status HTTP nem vazar token em logs
        this.logger.error(
          'Falha operacional ao enviar e-mail de confirmação de conta.',
        );
      });
  }

  gerarRespostaAutenticacao(user: UsuarioPerfil): AuthUsuarioResposta {
    return this.montarAuthResponse(user);
  }

  /** "Sair": o token desta sessão deixa de valer na API, mesmo que alguém tenha copiado o cookie. */
  async sair(cabecalho: string | undefined): Promise<void> {
    const token = tokenDoCabecalho(cabecalho);
    if (!token) return;
    await revogarToken(this.prisma, this.jwtService.decode<{ jti?: string; exp?: number } | null>(token));
  }

  private montarAuthResponse(user: UsuarioPerfil): AuthUsuarioResposta {
    const payload: UserJwtPayload = {
      sub: user.id,
      email: user.email,
      type: 'USER',
    };

    return {
      accessToken: this.jwtService.sign(payload, { jwtid: crypto.randomUUID() }),
      user: this.serializarPerfil(user),
    };
  }

  private serializarPerfil(user: UsuarioPerfil): PerfilUsuario {
    return {
      id: user.id,
      nomeCompleto: user.nomeCompleto,
      cpf: user.cpf,
      email: user.email,
      dataNascimento: user.dataNascimento.toISOString().slice(0, 10),
      telefone: user.telefone,
      cidade: user.cidade,
      bairro: user.bairro,
      genero: user.genero,
    };
  }
}
