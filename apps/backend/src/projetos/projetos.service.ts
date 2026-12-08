import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Projeto } from '@festival-de-verao/shared-types';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';
import { EditarProjetoDto } from './dtos/editar-projeto.dto';
import { mapProjeto } from './projetos.mapper';

export interface ImagemRecebida {
  buffer: Buffer;
}

const INCLUDE = { turmas: { orderBy: { ordem: 'asc' as const } } };

function texto(valor: string, campo: string): string {
  const limpo = valor.trim();
  if (!limpo) throw new BadRequestException(`Informe ${campo}.`);
  return limpo;
}

@Injectable()
export class ProjetosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imagens: ImagensPublicasService,
  ) {}

  private mapear(p: Parameters<typeof mapProjeto>[0]): Projeto {
    return mapProjeto(p, (nome) => this.imagens.url(nome));
  }

  async listar(): Promise<Projeto[]> {
    const projetos = await this.prisma.projeto.findMany({
      where: { ativo: true },
      orderBy: { nome: 'asc' },
      include: INCLUDE,
    });
    return projetos.map((p) => this.mapear(p));
  }

  async buscar(slug: string): Promise<Projeto> {
    const projeto = await this.prisma.projeto.findFirst({
      where: { slug, ativo: true },
      include: INCLUDE,
    });
    if (!projeto) throw new NotFoundException('Projeto não encontrado.');
    return this.mapear(projeto);
  }

  async listarAdmin(): Promise<Projeto[]> {
    const projetos = await this.prisma.projeto.findMany({
      orderBy: { nome: 'asc' },
      include: INCLUDE,
    });
    return projetos.map((p) => this.mapear(p));
  }

  async editar(id: string, dto: EditarProjetoDto): Promise<Projeto> {
    const atual = await this.prisma.projeto.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!atual) throw new NotFoundException('Projeto não encontrado.');

    const data: Prisma.ProjetoUpdateInput = {};
    if (dto.nome !== undefined) data.nome = texto(dto.nome, 'o nome');
    if (dto.publico !== undefined) data.publico = texto(dto.publico, 'o público');
    if (dto.resumo !== undefined) data.resumo = texto(dto.resumo, 'o resumo');
    if (dto.descricao !== undefined) data.descricao = texto(dto.descricao, 'a descrição');
    if (dto.responsavel !== undefined) {
      data.responsavel = texto(dto.responsavel, 'o responsável');
    }
    if (dto.contatoWhatsapp !== undefined) data.contatoWhatsapp = dto.contatoWhatsapp;

    const projeto = await this.prisma.projeto.update({
      where: { id },
      data,
      include: INCLUDE,
    });
    return this.mapear(projeto);
  }

  async trocarImagem(
    id: string,
    arquivo: ImagemRecebida | undefined,
    descricao: string,
  ): Promise<Projeto> {
    const atual = await this.prisma.projeto.findUnique({
      where: { id },
      select: { id: true, imagem: true },
    });
    if (!atual) throw new NotFoundException('Projeto não encontrado.');
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Envie a foto no campo "arquivo".');
    }
    const imagemDescricao = texto(descricao, 'a descrição da foto');

    const nova = await this.imagens.salvar(arquivo.buffer);
    let projeto;
    try {
      projeto = await this.prisma.projeto.update({
        where: { id },
        data: { imagem: nova, imagemDescricao },
        include: INCLUDE,
      });
    } catch (erro) {
      await this.imagens.excluir(nova);
      throw erro;
    }
    await this.imagens.excluir(atual.imagem);
    return this.mapear(projeto);
  }
}
