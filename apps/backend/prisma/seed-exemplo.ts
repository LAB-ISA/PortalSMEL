// Dados de exemplo para desenvolvimento e testes de tela: a cidadã Marina Costa (conta confirmada) e o dependente
// Theo Costa. Não roda em produção. Uso: pnpm --filter festival-verao-back db:seed:exemplo (depois do db:seed).
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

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

if (require.main === module) {
  const prisma = new PrismaClient();
  semearExemplo(prisma)
    .then(() => console.log(`Exemplo pronto: ${MARINA.email} / ${MARINA.senha}, com o dependente ${THEO.nomeCompleto}.`))
    .catch((err) => {
      console.error('Erro no seed de exemplo:', err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
