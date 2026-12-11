// Dados de exemplo para desenvolvimento e testes de tela: a cidadã Marina Costa (conta confirmada), o dependente
// Theo Costa, uma categoria lotada no surf do Festival (para ver a lista de espera) e o conteúdo de exemplo (Corrida 2027, Copa de Futsal 2026, 3 projetos, 4 notícias e os resultados do
// futsal). Não roda em produção. Uso: pnpm --filter festival-verao-back db:seed:exemplo (depois do db:seed).
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { COPA_FUTSAL_2026 } from './conteudo/exemplo/copa-futsal-2026';
import { CORRIDA_2027 } from './conteudo/exemplo/corrida-2027';
import { NOTICIAS_EXEMPLO } from './conteudo/exemplo/noticias';
import { PROJETOS_EXEMPLO } from './conteudo/exemplo/projetos';
import { RESULTADOS_FUTSAL } from './conteudo/exemplo/resultados-futsal';
import { semearEvento, semearNoticia, semearProjeto, semearResultado } from './conteudo/semear';

export const MARINA = {
  email: 'marina.costa@email.com',
  senha: 'festival2027',
  nomeCompleto: 'Marina Costa',
  cpf: '52998224725',
  dataNascimento: '1996-03-14',
  telefone: '22998765432',
  cidade: 'Saquarema',
} as const;

export const THEO = { nomeCompleto: 'Theo Costa', cpf: '39053344705', dataNascimento: '2016-05-20' } as const;

export async function semearExemplo(
  prisma: Pick<PrismaClient, 'user' | 'dependente'>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed de exemplo não roda em produção.');
  }

  const passwordHash = await bcrypt.hash(MARINA.senha, 10);
  const dados = {
    nomeCompleto: MARINA.nomeCompleto,
    cpf: MARINA.cpf,
    passwordHash,
    dataNascimento: new Date(`${MARINA.dataNascimento}T00:00:00.000Z`),
    telefone: MARINA.telefone,
    cidade: MARINA.cidade,
    genero: 'FEMININO' as const,
    emailConfirmadoEm: new Date(),
  };
  const marina = await prisma.user.upsert({
    where: { email: MARINA.email },
    create: { email: MARINA.email, ...dados },
    update: dados,
  });

  const theo = {
    nomeCompleto: THEO.nomeCompleto,
    dataNascimento: new Date(`${THEO.dataNascimento}T00:00:00.000Z`),
  };
  await prisma.dependente.upsert({
    where: { responsavelId_cpf: { responsavelId: marina.id, cpf: THEO.cpf } },
    create: { responsavelId: marina.id, cpf: THEO.cpf, ...theo },
    update: theo,
  });
}

/** Eventos, projetos, notícias e resultados de exemplo, sem imagem. Idempotente (upsert por slug). */
export async function semearConteudoExemplo(
  prisma: Pick<PrismaClient, 'evento' | 'modalidade' | 'categoria' | 'projeto' | 'turma' | 'noticia' | 'resultado'>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed de exemplo não roda em produção.');
  }

  await semearEvento(prisma, CORRIDA_2027);
  const copa = await semearEvento(prisma, COPA_FUTSAL_2026);

  for (const projeto of PROJETOS_EXEMPLO) await semearProjeto(prisma, projeto);
  for (const noticia of NOTICIAS_EXEMPLO) await semearNoticia(prisma, noticia);
  for (const resultado of RESULTADOS_FUTSAL) {
    const categoriaId = copa.modalidades[resultado.modalidadeSlug].categorias[resultado.categoriaSlug];
    await semearResultado(prisma, categoriaId, resultado);
  }
}

/** Categoria sem vagas no surf do Festival: toda inscrição nela entra na lista de espera. */
export const CATEGORIA_LOTADA = { slug: 'exemplo-lista-de-espera', nome: 'Exemplo: lista de espera' } as const;

export async function semearCategoriaLotada(
  prisma: Pick<PrismaClient, 'modalidade' | 'categoria'>,
  env: NodeJS.ProcessEnv = process.env,
): Promise<void> {
  if (env.NODE_ENV === 'production') {
    throw new Error('O seed de exemplo não roda em produção.');
  }
  const surf = await prisma.modalidade.findFirst({
    where: { slug: 'surf', evento: { slug: 'festival-de-verao-2027' } },
    select: { id: true },
  });
  if (!surf) return;
  await prisma.categoria.upsert({
    where: { modalidadeId_slug: { modalidadeId: surf.id, slug: CATEGORIA_LOTADA.slug } },
    create: {
      modalidadeId: surf.id,
      slug: CATEGORIA_LOTADA.slug,
      nome: CATEGORIA_LOTADA.nome,
      descricao: 'Categoria de exemplo, sem vagas: quem se inscreve entra na lista de espera.',
      atletasMin: 1,
      atletasMax: 1,
      limiteVagas: 0,
    },
    update: { limiteVagas: 0 },
  });
}

if (require.main === module) {
  const prisma = new PrismaClient();
  semearExemplo(prisma)
    .then(() => semearConteudoExemplo(prisma))
    .then(() => semearCategoriaLotada(prisma))
    .then(() => console.log(`Exemplo pronto: ${MARINA.email} / ${MARINA.senha}, com o dependente ${THEO.nomeCompleto}, e o conteúdo de exemplo.`))
    .catch((err) => {
      console.error('Erro no seed de exemplo:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
