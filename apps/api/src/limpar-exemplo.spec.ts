import { mkdtempSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ALVOS_EXEMPLO, limparExemplo } from '../prisma/limpar-exemplo';

/** Prisma falso: as buscas devolvem o que o teste manda; as exclusões só registram a ordem. */
function prismaFalso(achados: {
  eventos?: { id: string; imagem: string | null }[];
  categorias?: { id: string }[];
  marina?: { id: string } | null;
  inscricoes?: { id: string }[];
  projetos?: { id: string; imagem: string | null }[];
  matriculas?: { id: string }[];
  noticias?: { id: string; imagem: string | null }[];
  documentos?: { caminhoArquivo: string }[];
}) {
  const ordem: string[] = [];
  const apaga = (nome: string) => jest.fn(async () => { ordem.push(nome); return { count: 1 }; });
  const tx = {
    evento: { findMany: jest.fn().mockResolvedValue(achados.eventos ?? []), deleteMany: apaga('evento') },
    categoria: { findMany: jest.fn().mockResolvedValue(achados.categorias ?? []), deleteMany: apaga('categoria') },
    modalidade: { deleteMany: apaga('modalidade') },
    fotoGaleria: { deleteMany: apaga('fotoGaleria') },
    user: { findFirst: jest.fn().mockResolvedValue(achados.marina ?? null), delete: apaga('user') },
    inscricao: { findMany: jest.fn().mockResolvedValue(achados.inscricoes ?? []), deleteMany: apaga('inscricao') },
    projeto: { findMany: jest.fn().mockResolvedValue(achados.projetos ?? []), deleteMany: apaga('projeto') },
    matricula: { findMany: jest.fn().mockResolvedValue(achados.matriculas ?? []), deleteMany: apaga('matricula') },
    noticia: { findMany: jest.fn().mockResolvedValue(achados.noticias ?? []), deleteMany: apaga('noticia') },
    documentoPessoa: { findMany: jest.fn().mockResolvedValue(achados.documentos ?? []) },
  };
  const prisma = { ...tx, $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)) };
  return { prisma, tx, ordem };
}

const tudo = {
  eventos: [{ id: 'ev-corrida', imagem: null }, { id: 'ev-copa', imagem: 'capa-copa.webp' }],
  categorias: [{ id: 'cat-1' }, { id: 'cat-lotada' }],
  marina: { id: 'u-marina' },
  inscricoes: [{ id: 'i-1' }],
  projetos: [{ id: 'p-surf', imagem: null }],
  matriculas: [{ id: 'm-1' }],
  noticias: [{ id: 'n-1', imagem: null }],
  documentos: [{ caminhoArquivo: 'doc-marina.pdf' }],
};

describe('limpar dados de exemplo', () => {
  const env = { PRIVATE_STORAGE_PATH: '', PUBLIC_STORAGE_PATH: '' };

  it('só os alvos do seed de exemplo: os eventos, projetos e notícias de lá e a Marina pelo e-mail e CPF', () => {
    expect(ALVOS_EXEMPLO.eventos).toEqual(['corrida-de-saquarema-2027', 'copa-de-futsal-2026']);
    expect(ALVOS_EXEMPLO.eventos).not.toContain('festival-de-verao-2027');
    expect(ALVOS_EXEMPLO.projetos).toEqual(['escolinha-de-surf', 'volei-de-praia-infantil', 'ginastica-melhor-idade']);
    expect(ALVOS_EXEMPLO.noticias).toHaveLength(4);
    expect(ALVOS_EXEMPLO.pessoa).toEqual({ email: 'marina.costa@email.com', cpf: '52998224725' });
  });

  it('sem --apagar: conta o que sairia e não apaga nada', async () => {
    const { prisma, ordem } = prismaFalso(tudo);
    const resumo = await limparExemplo(prisma as never, { apagar: false, env });
    expect(resumo).toMatchObject({ eventos: 2, categorias: 2, inscricoes: 1, projetos: 1, matriculas: 1, noticias: 1, contas: 1, documentos: 1 });
    expect(ordem).toEqual([]);
  });

  it('a Marina só entra se e-mail e CPF baterem; a categoria lotada só no surf do Festival', async () => {
    const { prisma, tx } = prismaFalso({});
    await limparExemplo(prisma as never, { apagar: false, env });
    expect(tx.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: 'marina.costa@email.com', cpf: '52998224725' } }),
    );
    const ondeCategorias = tx.categoria.findMany.mock.calls[0][0].where;
    expect(ondeCategorias.OR).toContainEqual({
      slug: 'exemplo-lista-de-espera',
      modalidade: { slug: 'surf', evento: { slug: 'festival-de-verao-2027' } },
    });
  });

  it('com --apagar: apaga na ordem que o banco aceita (inscrições e matrículas antes de categorias, eventos e projetos)', async () => {
    const { prisma, ordem } = prismaFalso(tudo);
    await limparExemplo(prisma as never, { apagar: true, env });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(ordem.indexOf('inscricao')).toBeLessThan(ordem.indexOf('categoria'));
    expect(ordem.indexOf('categoria')).toBeLessThan(ordem.indexOf('modalidade'));
    expect(ordem.indexOf('fotoGaleria')).toBeGreaterThan(-1);
    expect(ordem.indexOf('fotoGaleria')).toBeLessThan(ordem.indexOf('modalidade'));
    expect(ordem.indexOf('modalidade')).toBeLessThan(ordem.indexOf('evento'));
    expect(ordem.indexOf('matricula')).toBeLessThan(ordem.indexOf('projeto'));
    expect(ordem.indexOf('inscricao')).toBeLessThan(ordem.indexOf('user'));
    expect(ordem.indexOf('matricula')).toBeLessThan(ordem.indexOf('user'));
    expect(ordem).toContain('noticia');
  });

  it('nada a apagar: não abre transação', async () => {
    const { prisma } = prismaFalso({});
    const resumo = await limparExemplo(prisma as never, { apagar: true, env });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(resumo.contas).toBe(0);
  });

  it('com --apagar: remove os arquivos dos documentos e das capas, sem sair das pastas de armazenamento', async () => {
    const base = mkdtempSync(path.join(tmpdir(), 'limpar-exemplo-'));
    const privado = path.join(base, 'documentos');
    const publico = path.join(base, 'publico');
    mkdirSync(privado);
    mkdirSync(publico);
    writeFileSync(path.join(privado, 'doc-marina.pdf'), 'x');
    writeFileSync(path.join(publico, 'capa-copa.webp'), 'x');
    writeFileSync(path.join(base, 'fora.txt'), 'x');

    const { prisma } = prismaFalso({ ...tudo, documentos: [...tudo.documentos, { caminhoArquivo: '../fora.txt' }] });
    await limparExemplo(prisma as never, { apagar: true, env: { PRIVATE_STORAGE_PATH: privado, PUBLIC_STORAGE_PATH: publico } });

    expect(existsSync(path.join(privado, 'doc-marina.pdf'))).toBe(false);
    expect(existsSync(path.join(publico, 'capa-copa.webp'))).toBe(false);
    expect(existsSync(path.join(base, 'fora.txt'))).toBe(true);
  });
});
