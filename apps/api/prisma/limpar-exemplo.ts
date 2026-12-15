// Apaga de um banco os dados que o seed de exemplo (seed-exemplo.ts) cria: a Corrida 2027, a Copa de Futsal 2026 (com
// os resultados), os 3 projetos, as 4 notícias, a categoria "Exemplo: lista de espera" do surf do Festival e a conta
// da Marina Costa (com o dependente Theo e os documentos). Serve para um banco de produção ou homologação onde o seed de
// exemplo rodou por engano. O Festival de Verão e as contas reais não são tocados.
//
// Uso (na pasta apps/api, com o DATABASE_URL do banco certo):
//   pnpm db:limpar-exemplo             só mostra o que sairia
//   pnpm db:limpar-exemplo --apagar    apaga (numa transação) e depois remove os arquivos
import { PrismaClient } from '@prisma/client';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { COPA_FUTSAL_2026 } from './conteudo/exemplo/copa-futsal-2026';
import { CORRIDA_2027 } from './conteudo/exemplo/corrida-2027';
import { NOTICIAS_EXEMPLO } from './conteudo/exemplo/noticias';
import { PROJETOS_EXEMPLO } from './conteudo/exemplo/projetos';
import { CATEGORIA_LOTADA, MARINA } from './seed-exemplo';

export const ALVOS_EXEMPLO = {
  eventos: [CORRIDA_2027.slug, COPA_FUTSAL_2026.slug],
  projetos: PROJETOS_EXEMPLO.map((p) => p.slug),
  noticias: NOTICIAS_EXEMPLO.map((n) => n.slug),
  categoriaLotada: { slug: CATEGORIA_LOTADA.slug, modalidade: 'surf', evento: 'festival-de-verao-2027' },
  pessoa: { email: MARINA.email, cpf: MARINA.cpf },
};

export interface ResumoLimpeza {
  eventos: number;
  categorias: number;
  inscricoes: number;
  projetos: number;
  matriculas: number;
  noticias: number;
  contas: number;
  documentos: number;
}

type Env = { PRIVATE_STORAGE_PATH?: string; PUBLIC_STORAGE_PATH?: string };

/** Caminho do arquivo dentro da pasta, ou null se o nome tentar sair dela. */
function dentroDe(pasta: string, nome: string): string | null {
  const base = path.resolve(process.cwd(), pasta);
  const alvo = path.resolve(base, nome);
  return alvo.startsWith(base + path.sep) ? alvo : null;
}

