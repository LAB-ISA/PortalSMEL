import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  ChecklistEstrutura,
  GrupoEstrutura,
  ItemEstrutura,
  SituacaoItemEstrutura,
  TarefaEstrutura,
} from '@festival-de-verao/shared-types';
import { AdminRole, InscricaoStatus, Prisma } from '@prisma/client';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import {
  CriarItemEstruturaDto,
  CriarTarefaEstruturaDto,
  EditarItemEstruturaDto,
  EditarTarefaEstruturaDto,
} from './estrutura.dto';

export const MAX_ITENS_ESTRUTURA = 300;
export const MAX_TAREFAS_ESTRUTURA = 300;
const ORDEM_TAMANHOS = ['PP', 'P', 'M', 'G', 'GG', 'XG'];
const INATIVAS: InscricaoStatus[] = [InscricaoStatus.CANCELADA, InscricaoStatus.RECUSADA];

function dataValida(iso: string): boolean {
  const [a, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(a, m - 1, d));
  return dt.getUTCFullYear() === a && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function prazoDe(v: string | null | undefined): Date | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (!dataValida(v)) throw new BadRequestException('Informe um prazo com data válida.');
  return new Date(`${v}T00:00:00.000Z`);
}

type ItemRow = Prisma.ItemEstruturaGetPayload<object>;
type TarefaRow = Prisma.TarefaEstruturaGetPayload<object>;

const mapItem = (i: ItemRow): ItemEstrutura => ({
  id: i.id,
  grupo: i.grupo as GrupoEstrutura,
  nome: i.nome,
  quantidade: i.quantidade,
  unidade: i.unidade,
  situacao: i.situacao as SituacaoItemEstrutura,
  fornecedor: i.fornecedor,
  observacao: i.observacao,
});

const mapTarefa = (t: TarefaRow): TarefaEstrutura => ({
  id: t.id,
  titulo: t.titulo,
  responsavel: t.responsavel,
  prazo: t.prazo ? t.prazo.toISOString().slice(0, 10) : null,
  concluidaEm: t.concluidaEm?.toISOString() ?? null,
});

/**
 * Checklist de estrutura de um evento: material a pedir e tarefas. A administração geral vê todos os eventos; o gestor
 * de modalidade, só os eventos em que coordena alguma modalidade (o mesmo alcance da lista de eventos do painel).
 */
@Injectable()
export class EstruturaService {
  constructor(private readonly prisma: PrismaService) {}

  async obter(eventoSlug: string, admin: AuthenticatedAdmin): Promise<ChecklistEstrutura> {
    const eventoId = await this.evento(eventoSlug, admin);
    const [itens, tarefas, integrantes] = await Promise.all([
      this.prisma.itemEstrutura.findMany({ where: { eventoId }, orderBy: [{ grupo: 'asc' }, { createdAt: 'asc' }] }),
      this.prisma.tarefaEstrutura.findMany({ where: { eventoId }, orderBy: [{ createdAt: 'asc' }] }),
      this.prisma.integranteInscricao.groupBy({
        by: ['camiseta'],
        where: { inscricao: { status: { notIn: INATIVAS }, categoria: { modalidade: { eventoId } } } },
        _count: { _all: true },
      }),
    ]);
    const camisetas = integrantes
      .map((g) => ({ tamanho: g.camiseta ?? 'Sem tamanho', quantidade: g._count._all }))
      .sort((x, y) => ordemTamanho(x.tamanho) - ordemTamanho(y.tamanho));
    return { itens: itens.map(mapItem), tarefas: tarefas.map(mapTarefa), camisetas };
  }

  async criarItem(eventoSlug: string, dto: CriarItemEstruturaDto, admin: AuthenticatedAdmin): Promise<ItemEstrutura> {
    const eventoId = await this.evento(eventoSlug, admin);
    if ((await this.prisma.itemEstrutura.count({ where: { eventoId } })) >= MAX_ITENS_ESTRUTURA) {
      throw new BadRequestException(`O checklist aceita até ${MAX_ITENS_ESTRUTURA} itens por evento.`);
    }
    const item = await this.prisma.itemEstrutura.create({
      data: {
        eventoId,
        grupo: dto.grupo,
        nome: dto.nome,
        quantidade: dto.quantidade,
        unidade: dto.unidade ?? null,
        situacao: dto.situacao ?? 'A_PEDIR',
        fornecedor: dto.fornecedor ?? null,
        observacao: dto.observacao ?? null,
      },
    });
    return mapItem(item);
  }

