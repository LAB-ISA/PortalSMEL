import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AdminRole, Prisma } from '@prisma/client';
import {
  exigirLoginLiberado,
  registrarLoginCerto,
  registrarSenhaErrada,
  SELECT_BLOQUEIO_LOGIN,
} from '../common/utils/bloqueio-login.util';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { resolveBootstrapAdminEmail } from './admin-jwt.config';
import { AdminLoginDto } from './dtos/admin-login.dto';
import { CreateGestorDto } from './dtos/create-gestor.dto';
import { TrocarSenhaAdminDto } from './dtos/trocar-senha-admin.dto';
import { UpdateGestorDto } from './dtos/update-gestor.dto';
import {
  AdminJwtPayload,
  AuthenticatedAdmin,
} from './strategies/admin-jwt.strategy';

const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  'dummy-admin-timing-protection',
  BCRYPT_ROUNDS,
);

export interface AuthAdminResponse {
  accessToken: string;
  admin: AuthenticatedAdmin;
}

export interface GestorResumoResponse {
  id: string;
  nome: string;
  email: string;
  role: AdminRole;
  ativo: boolean;
  /** Ainda não trocou a senha provisória (não entrou pela primeira vez). */
  deveTrocarSenha: boolean;
  createdAt: Date;
  updatedAt: Date;
  modalidadesCoordenadas: Array<{
    id: string;
    nome: string;
    slug: string;
  }>;
}

const GESTOR_SELECT = {
  id: true,
  nome: true,
  email: true,
  role: true,
  ativo: true,
  deveTrocarSenha: true,
  createdAt: true,
  updatedAt: true,
  modalidadesCoordenadas: {
    orderBy: { nome: 'asc' as const },
    select: {
      id: true,
      nome: true,
      slug: true,
    },
  },
};

@Injectable()
export class AdminAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: AdminLoginDto): Promise<AuthAdminResponse> {
    const email = dto.email.trim().toLowerCase();
    const admin = await this.prisma.adminUser.findUnique({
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
    });

    // Comparação sempre executada para manter tempo constante contra enumeração
    const senhaValida = await bcrypt.compare(
      dto.senha,
      admin ? admin.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!admin || !admin.ativo) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    await this.conferirSenha(admin, senhaValida);

