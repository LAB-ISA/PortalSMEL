import * as bcrypt from 'bcryptjs';
import { semearConteudoExemplo, semearExemplo } from '../prisma/seed-exemplo';

function prismaFalso() {
  return {
    user: { upsert: jest.fn().mockResolvedValue({ id: 'u-marina' }) },
    dependente: { upsert: jest.fn().mockResolvedValue({ id: 'd-theo' }) },
  };
}

describe('seed de exemplo', () => {
  it('recusa rodar em produção', async () => {
    const prisma = prismaFalso();
    await expect(
      semearExemplo(prisma as never, { NODE_ENV: 'production' }),
    ).rejects.toThrow(/produção/);
    expect(prisma.user.upsert).not.toHaveBeenCalled();
  });

  it('cria a Marina confirmada, com senha festival2027, e o dependente Theo', async () => {
    const prisma = prismaFalso();
    await semearExemplo(prisma as never, { NODE_ENV: 'development' });

    const argsUser = prisma.user.upsert.mock.calls[0][0];
    expect(argsUser.where).toEqual({ email: 'marina.costa@email.com' });
    expect(argsUser.create).toMatchObject({
      nomeCompleto: 'Marina Costa',
      cpf: '52998224725',
      telefone: '22998765432',
      cidade: 'Saquarema',
      genero: 'FEMININO',
    });
    expect(argsUser.create.dataNascimento.toISOString().slice(0, 10)).toBe('1996-03-14');
    expect(argsUser.create.emailConfirmadoEm).toBeInstanceOf(Date);
    expect(await bcrypt.compare('festival2027', argsUser.create.passwordHash)).toBe(true);

    const argsDep = prisma.dependente.upsert.mock.calls[0][0];
    expect(argsDep.where).toEqual({
      responsavelId_cpf: { responsavelId: 'u-marina', cpf: '39053344705' },
    });
    expect(argsDep.create).toMatchObject({
      responsavelId: 'u-marina',
      nomeCompleto: 'Theo Costa',
      cpf: '39053344705',
    });
    expect(argsDep.create.dataNascimento.toISOString().slice(0, 10)).toBe('2016-05-20');
  });
});

function prismaConteudoFalso() {
  let n = 0;
  const modelo = () => ({
    upsert: jest.fn(async () => ({ id: `id-${++n}` })),
    create: jest.fn(),
    update: jest.fn(),
    deleteMany: jest.fn(),
  });
  return {
    evento: modelo(),
    modalidade: modelo(),
    categoria: modelo(),
    projeto: modelo(),
    turma: modelo(),
    noticia: modelo(),
    resultado: modelo(),
  };
}

describe('conteúdo de exemplo', () => {
  it('recusa rodar em produção', async () => {
    const prisma = prismaConteudoFalso();
    await expect(
      semearConteudoExemplo(prisma as never, { NODE_ENV: 'production' }),
    ).rejects.toThrow(/produção/);
    expect(prisma.evento.upsert).not.toHaveBeenCalled();
  });

  it('cria os eventos, projetos, notícias e resultados de exemplo, sem imagem e publicados', async () => {
    const prisma = prismaConteudoFalso();
    await semearConteudoExemplo(prisma as never, { NODE_ENV: 'development' });

    const eventos = prisma.evento.upsert.mock.calls.map((c: unknown[]) => (c[0] as { where: unknown }).where);
    expect(eventos).toEqual([{ slug: 'corrida-de-saquarema-2027' }, { slug: 'copa-de-futsal-2026' }]);
    expect(prisma.projeto.upsert).toHaveBeenCalledTimes(3);
    expect(prisma.turma.upsert).toHaveBeenCalledTimes(6);
    expect(prisma.noticia.upsert).toHaveBeenCalledTimes(4);
    expect(prisma.resultado.upsert).toHaveBeenCalledTimes(2);

    const todos = [prisma.evento, prisma.projeto, prisma.noticia].flatMap((m) =>
      m.upsert.mock.calls.map((c: unknown[]) => (c[0] as { create: Record<string, unknown> }).create),
    );
    for (const create of todos) expect(create.imagem).toBeUndefined();
    for (const c of prisma.noticia.upsert.mock.calls as unknown as Array<[{ create: { publicada: boolean } }]>) {
      expect(c[0].create.publicada).toBe(true);
    }
    for (const c of prisma.resultado.upsert.mock.calls as unknown as Array<[{ create: { publicado: boolean } }]>) {
      expect(c[0].create.publicado).toBe(true);
    }
  });

  it('rodar duas vezes não duplica: só usa upsert, com as mesmas chaves', async () => {
    const prisma = prismaConteudoFalso();
    await semearConteudoExemplo(prisma as never, { NODE_ENV: 'development' });
    const chaves = () =>
      Object.values(prisma).flatMap((m) =>
        m.upsert.mock.calls.map((c: unknown[]) => JSON.stringify((c[0] as { where: unknown }).where)),
      );
    const primeira = chaves().filter((c) => !c.includes('id-'));
    await semearConteudoExemplo(prisma as never, { NODE_ENV: 'development' });
    const segunda = chaves().filter((c) => !c.includes('id-'));

    expect(segunda.sort()).toEqual([...primeira, ...primeira].sort());
    for (const m of Object.values(prisma)) {
      expect(m.create).not.toHaveBeenCalled();
      expect(m.update).not.toHaveBeenCalled();
      expect(m.deleteMany).not.toHaveBeenCalled();
    }
  });
});
