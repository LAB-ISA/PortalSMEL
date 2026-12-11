import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { EditarTurmaDto, SalvarTurmaDto } from './dtos/turma-admin.dto';
import { STATUS_MATRICULA_OCUPA_VAGA } from './matricula-regras';
import { MatriculaPromovida, MatriculasService } from './matriculas.service';

/** O que mudou numa edição de turma, para o histórico do painel. */
export interface TurmaEditada {
  id: string;
  nome: string;
  promovidas: number;
  /** Só quando o número de vagas mudou. */
  vagas?: { antes: number; depois: number };
  /** Nomes dos documentos pedidos, só quando a lista mudou. */
  documentos?: string[];
}

/** Texto limpo e obrigatório; o DTO já barrou o vazio, aqui só tira os espaços das pontas. */
const limpo = (s: string) => s.trim();

/**
 * Criação e edição de turmas pelo painel (só ADMIN). Mexer em vagas e documentos tem efeito nas matrículas:
 * - mais vagas: a fila anda na hora (com e-mail para quem ganhou a vaga);
 * - menos vagas do que as já ocupadas: recusado, a organização cancela matrículas antes (com motivo);
 * - documentos: as matrículas ativas são recalculadas (podem ir para "pendente" ou sair dele).
 */
@Injectable()
export class TurmasAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matriculas: MatriculasService,
  ) {}

  async criar(projetoSlug: string, dto: SalvarTurmaDto): Promise<{ id: string; nome: string }> {
    const projeto = await this.prisma.projeto.findUnique({ where: { slug: projetoSlug }, select: { id: true } });
    if (!projeto) throw new NotFoundException('Projeto não encontrado.');
    this.conferirIdades(dto.idadeMinima, dto.idadeMaxima);
    const tipos = await this.tiposPorSlug(dto.documentos);
    const ultima = await this.prisma.turma.aggregate({ where: { projetoId: projeto.id }, _max: { ordem: true } });
    try {
      const turma = await this.prisma.turma.create({
        data: {
          projetoId: projeto.id,
          nome: limpo(dto.nome),
          diasSemana: dto.diasSemana,
          horario: limpo(dto.horario),
          local: limpo(dto.local),
          faixaEtaria: limpo(dto.faixaEtaria),
          idadeMinima: dto.idadeMinima ?? null,
          idadeMaxima: dto.idadeMaxima ?? null,
          vagas: dto.vagas,
          matriculasAbertas: dto.matriculasAbertas,
          ordem: (ultima._max.ordem ?? 0) + 1,
          documentos: { create: tipos.map((t, ordem) => ({ tipoId: t.id, ordem })) },
        },
        select: { id: true, nome: true },
      });
      return turma;
    } catch (e) {
      throw this.nomeRepetido(e);
    }
  }

  async editar(projetoSlug: string, turmaId: string, dto: EditarTurmaDto): Promise<TurmaEditada> {
    const atual = await this.prisma.turma.findFirst({
      where: { id: turmaId, projeto: { slug: projetoSlug } },
      select: {
        id: true,
        nome: true,
        vagas: true,
        idadeMinima: true,
        idadeMaxima: true,
        documentos: { orderBy: { ordem: 'asc' }, select: { tipo: { select: { slug: true } } } },
      },
    });
    if (!atual) throw new NotFoundException('Turma não encontrada neste projeto.');
    this.conferirIdades(
      dto.idadeMinima !== undefined ? dto.idadeMinima : atual.idadeMinima,
      dto.idadeMaxima !== undefined ? dto.idadeMaxima : atual.idadeMaxima,
    );
    const tipos = dto.documentos ? await this.tiposPorSlug(dto.documentos) : null;
    const agora = new Date();

    let promovidas: MatriculaPromovida[] = [];
    try {
      promovidas = await this.prisma.$transaction(async (tx) => {
        // Com a turma travada, ninguém se matricula ou cancela enquanto as vagas mudam.
        await this.matriculas.travarTurma(tx, turmaId);
        if (dto.vagas !== undefined) {
          const ocupadas = await tx.matricula.count({
            where: { turmaId, status: { in: STATUS_MATRICULA_OCUPA_VAGA } },
          });
          if (dto.vagas < ocupadas) {
            throw new BadRequestException(
              `Esta turma já tem ${ocupadas} vagas ocupadas. Para ficar com ${dto.vagas}, cancele matrículas antes.`,
            );
          }
        }
        const data: Prisma.TurmaUpdateInput = {
          ...(dto.nome !== undefined ? { nome: limpo(dto.nome) } : {}),
          ...(dto.diasSemana !== undefined ? { diasSemana: dto.diasSemana } : {}),
          ...(dto.horario !== undefined ? { horario: limpo(dto.horario) } : {}),
          ...(dto.local !== undefined ? { local: limpo(dto.local) } : {}),
          ...(dto.faixaEtaria !== undefined ? { faixaEtaria: limpo(dto.faixaEtaria) } : {}),
          ...(dto.idadeMinima !== undefined ? { idadeMinima: dto.idadeMinima } : {}),
          ...(dto.idadeMaxima !== undefined ? { idadeMaxima: dto.idadeMaxima } : {}),
          ...(dto.vagas !== undefined ? { vagas: dto.vagas } : {}),
          ...(dto.matriculasAbertas !== undefined ? { matriculasAbertas: dto.matriculasAbertas } : {}),
        };
        await tx.turma.update({ where: { id: turmaId }, data });
        if (tipos) {
          await tx.turmaDocumento.deleteMany({ where: { turmaId } });
          await tx.turmaDocumento.createMany({ data: tipos.map((t, ordem) => ({ turmaId, tipoId: t.id, ordem })) });
        }
        // Mais vagas: a fila anda agora, não só no próximo cancelamento.
        return dto.vagas !== undefined ? this.matriculas.preencherVagas(tx, turmaId, agora) : [];
      });
    } catch (e) {
      throw this.nomeRepetido(e);
    }

    // Documentos mudaram: cada matrícula ativa volta a ser conferida contra a lista nova.
    if (tipos) await this.matriculas.recalcularAtivas({ turmaId });
    await this.matriculas.avisarPromovidas(promovidas);
    const docsAntes = (atual.documentos ?? []).map((d) => d.tipo.slug).join('|');
    return {
      id: turmaId,
      nome: dto.nome !== undefined ? limpo(dto.nome) : atual.nome,
      promovidas: promovidas.length,
      ...(dto.vagas !== undefined && dto.vagas !== atual.vagas ? { vagas: { antes: atual.vagas, depois: dto.vagas } } : {}),
      ...(tipos && tipos.map((t) => t.slug).join('|') !== docsAntes ? { documentos: tipos.map((t) => t.nome) } : {}),
    };
  }

  private conferirIdades(min: number | null | undefined, max: number | null | undefined) {
    if (min != null && max != null && min > max) {
      throw new BadRequestException('A idade mínima não pode ser maior que a máxima.');
    }
  }

  /** Tipos ativos na ordem pedida; slug desconhecido ou repetido é erro (melhor do que sumir em silêncio). */
  private async tiposPorSlug(slugs: string[]) {
    const unicos = [...new Set(slugs)];
    if (unicos.length !== slugs.length) throw new BadRequestException('Há documento repetido na lista.');
    if (!unicos.length) return [];
    const tipos = await this.prisma.tipoDocumento.findMany({
      where: { slug: { in: unicos }, ativo: true },
      select: { id: true, slug: true, nome: true },
    });
    const porSlug = new Map(tipos.map((t) => [t.slug, t]));
    const faltando = unicos.filter((s) => !porSlug.has(s));
    if (faltando.length) throw new BadRequestException(`Documento não encontrado: ${faltando.join(', ')}.`);
    return unicos.map((s) => porSlug.get(s)!);
  }

  private nomeRepetido(e: unknown): unknown {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return new ConflictException('Já existe uma turma com este nome neste projeto.');
    }
    return e;
  }
}
