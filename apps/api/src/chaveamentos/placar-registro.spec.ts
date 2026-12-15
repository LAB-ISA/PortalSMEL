import { ConflictException, NotFoundException } from '@nestjs/common';
import { divergenciasDoPlacar, montarChave, partidasDaChave, sortear, type Placar, type Placares } from '@festival-de-verao/shared-types';
import { AoVivoCache } from './ao-vivo.cache';
import { ChaveamentosService } from './chaveamentos.service';

/**
 * Banco de mentira, só na memória, com o que o ChaveamentosService usa para o placar. A transação roda uma de cada
 * vez (como a trava FOR UPDATE da categoria faz no MySQL).
 */
function bancoFalso(opcoes: { jogadores?: number; placares?: Placares; partidas?: object[] } = {}) {
  const n = opcoes.jogadores ?? 4;
  const participantes = Array.from({ length: n }, (_, i) => ({
    id: `p${i + 1}`, nome: `Atleta ${i + 1}`, inscricaoId: null, cabecaDeChave: false, situacao: 'NO_SORTEIO', substitutoId: null, inscricao: null,
  }));
  const estrutura = sortear(participantes.map((p) => ({ id: p.id, cabecaDeChave: false })), { formato: 'MATA_MATA' }, () => 0.3);
  const ch = {
    id: 'ch1', categoriaId: 'c1', formato: 'MATA_MATA', grupos: null, classificados: null, estrutura,
    placares: (opcoes.placares ?? {}) as Placares, agenda: null, sorteadoEm: new Date('2027-01-17T09:00:00Z'), sorteios: 1,
    createdAt: new Date(), updatedAt: new Date('2027-01-17T09:00:00Z'), participantes,
  };
  const partidas: any[] = [...(opcoes.partidas ?? [])];
  const alteracoes: any[] = [];
  const resultados: any[] = [];
  const acoes: any[] = [];
  let fila = Promise.resolve();
  const linha = () => ({ ...ch, partidas: partidas.map((p) => ({ ...p })) });
  const db: any = {
    categoria: {
      findUnique: jest.fn(async () => ({
        id: 'c1', nome: 'Dupla Mista', dataHoraInicio: null,
        modalidade: { nome: 'Beach Tennis', slug: 'beach-tennis', local: 'Itaúna', dataProva: null, coordenadorId: 'gestor-1', evento: { slug: 'festival' } },
      })),
    },
    chaveamento: {
      upsert: jest.fn(async () => ch),
      findUniqueOrThrow: jest.fn(async () => linha()),
      findUnique: jest.fn(async () => linha()),
      update: jest.fn(async ({ data }: any) => {
        Object.assign(ch, data, { updatedAt: new Date() });
        return ch;
      }),
    },
    inscricao: { findMany: jest.fn(async () => []) },
    partidaPlacar: {
      upsert: jest.fn(async ({ where, create, update }: any) => {
        const i = partidas.findIndex((p) => p.partidaId === where.chaveamentoId_partidaId.partidaId);
        const agora = new Date();
        if (i < 0) partidas.push({ semHorario: false, finalizadaEm: null, ...create, placar: create.placar?.constructor?.name === 'DbNull' ? null : create.placar, updatedAt: agora });
        else Object.assign(partidas[i], update, { placar: update.placar && typeof update.placar === 'object' && 'a' in update.placar ? update.placar : null, updatedAt: agora });
      }),
      deleteMany: jest.fn(async () => {
        partidas.length = 0;
      }),
    },
    placarAlteracao: {
      create: jest.fn(async ({ data }: any) => alteracoes.push({ ...data, id: `h${alteracoes.length + 1}`, createdAt: new Date(Date.now() + alteracoes.length) })),
      findMany: jest.fn(async () => [...alteracoes].reverse()),
      findFirst: jest.fn(async ({ where }: any) =>
        [...alteracoes].reverse().find((a) => a.chaveamentoId === where.chaveamentoId && a.partidaId === where.partidaId) ?? null,
      ),
      update: jest.fn(async ({ where, data }: any) => Object.assign(alteracoes.find((a) => a.id === where.id), data)),
    },
    resultado: { upsert: jest.fn(async (args: any) => resultados.push(args)) },
    acaoAdmin: { create: jest.fn(async ({ data }: any) => acoes.push(data)) },
    $queryRaw: jest.fn(async () => []),
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => {
      const vez = fila.then(() => fn(db));
      fila = vez.then(() => undefined, () => undefined);
      return vez;
    }),
  };
  // Só o que importa aqui: a linha do Histórico de ações do painel.
  const historico = { registrar: jest.fn(async (_admin: unknown, acao: object) => acoes.push(acao)) };
  const cache = new AoVivoCache();
  const invalidar = jest.spyOn(cache, 'invalidar');
  const service = new ChaveamentosService(db, historico as never, cache);
  const jogos = () => montarChave(estrutura, ch.placares, Object.fromEntries(participantes.map((p) => [p.id, p.nome])));
  return { service, db, ch, partidas, alteracoes, resultados, acoes, invalidar, jogos, estrutura };
}

