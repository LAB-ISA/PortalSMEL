import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { AdminRole } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { sessaoEncerrada } from '../../common/utils/sessao-encerrada.util';
import { tokenRevogado } from '../../common/utils/token-revogado.util';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveAdminJwtSecret } from '../admin-jwt.config';

export interface AdminJwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
  type: 'ADMIN_USER';
  /** Emitido em (segundos), posto pelo jsonwebtoken. */
  iat?: number;
  /** Identificador da sessão (encerrada pelo "Sair" quando está em tokens_revogados). */
  jti?: string;
}

export interface AuthenticatedAdmin {
  id: string;
  nome: string;
  email: string;
  role: AdminRole;
  /** Senha provisória definida pela administração: só o perfil e a troca de senha ficam liberados. */
  deveTrocarSenha?: boolean;
  /** Só no perfil (`GET /admin/auth/me`): o código por e-mail está desligado por emergência. */
  codigoEmailDesligado?: boolean;
}

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveAdminJwtSecret(configService),
    });
  }

  async validate(payload: AdminJwtPayload): Promise<AuthenticatedAdmin> {
    if (!payload || payload.type !== 'ADMIN_USER' || !payload.sub) {
      throw new UnauthorizedException('Sessão administrativa inválida.');
    }

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        nome: true,
        email: true,
        role: true,
        ativo: true,
        senhaAlteradaEm: true,
        sessoesEncerradasEm: true,
        deveTrocarSenha: true,
      },
    });

    if (!admin || !admin.ativo) {
      throw new UnauthorizedException('Sessão administrativa inválida.');
    }

    // Sessão aberta antes da última troca de senha ou do último "sair de todos os aparelhos" não vale mais.
    if (
      sessaoEncerrada(payload.iat, admin.senhaAlteradaEm, admin.sessoesEncerradasEm) ||
      (await tokenRevogado(this.prisma, payload.jti))
    ) {
      throw new UnauthorizedException('Sessão encerrada. Entre de novo.');
    }

    return {
      id: admin.id,
      nome: admin.nome,
      email: admin.email,
      role: admin.role,
      deveTrocarSenha: admin.deveTrocarSenha,
    };
  }
}
