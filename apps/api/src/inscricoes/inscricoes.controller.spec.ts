import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { ConvitesController } from './convites.controller';
import { InscricoesController } from './inscricoes.controller';

describe('InscricoesController', () => {
  it('todas as rotas exigem o login do cidadão', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, InscricoesController)).toEqual([UserJwtGuard]);
  });

  it('repassa o id da pessoa logada para o serviço', async () => {
    const service = { buscarMinha: jest.fn().mockResolvedValue({}), cancelar: jest.fn().mockResolvedValue({}), sairDaEquipe: jest.fn().mockResolvedValue(undefined) };
    const c = new InscricoesController(service as never);
    await c.buscarMinha({ id: 'u1' } as never, 'insc-1');
    await c.cancelar({ id: 'u1' } as never, 'insc-1', { motivo: 'Lesão' });
    await c.sair({ id: 'u1' } as never, 'insc-1');
    expect(service.buscarMinha).toHaveBeenCalledWith('u1', 'insc-1');
    expect(service.cancelar).toHaveBeenCalledWith('u1', 'insc-1', 'Lesão');
    expect(service.sairDaEquipe).toHaveBeenCalledWith('u1', 'insc-1');
  });
});

describe('ConvitesController', () => {
  it('só a entrada pelo link de quem tem conta exige login', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, ConvitesController)).toBeUndefined();
    expect(Reflect.getMetadata(GUARDS_METADATA, ConvitesController.prototype.entrar)).toEqual([UserJwtGuard]);
    expect(Reflect.getMetadata(GUARDS_METADATA, ConvitesController.prototype.cadastro)).toBeUndefined();
  });

  it('autorização: separa os arquivos pelo tipo e recusa campo estranho', async () => {
    const service = { autorizar: jest.fn().mockResolvedValue({ message: 'ok' }) };
    const c = new ConvitesController(service as never);
    const rg = { fieldname: 'arquivo_identidade', buffer: Buffer.from('x') };
    await c.autorizar('tok', {} as never, [rg as never]);
    expect(service.autorizar).toHaveBeenCalledWith('tok', {}, { identidade: rg });
    await expect(c.autorizar('tok', {} as never, [{ fieldname: 'outro', buffer: Buffer.from('x') } as never])).rejects.toThrow(/inesperado/);
  });

  it('cadastro separa a camiseta dos dados da conta', async () => {
    const service = { cadastrarEEntrar: jest.fn() };
    const c = new ConvitesController(service as never);
    await c.cadastro('tok', { nomeCompleto: 'Rafa', camiseta: 'M' } as never);
    expect(service.cadastrarEEntrar).toHaveBeenCalledWith('tok', { nomeCompleto: 'Rafa' }, 'M');
  });
});
