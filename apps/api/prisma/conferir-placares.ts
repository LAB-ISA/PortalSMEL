// Confere se o bloco `chaveamentos.placares` e o registro das partidas (`partidas_placar`) dizem a mesma coisa.
// Só lê; não grava nada. Rodar depois da migration e sempre que quiser conferir:
//   pnpm --filter festival-verao-back db:conferir-placares
import { PrismaClient } from '@prisma/client';
import { divergenciasDoPlacar, type Placar, type Placares } from '@festival-de-verao/shared-types';

async function main() {
  const prisma = new PrismaClient();
  try {
    const chaves = await prisma.chaveamento.findMany({
      select: {
        placares: true,
        categoria: { select: { nome: true, modalidade: { select: { nome: true } } } },
        partidas: { select: { partidaId: true, estado: true, placar: true } },
      },
    });
    let problemas = 0;
    let placares = 0;
    for (const c of chaves) {
      const bloco = (c.placares as Placares | null) ?? {};
      placares += Object.keys(bloco).length;
      const erradas = divergenciasDoPlacar(
        bloco,
        c.partidas.map((p) => ({ ...p, placar: (p.placar as Placar | null) ?? null })),
      );
      if (erradas.length) {
        problemas += erradas.length;
        console.log(`✗ ${c.categoria.modalidade.nome} · ${c.categoria.nome}: ${erradas.join(', ')}`);
      }
    }
    console.log(problemas ? `${problemas} partida(s) diferente(s).` : `Tudo certo: ${chaves.length} chaveamento(s), ${placares} placar(es), bloco e registro iguais.`);
    process.exitCode = problemas ? 1 : 0;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
