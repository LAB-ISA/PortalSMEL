import { firstValueFrom, take, toArray } from 'rxjs';
import { sortear } from '@festival-de-verao/shared-types';
import { AoVivoCache } from './ao-vivo.cache';
import { AoVivoController } from './chave-publica.controller';
import { ChavePublicaService } from './chave-publica.service';

describe('Aviso em tempo real do placar ao vivo', () => {
  it('manda a versão ao ligar e de novo quando o placar do evento muda', async () => {
    const participantes = [1, 2, 3, 4].map((i) => ({ id: `p${i}`, nome: `Atleta ${i}` }));
    const estrutura = sortear(participantes.map((p) => ({ id: p.id, cabecaDeChave: false })), { formato: 'MATA_MATA' }, () => 0.3);
    const chave = {
      estrutura, placares: {} as object, agenda: null, updatedAt: new Date('2027-01-17T09:00:00Z'), participantes, partidas: [],
      categoria: { id: 'c1', nome: 'Livre', modalidade: { nome: 'Surf', slug: 'surf' } },
    };
    const prisma = { evento: { findFirst: jest.fn().mockResolvedValue({ id: 'e1' }) }, chaveamento: { findMany: jest.fn(async () => [chave]) } };
    const cache = new AoVivoCache();
    const service = new ChavePublicaService(prisma as never, cache);

    const recebidas = firstValueFrom(service.avisos('festival').pipe(take(2), toArray()));
    await new Promise((ok) => setTimeout(ok, 50));
    cache.invalidar('outro-evento');
    chave.updatedAt = new Date('2027-01-17T09:05:00Z');
    cache.invalidar('festival');
    const [primeira, segunda] = await recebidas;

    expect(primeira.data).toHaveProperty('versao');
    expect(segunda.data).toHaveProperty('versao');
    expect(segunda.data).not.toEqual(primeira.data);
    expect(prisma.chaveamento.findMany).toHaveBeenCalledTimes(2);
  });

  it('o placar público não tem nenhum dos dois limites por IP', () => {
    for (const nome of ['default', 'ip']) {
      expect(Reflect.getMetadata(`THROTTLER:SKIP${nome}`, AoVivoController)).toBe(true);
    }
  });
});
