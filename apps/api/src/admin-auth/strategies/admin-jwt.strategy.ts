import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { AdminRole } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { resolveAdminJwtSecret } from '../admin-jwt.config';

export interface AdminJwtPayload {
  sub: string;
  email: string;
  role: AdminRole;
  type: 'ADMIN_USER';
  /** Emitido em (segundos), posto pelo jsonwebtoken. */
  iat?: number;
}

export interface AuthenticatedAdmin {
  id: string;
  nome: string;
  email: string;
  role: AdminRole;
  /** Senha provisória definida pela administração: só o perfil e a troca de senha ficam liberados. */
  deveTrocarSenha?: boolean;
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
        deveTrocarSenha: true,
      },
    });

    if (!admin || !admin.ativo) {
      throw new UnauthorizedException('Sessão administrativa inválida.');
    }

    // Sessão aberta antes da última troca de senha não vale mais (o iat é em segundos).
    if (
      admin.senhaAlteradaEm &&
      (!payload.iat ||
        payload.iat < Math.floor(admin.senhaAlteradaEm.getTime() / 1000))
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
