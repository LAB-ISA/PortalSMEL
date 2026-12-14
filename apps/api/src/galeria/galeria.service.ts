import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  LIMITE_FOTOS_EVENTO,
  type FotoGaleria,
  type FotoGaleriaAdmin,
  type GaleriaEvento,
  type GaleriaEventoAdmin,
} from '@festival-de-verao/shared-types';
import { AdminRole, type Prisma } from '@prisma/client';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ImagensPublicasService } from '../common/storage/imagens-publicas.service';
import { HistoricoService } from '../historico/historico.service';
import { PrismaService } from '../prisma/prisma.service';
import type { EditarFotoDto } from './dtos/editar-foto.dto';
import type { EnviarFotoDto } from './dtos/enviar-foto.dto';

const FOTO = {
  id: true,
  eventoId: true,
  arquivo: true,
  miniatura: true,
  legenda: true,
  modalidadeId: true,
  createdAt: true,
  modalidade: { select: { slug: true, nome: true, coordenadorId: true } },
  evento: { select: { nome: true } },
} satisfies Prisma.FotoGaleriaSelect;

type FotoRow = Prisma.FotoGaleriaGetPayload<{ select: typeof FOTO }>;

/** Legenda sem espaços sobrando; vazia vira null. */
function limparLegenda(legenda: string | null | undefined): string | null {
  const t = (legenda ?? '').trim();
  return t || null;
}

