import { LgpdController } from './lgpd.controller';

describe('LgpdController', () => {
  it('exclui a conta de quem está logado, com a senha do corpo', async () => {
    const lgpd = { excluirConta: jest.fn().mockResolvedValue({ message: 'ok' }) };
    const controller = new LgpdController(lgpd as never);

    await expect(controller.excluir({ id: 'u1' } as never, { senha: 'segredo123' })).resolves.toEqual({ message: 'ok' });
    expect(lgpd.excluirConta).toHaveBeenCalledWith('u1', 'segredo123');
  });
});