  async editarItem(id: string, dto: EditarItemEstruturaDto, admin: AuthenticatedAdmin): Promise<ItemEstrutura> {
    await this.dono('item', id, admin);
    const item = await this.prisma.itemEstrutura.update({
      where: { id },
      data: {
        grupo: dto.grupo,
        nome: dto.nome,
        quantidade: dto.quantidade,
        unidade: dto.unidade,
        situacao: dto.situacao,
        fornecedor: dto.fornecedor,
        observacao: dto.observacao,
      },
    });
    return mapItem(item);
  }

  async removerItem(id: string, admin: AuthenticatedAdmin): Promise<void> {
    await this.dono('item', id, admin);
    await this.prisma.itemEstrutura.delete({ where: { id } });
  }

  async criarTarefa(eventoSlug: string, dto: CriarTarefaEstruturaDto, admin: AuthenticatedAdmin): Promise<TarefaEstrutura> {
    const eventoId = await this.evento(eventoSlug, admin);
    if ((await this.prisma.tarefaEstrutura.count({ where: { eventoId } })) >= MAX_TAREFAS_ESTRUTURA) {
      throw new BadRequestException(`O checklist aceita até ${MAX_TAREFAS_ESTRUTURA} tarefas por evento.`);
    }
    const tarefa = await this.prisma.tarefaEstrutura.create({
      data: { eventoId, titulo: dto.titulo, responsavel: dto.responsavel ?? null, prazo: prazoDe(dto.prazo) ?? null },
    });
    return mapTarefa(tarefa);
  }

  async editarTarefa(id: string, dto: EditarTarefaEstruturaDto, admin: AuthenticatedAdmin): Promise<TarefaEstrutura> {
    const atual = (await this.dono('tarefa', id, admin)) as TarefaRow;
    let concluidaEm: Date | null | undefined;
    if (dto.concluida === true) concluidaEm = atual.concluidaEm ?? new Date();
    else if (dto.concluida === false) concluidaEm = null;
    const tarefa = await this.prisma.tarefaEstrutura.update({
      where: { id },
      data: { titulo: dto.titulo, responsavel: dto.responsavel, prazo: prazoDe(dto.prazo), concluidaEm },
    });
    return mapTarefa(tarefa);
  }

  async removerTarefa(id: string, admin: AuthenticatedAdmin): Promise<void> {
    await this.dono('tarefa', id, admin);
    await this.prisma.tarefaEstrutura.delete({ where: { id } });
  }

  // ---------- alcance ----------

  private async evento(slug: string, admin: AuthenticatedAdmin): Promise<string> {
    const evento = await this.prisma.evento.findUnique({ where: { slug }, select: { id: true } });
    if (!evento || !(await this.alcanca(evento.id, admin))) throw new NotFoundException('Evento não encontrado.');
    return evento.id;
  }

  private async dono(tipo: 'item' | 'tarefa', id: string, admin: AuthenticatedAdmin): Promise<ItemRow | TarefaRow> {
    const row =
      tipo === 'item'
        ? await this.prisma.itemEstrutura.findUnique({ where: { id } })
        : await this.prisma.tarefaEstrutura.findUnique({ where: { id } });
    // Fora do alcance responde como inexistente.
    if (!row || !(await this.alcanca(row.eventoId, admin))) {
      throw new NotFoundException(tipo === 'item' ? 'Item não encontrado.' : 'Tarefa não encontrada.');
    }
    return row;
  }

  private async alcanca(eventoId: string, admin: AuthenticatedAdmin): Promise<boolean> {
    if (admin.role === AdminRole.ADMIN) return true;
    return (await this.prisma.modalidade.count({ where: { eventoId, coordenadorId: admin.id } })) > 0;
  }
}

function ordemTamanho(t: string): number {
  const i = ORDEM_TAMANHOS.indexOf(t);
  return i === -1 ? ORDEM_TAMANHOS.length : i;
}
