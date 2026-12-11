import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

describe('CreateUserDto', () => {
  const baseValida = {
    nomeCompleto: 'Carlos Eduardo',
    cpf: '52998224725',
    email: 'carlos@email.com',
    dataNascimento: '1995-05-14',
    senha: 'SenhaForte123',
    aceiteTermos: true,
  };

  it('aceita payload completo com aceiteTermos igual a true', async () => {
    const dto = plainToInstance(CreateUserDto, baseValida);
    const erros = await validate(dto);
    expect(erros).toHaveLength(0);
  });

  it.each([false, undefined, 'true', 1])(
    'rejeita aceiteTermos inválido (%p)',
    async (aceiteTermos) => {
      const dto = plainToInstance(CreateUserDto, {
        ...baseValida,
        aceiteTermos,
      });
      const erros = await validate(dto);
      const campoTermos = erros.find((e) => e.property === 'aceiteTermos');
      expect(campoTermos).toBeDefined();
    },
  );
});
