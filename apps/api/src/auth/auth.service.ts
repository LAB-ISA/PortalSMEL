import {
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from "@nestjs/common";
import {
  CODIGO_EMAIL_NAO_CONFIRMADO,
  RespostaCodigoPainel,
  RespostaLoginUnico,
} from "@festival-de-verao/shared-types";
import * as bcrypt from "bcryptjs";
import { AdminAuthService } from "../admin-auth/admin-auth.service";
import { CodigoPainelService } from "../admin-auth/codigo-painel.service";
import { SELECT_BLOQUEIO_LOGIN } from "../common/utils/bloqueio-login.util";
import { PrismaService } from "../prisma/prisma.service";
import { UsersService } from "../users/users.service";
import {
  ConfirmarCodigoPainelDto,
  ReenviarCodigoPainelDto,
} from "./dtos/codigo-painel.dto";
import { LoginUnicoDto } from "./dtos/login-unico.dto";

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  "dummy-unified-login-timing-protection",
  BCRYPT_ROUNDS,
);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly adminAuthService: AdminAuthService,
    private readonly usersService: UsersService,
    private readonly codigoPainel: CodigoPainelService,
  ) {}

  async login(dto: LoginUnicoDto, ip?: string): Promise<RespostaLoginUnico> {
    const email = dto.email.trim().toLowerCase();

    const [admin, user] = await Promise.all([
      this.prisma.adminUser.findUnique({
        where: { email },
        select: {
          id: true,
          nome: true,
          email: true,
          role: true,
          passwordHash: true,
          ativo: true,
          deveTrocarSenha: true,
          senhaAlteradaEm: true,
          sessoesEncerradasEm: true,
          ...SELECT_BLOQUEIO_LOGIN,
        },
      }),
      this.prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          nomeCompleto: true,
          cpf: true,
          email: true,
          dataNascimento: true,
          telefone: true,
          cidade: true,
          bairro: true,
          genero: true,
          passwordHash: true,
          ativo: true,
          emailConfirmadoEm: true,
          ...SELECT_BLOQUEIO_LOGIN,
        },
      }),
    ]);

    const hashAlvo = admin
      ? admin.passwordHash
      : user
        ? user.passwordHash
        : DUMMY_BCRYPT_HASH;

    // Comparação sempre executada para manter tempo constante e evitar enumeração de contas ou papéis
    const senhaValida = await bcrypt.compare(dto.senha, hashAlvo);

    if (admin) {
      if (!admin.ativo) {
        throw new UnauthorizedException("E-mail ou senha inválidos.");
      }
      await this.adminAuthService.conferirSenha(admin, senhaValida, ip);

      const entrar = (): RespostaLoginUnico => ({
        tipo: "admin",
        ...this.adminAuthService.gerarRespostaAutenticacao({
          id: admin.id,
          nome: admin.nome,
          email: admin.email,
          role: admin.role,
          deveTrocarSenha: admin.deveTrocarSenha,
        }),
      });

      // Segunda etapa: código por e-mail, a não ser num aparelho lembrado ou na emergência (PAINEL_CODIGO_EMAIL).
      if (this.codigoPainel.codigoDesligado()) {
        this.logger.warn(
          `Login do painel SEM código por e-mail (PAINEL_CODIGO_EMAIL=desligado): ${admin.id}`,
        );
        return entrar();
      }
      const lembrado = await this.codigoPainel.aparelhoValido(
        admin.id,
        dto.aparelho,
        {
          senhaAlteradaEm: admin.senhaAlteradaEm,
          sessoesEncerradasEm: admin.sessoesEncerradasEm,
        },
      );
      if (lembrado) return entrar();

      const { desafio, emailMascarado } = await this.codigoPainel.criarDesafio({
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
      });
      return { tipo: "codigo", desafio, emailMascarado };
    }

    if (user) {
      if (!user.ativo) {
        throw new UnauthorizedException("E-mail ou senha inválidos.");
      }
      await this.usersService.conferirSenha(user, senhaValida, ip);

      // Só depois da senha certa: não revela a quem não sabe a senha que a conta existe
      if (!user.emailConfirmadoEm) {
        throw new ForbiddenException({
          message:
            "Confirme seu e-mail para entrar. Se não achar o link, peça outro.",
          codigo: CODIGO_EMAIL_NAO_CONFIRMADO,
        });
      }

      return {
        tipo: "usuario",
        ...this.usersService.gerarRespostaAutenticacao(user),
      };
    }

    throw new UnauthorizedException("E-mail ou senha inválidos.");
  }

  /** Código certo: entra no painel e o navegador fica lembrado. A pessoa é relida: desativada no meio, não entra. */
  async confirmarCodigo(
    dto: ConfirmarCodigoPainelDto,
  ): Promise<RespostaCodigoPainel> {
    const { adminId, criadoEm } = await this.codigoPainel.conferirCodigo(
      dto.desafio,
      dto.codigo,
    );
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        nome: true,
        email: true,
        role: true,
        ativo: true,
        deveTrocarSenha: true,
        senhaAlteradaEm: true,
        sessoesEncerradasEm: true,
      },
    });
    // Senha trocada (ou "sair de todos") depois que o código foi pedido: o código velho não abre sessão.
    const encerradoDepois = [
      admin?.senhaAlteradaEm,
      admin?.sessoesEncerradasEm,
    ].some((marco) => marco && marco.getTime() > criadoEm.getTime());
    if (!admin || !admin.ativo || encerradoDepois) {
      throw new UnauthorizedException("E-mail ou senha inválidos.");
    }
    const aparelho = await this.codigoPainel.criarAparelho(admin.id);
    return {
      tipo: "admin",
      ...this.adminAuthService.gerarRespostaAutenticacao({
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
        role: admin.role,
        deveTrocarSenha: admin.deveTrocarSenha,
      }),
      aparelho,
    };
  }

  reenviarCodigo(
    dto: ReenviarCodigoPainelDto,
  ): Promise<{ emailMascarado: string }> {
    return this.codigoPainel.reenviar(dto.desafio);
  }
}
