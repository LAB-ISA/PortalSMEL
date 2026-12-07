import { Injectable, NotFoundException } from '@nestjs/common';
import type { Evento, Modalidade } from '@festival-de-verao/shared-types';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { hojeISO } from '../common/utils/hoje.util';
import { PrismaService } from '../prisma/prisma.service';
import { ContextoMapper, mapEvento, mapModalidade } from './eventos.mapper';

const MODALIDADE_INCLUDE = {
  categorias: {
    orderBy: { nome: 'asc' as const },
    include: { inscricoes: { select: { status: true } } },
  },
  documentos: {
    orderBy: { ordem: 'asc' as const },
    include: { tipo: { select: { nome: true } } },
  },
};

@Injectable()
export class EventosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imagens: ImagensPublicasService,
  ) {}

  private contexto(): ContextoMapper {
    const agora = new Date();
    return {
      agora,
      hoje: hojeISO(agora),
      urlImagem: (nome) => this.imagens.url(nome),
    };
  }

  async listar(): Promise<Evento[]> {
    const eventos = await this.prisma.evento.findMany({
      where: { publicado: true },
      orderBy: { dataInicio: 'asc' },
      include: {
        modalidades: {
          where: { ativa: true },
          orderBy: { nome: 'asc' },
          include: MODALIDADE_INCLUDE,
        },
      },
    });
    const ctx = this.contexto();
    return eventos.map((e) => mapEvento(e, ctx));
  }

  async buscar(slug: string): Promise<Evento> {
    const evento = await this.prisma.evento.findFirst({
      where: { slug, publicado: true },
      include: {
        modalidades: {
          where: { ativa: true },
          orderBy: { nome: 'asc' },
          include: MODALIDADE_INCLUDE,
        },
      },
    });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    return mapEvento(evento, this.contexto());
  }

  async buscarModalidade(
    slugEvento: string,
    slugModalidade: string,
  ): Promise<Modalidade> {
    const evento = await this.prisma.evento.findFirst({
      where: { slug: slugEvento, publicado: true },
      include: {
        modalidades: {
          where: { slug: slugModalidade, ativa: true },
          include: MODALIDADE_INCLUDE,
        },
      },
    });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    const modalidade = evento.modalidades[0];
    if (!modalidade) throw new NotFoundException('Modalidade não encontrada.');
    return mapModalidade(modalidade, evento, this.contexto());
  }
}
