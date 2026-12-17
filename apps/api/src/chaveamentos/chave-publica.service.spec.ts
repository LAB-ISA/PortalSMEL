import { NotFoundException } from '@nestjs/common';
import { sortear, montarChave } from '@festival-de-verao/shared-types';
import { AoVivoCache, VALIDADE_AO_VIVO_MS } from './ao-vivo.cache';
import { ChavePublicaService } from './chave-publica.service';

const gente = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, cabecaDeChave: false }));
const participantes = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, nome: `Atleta ${i + 1}`, inscricaoId: `i${i + 1}`, situacao: 'NO_SORTEIO' }));

const categoria = {
  nome: 'Livre',
  dataHoraInicio: null,
  modalidade: { nome: 'Beach Tennis', local: 'Praia de Itaúna', dataProva: new Date('2027-01-17T00:00:00Z'), evento: { slug: 'festival-de-verao-2027' } },
};

function criar(opcoes: { inscricao?: object | null; chaveamento?: object | null; evento?: object | null; chaves?: object[] }) {
  const prisma = {
    inscricao: { findFirst: jest.fn().mockResolvedValue(opcoes.inscricao === undefined ? null : opcoes.inscricao) },
    chaveamento: {
      findFirst: jest.fn().mockResolvedValue(opcoes.chaveamento ?? null),
      findMany: jest.fn().mockResolvedValue(opcoes.chaves ?? []),
    },
    evento: { findFirst: jest.fn().mockResolvedValue(opcoes.evento === undefined ? null : opcoes.evento) },
  };
  const cache = new AoVivoCache();
  return { service: new ChavePublicaService(prisma as never, cache), prisma, cache };
}

const mataMata = () => sortear(gente(4), { formato: 'MATA_MATA' }, () => 0.3);

describe('ChavePublicaService.minha', () => {
  const confirmada = { id: 'i1', status: 'CONFIRMADA', presencaDia: 'PRESENTE', categoria };

  it('inscrição de outra pessoa ou inexistente é 404', async () => {
    const { service } = criar({ inscricao: null });
    await expect(service.minha('u1', 'i1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('só confere a inscrição da própria pessoa (responsável ou integrante com conta)', async () => {
    const { service, prisma } = criar({ inscricao: confirmada });
    await service.minha('u1', 'i1');
    expect(prisma.inscricao.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'i1', OR: [{ userId: 'u1' }, { integrantes: { some: { userId: 'u1' } } }] } }),
    );
  });

  it('sem check-in: aguardando o check-in', async () => {
    const { service } = criar({ inscricao: { ...confirmada, presencaDia: 'PENDENTE' } });
    const r = await service.minha('u1', 'i1');
    expect(r.situacao).toBe('aguardando_check_in');
    expect(r.partidas).toEqual([]);
  });

  it('com check-in e sem sorteio: aguardando o sorteio, com o dia e o local da prova', async () => {
    const { service } = criar({ inscricao: confirmada, chaveamento: { estrutura: null, placares: {}, agenda: null, sorteadoEm: null, participantes: participantes(2) } });
    const r = await service.minha('u1', 'i1');
    expect(r).toMatchObject({ situacao: 'aguardando_sorteio', dia: '2027-01-17', local: 'Praia de Itaúna', modalidade: 'Beach Tennis', categoria: 'Livre' });
  });

  it('chegou depois do sorteio: lista de espera', async () => {
    const estrutura = mataMata();
    const lista = [...participantes(4), { id: 'p5', nome: 'Atleta 5', inscricaoId: 'i5', situacao: 'ESPERA' }];
    const { service } = criar({
      inscricao: { ...confirmada, id: 'i5' },
      chaveamento: { estrutura, placares: {}, agenda: null, sorteadoEm: new Date(), participantes: lista },
    });
    expect((await service.minha('u1', 'i5')).situacao).toBe('lista_espera');
  });

  it('desistente fica como fora da chave', async () => {
    const lista = participantes(4).map((p) => (p.id === 'p1' ? { ...p, situacao: 'DESISTENTE' } : p));
    const { service } = criar({
      inscricao: { ...confirmada, id: 'i1' },
      chaveamento: { estrutura: mataMata(), placares: {}, agenda: null, sorteadoEm: new Date(), participantes: lista },
    });
    expect((await service.minha('u1', 'i1')).situacao).toBe('desistente');
  });

  it('na chave sorteada: adversário, hora e quadra da partida', async () => {
    const estrutura = mataMata();
    const jogo = montarChave(estrutura, {}, {}).proximas[0];
    const euId = jogo.a.participanteId!;
    const idx = Number(euId.slice(1));
    const { service } = criar({
      inscricao: { ...confirmada, id: `i${idx}` },
      chaveamento: {
        estrutura,
        placares: {},
        agenda: { [jogo.id]: { horario: '9h30', quadra: 'Quadra 2' } },
        sorteadoEm: new Date(),
        participantes: participantes(4),
      },
    });
    const r = await service.minha('u1', `i${idx}`);
    expect(r.situacao).toBe('sorteado');
    expect(r.nome).toBe(`Atleta ${idx}`);
    expect(r.proxima).toMatchObject({ id: jogo.id, horario: '9h30', quadra: 'Quadra 2', adversarioDefinido: true });
  });
});

