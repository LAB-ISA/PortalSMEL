import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import type { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { HistoricoAtletaController } from './historico-atleta.controller';
import { HistoricoAtletaService } from './historico-atleta.service';

describe('HistoricoAtletaController', () => {
  it('exige o login do cidadão', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, HistoricoAtletaController)).toContain(UserJwtGuard);
  });

  it('lista o histórico de quem está no token', async () => {
    const listar = jest.fn().mockResolvedValue([]);
    const controller = new HistoricoAtletaController({ listar } as unknown as HistoricoAtletaService);
    await controller.listar({ id: 'u-1' } as AuthenticatedUser);
    expect(listar).toHaveBeenCalledWith('u-1');
  });
});
