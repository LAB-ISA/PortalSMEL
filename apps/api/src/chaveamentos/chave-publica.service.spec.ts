import { NotFoundException } from '@nestjs/common';
import { sortear, montarChave } from '@festival-de-verao/shared-types';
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
  return { service: new ChavePublicaService(prisma as never), prisma };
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
    const base = { agenda: null, participantes: participantes(4).map(({ id, nome }) => ({ id, nome })) };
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
});
