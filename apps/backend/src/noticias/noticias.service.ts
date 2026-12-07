import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Noticia } from '@festival-de-verao/shared-types';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { gerarSlug } from '../common/utils/slug.util';
import { PrismaService } from '../prisma/prisma.service';
import { EditarNoticiaDto, SalvarNoticiaDto } from './dtos/salvar-noticia.dto';
import { mapNoticia, NoticiaRow } from './noticias.mapper';

export interface ImagemRecebida {
  buffer: Buffer;
}

const INCLUDE = { evento: { select: { slug: true, publicado: true } } };
const ORDEM: Prisma.NoticiaOrderByWithRelationInput[] = [
  { data: 'desc' },
  { createdAt: 'desc' },
];
const TITULO_REPETIDO = 'Já existe uma notícia com este título.';

function texto(valor: string, campo: string): string {
  const limpo = valor.trim();
  if (!limpo) throw new BadRequestException(`Informe ${campo}.`);
  return limpo;
}

function dia(valor: string): Date {
  const data = new Date(`${valor}T00:00:00Z`);
  if (Number.isNaN(data.getTime()) || data.toISOString().slice(0, 10) !== valor) {
    throw new BadRequestException('Data inválida.');
  }
  return data;
}

function tituloRepetido(erro: unknown): boolean {
  return erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002';
}

@Injectable()
export class NoticiasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imagens: ImagensPublicasService,
  ) {}

  private mapear(n: NoticiaRow): Noticia {
    return mapNoticia(n, (nome) => this.imagens.url(nome));
  }

  async listar(): Promise<Noticia[]> {
    const noticias = await this.prisma.noticia.findMany({
      where: { publicada: true },
      orderBy: ORDEM,
      include: INCLUDE,
    });
    return noticias.map((n) => this.mapear(n));
  }

  async buscar(slug: string): Promise<Noticia> {
    const noticia = await this.prisma.noticia.findFirst({
      where: { slug, publicada: true },
      include: INCLUDE,
    });
    if (!noticia) throw new NotFoundException('Notícia não encontrada.');
    return this.mapear(noticia);
  }

  async listarAdmin(): Promise<Noticia[]> {
    const noticias = await this.prisma.noticia.findMany({
      orderBy: ORDEM,
      include: INCLUDE,
    });
    return noticias.map((n) => this.mapear(n));
  }

  private async conferirEvento(eventoId: string | null | undefined): Promise<void> {
    if (!eventoId) return;
    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
      select: { id: true },
    });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
  }

  async criar(dto: SalvarNoticiaDto): Promise<Noticia> {
    const titulo = texto(dto.titulo, 'o título');
    const slug = gerarSlug(titulo, 200);
    if (!slug) throw new BadRequestException('O título precisa ter letras ou números.');
    const existente = await this.prisma.noticia.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existente) throw new ConflictException(TITULO_REPETIDO);
    await this.conferirEvento(dto.eventoId);

    try {
      const noticia = await this.prisma.noticia.create({
        data: {
          slug,
          titulo,
          data: dia(dto.data),
          resumo: texto(dto.resumo, 'o resumo'),
          corpo: texto(dto.corpo, 'o texto da notícia'),
          eventoId: dto.eventoId ?? null,
          publicada: dto.publicada,
        },
        include: INCLUDE,
      });
      return this.mapear(noticia);
    } catch (erro) {
      if (tituloRepetido(erro)) throw new ConflictException(TITULO_REPETIDO);
      throw erro;
    }
  }

  /** O slug não muda ao editar o título: o endereço da notícia continua o mesmo. */
  async editar(id: string, dto: EditarNoticiaDto): Promise<Noticia> {
    const atual = await this.prisma.noticia.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!atual) throw new NotFoundException('Notícia não encontrada.');
    if (dto.eventoId !== undefined) await this.conferirEvento(dto.eventoId);

    const data: Prisma.NoticiaUncheckedUpdateInput = {};
    if (dto.titulo !== undefined) data.titulo = texto(dto.titulo, 'o título');
    if (dto.data !== undefined) data.data = dia(dto.data);
    if (dto.resumo !== undefined) data.resumo = texto(dto.resumo, 'o resumo');
    if (dto.corpo !== undefined) data.corpo = texto(dto.corpo, 'o texto da notícia');
    if (dto.eventoId !== undefined) data.eventoId = dto.eventoId ?? null;
    if (dto.publicada !== undefined) data.publicada = dto.publicada;

    const noticia = await this.prisma.noticia.update({
      where: { id },
      data,
      include: INCLUDE,
    });
    return this.mapear(noticia);
  }

  async remover(id: string): Promise<void> {
    const atual = await this.prisma.noticia.findUnique({
      where: { id },
      select: { id: true, imagem: true },
    });
    if (!atual) throw new NotFoundException('Notícia não encontrada.');
    await this.prisma.noticia.delete({ where: { id } });
    await this.imagens.excluir(atual.imagem);
  }

  async trocarImagem(
    id: string,
    arquivo: ImagemRecebida | undefined,
    descricao: string,
  ): Promise<Noticia> {
    const atual = await this.prisma.noticia.findUnique({
      where: { id },
      select: { id: true, imagem: true },
    });
    if (!atual) throw new NotFoundException('Notícia não encontrada.');
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Envie a foto no campo "arquivo".');
    }
    const imagemDescricao = texto(descricao, 'a descrição da foto');

    const nova = await this.imagens.salvar(arquivo.buffer);
    let noticia;
    try {
      noticia = await this.prisma.noticia.update({
        where: { id },
        data: { imagem: nova, imagemDescricao },
        include: INCLUDE,
      });
    } catch (erro) {
      await this.imagens.excluir(nova);
      throw erro;
    }
    await this.imagens.excluir(atual.imagem);
    return this.mapear(noticia);
  }
}
