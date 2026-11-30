import { Injectable, NotFoundException } from '@nestjs/common';
import { InscricaoStatus } from '@prisma/client';
import { STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { PrismaService } from '../prisma/prisma.service';

export interface CategoriaDisponibilidadeDto {
  id: string;
  nome: string;
  slug: string;
  tamanhoEquipe: number;
  limiteVagas: number;
  vagasOcupadas: number;
  vagasDisponiveis: number;
  totalListaEspera: number;
  entraEmListaDeEspera: boolean;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  dataHoraInicio: Date | null;
  inscricoesAbertas: boolean;
}

export interface ModalidadePublicaDto {
  id: string;
  nome: string;
  slug: string;
  descricao: string | null;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  contatoNome: string | null;
  contatoWhatsapp: string | null;
  categorias: CategoriaDisponibilidadeDto[];
}

@Injectable()
export class ModalidadesService {
  constructor(private readonly prisma: PrismaService) {}

  async listarPublicas(): Promise<ModalidadePublicaDto[]> {
    const modalidades = await this.prisma.modalidade.findMany({
      where: { ativa: true },
      orderBy: { nome: 'asc' },
      include: {
        categorias: {
          orderBy: { nome: 'asc' },
          include: {
            inscricoes: {
              where: {
                status: {
                  not: InscricaoStatus.CANCELADA,
                },
              },
              select: {
                status: true,
              },
            },
          },
        },
      },
    });

    return modalidades.map((mod) => this.mapearModalidadePublica(mod));
  }

  async buscarPublicaPorSlug(slug: string): Promise<ModalidadePublicaDto> {
    const modalidade = await this.prisma.modalidade.findFirst({
      where: {
        slug,
        ativa: true,
      },
      include: {
        categorias: {
          orderBy: { nome: 'asc' },
          include: {
            inscricoes: {
              where: {
                status: {
                  not: InscricaoStatus.CANCELADA,
                },
              },
              select: {
                status: true,
              },
            },
          },
        },
      },
    });

    if (!modalidade) {
      throw new NotFoundException('Modalidade não encontrada.');
    }

    return this.mapearModalidadePublica(modalidade);
  }

  private mapearModalidadePublica(modalidade: {
    id: string;
    nome: string;
    slug: string;
    descricao: string | null;
    local: string;
    dataResumo: string;
    horarioResumo: string;
    contatoNome: string | null;
    contatoWhatsapp: string | null;
    categorias: Array<{
      id: string;
      nome: string;
      slug: string;
      tamanhoEquipe: number;
      limiteVagas: number;
      idadeMinima: number | null;
      idadeMaxima: number | null;
      dataHoraInicio: Date | null;
      inscricoesAbertas: boolean;
      inscricoes: Array<{ status: InscricaoStatus }>;
    }>;
  }): ModalidadePublicaDto {
    const statusOcupamSet = new Set<InscricaoStatus>(STATUS_QUE_OCUPAM_VAGA);

    const categorias = modalidade.categorias.map((cat) => {
      let vagasOcupadas = 0;
      let totalListaEspera = 0;

      for (const insc of cat.inscricoes) {
        if (statusOcupamSet.has(insc.status)) {
          vagasOcupadas += 1;
        } else if (insc.status === InscricaoStatus.LISTA_DE_ESPERA) {
          totalListaEspera += 1;
        }
      }

      const vagasDisponiveis = Math.max(0, cat.limiteVagas - vagasOcupadas);

      return {
        id: cat.id,
        nome: cat.nome,
        slug: cat.slug,
        tamanhoEquipe: cat.tamanhoEquipe,
        limiteVagas: cat.limiteVagas,
        vagasOcupadas,
        vagasDisponiveis,
        totalListaEspera,
        entraEmListaDeEspera: cat.inscricoesAbertas && vagasDisponiveis === 0,
        idadeMinima: cat.idadeMinima,
        idadeMaxima: cat.idadeMaxima,
        dataHoraInicio: cat.dataHoraInicio,
        inscricoesAbertas: cat.inscricoesAbertas,
      };
    });

    return {
      id: modalidade.id,
      nome: modalidade.nome,
      slug: modalidade.slug,
      descricao: modalidade.descricao,
      local: modalidade.local,
      dataResumo: modalidade.dataResumo,
      horarioResumo: modalidade.horarioResumo,
      contatoNome: modalidade.contatoNome,
      contatoWhatsapp: modalidade.contatoWhatsapp,
      categorias,
    };
  }
}