const ana = { id: 'admin-1', nome: 'Ana Mesa', email: 'a@x', role: 'ADMIN' } as never;
const bruno = { id: 'admin-2', nome: 'Bruno Mesa', email: 'b@x', role: 'ADMIN' } as never;
const gestorDeOutra = { id: 'gestor-2', nome: 'Gestor', email: 'g@x', role: 'GESTOR_MODALIDADE' } as never;
const dono = { id: 'gestor-1', nome: 'Gestor Dono', email: 'g1@x', role: 'GESTOR_MODALIDADE' } as never;
const pl = (a: number, b: number, finalizada = true): Placar => ({ a, b, desempate: null, penaltis: null, finalizada });

describe('Placar: registro, versão e histórico', () => {
  it('lançar grava o bloco, o registro (versão 1, finalizada, com hora) e o histórico, tudo igual', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    const r = await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    expect(f.ch.placares[jogo.id]).toEqual(pl(2, 1));
    expect(f.partidas[0]).toMatchObject({ partidaId: jogo.id, estado: 'finalizada', versao: 1, semHorario: false, atualizadoPor: 'Ana Mesa' });
    expect(f.partidas[0].finalizadaEm).toBeInstanceOf(Date);
    expect(f.alteracoes).toEqual([expect.objectContaining({ tipo: 'lancado', antes: expect.anything(), depois: pl(2, 1), versao: 1, adminNome: 'Ana Mesa', partidaRotulo: jogo.rotulo })]);
    expect(r.registros[jogo.id]).toMatchObject({ versao: 1, estado: 'finalizada' });
    expect(divergenciasDoPlacar(f.ch.placares, f.partidas)).toEqual([]);
  });

  it('o vencedor avança na chave e os Resultados recebem o jogo, sem publicar', async () => {
    const f = bancoFalso();
    const [j1, j2] = f.jogos().proximas;
    await f.service.salvarPlacar('c1', j1.id, { a: 3, b: 0 }, ana, 0);
    await f.service.salvarPlacar('c1', j2.id, { a: 0, b: 2 }, ana, 0);
    const final = partidasDaChave(f.jogos()).find((p) => p.rotulo === 'Final')!;
    expect([final.a.participanteId, final.b.participanteId]).toEqual([j1.a.participanteId, j2.b.participanteId]);
    const ultimo = f.resultados.at(-1);
    expect(ultimo.create.publicado).toBe(false);
    expect(ultimo.update).not.toHaveProperty('publicado');
    expect(JSON.stringify(ultimo.update.mataMata)).toContain('"golsMandante":3');
  });

  it('corrigir e apagar ficam no histórico com valor antes e depois; o histórico sobrevive ao placar apagado', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    const hora = f.partidas[0].finalizadaEm;
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 0 }, bruno, 1);
    expect(f.partidas[0].finalizadaEm).toBe(hora); // corrigir não muda quando a partida acabou
    await f.service.salvarPlacar('c1', jogo.id, null, ana, 2);
    expect(f.ch.placares[jogo.id]).toBeUndefined();
    expect(f.partidas[0]).toMatchObject({ estado: 'programada', versao: 3, finalizadaEm: null });
    expect(f.alteracoes.map((a) => [a.tipo, a.adminNome, a.versao])).toEqual([
      ['lancado', 'Ana Mesa', 1],
      ['corrigido', 'Bruno Mesa', 2],
      ['apagado', 'Ana Mesa', 3],
    ]);
    expect(f.alteracoes[1]).toMatchObject({ antes: pl(2, 1), depois: pl(2, 0) });
    expect(f.alteracoes[2]).toMatchObject({ antes: pl(2, 0) });
    expect(f.acoes.map((a) => a.tipo)).toEqual(['placar_lancado', 'placar_corrigido', 'placar_apagado']);
    expect(f.acoes[1].descricao).toContain('2 x 1 → 2 x 0');
    const historico = await f.service.historicoPlacar('c1', ana);
    expect(historico.map((h) => h.tipo)).toEqual(['apagado', 'corrigido', 'lancado']);
    expect(divergenciasDoPlacar(f.ch.placares, f.partidas)).toEqual([]);
  });

  it('dois mesários: quem salva com a versão velha recebe 409 e nada é gravado', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    // Os dois abriram a tela com a partida na versão 0.
    const [primeiro, segundo] = await Promise.allSettled([
      f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0),
      f.service.salvarPlacar('c1', jogo.id, { a: 1, b: 2 }, bruno, 0),
    ]);
    expect(primeiro.status).toBe('fulfilled');
    expect(segundo.status).toBe('rejected');
    const erro = (segundo as PromiseRejectedResult).reason as ConflictException;
    expect(erro).toBeInstanceOf(ConflictException);
    expect(erro.getResponse()).toMatchObject({ conflito: { versao: 1, placar: pl(2, 1), por: 'Ana Mesa' } });
    expect(String((erro.getResponse() as { message: string }).message)).toContain('Ana Mesa mudou este placar');
    expect(f.ch.placares[jogo.id]).toEqual(pl(2, 1));
    expect(f.alteracoes).toHaveLength(1);
  });

  it('apagar com versão velha também é recusado', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    await expect(f.service.salvarPlacar('c1', jogo.id, null, bruno, 0)).rejects.toBeInstanceOf(ConflictException);
    expect(f.ch.placares[jogo.id]).toEqual(pl(2, 1));
  });

  it('pedido sem versão (tela aberta antes da atualização) continua funcionando', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana);
    await f.service.salvarPlacar('c1', jogo.id, { a: 3, b: 1 }, bruno);
    expect(f.partidas[0].versao).toBe(2);
  });

  it('mesmo placar de novo não conta como alteração', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 1);
    expect(f.alteracoes).toHaveLength(1);
    expect(f.partidas[0].versao).toBe(1);
  });

  it('placar antigo (importado, sem hora) corrigido continua sem hora: nada é inventado', async () => {
    const jogoId = 'm0-0';
    const f = bancoFalso({
      placares: { [jogoId]: pl(3, 1) },
      partidas: [{ partidaId: jogoId, estado: 'finalizada', placar: pl(3, 1), versao: 1, finalizadaEm: null, semHorario: true, atualizadoPor: null, updatedAt: new Date() }],
    });
    await f.service.salvarPlacar('c1', jogoId, { a: 3, b: 2 }, ana, 1);
    expect(f.partidas[0]).toMatchObject({ versao: 2, finalizadaEm: null, semHorario: true });
  });

  it('cada gravação apaga o cache do placar ao vivo do evento', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    await f.service.salvarAgenda('c1', f.jogos().proximas[0].id, { horario: '10h', quadra: 'Quadra 1' }, ana);
    expect(f.invalidar).toHaveBeenCalledTimes(2);
    expect(f.invalidar).toHaveBeenCalledWith('festival');
  });

  it('conflito não apaga o cache (nada mudou)', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await expect(f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 5)).rejects.toBeInstanceOf(ConflictException);
    expect(f.invalidar).not.toHaveBeenCalled();
  });

  it('histórico: o gestor da modalidade vê; gestor de outra modalidade recebe 404', async () => {
    const f = bancoFalso();
    await expect(f.service.historicoPlacar('c1', dono)).resolves.toEqual([]);
    await expect(f.service.historicoPlacar('c1', gestorDeOutra)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refazer o sorteio tira o registro das partidas antigas, mas o histórico fica', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    await f.service.salvarPlacar('c1', jogo.id, null, ana, 1);
    await f.service.sortear('c1', { formato: 'MATA_MATA' } as never, ana);
    expect(f.partidas).toHaveLength(0);
    expect(f.alteracoes).toHaveLength(2);
  });
});

