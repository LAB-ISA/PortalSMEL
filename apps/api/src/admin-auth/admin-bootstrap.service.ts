import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveBootstrapAdminEmail,
  resolveBootstrapAdminName,
} from './admin-jwt.config';

const BCRYPT_ROUNDS = 12;
/** Em produção a senha do Admin Geral (a conta com mais poder) precisa ser longa e nunca a do .env.example. */
export const MIN_SENHA_ADMIN_PRODUCAO = 16;
const SENHA_DE_EXEMPLO = 'change-me-123456';

@Injectable()
export class AdminBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(AdminBootstrapService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const email = resolveBootstrapAdminEmail(this.configService);
    const { nome, definidoNaEnv } = resolveBootstrapAdminName(
      this.configService,
    );
    const rawPassword =
      this.configService.get<string>('ADMIN_INITIAL_PASSWORD') || '';
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';

    if (isProd && rawPassword === SENHA_DE_EXEMPLO) {
      throw new Error(
        'ADMIN_INITIAL_PASSWORD está com a senha de exemplo do .env.example. Troque por uma senha só sua.',
      );
    }
    if (isProd && rawPassword.length < MIN_SENHA_ADMIN_PRODUCAO) {
      throw new Error(
        `ADMIN_INITIAL_PASSWORD obrigatório com no mínimo ${MIN_SENHA_ADMIN_PRODUCAO} caracteres em produção.`,
      );
    }

    if (rawPassword.length < 8) {
      if (isProd) {
        throw new Error(
          'ADMIN_INITIAL_PASSWORD obrigatório com no mínimo 8 caracteres em produção.',
        );
      }

      this.logger.warn(
        'ADMIN_INITIAL_PASSWORD ausente ou menor que 8 caracteres — sincronização automática do Admin Geral ignorada em desenvolvimento.',
      );
      return;
    }

    // Impede que o admin inicial sombreie silenciosamente uma conta de cidadão no login único
    const cidadaoConflitante = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (cidadaoConflitante) {
      const mensagem =
        'ADMIN_INITIAL_EMAIL já está em uso por uma conta de cidadão. Configure um e-mail exclusivo para a organização.';
      if (isProd) {
        throw new Error(mensagem);
      }

      this.logger.error(mensagem);
      return;
    }

    const passwordHash = await bcrypt.hash(rawPassword, BCRYPT_ROUNDS);

    // Senha do .env diferente da gravada: as sessões abertas com a senha antiga deixam de valer.
    const atual = await this.prisma.adminUser.findUnique({
      where: { email },
      select: { passwordHash: true },
    });
    const senhaMudou =
      !!atual && !(await bcrypt.compare(rawPassword, atual.passwordHash));

    await this.prisma.adminUser.upsert({
      where: { email },
      update: {
        ...(definidoNaEnv ? { nome } : {}),
        ...(senhaMudou ? { senhaAlteradaEm: new Date() } : {}),
        passwordHash,
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
      },
      create: {
        nome,
        email,
        passwordHash,
        role: AdminRole.ADMIN,
        ativo: true,
        deveTrocarSenha: false,
      },
    });
  }
}