describe('ChavePublicaService.aoVivo', () => {
  it('evento que não existe ou não está publicado é 404', async () => {
    const { service } = criar({ evento: null });
    await expect(service.aoVivo('x')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lista só categorias com chave sorteada, as em andamento primeiro', async () => {
    const estrutura = mataMata();
    const jogo = montarChave(estrutura, {}, {}).proximas[0];
    const cat = (id: string, nome: string) => ({ id, nome, modalidade: { nome: 'Beach Tennis', slug: 'beach-tennis' } });
    const base = { agenda: null, updatedAt: new Date('2027-01-17T12:00:00Z'), partidas: [], participantes: participantes(4).map(({ id, nome }) => ({ id, nome })) };
    const { service } = criar({
      evento: { id: 'e1' },
      chaves: [
        { ...base, estrutura, placares: {}, categoria: cat('c1', 'A') },
        { ...base, estrutura: null, placares: {}, categoria: cat('c2', 'B') },
        { ...base, estrutura, placares: { [jogo.id]: { a: 2, b: 0, desempate: null, penaltis: null } }, categoria: cat('c3', 'C') },
      ],
    });
    const r = await service.aoVivo('festival-de-verao-2027');
    expect(r.categorias.map((c) => [c.categoriaId, c.situacao])).toEqual([
      ['c3', 'em_andamento'],
      ['c1', 'sorteado'],
    ]);
    expect(r.categorias[0].recentes).toHaveLength(1);
    expect(r.categorias[0].proximas).toHaveLength(1);
  });

  it('últimos resultados pela hora real de finalização; placar antigo sem hora vem depois, sem hora inventada', async () => {
    const estrutura = sortear(gente(8), { formato: 'MATA_MATA' }, () => 0.3);
    const [j1, j2, j3] = montarChave(estrutura, {}, {}).proximas;
    const placar = { a: 2, b: 0, desempate: null, penaltis: null };
    const reg = (partidaId: string, finalizadaEm: string | null) => ({
      partidaId, estado: 'finalizada', placar, versao: 1, finalizadaEm: finalizadaEm ? new Date(finalizadaEm) : null,
      semHorario: !finalizadaEm, atualizadoPor: 'Mesa', updatedAt: new Date('2027-01-17T12:00:00Z'),
    });
    const { service } = criar({
      evento: { id: 'e1' },
      chaves: [{
        estrutura, agenda: null, updatedAt: new Date('2027-01-17T12:30:00Z'),
        placares: { [j1.id]: placar, [j2.id]: placar, [j3.id]: placar },
        partidas: [reg(j1.id, null), reg(j2.id, '2027-01-17T10:00:00Z'), reg(j3.id, '2027-01-17T11:00:00Z')],
        participantes: participantes(8).map(({ id, nome }) => ({ id, nome })),
        categoria: { id: 'c1', nome: 'A', modalidade: { nome: 'Beach Tennis', slug: 'beach-tennis' } },
      }],
    });
    const r = await service.aoVivo('festival-de-verao-2027');
    const recentes = r.categorias[0].recentes;
    expect(recentes.map((p) => p.id)).toEqual([j3.id, j2.id, j1.id]);
    expect(recentes[2].finalizadaEm).toBeNull();
    expect(recentes.every((p) => p.estado === 'finalizada')).toBe(true);
    // Hora marcada não é início: nenhuma partida aparece em andamento sem alguém iniciar a partida.
    expect(r.categorias[0].emAndamento).toEqual([]);
    expect(r.atualizadoEm).toBe('2027-01-17T12:30:00.000Z');
  });
});

describe('Placar ao vivo: cache curto', () => {
  const estrutura = () => sortear(gente(4), { formato: 'MATA_MATA' }, () => 0.3);
  const chave = (placares: object) => ({
    estrutura: estruturaFixa, agenda: null, updatedAt: new Date('2027-01-17T12:00:00Z'), partidas: [], placares,
    participantes: participantes(4).map(({ id, nome }) => ({ id, nome })),
    categoria: { id: 'c1', nome: 'A', modalidade: { nome: 'Beach Tennis', slug: 'beach-tennis' } },
  });
  const estruturaFixa = estrutura();

  it('pedidos seguidos dentro de 5 s leem o banco uma vez só (também os simultâneos)', async () => {
    const { service, prisma } = criar({ evento: { id: 'e1' }, chaves: [chave({})] });
    await Promise.all(Array.from({ length: 50 }, () => service.aoVivo('festival-de-verao-2027')));
    await service.versaoAoVivo('festival-de-verao-2027');
    expect(prisma.chaveamento.findMany).toHaveBeenCalledTimes(1);
  });

  it('passados os 5 s, lê de novo', async () => {
    const { service, prisma, cache } = criar({ evento: { id: 'e1' }, chaves: [chave({})] });
    let agora = 1_000;
    cache.agora = () => agora;
    await service.aoVivo('festival-de-verao-2027');
    agora += VALIDADE_AO_VIVO_MS + 1;
    await service.aoVivo('festival-de-verao-2027');
    expect(prisma.chaveamento.findMany).toHaveBeenCalledTimes(2);
  });

  it('invalidar mostra a mudança na hora, e a versão muda junto', async () => {
    const { service, prisma, cache } = criar({ evento: { id: 'e1' }, chaves: [chave({})] });
    const antes = await service.versaoAoVivo('festival-de-verao-2027');
    const jogo = montarChave(estruturaFixa, {}, {}).proximas[0];
    prisma.chaveamento.findMany.mockResolvedValue([chave({ [jogo.id]: { a: 1, b: 0, desempate: null, penaltis: null } })]);
    expect((await service.versaoAoVivo('festival-de-verao-2027')).versao).toBe(antes.versao); // ainda no cache
    cache.invalidar('festival-de-verao-2027');
    const depois = await service.versaoAoVivo('festival-de-verao-2027');
    expect(depois.versao).not.toBe(antes.versao);
    expect((await service.aoVivo('festival-de-verao-2027')).categorias[0].recentes).toHaveLength(1);
  });

  it('sem mudança, a versão continua a mesma depois de ler de novo', async () => {
    const { service, cache } = criar({ evento: { id: 'e1' }, chaves: [chave({})] });
    const a = await service.versaoAoVivo('festival-de-verao-2027');
    cache.invalidar('festival-de-verao-2027');
    expect((await service.versaoAoVivo('festival-de-verao-2027')).versao).toBe(a.versao);
  });

  it('erro (evento inexistente) não fica guardado', async () => {
    const { service, prisma } = criar({ evento: null });
    await expect(service.aoVivo('x')).rejects.toBeInstanceOf(NotFoundException);
    prisma.evento.findFirst.mockResolvedValue({ id: 'e1' });
    await expect(service.aoVivo('x')).resolves.toMatchObject({ categorias: [] });
  });
});