describe('Placar parcial (partida em andamento)', () => {
  it('parcial grava estado em andamento, sem hora de finalização, sem avançar nem ir para os Resultados', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    const r = await f.service.salvarPlacar('c1', jogo.id, { a: 12, b: 10, finalizada: false }, ana, 0);
    expect(f.partidas[0]).toMatchObject({ estado: 'em_andamento', versao: 1, finalizadaEm: null, semHorario: false });
    expect(r.registros[jogo.id]).toMatchObject({ estado: 'em_andamento', versao: 1 });
    const partida = partidasDaChave(f.jogos()).find((p) => p.id === jogo.id)!;
    expect(partida.situacao).toBe('em_andamento');
    expect(partida.vencedor).toBeNull();
    expect(JSON.stringify(f.resultados.at(-1).update.mataMata)).not.toContain('"golsMandante":12');
    expect(divergenciasDoPlacar(f.ch.placares, f.partidas)).toEqual([]);
  });

  it('parciais seguidos da mesma pessoa ficam numa linha só; finalizar abre outra e marca a hora', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 1, b: 0, finalizada: false }, ana, 0);
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 0, finalizada: false }, ana, 1);
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1, finalizada: false }, ana, 2);
    expect(f.alteracoes).toHaveLength(1);
    expect(f.alteracoes[0]).toMatchObject({ tipo: 'parcial', antes: expect.anything(), depois: pl(2, 1, false), versao: 3 });
    expect(f.partidas[0].finalizadaEm).toBeNull();
    await f.service.salvarPlacar('c1', jogo.id, { a: 21, b: 18, finalizada: true }, ana, 3);
    expect(f.alteracoes.map((a) => a.tipo)).toEqual(['parcial', 'finalizado']);
    expect(f.alteracoes[1]).toMatchObject({ antes: pl(2, 1, false), depois: pl(21, 18), versao: 4 });
    expect(f.partidas[0]).toMatchObject({ estado: 'finalizada', versao: 4 });
    expect(f.partidas[0].finalizadaEm).toBeInstanceOf(Date);
    // No Histórico de ações: o começo do parcial uma vez e a finalização.
    expect(f.acoes.map((a) => a.tipo)).toEqual(['placar_parcial', 'placar_finalizado']);
    // Cada toque apaga o cache: o público vê o parcial na hora.
    expect(f.invalidar).toHaveBeenCalledTimes(4);
  });

  it('parcial de outra pessoa no meio abre linha nova no histórico', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 1, b: 0, finalizada: false }, ana, 0);
    await f.service.salvarPlacar('c1', jogo.id, { a: 1, b: 1, finalizada: false }, bruno, 1);
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1, finalizada: false }, ana, 2);
    expect(f.alteracoes.map((a) => [a.tipo, a.adminNome])).toEqual([
      ['parcial', 'Ana Mesa'],
      ['parcial', 'Bruno Mesa'],
      ['parcial', 'Ana Mesa'],
    ]);
  });

  it('dois mesários nos botões − e +: o parcial com versão velha recebe 409 e não sobrescreve', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 5, b: 3, finalizada: false }, ana, 0);
    await expect(f.service.salvarPlacar('c1', jogo.id, { a: 4, b: 4, finalizada: false }, bruno, 0)).rejects.toBeInstanceOf(ConflictException);
    expect(f.ch.placares[jogo.id]).toEqual(pl(5, 3, false));
    expect(f.partidas[0].versao).toBe(1);
  });

  it('reabrir uma partida finalizada conta como correção e tira a hora de finalização', async () => {
    const f = bancoFalso();
    const jogo = f.jogos().proximas[0];
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1 }, ana, 0);
    await f.service.salvarPlacar('c1', jogo.id, { a: 2, b: 1, finalizada: false }, ana, 1);
    expect(f.alteracoes.map((a) => a.tipo)).toEqual(['lancado', 'corrigido']);
    expect(f.partidas[0]).toMatchObject({ estado: 'em_andamento', finalizadaEm: null });
  });
});

describe('divergenciasDoPlacar', () => {
  it('acha placar no bloco sem registro, registro finalizado sem placar e placares diferentes', () => {
    const reg = (partidaId: string, placar: Placar | null, estado = 'finalizada') => ({ partidaId, estado, placar });
    expect(divergenciasDoPlacar({ a: pl(1, 0) }, [reg('a', pl(1, 0))])).toEqual([]);
    expect(divergenciasDoPlacar({ a: pl(1, 0) }, [])).toEqual(['a']);
    expect(divergenciasDoPlacar({}, [reg('b', pl(1, 0))])).toEqual(['b']);
    expect(divergenciasDoPlacar({ a: pl(1, 0) }, [reg('a', pl(2, 0))])).toEqual(['a']);
    expect(divergenciasDoPlacar({}, [reg('c', null, 'programada')])).toEqual([]);
  });
});
