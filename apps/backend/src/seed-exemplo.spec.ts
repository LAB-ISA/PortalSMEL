import * as bcrypt from 'bcryptjs';
import { semearExemplo } from '../prisma/seed-exemplo';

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
