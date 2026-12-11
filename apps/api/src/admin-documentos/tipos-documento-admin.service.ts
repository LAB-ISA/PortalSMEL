import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { TipoDocumentoAdmin } from '@festival-de-verao/shared-types';
import { Prisma } from '@prisma/client';
import { gerarSlug } from '../common/utils/slug.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTipoDocumentoDto, UpdateTipoDocumentoDto } from './dtos/tipo-documento.dto';

const SELECT = {
  id: true,
  slug: true,
  nome: true,
  descricao: true,
  reaproveitavel: true,
  ativo: true,
  modalidades: { select: { modalidade: { select: { nome: true, evento: { select: { nome: true } } } } } },
  turmas: { select: { turma: { select: { nome: true, projeto: { select: { nome: true } } } } } },
} satisfies Prisma.TipoDocumentoSelect;

type Linha = Prisma.TipoDocumentoGetPayload<{ select: typeof SELECT }>;

function emUso(t: Pick<Linha, 'modalidades' | 'turmas'>): string[] {
  return [
    ...t.modalidades.map((m) => `${m.modalidade.nome} (${m.modalidade.evento.nome})`),
    ...t.turmas.map((x) => `${x.turma.projeto.nome} · ${x.turma.nome}`),
  ];
}

function nomeValido(nome: string): string {
  const limpo = nome.trim().replace(/\s+/g, ' ');
  if (limpo.length < 3) throw new BadRequestException('O nome do documento precisa ter pelo menos 3 letras.');
  return limpo;
}

const descricaoLimpa = (d: string | null | undefined) => (d ?? '').trim() || null;

/** Tipos de documento que as modalidades e turmas podem pedir. Quem cria e edita é a administração geral. */
@Injectable()
export class TiposDocumentoAdminService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(): Promise<TipoDocumentoAdmin[]> {
    const tipos = await this.prisma.tipoDocumento.findMany({
      select: SELECT,
      orderBy: [{ ativo: 'desc' }, { ordem: 'asc' }, { nome: 'asc' }],
    });
    return tipos.map((t) => this.serializar(t));
  }

  async criar(dto: CreateTipoDocumentoDto): Promise<TipoDocumentoAdmin> {
    const nome = nomeValido(dto.nome);
    const { _max } = await this.prisma.tipoDocumento.aggregate({ _max: { ordem: true } });
    try {
      const criado = await this.prisma.tipoDocumento.create({
        data: {
          slug: gerarSlug(nome, 60),
          nome,
          descricao: descricaoLimpa(dto.descricao),
          reaproveitavel: dto.reaproveitavel,
          ordem: (_max.ordem ?? 0) + 1,
          ativo: true,
        },
        select: SELECT,
      });
      return this.serializar(criado);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException('Já existe um tipo de documento com esse nome.');
      }
      throw e;
    }
  }

  async atualizar(id: string, dto: UpdateTipoDocumentoDto): Promise<TipoDocumentoAdmin> {
    const atual = await this.prisma.tipoDocumento.findUnique({ where: { id }, select: SELECT });
    if (!atual) throw new NotFoundException('Tipo de documento não encontrado.');

    const data: Prisma.TipoDocumentoUpdateInput = {};
    if (dto.nome !== undefined) data.nome = nomeValido(dto.nome);
    if (dto.descricao !== undefined) data.descricao = descricaoLimpa(dto.descricao);
    if (dto.ativo !== undefined) {
      // Desativar um tipo em uso tiraria o documento das modalidades sem ninguém perceber.
      const usos = emUso(atual);
      if (dto.ativo === false && usos.length > 0) {
        throw new ConflictException(`Este documento ainda é pedido em: ${usos.join(', ')}. Tire de lá antes de desativar.`);
      }
      data.ativo = dto.ativo;
    }
    const atualizado = await this.prisma.tipoDocumento.update({ where: { id }, data, select: SELECT });
    return this.serializar(atualizado);
  }

  private serializar(t: Linha): TipoDocumentoAdmin {
    return {
      id: t.id,
      slug: t.slug,
      nome: t.nome,
      descricao: t.descricao,
      reaproveitavel: t.reaproveitavel,
      ativo: t.ativo,
      emUso: emUso(t),
    };
  }
}
