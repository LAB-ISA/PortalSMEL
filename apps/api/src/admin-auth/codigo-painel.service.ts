import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CODIGO_PAINEL_VENCIDO } from '@festival-de-verao/shared-types';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';

const MINUTO = 60_000;
const VALIDADE_CODIGO_MS = 10 * MINUTO;
const MAX_TENTATIVAS = 5;
const INTERVALO_REENVIO_MS = MINUTO;
const MAX_REENVIOS = 3;
const VALIDADE_APARELHO_MS = 30 * 24 * 60 * MINUTO;

const sha256 = (texto: string) => createHash('sha256').update(texto).digest('hex');
const gerarCodigo = () => String(randomInt(0, 1_000_000)).padStart(6, '0');
const gerarToken = () => randomBytes(32).toString('base64url');
const hashDoCodigo = (desafioId: string, codigo: string) => sha256(`${desafioId}:${codigo}`);

function mesmoHash(a: string, b: string): boolean {
  const x = Buffer.from(a, 'hex');
  const y = Buffer.from(b, 'hex');
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Igual ao balcão: os dois primeiros caracteres e o domínio. */
function mascararEmail(email: string): string {
  const [usuario, dominio] = email.split('@');
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

function vencido(): UnauthorizedException {
  return new UnauthorizedException({
    message: 'O código venceu. Entre de novo com sua senha.',
    codigo: CODIGO_PAINEL_VENCIDO,
  });
}

/**
 * Segunda etapa do login do painel: depois da senha certa, um código de 6 dígitos vai para o e-mail da pessoa. O
 * navegador onde o código foi digitado fica lembrado por 30 dias (até a troca de senha ou "sair de todos"). No banco
 * ficam só hashes do desafio, do código e do token do aparelho.
 */
@Injectable()
export class CodigoPainelService {
  private readonly logger = new Logger(CodigoPainelService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  /** Emergência (SMTP fora do ar): PAINEL_CODIGO_EMAIL=desligado. O painel mostra uma faixa de aviso enquanto isso. */
  codigoDesligado(): boolean {
    return (this.config.get<string>('PAINEL_CODIGO_EMAIL') || '').trim().toLowerCase() === 'desligado';
  }

  async criarDesafio(admin: { id: string; nome: string; email: string }): Promise<{ desafio: string; emailMascarado: string }> {
    const agora = new Date();
    await this.prisma.codigoLoginPainel.deleteMany({ where: { adminId: admin.id, expiraEm: { lt: agora } } });

    const id = randomUUID();
    const desafio = gerarToken();
    const codigo = gerarCodigo();
    await this.prisma.codigoLoginPainel.create({
      data: {
        id,
        adminId: admin.id,
        desafioHash: sha256(desafio),
        codigoHash: hashDoCodigo(id, codigo),
        expiraEm: new Date(agora.getTime() + VALIDADE_CODIGO_MS),
        enviadoEm: agora,
      },
    });

    try {
      await this.mail.enviarCodigoPainel(admin.email, admin.nome, codigo);
    } catch (erro) {
      await this.prisma.codigoLoginPainel.delete({ where: { id } });
      throw this.falhaNoEnvio(erro);
    }
    return { desafio, emailMascarado: mascararEmail(admin.email) };
  }

  async conferirCodigo(desafio: string, codigo: string): Promise<{ adminId: string; criadoEm: Date }> {
    const reg = await this.desafioAberto(desafio);

    if (!mesmoHash(reg.codigoHash, hashDoCodigo(reg.id, codigo))) {
      await this.prisma.codigoLoginPainel.update({ where: { id: reg.id }, data: { tentativas: { increment: 1 } } });
      if (reg.tentativas + 1 >= MAX_TENTATIVAS) throw vencido();
      throw new UnauthorizedException('Código incorreto. Confira o e-mail e tente de novo.');
    }

    // Marca como usado só se ainda não foi: dois envios do mesmo código ao mesmo tempo não abrem duas sessões.
    const { count } = await this.prisma.codigoLoginPainel.updateMany({
      where: { id: reg.id, usadoEm: null },
      data: { usadoEm: new Date() },
    });
    if (count === 0) throw vencido();
    return { adminId: reg.adminId, criadoEm: reg.createdAt };
  }

  async reenviar(desafio: string): Promise<{ emailMascarado: string }> {
    const reg = await this.desafioAberto(desafio);
    if (reg.reenvios >= MAX_REENVIOS) {
      throw new HttpException('Você já pediu código demais. Entre de novo com sua senha.', HttpStatus.TOO_MANY_REQUESTS);
    }
    if (Date.now() - reg.enviadoEm.getTime() < INTERVALO_REENVIO_MS) {
      throw new HttpException('Aguarde um minuto para pedir outro código.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const codigo = gerarCodigo();
    try {
      await this.mail.enviarCodigoPainel(reg.admin.email, reg.admin.nome, codigo);
    } catch (erro) {
      throw this.falhaNoEnvio(erro);
    }
    const agora = new Date();
    await this.prisma.codigoLoginPainel.update({
      where: { id: reg.id },
      data: {
        codigoHash: hashDoCodigo(reg.id, codigo),
        tentativas: 0,
        reenvios: { increment: 1 },
        enviadoEm: agora,
        expiraEm: new Date(agora.getTime() + VALIDADE_CODIGO_MS),
      },
    });
    return { emailMascarado: mascararEmail(reg.admin.email) };
  }

  async aparelhoValido(
    adminId: string,
    token: string | undefined,
    marcos: { senhaAlteradaEm: Date | null; sessoesEncerradasEm: Date | null },
  ): Promise<boolean> {
    if (!token) return false;
    const aparelho = await this.prisma.aparelhoPainel.findUnique({ where: { tokenHash: sha256(token) } });
    if (!aparelho || aparelho.adminId !== adminId || aparelho.expiraEm.getTime() <= Date.now()) return false;
    // Lembrado antes da última troca de senha ou do último "sair de todos": pede o código de novo.
    for (const marco of [marcos.senhaAlteradaEm, marcos.sessoesEncerradasEm]) {
      if (marco && aparelho.createdAt.getTime() <= marco.getTime()) return false;
    }
    await this.prisma.aparelhoPainel.update({ where: { id: aparelho.id }, data: { ultimoUsoEm: new Date() } });
    return true;
  }

  async criarAparelho(adminId: string): Promise<string> {
    const agora = Date.now();
    await this.prisma.aparelhoPainel.deleteMany({ where: { adminId, expiraEm: { lt: new Date(agora) } } });
    const token = gerarToken();
    await this.prisma.aparelhoPainel.create({
      data: { adminId, tokenHash: sha256(token), expiraEm: new Date(agora + VALIDADE_APARELHO_MS) },
    });
    return token;
  }

  private async desafioAberto(desafio: string) {
    const reg = await this.prisma.codigoLoginPainel.findUnique({
      where: { desafioHash: sha256(desafio) },
      include: { admin: { select: { nome: true, email: true } } },
    });
    if (!reg || reg.usadoEm || reg.expiraEm.getTime() <= Date.now() || reg.tentativas >= MAX_TENTATIVAS) {
      throw vencido();
    }
    return reg;
  }

  private falhaNoEnvio(erro: unknown): ServiceUnavailableException {
    this.logger.error(`Código do painel não enviado: ${(erro as Error).message}`);
    return new ServiceUnavailableException('Não foi possível enviar o código agora. Tente de novo em instantes.');
  }
}
