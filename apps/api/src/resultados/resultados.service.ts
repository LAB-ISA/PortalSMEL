import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  validarResultado,
  type FaseMataMata,
  type Grupo,
  type Resultado,
} from '@festival-de-verao/shared-types';
import { AdminRole, Prisma } from '@prisma/client';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { SalvarResultadoDto } from './dtos/salvar-resultado.dto';

const CATEGORIA = {
  select: {
    id: true,
    nome: true,
    chaveamento: { select: { estrutura: true } },
    modalidade: {
      select: { slug: true, coordenadorId: true, evento: { select: { slug: true } } },
    },
  },
} as const;

const ORDEM: Prisma.ResultadoOrderByWithRelationInput[] = [
  { categoria: { modalidade: { nome: 'asc' } } },
  { categoria: { createdAt: 'asc' } },
];

interface ResultadoRow {
  categoriaId: string;
  classificacao: Prisma.JsonValue;
  grupos: Prisma.JsonValue | null;
  mataMata: Prisma.JsonValue | null;
  publicado: boolean;
  categoria: {
    nome: string;
    chaveamento: { estrutura: Prisma.JsonValue | null } | null;
    modalidade: { slug: string; evento: { slug: string } };
  };
}

/** A categoria tem chave sorteada: os jogos dos resultados vêm dela. */
function temChave(c: { chaveamento: { estrutura: Prisma.JsonValue | null } | null }): boolean {
  return c.chaveamento?.estrutura != null;
}

function mapResultado(r: ResultadoRow): Resultado {
  return {
    eventoSlug: r.categoria.modalidade.evento.slug,
    modalidadeSlug: r.categoria.modalidade.slug,
    categoriaId: r.categoriaId,
    categoria: r.categoria.nome,
    publicado: r.publicado,
    classificacao: r.classificacao as Resultado['classificacao'],
    grupos: (r.grupos as Grupo[] | null) ?? null,
    mataMata: (r.mataMata as FaseMataMata[] | null) ?? null,
    doChaveamento: temChave(r.categoria),
  };
}

@Injectable()
export class ResultadosService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(eventoSlug: string): Promise<Resultado[]> {
    const resultados = await this.prisma.resultado.findMany({
      where: {
        publicado: true,
        categoria: {
          modalidade: { ativa: true, evento: { slug: eventoSlug, publicado: true } },
        },
      },
      orderBy: ORDEM,
      include: { categoria: CATEGORIA },
    });
    return resultados.map((r) => {
      const { doChaveamento: _, ...publico } = mapResultado(r);
      return publico;
    });
  }

  async listarAdmin(eventoSlug: string, admin: AuthenticatedAdmin): Promise<Resultado[]> {
    const modalidade: Prisma.ModalidadeWhereInput = { evento: { slug: eventoSlug } };
    if (admin.role !== AdminRole.ADMIN) modalidade.coordenadorId = admin.id;
    const resultados = await this.prisma.resultado.findMany({
      where: { categoria: { modalidade } },
      orderBy: ORDEM,
      include: { categoria: CATEGORIA },
    });
    return resultados.map(mapResultado);
  }

  async salvar(
    categoriaId: string,
    dto: SalvarResultadoDto,
    admin: AuthenticatedAdmin,
  ): Promise<Resultado> {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id: categoriaId },
      ...CATEGORIA,
    });
    // Fora do alcance do gestor responde como inexistente.
    if (
      !categoria ||
      (admin.role !== AdminRole.ADMIN && categoria.modalidade.coordenadorId !== admin.id)
    ) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    // Com chave sorteada, grupos e mata-mata são os do chaveamento (o que veio no pedido é ignorado).
    const daChave = temChave(categoria)
      ? await this.prisma.resultado.findUnique({ where: { categoriaId }, select: { grupos: true, mataMata: true } })
      : null;
    const resultado: Resultado = {
      eventoSlug: categoria.modalidade.evento.slug,
      modalidadeSlug: categoria.modalidade.slug,
      categoriaId,
      categoria: categoria.nome,
      publicado: dto.publicado,
      classificacao: dto.classificacao,
      grupos: daChave ? ((daChave.grupos as Grupo[] | null) ?? null) : (dto.grupos ?? null),
      mataMata: daChave ? ((daChave.mataMata as FaseMataMata[] | null) ?? null) : (dto.mataMata ?? null),
    };
    const erros = validarResultado(resultado);
    if (erros.length > 0) throw new BadRequestException(erros);

    const dados = {
      classificacao: resultado.classificacao as unknown as Prisma.InputJsonValue,
      grupos: (resultado.grupos as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      mataMata: (resultado.mataMata as unknown as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      publicado: resultado.publicado,
      atualizadoPorId: admin.id,
    };
    const salvo = await this.prisma.resultado.upsert({
      where: { categoriaId },
      create: { categoriaId, ...dados },
      update: dados,
      include: { categoria: CATEGORIA },
    });
    return mapResultado(salvo);
  }
}
