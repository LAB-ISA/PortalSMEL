import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  chaveNome,
  nomeNaClassificacao,
  validarResultado,
  type Colocacao,
  type FaseMataMata,
  type Grupo,
  type Resultado,
} from '@festival-de-verao/shared-types';
import { AdminRole, InscricaoStatus, Prisma } from '@prisma/client';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { SalvarResultadoDto } from './dtos/salvar-resultado.dto';
import { ligarClassificacao, preferidosDoResultado } from './ligar-classificacao';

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

/** Ao salvar também vêm os participantes da chave, para manter a ligação de cada um à inscrição. */
const CATEGORIA_SALVAR = {
  select: {
    ...CATEGORIA.select,
    chaveamento: { select: { estrutura: true, participantes: { select: { id: true, nome: true, inscricaoId: true } } } },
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
    // O id da inscrição nunca sai da API: o painel vê só se o colocado está ligado a um inscrito.
    classificacao: ((r.classificacao as Colocacao[] | null) ?? []).map((c) => ({
      posicao: c.posicao,
      nome: c.nome,
      ligado: Boolean(c.inscricaoId),
    })),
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
      return { ...publico, classificacao: publico.classificacao.map(({ posicao, nome }) => ({ posicao, nome })) };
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
    const inscritos = await this.inscritosPorCategoria(resultados.map((r) => r.categoriaId));
    return resultados.map((r) => ({ ...mapResultado(r), inscritos: inscritos.get(r.categoriaId) ?? [] }));
  }

  /** Inscritos confirmados de todas as categorias do evento, também das que ainda não têm resultado gravado. */
  async inscritosDoEvento(eventoSlug: string, admin: AuthenticatedAdmin): Promise<Record<string, string[]>> {
    const modalidade: Prisma.ModalidadeWhereInput = { evento: { slug: eventoSlug } };
    if (admin.role !== AdminRole.ADMIN) modalidade.coordenadorId = admin.id;
    const categorias = await this.prisma.categoria.findMany({ where: { modalidade }, select: { id: true } });
    return Object.fromEntries(await this.inscritosPorCategoria(categorias.map((c) => c.id)));
  }

  /** Nomes de exibição das inscrições confirmadas de cada categoria (sugestões da classificação final no painel). */
  private async inscritosPorCategoria(categoriaIds: string[]): Promise<Map<string, string[]>> {
    const mapa = new Map<string, string[]>();
    if (categoriaIds.length === 0) return mapa;
    const inscricoes = await this.prisma.inscricao.findMany({
      where: { categoriaId: { in: categoriaIds }, status: InscricaoStatus.CONFIRMADA },
      select: { categoriaId: true, nomeEquipe: true, integrantes: { select: { nomeCompleto: true, ordem: true } } },
    });
    for (const i of inscricoes) {
      const nomes = mapa.get(i.categoriaId) ?? [];
      const nome = nomeNaClassificacao(i);
      if (nome && !nomes.some((n) => chaveNome(n) === chaveNome(nome))) nomes.push(nome);
      mapa.set(i.categoriaId, nomes);
    }
    for (const nomes of mapa.values()) nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));
    return mapa;
  }

  async salvar(
    categoriaId: string,
    dto: SalvarResultadoDto,
    admin: AuthenticatedAdmin,
  ): Promise<Resultado> {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id: categoriaId },
      ...CATEGORIA_SALVAR,
    });
    // Fora do alcance do gestor responde como inexistente.
    if (
      !categoria ||
      (admin.role !== AdminRole.ADMIN && categoria.modalidade.coordenadorId !== admin.id)
    ) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    // Com chave sorteada, grupos e mata-mata são os do chaveamento (o que veio no pedido é ignorado).
    const gravado = await this.prisma.resultado.findUnique({
      where: { categoriaId },
      select: { classificacao: true, grupos: true, mataMata: true },
    });
    const daChave = temChave(categoria) ? gravado : null;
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

    // Mantém as ligações já feitas (equipe renomeada depois, chave com homônimos); o resto liga pelo nome.
    const classificacao = await ligarClassificacao(
      this.prisma,
      categoriaId,
      resultado.classificacao,
      preferidosDoResultado(gravado?.classificacao, categoria.chaveamento),
    );
    const dados = {
      classificacao: classificacao as unknown as Prisma.InputJsonValue,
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
