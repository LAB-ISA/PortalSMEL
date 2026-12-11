import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  AcaoAdminItem,
  AlvoAcaoAdmin,
  PaginaHistoricoAdmin,
  TipoAcaoAdmin,
} from '@festival-de-verao/shared-types';
import { PrismaService } from '../prisma/prisma.service';

export interface NovaAcaoAdmin {
  tipo: TipoAcaoAdmin;
  alvo: AlvoAcaoAdmin;
  alvoId: string;
  descricao: string;
}

export interface FiltroHistorico {
  tipo?: TipoAcaoAdmin;
  adminId?: string;
  alvo?: AlvoAcaoAdmin;
  alvoId?: string;
  busca?: string;
  pagina?: number;
}

export const POR_PAGINA_HISTORICO = 50;

/**
 * Livro de registro do painel. Cada ação importante (aprovar, recusar, cancelar, chamar da fila, mudar vagas ou
 * documentos pedidos) vira uma linha com quem fez, o quê, em quem e quando. É só de escrita: nada aqui é editado.
 */
@Injectable()
export class HistoricoService {
  private readonly logger = new Logger(HistoricoService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Grava a ação depois que ela deu certo. Uma falha aqui não desfaz a ação (que já foi salva e avisada por e-mail):
   * fica no log do servidor para alguém ver.
   */
  async registrar(admin: { id: string; nome: string }, acao: NovaAcaoAdmin): Promise<void> {
    try {
      await this.prisma.acaoAdmin.create({
        data: {
          adminId: admin.id,
          adminNome: admin.nome.slice(0, 150),
          tipo: acao.tipo,
          alvo: acao.alvo,
          alvoId: acao.alvoId,
          descricao: acao.descricao.slice(0, 500),
        },
      });
    } catch (e) {
      this.logger.error(`Não consegui registrar "${acao.tipo}" de ${admin.id} no histórico`, e as Error);
    }
  }

  /** Nomes dos tipos de documento, na ordem dos slugs (slug sem tipo fica como está). */
  async nomesDosTipos(slugs: string[]): Promise<string[]> {
    if (!slugs.length) return [];
    const tipos = await this.prisma.tipoDocumento.findMany({
      where: { slug: { in: slugs } },
      select: { slug: true, nome: true },
    });
    const nome = new Map(tipos.map((t) => [t.slug, t.nome]));
    return slugs.map((s) => nome.get(s) ?? s);
  }

  // ---------- "antes" de uma mudança, para o registro dizer "de X para Y" ----------

  async documentosDaModalidade(modalidadeId: string): Promise<string[]> {
    const docs = await this.prisma.modalidadeDocumento.findMany({
      where: { modalidadeId },
      orderBy: { ordem: 'asc' },
      select: { tipo: { select: { slug: true } } },
    });
    return docs.map((d) => d.tipo.slug);
  }

  async vagasDaCategoria(categoriaId: string): Promise<number | null> {
    const c = await this.prisma.categoria.findUnique({ where: { id: categoriaId }, select: { limiteVagas: true } });
    return c?.limiteVagas ?? null;
  }

  async listar(filtro: FiltroHistorico): Promise<PaginaHistoricoAdmin> {
    const pagina = Math.max(1, filtro.pagina ?? 1);
    const busca = filtro.busca?.trim();
    const where: Prisma.AcaoAdminWhereInput = {
      ...(filtro.tipo ? { tipo: filtro.tipo } : {}),
      ...(filtro.adminId ? { adminId: filtro.adminId } : {}),
      ...(filtro.alvo ? { alvo: filtro.alvo } : {}),
      ...(filtro.alvoId ? { alvoId: filtro.alvoId } : {}),
      ...(busca ? { descricao: { contains: busca } } : {}),
    };
    const [linhas, total, pessoas] = await Promise.all([
      this.prisma.acaoAdmin.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (pagina - 1) * POR_PAGINA_HISTORICO,
        take: POR_PAGINA_HISTORICO,
      }),
      this.prisma.acaoAdmin.count({ where }),
      this.prisma.acaoAdmin.findMany({
        where: { adminId: { not: null } },
        distinct: ['adminId'],
        select: { adminId: true, adminNome: true },
        orderBy: { adminNome: 'asc' },
      }),
    ]);
    return {
      itens: linhas.map(
        (l): AcaoAdminItem => ({
          id: l.id,
          tipo: l.tipo as TipoAcaoAdmin,
          alvo: l.alvo as AlvoAcaoAdmin,
          alvoId: l.alvoId,
          descricao: l.descricao,
          admin: l.adminNome,
          adminId: l.adminId,
          quando: l.createdAt.toISOString(),
        }),
      ),
      total,
      pagina,
      porPagina: POR_PAGINA_HISTORICO,
      pessoas: pessoas.map((p) => ({ id: p.adminId!, nome: p.adminNome })),
    };
  }
}
