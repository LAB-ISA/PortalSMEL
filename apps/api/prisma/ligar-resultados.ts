// Liga as colocações dos resultados já lançados às inscrições (histórico do atleta). Os resultados salvos antes dessa
// mudança não têm a ligação; salvar de novo no painel também liga, mas este script faz todos de uma vez.
// Prévia por padrão; grava só com --gravar:
//   pnpm --filter festival-verao-back db:ligar-resultados
//   pnpm --filter festival-verao-back db:ligar-resultados -- --gravar
import { Prisma, PrismaClient } from '@prisma/client';
import { ligarClassificacao, preferidosDoResultado } from '../src/resultados/ligar-classificacao';

export interface ResumoLigacao {
  categoria: string;
  colocados: number;
  ligados: number;
}

export async function ligarResultados(
  prisma: Pick<PrismaClient, 'resultado' | 'inscricao'>,
  gravar: boolean,
): Promise<ResumoLigacao[]> {
  const resultados = await prisma.resultado.findMany({
    select: {
      categoriaId: true,
      classificacao: true,
      categoria: {
        select: {
          nome: true,
          modalidade: { select: { nome: true } },
          chaveamento: { select: { estrutura: true, participantes: { select: { id: true, nome: true, inscricaoId: true } } } },
        },
      },
    },
  });
  const resumo: ResumoLigacao[] = [];
  for (const r of resultados) {
    const atual = (r.classificacao as { posicao: number; nome: string }[] | null) ?? [];
    // Mantém o que já estava ligado (e o que a chave sabe); o resto liga pelo nome.
    const ligada = await ligarClassificacao(
      prisma,
      r.categoriaId,
      atual.map(({ posicao, nome }) => ({ posicao, nome })),
      preferidosDoResultado(r.classificacao, r.categoria.chaveamento ?? null),
    );
    resumo.push({
      categoria: `${r.categoria.modalidade.nome} · ${r.categoria.nome}`,
      colocados: ligada.length,
      ligados: ligada.filter((c) => c.inscricaoId).length,
    });
    if (gravar) {
      await prisma.resultado.update({
        where: { categoriaId: r.categoriaId },
        data: { classificacao: ligada as unknown as Prisma.InputJsonValue },
      });
    }
  }
  return resumo;
}

if (require.main === module) {
  const gravar = process.argv.includes('--gravar');
  const prisma = new PrismaClient();
  ligarResultados(prisma, gravar)
    .then((resumo) => {
      for (const r of resumo) console.log(`${r.categoria}: ${r.ligados} de ${r.colocados} colocados ligados a inscrições`);
      console.log(gravar ? '\nGravado.' : '\nNada foi gravado. Confira e rode de novo com --gravar.');
    })
    .catch((err) => {
      console.error('Erro ao ligar os resultados:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
