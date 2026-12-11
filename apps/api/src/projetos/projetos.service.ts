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
import { STATUS_MATRICULA_ATIVOS, STATUS_MATRICULA_OCUPA_VAGA } from '../matriculas/matricula-regras';
import { ContagemTurma, mapProjeto } from './projetos.mapper';

export interface ImagemRecebida {
  buffer: Buffer;
}

const INCLUDE = {
  turmas: {
    orderBy: { ordem: 'asc' as const },
    include: { documentos: { include: { tipo: true }, orderBy: { ordem: 'asc' as const } } },
  },
};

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

  private async mapear(p: Parameters<typeof mapProjeto>[0]): Promise<Projeto> {
    return (await this.mapearVarios([p]))[0];
  }

  /** Vagas ocupadas e fila de cada turma vêm das matrículas ativas (uma consulta para todos os projetos). */
  private async mapearVarios(projetos: Parameters<typeof mapProjeto>[0][]): Promise<Projeto[]> {
    const turmaIds = projetos.flatMap((p) => p.turmas.map((t) => t.id));
    const grupos = turmaIds.length
      ? await this.prisma.matricula.groupBy({
          by: ['turmaId', 'status'],
          where: { turmaId: { in: turmaIds }, status: { in: STATUS_MATRICULA_ATIVOS } },
          _count: { _all: true },
        })
      : [];
    const contagens = new Map<string, ContagemTurma>();
    for (const g of grupos) {
      const c = contagens.get(g.turmaId) ?? { inscritos: 0, listaEspera: 0 };
      if (STATUS_MATRICULA_OCUPA_VAGA.includes(g.status)) c.inscritos += g._count._all;
      else c.listaEspera += g._count._all;
      contagens.set(g.turmaId, c);
    }
    return projetos.map((p) => mapProjeto(p, (nome) => this.imagens.url(nome), contagens));
  }

  async listar(): Promise<Projeto[]> {
    const projetos = await this.prisma.projeto.findMany({
      where: { ativo: true },
      orderBy: { nome: 'asc' },
      include: INCLUDE,
    });
    return this.mapearVarios(projetos);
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
    return this.mapearVarios(projetos);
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
