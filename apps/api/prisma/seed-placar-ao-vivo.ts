// Seed de simulação para testar o placar ao vivo e "Minha chave" em Vôlei de Praia — Dupla Masculina Open.
// Confirma e faz check-in das inscrições ativas da categoria, cria o chaveamento mata-mata sorteado com agenda
// e deixa os placares zerados para lançamento no painel. Não roda em produção.
// Uso: pnpm --filter festival-verao-back exec ts-node --project tsconfig.json prisma/seed-placar-ao-vivo.ts
import { sortear, type Agenda } from '@festival-de-verao/shared-types';
import {
  FormatoChaveamento,
  InscricaoStatus,
  PresencaStatus,
  Prisma,
  PrismaClient,
  SituacaoParticipanteChave,
} from '@prisma/client';

const EVENTO_SLUG = 'festival-de-verao-2027';
const MODALIDADE_SLUG = 'volei-de-praia';
const CATEGORIA_SLUG = 'volei-dupla-masculina-open';

function nomeDaInscricao(i: { nomeEquipe: string | null; integrantes: { nomeCompleto: string }[] }): string {
  const nome = i.nomeEquipe?.trim() || i.integrantes.map((m) => m.nomeCompleto).join(' e ');
  return (nome || 'Sem nome').slice(0, 200);
}

export async function semearPlacarAoVivo(
  prisma: PrismaClient,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed de simulação de placar ao vivo não roda em produção.');
  }

  const categoria = await prisma.categoria.findFirst({
    where: {
      slug: CATEGORIA_SLUG,
      modalidade: { slug: MODALIDADE_SLUG, evento: { slug: EVENTO_SLUG } },
    },
    select: {
      id: true,
      nome: true,
      inscricoes: {
        where: { status: { notIn: [InscricaoStatus.CANCELADA, InscricaoStatus.RECUSADA] } },
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          protocolo: true,
          nomeEquipe: true,
          integrantes: { orderBy: { ordem: 'asc' }, select: { nomeCompleto: true } },
        },
      },
    },
  });

  if (!categoria) {
    throw new Error(`Categoria "${CATEGORIA_SLUG}" não encontrada em "${MODALIDADE_SLUG}" (${EVENTO_SLUG}).`);
  }

  if (categoria.inscricoes.length < 2) {
    throw new Error(
      `A categoria "${categoria.nome}" precisa de pelo menos 2 inscrições ativas (encontradas: ${categoria.inscricoes.length}).`,
    );
  }

  // Garante confirmação e check-in das inscrições para aparecerem no chaveamento e em "Minha chave".
  await prisma.inscricao.updateMany({
    where: { id: { in: categoria.inscricoes.map((i) => i.id) } },
    data: {
      status: InscricaoStatus.CONFIRMADA,
      presencaDia: PresencaStatus.PRESENTE,
      prazoEm: null,
    },
  });

  const chaveamento = await prisma.chaveamento.upsert({
    where: { categoriaId: categoria.id },
    create: {
      categoriaId: categoria.id,
      formato: FormatoChaveamento.MATA_MATA,
      placares: {},
      sorteadoEm: new Date(),
      sorteios: 1,
    },
    update: {
      formato: FormatoChaveamento.MATA_MATA,
      grupos: null,
      classificados: null,
      placares: {},
      sorteadoEm: new Date(),
      sorteios: 1,
    },
  });

  const participantes = [];
  for (const inscricao of categoria.inscricoes) {
    const nome = nomeDaInscricao(inscricao);
    const participante = await prisma.participanteChave.upsert({
      where: {
        chaveamentoId_inscricaoId: {
          chaveamentoId: chaveamento.id,
          inscricaoId: inscricao.id,
        },
      },
      create: {
        chaveamentoId: chaveamento.id,
        inscricaoId: inscricao.id,
        nome,
        cabecaDeChave: false,
        situacao: SituacaoParticipanteChave.NO_SORTEIO,
      },
      update: {
        nome,
        situacao: SituacaoParticipanteChave.NO_SORTEIO,
        substitutoId: null,
      },
    });
    participantes.push(participante);
  }

  const estrutura = sortear(
    participantes.map((p) => ({ id: p.id, cabecaDeChave: p.cabecaDeChave })),
    { formato: 'MATA_MATA' },
  );

  const agenda: Agenda = {
    'm0-0': {
      horario: '14:00',
      quadra: 'Quadra 1',
    },
  };

  await prisma.chaveamento.update({
    where: { id: chaveamento.id },
    data: {
      estrutura: estrutura as unknown as Prisma.InputJsonValue,
      agenda: agenda as unknown as Prisma.InputJsonValue,
      placares: {},
      sorteadoEm: new Date(),
      sorteios: 1,
    },
  });

  console.log(`Simulação pronta em "${categoria.nome}" (${EVENTO_SLUG}):`);
  for (const p of participantes) {
    console.log(`  - ${p.nome}`);
  }
  console.log('  - Chaveamento MATA_MATA sorteado (Final agendada para 14:00 · Quadra 1, placar em aberto).');
}

if (require.main === module) {
  const prisma = new PrismaClient();
  semearPlacarAoVivo(prisma)
    .catch((err) => {
      console.error('Erro na seed de simulação do placar ao vivo:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