@Injectable()
export class GaleriaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly imagens: ImagensPublicasService,
    private readonly historico: HistoricoService,
  ) {}

  async listarPublica(eventoSlug: string, modalidadeSlug?: string): Promise<GaleriaEvento> {
    const evento = await this.prisma.evento.findUnique({
      where: { slug: eventoSlug },
      select: { id: true, nome: true, publicado: true, albumUrl: true },
    });
    if (!evento?.publicado) throw new NotFoundException('Evento não encontrado.');
    const where: Prisma.FotoGaleriaWhereInput = modalidadeSlug
      ? { eventoId: evento.id, modalidade: { slug: modalidadeSlug, ativa: true } }
      : { eventoId: evento.id, OR: [{ modalidadeId: null }, { modalidade: { ativa: true } }] };
    const fotos = await this.prisma.fotoGaleria.findMany({ where, orderBy: { createdAt: 'desc' }, select: FOTO });
    return { albumUrl: evento.albumUrl, fotos: fotos.map((f) => this.publica(f)) };
  }

  async listarAdmin(eventoId: string, admin: AuthenticatedAdmin): Promise<GaleriaEventoAdmin> {
    const evento = await this.prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true, albumUrl: true } });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    const where: Prisma.FotoGaleriaWhereInput =
      admin.role === AdminRole.ADMIN ? { eventoId } : { eventoId, modalidade: { coordenadorId: admin.id } };
    const fotos = await this.prisma.fotoGaleria.findMany({ where, orderBy: { createdAt: 'desc' }, select: FOTO });
    return { albumUrl: evento.albumUrl, fotos: fotos.map((f) => this.doPainel(f)) };
  }

  async enviar(
    eventoId: string,
    arquivo: { buffer: Buffer } | undefined,
    dto: EnviarFotoDto,
    admin: AuthenticatedAdmin,
  ): Promise<FotoGaleriaAdmin> {
    const evento = await this.prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true, nome: true } });
    if (!evento) throw new NotFoundException('Evento não encontrado.');
    const modalidade = await this.destino(eventoId, dto.modalidadeId ?? null, admin);
    if (!arquivo?.buffer?.length) throw new BadRequestException('Envie a foto no campo "arquivo".');
    const total = await this.prisma.fotoGaleria.count({ where: { eventoId } });
    if (total >= LIMITE_FOTOS_EVENTO) {
      throw new ConflictException(
        `O evento já tem ${LIMITE_FOTOS_EVENTO} fotos. Remova alguma antes de enviar mais.`,
      );
    }

    const { arquivo: grande, miniatura } = await this.imagens.salvarComMiniatura(arquivo.buffer);
    let foto: FotoRow;
    try {
      foto = await this.prisma.fotoGaleria.create({
        data: {
          eventoId,
          modalidadeId: modalidade?.id ?? null,
          arquivo: grande,
          miniatura,
          legenda: limparLegenda(dto.legenda),
          enviadaPorId: admin.id,
        },
        select: FOTO,
      });
    } catch (erro) {
      await this.imagens.excluir(grande);
      await this.imagens.excluir(miniatura);
      throw erro;
    }
    await this.historico.registrar(admin, {
      tipo: 'foto_enviada',
      alvo: 'foto',
      alvoId: foto.id,
      descricao: `Foto enviada à galeria de ${evento.nome}${modalidade ? ` (${modalidade.nome})` : ''}`,
    });
    return this.doPainel(foto);
  }

  async editar(id: string, dto: EditarFotoDto, admin: AuthenticatedAdmin): Promise<FotoGaleriaAdmin> {
    const atual = await this.fotoDoAlcance(id, admin);
    const data: Prisma.FotoGaleriaUncheckedUpdateInput = {};
    if (dto.legenda !== undefined) data.legenda = limparLegenda(dto.legenda);
    if (dto.modalidadeId !== undefined) {
      data.modalidadeId = (await this.destino(atual.eventoId, dto.modalidadeId, admin))?.id ?? null;
    }
    const foto = await this.prisma.fotoGaleria.update({ where: { id }, data, select: FOTO });
    return this.doPainel(foto);
  }

  async remover(id: string, admin: AuthenticatedAdmin): Promise<void> {
    const foto = await this.fotoDoAlcance(id, admin);
    await this.prisma.fotoGaleria.delete({ where: { id } });
    await this.imagens.excluir(foto.arquivo);
    await this.imagens.excluir(foto.miniatura);
    await this.historico.registrar(admin, {
      tipo: 'foto_removida',
      alvo: 'foto',
      alvoId: id,
      descricao: `Foto removida da galeria de ${foto.evento.nome}${foto.modalidade ? ` (${foto.modalidade.nome})` : ''}`,
    });
  }

  /** Onde a foto vai ficar: modalidade do evento que a pessoa cuida, ou geral (só admin). Fora do alcance = 404. */
  private async destino(eventoId: string, modalidadeId: string | null, admin: AuthenticatedAdmin) {
    if (!modalidadeId) {
      if (admin.role !== AdminRole.ADMIN) throw new NotFoundException('Escolha uma das suas modalidades.');
      return null;
    }
    const modalidade = await this.prisma.modalidade.findUnique({
      where: { id: modalidadeId },
      select: { id: true, nome: true, eventoId: true, coordenadorId: true },
    });
    if (!modalidade || !this.podeGerir(admin, modalidade.coordenadorId)) {
      throw new NotFoundException('Modalidade não encontrada.');
    }
    if (modalidade.eventoId !== eventoId) throw new BadRequestException('Modalidade não é deste evento.');
    return modalidade;
  }

  private async fotoDoAlcance(id: string, admin: AuthenticatedAdmin): Promise<FotoRow> {
    const foto = await this.prisma.fotoGaleria.findUnique({ where: { id }, select: FOTO });
    const pode =
      foto && (admin.role === AdminRole.ADMIN || (foto.modalidade && this.podeGerir(admin, foto.modalidade.coordenadorId)));
    if (!foto || !pode) throw new NotFoundException('Foto não encontrada.');
    return foto;
  }

  private podeGerir(admin: AuthenticatedAdmin, coordenadorId: string | null): boolean {
    return admin.role === AdminRole.ADMIN || coordenadorId === admin.id;
  }

  private publica(f: FotoRow): FotoGaleria {
    return {
      id: f.id,
      url: this.imagens.url(f.arquivo)!,
      miniatura: this.imagens.url(f.miniatura)!,
      legenda: f.legenda,
      alt: f.legenda ?? (f.modalidade ? `Foto de ${f.modalidade.nome}` : `Foto do evento ${f.evento.nome}`),
      modalidadeSlug: f.modalidade?.slug ?? null,
      modalidadeNome: f.modalidade?.nome ?? null,
    };
  }

  private doPainel(f: FotoRow): FotoGaleriaAdmin {
    return { ...this.publica(f), modalidadeId: f.modalidadeId, criadaEm: f.createdAt.toISOString() };
  }
}
