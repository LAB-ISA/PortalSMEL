import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CODIGO_EMAIL_NAO_CONFIRMADO,
  RespostaLoginUnico,
} from '@festival-de-verao/shared-types';
import * as bcrypt from 'bcryptjs';
import { AdminAuthService } from '../admin-auth/admin-auth.service';
import { SELECT_BLOQUEIO_LOGIN } from '../common/utils/bloqueio-login.util';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { LoginUnicoDto } from './dtos/login-unico.dto';

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  'dummy-unified-login-timing-protection',
  BCRYPT_ROUNDS,
);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly adminAuthService: AdminAuthService,
    private readonly usersService: UsersService,
  ) {}

  async login(dto: LoginUnicoDto): Promise<RespostaLoginUnico> {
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
        throw new UnauthorizedException('E-mail ou senha inválidos.');
      }
      await this.adminAuthService.conferirSenha(admin, senhaValida);

      return {
        tipo: 'admin',
        ...this.adminAuthService.gerarRespostaAutenticacao({
          id: admin.id,
          nome: admin.nome,
          email: admin.email,
          role: admin.role,
          deveTrocarSenha: admin.deveTrocarSenha,
        }),
      };
    }

    if (user) {
      if (!user.ativo) {
        throw new UnauthorizedException('E-mail ou senha inválidos.');
      }
      await this.usersService.conferirSenha(user, senhaValida);

      // Só depois da senha certa: não revela a quem não sabe a senha que a conta existe
      if (!user.emailConfirmadoEm) {
        throw new ForbiddenException({
          message:
            'Confirme seu e-mail para entrar. Se não achar o link, peça outro.',
          codigo: CODIGO_EMAIL_NAO_CONFIRMADO,
        });
      }

      return {
        tipo: 'usuario',
        ...this.usersService.gerarRespostaAutenticacao(user),
      };
    }

    throw new UnauthorizedException('E-mail ou senha inválidos.');
  }
}
