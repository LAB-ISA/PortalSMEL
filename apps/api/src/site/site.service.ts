import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CHAVES_FOTO_CAPA,
  type ChaveFotoCapa,
  type FotoCapa,
  type Redes,
} from '@festival-de-verao/shared-types';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { PrismaService } from '../prisma/prisma.service';

export interface ImagemRecebida {
  buffer: Buffer;
}

const CHAVE_INSTAGRAM = 'instagram';

function chaveValida(chave: string): chave is ChaveFotoCapa {
  return (CHAVES_FOTO_CAPA as readonly string[]).includes(chave);
}

@Injectable()
export class SiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imagens: ImagensPublicasService,
  ) {}

  private mapear(f: { chave: string; arquivo: string; descricao: string }): FotoCapa {
    return {
      chave: f.chave as ChaveFotoCapa,
      url: this.imagens.url(f.arquivo) ?? '',
      descricao: f.descricao,
    };
  }

  async fotos(): Promise<FotoCapa[]> {
    const fotos = await this.prisma.fotoCapa.findMany({ orderBy: { chave: 'asc' } });
    return fotos.filter((f) => chaveValida(f.chave)).map((f) => this.mapear(f));
  }

  async trocarFoto(
    chave: string,
    arquivo: ImagemRecebida | undefined,
    descricao: string,
  ): Promise<FotoCapa> {
    if (!chaveValida(chave)) throw new NotFoundException('Página não encontrada.');
    if (!arquivo?.buffer?.length) {
      throw new BadRequestException('Envie a foto no campo "arquivo".');
    }
    const texto = descricao.trim();
    if (!texto) throw new BadRequestException('Informe a descrição da foto.');

    const atual = await this.prisma.fotoCapa.findUnique({ where: { chave } });
    const nova = await this.imagens.salvar(arquivo.buffer);
    let foto;
    try {
      foto = await this.prisma.fotoCapa.upsert({
        where: { chave },
        create: { chave, arquivo: nova, descricao: texto },
        update: { arquivo: nova, descricao: texto },
      });
    } catch (erro) {
      await this.imagens.excluir(nova);
      throw erro;
    }
    await this.imagens.excluir(atual?.arquivo ?? null);
    return this.mapear(foto);
  }

  /** Volta para a foto padrão do site (a que vem no código do front). */
  async removerFoto(chave: string): Promise<void> {
    if (!chaveValida(chave)) throw new NotFoundException('Página não encontrada.');
    const atual = await this.prisma.fotoCapa.findUnique({ where: { chave } });
    if (!atual) return;
    await this.prisma.fotoCapa.delete({ where: { chave } });
    await this.imagens.excluir(atual.arquivo);
  }

  async redes(): Promise<Redes> {
    const config = await this.prisma.configuracao.findUnique({
      where: { chave: CHAVE_INSTAGRAM },
    });
    return { instagram: config?.valor || null };
  }

  async salvarRedes(dto: { instagram: string | null }): Promise<Redes> {
    const instagram = dto.instagram?.trim() || null;
    if (!instagram) {
      await this.prisma.configuracao.deleteMany({ where: { chave: CHAVE_INSTAGRAM } });
      return { instagram: null };
    }
    await this.prisma.configuracao.upsert({
      where: { chave: CHAVE_INSTAGRAM },
      create: { chave: CHAVE_INSTAGRAM, valor: instagram },
      update: { valor: instagram },
    });
    return { instagram };
  }
}
