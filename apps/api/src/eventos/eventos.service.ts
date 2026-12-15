import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Evento, Modalidade } from '@festival-de-verao/shared-types';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { hojeISO } from '../common/utils/hoje.util';
import { PrismaService } from '../prisma/prisma.service';
import { EditarEventoDto } from './dtos/editar-evento.dto';
import { ContextoMapper, mapEvento, mapModalidade } from './eventos.mapper';

export interface ImagemRecebida {
  buffer: Buffer;
}

/** O painel vê todas as modalidades do evento, inclusive as inativas. */
const EVENTO_ADMIN_INCLUDE = {
  modalidades: {
    orderBy: { nome: 'asc' as const },
    include: {
      categorias: {
        orderBy: { nome: 'asc' as const },
        include: { inscricoes: { select: { status: true } } },
      },
      documentos: {
        orderBy: { ordem: 'asc' as const },
        include: { tipo: { select: { nome: true } } },
      },
    },
  },
};

function dia(valor: string): Date {
  return new Date(`${valor}T00:00:00.000Z`);
}

/** Data e hora ISO 8601 (o DTO já validou); `null` tira o limite. */
function instante(valor: string | null): Date | null {
  return valor === null ? null : new Date(valor);
}

function texto(valor: string, campo: string): string {
  const limpo = valor.trim();
  if (!limpo) throw new BadRequestException(`Informe ${campo}.`);
  return limpo;
}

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

  /** Todos os eventos; com coordenadorId (GESTOR_MODALIDADE), só os que têm modalidade coordenada por ele. */
  async listarAdmin(coordenadorId?: string): Promise<Evento[]> {
    const eventos = await this.prisma.evento.findMany({
      ...(coordenadorId ? { where: { modalidades: { some: { coordenadorId } } } } : {}),
      orderBy: { dataInicio: 'asc' },
      include: EVENTO_ADMIN_INCLUDE,
    });
    const ctx = this.contexto();
    return eventos.map((e) => mapEvento(e, ctx));
  }

  async editar(id: string, dto: EditarEventoDto): Promise<Evento> {
    const atual = await this.prisma.evento.findUnique({
      where: { id },
      select: { id: true, dataInicio: true, dataFim: true, inscricoesInicio: true, inscricoesFim: true },
    });
    if (!atual) throw new NotFoundException('Evento não encontrado.');

    const data: Prisma.EventoUpdateInput = {};
    if (dto.nome !== undefined) data.nome = texto(dto.nome, 'o nome');
    if (dto.edicao !== undefined) data.edicao = texto(dto.edicao, 'a edição');
    if (dto.resumo !== undefined) data.resumo = texto(dto.resumo, 'o resumo');
    if (dto.periodo !== undefined) data.periodo = texto(dto.periodo, 'o período');
    if (dto.local !== undefined) data.local = texto(dto.local, 'o local');
    if (dto.dataInicio !== undefined) data.dataInicio = dia(dto.dataInicio);
    if (dto.dataFim !== undefined) data.dataFim = dia(dto.dataFim);
    if (dto.albumUrl !== undefined) data.albumUrl = dto.albumUrl?.trim() || null;
    if (dto.inscricoesInicio !== undefined) data.inscricoesInicio = instante(dto.inscricoesInicio);
    if (dto.inscricoesFim !== undefined) data.inscricoesFim = instante(dto.inscricoesFim);
    const abre = dto.inscricoesInicio !== undefined ? instante(dto.inscricoesInicio) : atual.inscricoesInicio;
    const fecha = dto.inscricoesFim !== undefined ? instante(dto.inscricoesFim) : atual.inscricoesFim;
    if (abre && fecha && abre.getTime() > fecha.getTime()) {
      throw new BadRequestException('O início das inscrições precisa ser antes do fim.');
    }

    const inicio = dto.dataInicio !== undefined ? dia(dto.dataInicio) : atual.dataInicio;
    const fim = dto.dataFim !== undefined ? dia(dto.dataFim) : atual.dataFim;
    if (fim.getTime() < inicio.getTime()) {
      throw new BadRequestException(
        'A data de término não pode ser antes do início.',
      );
    }

    const evento = await this.prisma.evento.update({
      where: { id },
      data,
      include: EVENTO_ADMIN_INCLUDE,
    });
    return mapEvento(evento, this.contexto());
  }

  async trocarImagem(
    id: string,
    arquivo: ImagemRecebida | undefined,
    descricao: string,
  ): Promise<Evento> {
    const atual = await this.prisma.evento.findUnique({
      where: { id },
      select: { id: true, imagem: true },
    });
    if (!atual) throw new NotFoundException('Evento não encontrado.');
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Envie a foto no campo "arquivo".');
    }
    const imagemDescricao = texto(descricao, 'a descrição da foto');

    const nova = await this.imagens.salvar(arquivo.buffer);
    let evento;
    try {
      evento = await this.prisma.evento.update({
        where: { id },
        data: { imagem: nova, imagemDescricao },
        include: EVENTO_ADMIN_INCLUDE,
      });
    } catch (erro) {
      await this.imagens.excluir(nova);
      throw erro;
    }
    await this.imagens.excluir(atual.imagem);
    return mapEvento(evento, this.contexto());
  }
}
