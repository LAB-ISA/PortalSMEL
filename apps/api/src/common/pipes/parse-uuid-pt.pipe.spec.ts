import { BadRequestException } from '@nestjs/common';
import { ParseUuidPtPipe } from './parse-uuid-pt.pipe';

describe('ParseUuidPtPipe', () => {
  const pipe = new ParseUuidPtPipe();

  it('aceita UUID válido e rejeita valor inválido com mensagem em português', async () => {
    const valido = '7f2e7f42-2e6d-4d68-a89c-8a9b7b0b1234';
    await expect(
      pipe.transform(valido, { type: 'param', data: 'id' }),
    ).resolves.toBe(valido);

    await expect(
      pipe.transform('nao-eh-uuid', { type: 'param', data: 'id' }),
    ).rejects.toThrow(new BadRequestException('Identificador inválido.'));
  });
});