    return this.gerarRespostaAutenticacao({
      id: admin.id,
      nome: admin.nome,
      email: admin.email,
      role: admin.role,
      deveTrocarSenha: admin.deveTrocarSenha,
    });
  }

  /**
   * Bloqueio por tentativas da conta do painel (também usado pelo login único): conta bloqueada responde 429; senha
   * errada soma uma tentativa e responde 401; senha certa zera o contador.
   */
  async conferirSenha(
    admin: { id: string; tentativasLogin: number; loginBloqueadoAte: Date | null },
    senhaValida: boolean,
  ): Promise<void> {
    exigirLoginLiberado(admin);
    const atualizar = (data: Prisma.AdminUserUpdateInput) =>
      this.prisma.adminUser.update({ where: { id: admin.id }, data, select: { tentativasLogin: true } });
    if (!senhaValida) {
      await registrarSenhaErrada(atualizar);
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }
    await registrarLoginCerto(admin, atualizar);
  }

  gerarRespostaAutenticacao(admin: AuthenticatedAdmin): AuthAdminResponse {
    const payload: AdminJwtPayload = {
      sub: admin.id,
      email: admin.email,
      role: admin.role,
      type: 'ADMIN_USER',
    };

    return {
      accessToken: this.jwtService.sign(payload),
      admin: {
        id: admin.id,
        nome: admin.nome,
        email: admin.email,
        role: admin.role,
        deveTrocarSenha: admin.deveTrocarSenha,
      },
    };
  }

  /** Encerra todas as sessões do painel desta pessoa, inclusive a atual e um token que tenha vazado. */
  async sairDeTodos(adminId: string): Promise<void> {
    await this.prisma.adminUser.update({
      where: { id: adminId },
      data: { sessoesEncerradasEm: new Date() },
    });
  }

  async buscarPerfil(adminId: string): Promise<AuthenticatedAdmin> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        nome: true,
        email: true,
        role: true,
        ativo: true,
        deveTrocarSenha: true,
      },
    });

    if (!admin || !admin.ativo) {
      throw new UnauthorizedException('Sessão administrativa inválida.');
    }

    return {
      id: admin.id,
      nome: admin.nome,
      email: admin.email,
      role: admin.role,
      deveTrocarSenha: admin.deveTrocarSenha,
    };
  }

  /**
   * A própria pessoa do painel troca a senha (obrigatório depois de uma senha provisória). Encerra as outras sessões
   * e devolve um token novo para esta continuar.
   */
  async trocarSenha(adminId: string, dto: TrocarSenhaAdminDto): Promise<AuthAdminResponse> {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
      select: { id: true, nome: true, email: true, role: true, ativo: true, passwordHash: true },
    });
    if (!admin || !admin.ativo) {
      throw new UnauthorizedException('Sessão administrativa inválida.');
    }
    if (!(await bcrypt.compare(dto.senhaAtual, admin.passwordHash))) {
      throw new BadRequestException('A senha atual não confere.');
    }
    if (dto.novaSenha === dto.senhaAtual) {
      throw new BadRequestException('A senha nova precisa ser diferente da atual.');
    }
    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        passwordHash: await bcrypt.hash(dto.novaSenha, BCRYPT_ROUNDS),
        deveTrocarSenha: false,
        senhaAlteradaEm: new Date(),
      },
    });
    return this.gerarRespostaAutenticacao({
      id: admin.id,
      nome: admin.nome,
      email: admin.email,
      role: admin.role,
      deveTrocarSenha: false,
    });
  }

  async criarGestor(dto: CreateGestorDto): Promise<GestorResumoResponse> {
    const nome = dto.nome.trim();
    if (nome.length < 3) {
      throw new BadRequestException('Nome deve ter pelo menos 3 caracteres.');
    }

    const email = dto.email.trim().toLowerCase();
    const [existente, usuarioExistente] = await Promise.all([
      this.prisma.adminUser.findUnique({
        where: { email },
        select: { id: true },
      }),
      this.prisma.user.findUnique({
        where: { email },
        select: { id: true },
      }),
    ]);

    if (existente || usuarioExistente) {
      throw new ConflictException(
        'Já existe uma conta cadastrada com este e-mail.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.senha, BCRYPT_ROUNDS);

    try {
      return await this.prisma.adminUser.create({
        data: {
          nome,
          email,
          passwordHash,
          role: AdminRole.GESTOR_MODALIDADE,
          ativo: true,
          // Senha escolhida pela administração: o gestor troca no primeiro acesso.
          deveTrocarSenha: true,
        },
        select: GESTOR_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Já existe uma conta cadastrada com este e-mail.',
        );
      }
      throw error;
    }
  }

  async listarGestores(): Promise<GestorResumoResponse[]> {
    return this.prisma.adminUser.findMany({
      where: { role: AdminRole.GESTOR_MODALIDADE },
      orderBy: { nome: 'asc' },
      select: GESTOR_SELECT,
    });
  }

  async atualizarGestor(
    id: string,
    dto: UpdateGestorDto,
  ): Promise<GestorResumoResponse> {
    const existente = await this.prisma.adminUser.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    if (!existente) {
      throw new NotFoundException('Gestor não encontrado.');
    }

    const bootstrapEmail = resolveBootstrapAdminEmail(this.configService);
    if (
      existente.email.toLowerCase() === bootstrapEmail ||
      existente.role === AdminRole.ADMIN
    ) {
      throw new ForbiddenException(
        'Não é permitido alterar ou desativar o Administrador Geral.',
      );
    }

    const data: Prisma.AdminUserUpdateInput = {};

    if (dto.nome !== undefined) {
      const nomeLimpo = dto.nome.trim();
      if (nomeLimpo.length < 3) {
        throw new BadRequestException('Nome deve ter pelo menos 3 caracteres.');
      }
      data.nome = nomeLimpo;
    }

    if (dto.ativo !== undefined) {
      data.ativo = dto.ativo;
    }

    if (dto.senha !== undefined) {
      data.passwordHash = await bcrypt.hash(dto.senha, BCRYPT_ROUNDS);
      // Senha trocada pela administração: as sessões abertas do gestor deixam de valer.
      data.senhaAlteradaEm = new Date();
      data.deveTrocarSenha = true;
    }

    return this.prisma.adminUser.update({
      where: { id },
      data,
      select: GESTOR_SELECT,
    });
  }
}