export async function limparExemplo(
  prisma: PrismaClient,
  { apagar, env = process.env }: { apagar: boolean; env?: Env },
): Promise<ResumoLimpeza> {
  const { categoriaLotada, pessoa } = ALVOS_EXEMPLO;

  const eventos = await prisma.evento.findMany({
    where: { slug: { in: ALVOS_EXEMPLO.eventos } },
    select: { id: true, imagem: true },
  });
  const eventoIds = eventos.map((e) => e.id);
  const categorias = await prisma.categoria.findMany({
    where: {
      OR: [
        { modalidade: { eventoId: { in: eventoIds } } },
        {
          slug: categoriaLotada.slug,
          modalidade: { slug: categoriaLotada.modalidade, evento: { slug: categoriaLotada.evento } },
        },
      ],
    },
    select: { id: true },
  });
  const categoriaIds = categorias.map((c) => c.id);
  // E-mail e CPF juntos: uma conta real que por acaso use um dos dois nunca entra.
  const marina = await prisma.user.findFirst({ where: { email: pessoa.email, cpf: pessoa.cpf }, select: { id: true } });

  const inscricoes = await prisma.inscricao.findMany({
    where: { OR: [{ categoriaId: { in: categoriaIds } }, ...(marina ? [{ userId: marina.id }] : [])] },
    select: { id: true },
  });
  const projetos = await prisma.projeto.findMany({
    where: { slug: { in: ALVOS_EXEMPLO.projetos } },
    select: { id: true, imagem: true },
  });
  const projetoIds = projetos.map((p) => p.id);
  const matriculas = await prisma.matricula.findMany({
    where: { OR: [{ turma: { projetoId: { in: projetoIds } } }, ...(marina ? [{ userId: marina.id }] : [])] },
    select: { id: true },
  });
  const noticias = await prisma.noticia.findMany({
    where: { slug: { in: ALVOS_EXEMPLO.noticias } },
    select: { id: true, imagem: true },
  });
  const documentos = marina
    ? await prisma.documentoPessoa.findMany({
        where: { OR: [{ usuarioId: marina.id }, { dependente: { responsavelId: marina.id } }] },
        select: { caminhoArquivo: true },
      })
    : [];

  const resumo: ResumoLimpeza = {
    eventos: eventos.length,
    categorias: categorias.length,
    inscricoes: inscricoes.length,
    projetos: projetos.length,
    matriculas: matriculas.length,
    noticias: noticias.length,
    contas: marina ? 1 : 0,
    documentos: documentos.length,
  };
  const total = Object.values(resumo).reduce((s, n) => s + n, 0);
  if (!apagar || total === 0) return resumo;

  // Ordem que as chaves estrangeiras aceitam: inscrição e matrícula seguram categoria, turma e conta; modalidade segura
  // o evento. Resultados, chaveamentos, turmas, dependentes e documentos saem em cascata.
  await prisma.$transaction(async (tx) => {
    await tx.inscricao.deleteMany({ where: { id: { in: inscricoes.map((i) => i.id) } } });
    await tx.matricula.deleteMany({ where: { id: { in: matriculas.map((m) => m.id) } } });
    await tx.categoria.deleteMany({ where: { id: { in: categoriaIds } } });
    await tx.fotoGaleria.deleteMany({ where: { eventoId: { in: eventoIds } } });
    await tx.modalidade.deleteMany({ where: { eventoId: { in: eventoIds } } });
    await tx.evento.deleteMany({ where: { id: { in: eventoIds } } });
    await tx.projeto.deleteMany({ where: { id: { in: projetoIds } } });
    await tx.noticia.deleteMany({ where: { id: { in: noticias.map((n) => n.id) } } });
    if (marina) await tx.user.delete({ where: { id: marina.id } });
  });

  // Arquivos só depois que o banco confirmou.
  const privado = env.PRIVATE_STORAGE_PATH || './storage/documentos';
  const publico = env.PUBLIC_STORAGE_PATH || './storage/publico';
  const arquivos = [
    ...documentos.map((d) => dentroDe(privado, d.caminhoArquivo)),
    ...[...eventos, ...projetos, ...noticias].map((x) => (x.imagem ? dentroDe(publico, x.imagem) : null)),
  ];
  for (const arquivo of arquivos) if (arquivo) rmSync(arquivo, { force: true });

  return resumo;
}

if (require.main === module) {
  const apagar = process.argv.includes('--apagar');
  const prisma = new PrismaClient();
  limparExemplo(prisma, { apagar })
    .then((r) => {
      const linhas = [
        `Eventos de exemplo: ${r.eventos}`,
        `Categorias (dos eventos de exemplo e "Exemplo: lista de espera"): ${r.categorias}`,
        `Inscrições nelas ou da Marina: ${r.inscricoes}`,
        `Projetos de exemplo: ${r.projetos}`,
        `Matrículas neles ou da Marina: ${r.matriculas}`,
        `Notícias de exemplo: ${r.noticias}`,
        `Conta da Marina Costa: ${r.contas}`,
        `Documentos da Marina e do Theo: ${r.documentos}`,
      ];
      console.log(linhas.join('\n'));
      console.log(
        apagar
          ? '\nApagado.'
          : '\nNada foi apagado. Confira o banco (DATABASE_URL) e rode de novo com --apagar para apagar.',
      );
    })
    .catch((err) => {
      console.error('Erro ao limpar os dados de exemplo:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
