import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Dependente } from '@festival-de-verao/shared-types';
import { Dependente as DependenteRow, Prisma } from '@prisma/client';
import { STATUS_ATIVOS } from '../common/constants/inscricao-vagas.constants';
import { StorageService } from '../common/storage/storage.service';
import { limparCpf, validarCpf } from '../common/utils/cpf.util';
import { parseDataNascimentoUtc } from '../common/utils/idade.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  AtualizarDependenteDto,
  CriarDependenteDto,
} from './dtos/salvar-dependente.dto';

@Injectable()
export class DependentesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async listar(responsavelId: string): Promise<Dependente[]> {
    const linhas = await this.prisma.dependente.findMany({
      where: { responsavelId },
      orderBy: { nomeCompleto: 'asc' },
    });
    return linhas.map((d) => this.serializar(d));
  }

  async criar(
    responsavelId: string,
    dto: CriarDependenteDto,
  ): Promise<Dependente> {
    const data = await this.validar(responsavelId, dto);
    try {
      const criado = await this.prisma.dependente.create({
        data: {
          responsavelId,
          nomeCompleto: data.nomeCompleto!,
          cpf: data.cpf!,
          dataNascimento: data.dataNascimento!,
          genero: data.genero ?? null,
        },
      });
      return this.serializar(criado);
    } catch (error) {
      throw this.traduzirDuplicado(error);
    }
  }

  async atualizar(
    responsavelId: string,
    id: string,
    dto: AtualizarDependenteDto,
  ): Promise<Dependente> {
    await this.buscarDoResponsavel(responsavelId, id);
    const data = await this.validar(responsavelId, dto);
    try {
      const atualizado = await this.prisma.dependente.update({
        where: { id },
        data,
      });
      return this.serializar(atualizado);
    } catch (error) {
      throw this.traduzirDuplicado(error);
    }
  }

  async remover(responsavelId: string, id: string): Promise<void> {
    await this.buscarDoResponsavel(responsavelId, id);
    // A matrícula perderia o dono dos documentos: primeiro cancela, depois remove.
    const matriculaAtiva = await this.prisma.matricula.findFirst({
      where: { dependenteId: id, status: { not: 'CANCELADA' } },
      select: { id: true },
    });
    if (matriculaAtiva) {
      throw new ConflictException('Este dependente tem matrícula ativa numa turma. Cancele a matrícula antes de removê-lo.');
    }
    // O mesmo vale para a inscrição no Festival: o integrante perderia o vínculo e os documentos.
    const inscricaoAtiva = await this.prisma.inscricao.findFirst({
      where: { status: { in: STATUS_ATIVOS }, integrantes: { some: { dependenteId: id } } },
      select: { id: true },
    });
    if (inscricaoAtiva) {
      throw new ConflictException('Este dependente está numa inscrição ativa do Festival. Cancele a inscrição antes de removê-lo.');
    }
    const documentos = await this.prisma.documentoPessoa.findMany({
      where: { dependenteId: id },
      select: { caminhoArquivo: true },
    });
    // As linhas dos documentos saem em cascata; os arquivos físicos, aqui
    await this.prisma.dependente.delete({ where: { id } });
    await this.storage.excluirArquivos(documentos.map((d) => d.caminhoArquivo));
  }

  /** Dependente só existe para o próprio responsável: para qualquer outra pessoa, 404. */
  async buscarDoResponsavel(
    responsavelId: string,
    id: string,
  ): Promise<DependenteRow> {
    const dependente = await this.prisma.dependente.findFirst({
      where: { id, responsavelId },
    });
    if (!dependente) {
      throw new NotFoundException('Dependente não encontrado.');
    }
    return dependente;
  }

  private async validar(
    responsavelId: string,
    dto: AtualizarDependenteDto,
  ): Promise<{
    nomeCompleto?: string;
    cpf?: string;
    dataNascimento?: Date;
    genero?: CriarDependenteDto['genero'];
  }> {
    const data: Awaited<ReturnType<DependentesService['validar']>> = {};

    if (dto.nomeCompleto !== undefined) {
      const nome = dto.nomeCompleto.trim().replace(/\s+/g, ' ');
      if (nome.split(' ').length < 2) {
        throw new BadRequestException('Informe nome e sobrenome.');
      }
      data.nomeCompleto = nome;
    }

    if (dto.cpf !== undefined) {
      if (!validarCpf(dto.cpf)) {
        throw new BadRequestException('Informe um CPF válido.');
      }
      const cpf = limparCpf(dto.cpf);
      const responsavel = await this.prisma.user.findUnique({
        where: { id: responsavelId },
        select: { cpf: true },
      });
      if (responsavel?.cpf === cpf) {
        throw new BadRequestException('Este CPF é o seu. Cadastre outra pessoa.');
      }
      data.cpf = cpf;
    }

    if (dto.dataNascimento !== undefined) {
      data.dataNascimento = parseDataNascimentoUtc(dto.dataNascimento);
    }

    if (dto.genero !== undefined) {
      data.genero = dto.genero;
    }

    return data;
  }

  private traduzirDuplicado(error: unknown): unknown {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      return new BadRequestException(
        'Você já cadastrou um dependente com este CPF.',
      );
    }
    return error;
  }

  private serializar(d: DependenteRow): Dependente {
    return {
      id: d.id,
      nomeCompleto: d.nomeCompleto,
      cpf: d.cpf,
      dataNascimento: d.dataNascimento.toISOString().slice(0, 10),
      genero: d.genero,
    };
  }
}
