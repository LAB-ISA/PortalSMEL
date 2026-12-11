import { Injectable, NotFoundException } from '@nestjs/common';
import { AdminRole, InscricaoStatus, Prisma } from '@prisma/client';
import type { PrestacaoContasEvento } from '@festival-de-verao/shared-types';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import {
  agrupar,
  AtletaParaRelatorio,
  FAIXAS_ETARIAS,
  faixaEtaria,
  idadeNoEvento,
  resumir,
  rotuloBairro,
  rotuloGenero,
  topBairros,
} from './prestacao-contas.regras';

const SELECT_EVENTO = { id: true, slug: true, nome: true, edicao: true, periodo: true, dataInicio: true } as const;

/** Quem mora onde: o próprio atleta com conta; o dependente e o menor sem conta, pela casa do responsável. */
const SELECT_INSCRICAO = {
  id: true,
  presencaDia: true,
  categoria: { select: { modalidade: { select: { nome: true } } } },
  user: { select: { dataNascimento: true, genero: true, cidade: true, bairro: true } },
  integrantes: {
    select: {
      dataNascimento: true,
      user: { select: { genero: true, cidade: true, bairro: true } },
      dependente: {
        select: { genero: true, responsavel: { select: { cidade: true, bairro: true } } },
      },
    },
  },
} satisfies Prisma.InscricaoSelect;

type InscricaoLida = Prisma.InscricaoGetPayload<{ select: typeof SELECT_INSCRICAO }>;

/** Uma inscrição vira um atleta por integrante (ou o próprio responsável, nas inscrições antigas sem integrantes). */
export function atletasDa(i: InscricaoLida): AtletaParaRelatorio[] {
  const base = { inscricaoId: i.id, modalidade: i.categoria.modalidade.nome, presenca: i.presencaDia };
  if (!i.integrantes.length) {
    return [{ ...base, nascimento: i.user.dataNascimento, genero: i.user.genero, cidade: i.user.cidade, bairro: i.user.bairro }];
  }
  return i.integrantes.map((a) => {
    const casa = a.user ?? a.dependente?.responsavel ?? i.user;
    return {
      ...base,
      nascimento: a.dataNascimento,
      genero: a.user?.genero ?? a.dependente?.genero ?? null,
      cidade: casa.cidade,
      bairro: casa.bairro,
    };
  });
}

/**
 * Relatório para prestação de contas: atletas de inscrições confirmadas por modalidade, idade, gênero, bairro e
 * cidade, presença contra inscrição e a comparação com as outras edições do mesmo evento. O gestor de modalidade vê
 * só as modalidades que coordena (nas outras edições também).
 */
@Injectable()
export class PrestacaoContasService {
  constructor(private readonly prisma: PrismaService) {}

  async gerar(admin: AuthenticatedAdmin, eventoSlug: string): Promise<PrestacaoContasEvento> {
    const evento = await this.prisma.evento.findUnique({ where: { slug: eventoSlug }, select: SELECT_EVENTO });
    if (!evento) throw new NotFoundException('Evento não encontrado.');

    const doGestor: Prisma.ModalidadeWhereInput =
      admin.role === AdminRole.GESTOR_MODALIDADE ? { coordenadorId: admin.id } : {};
    const edicoes = await this.prisma.evento.findMany({
      where: { nome: evento.nome },
      orderBy: { dataInicio: 'asc' },
      select: SELECT_EVENTO,
    });

    const porEdicao = await Promise.all(
      edicoes.map(async (e) => {
        const [inscricoes, modalidades] = await Promise.all([
          this.prisma.inscricao.findMany({
            where: { status: InscricaoStatus.CONFIRMADA, categoria: { modalidade: { eventoId: e.id, ...doGestor } } },
            select: SELECT_INSCRICAO,
          }),
          this.prisma.modalidade.count({ where: { eventoId: e.id, ativa: true, ...doGestor } }),
        ]);
        const atletas = inscricoes.flatMap(atletasDa);
        return { evento: e, atletas, resumo: resumir(e, atletas, modalidades, e.id === evento.id) };
      }),
    );

    const atual = porEdicao.find((p) => p.evento.id === evento.id)!;
    const atletas = atual.atletas;
    return {
      geradoEm: new Date().toISOString(),
      resumo: atual.resumo,
      porModalidade: agrupar(atletas, (a) => a.modalidade),
      porFaixaEtaria: agrupar(atletas, (a) => faixaEtaria(idadeNoEvento(a, evento.dataInicio)), FAIXAS_ETARIAS),
      porGenero: agrupar(atletas, (a) => rotuloGenero(a.genero)),
      porBairro: topBairros(agrupar(atletas, rotuloBairro)),
      porCidade: agrupar(atletas, (a) => a.cidade?.trim() || 'Não informada'),
      comBairro: atletas.filter((a) => a.bairro?.trim()).length,
      // Edições sem nenhum atleta (ex.: a próxima, ainda sem inscrição confirmada) só atrapalham a comparação.
      edicoes: porEdicao.filter((p) => p.resumo.inscritos > 0 || p.resumo.atual).map((p) => p.resumo),
    };
  }
}
