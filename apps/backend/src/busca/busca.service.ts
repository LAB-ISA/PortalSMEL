import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  BUSCA_MAXIMO,
  BUSCA_MINIMO,
  type RespostaBusca,
  type ResultadoBusca,
} from '@festival-de-verao/shared-types';
import { PrismaService } from '../prisma/prisma.service';

/** Quantos resultados no máximo por grupo (a página mostra "refine a busca" quando enche). */
export const LIMITE_POR_GRUPO = 8;
const MAX_PALAVRAS = 5;

/** Minúsculas e sem acento, para comparar "natacao" com "Natação". */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Palavras do termo (sem repetição, sem as de uma letra), no máximo MAX_PALAVRAS. */
export function palavrasDaBusca(termo: string): string[] {
  const vistas = new Set<string>();
  const palavras: string[] = [];
  for (const p of termo.split(/\s+/)) {
    const chave = normalizar(p);
    if (p.length < 2 || vistas.has(chave)) continue;
    vistas.add(chave);
    palavras.push(p);
    if (palavras.length === MAX_PALAVRAS) break;
  }
  return palavras;
}

/**
 * Cada palavra precisa aparecer em pelo menos um dos campos (E entre palavras, OU entre campos): "surf itaúna" acha a
 * modalidade Surf com local em Itaúna. O MySQL compara sem diferenciar maiúscula nem acento (collation unicode_ci).
 */
function todasAsPalavras<W>(palavras: string[], campos: string[]): W {
  return {
    AND: palavras.map((p) => ({ OR: campos.map((c) => ({ [c]: { contains: p } })) })),
  } as W;
}

/** Ordena: quem tem mais palavras no título vem antes; empate mantém a ordem do banco. */
export function ordenarPorTitulo(itens: ResultadoBusca[], palavras: string[]): ResultadoBusca[] {
  const chaves = palavras.map(normalizar);
  const nota = (r: ResultadoBusca) => {
    const titulo = normalizar(r.titulo);
    return chaves.filter((p) => titulo.includes(p)).length;
  };
  return itens
    .map((r, i) => ({ r, i, n: nota(r) }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.r);
}

const DATA_BR = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Busca pública do site. Só o que já aparece nas páginas: evento publicado, modalidade ativa, projeto ativo, notícia publicada. */
@Injectable()
export class BuscaService {
  constructor(private readonly prisma: PrismaService) {}

  async buscar(termoBruto: string): Promise<RespostaBusca> {
    const termo = termoBruto.trim().replace(/\s+/g, ' ');
    if (termo.length < BUSCA_MINIMO) {
      throw new BadRequestException(`Digite pelo menos ${BUSCA_MINIMO} letras para buscar.`);
    }
    if (termo.length > BUSCA_MAXIMO) {
      throw new BadRequestException(`A busca pode ter no máximo ${BUSCA_MAXIMO} caracteres.`);
    }
    const palavras = palavrasDaBusca(termo);
    if (!palavras.length) {
      throw new BadRequestException(`Digite pelo menos ${BUSCA_MINIMO} letras para buscar.`);
    }

    const [eventos, modalidades, projetos, noticias] = await Promise.all([
      this.prisma.evento.findMany({
        where: {
          publicado: true,
          ...todasAsPalavras<Prisma.EventoWhereInput>(palavras, ['nome', 'resumo', 'local', 'periodo', 'edicao']),
        },
        orderBy: { dataInicio: 'desc' },
        take: LIMITE_POR_GRUPO,
        select: { slug: true, nome: true, resumo: true },
      }),
      this.prisma.modalidade.findMany({
        where: {
          ativa: true,
          evento: { publicado: true },
          ...todasAsPalavras<Prisma.ModalidadeWhereInput>(palavras, ['nome', 'descricao', 'local']),
        },
        orderBy: [{ evento: { dataInicio: 'desc' } }, { nome: 'asc' }],
        take: LIMITE_POR_GRUPO,
        select: { slug: true, nome: true, local: true, evento: { select: { slug: true, nome: true } } },
      }),
      this.prisma.projeto.findMany({
        where: {
          ativo: true,
          ...todasAsPalavras<Prisma.ProjetoWhereInput>(palavras, ['nome', 'resumo', 'descricao', 'publico']),
        },
        orderBy: { nome: 'asc' },
        take: LIMITE_POR_GRUPO,
        select: { slug: true, nome: true, resumo: true },
      }),
      this.prisma.noticia.findMany({
        where: {
          publicada: true,
          ...todasAsPalavras<Prisma.NoticiaWhereInput>(palavras, ['titulo', 'resumo', 'corpo']),
        },
        orderBy: [{ data: 'desc' }, { id: 'desc' }],
        take: LIMITE_POR_GRUPO,
        select: { slug: true, titulo: true, resumo: true, data: true },
      }),
    ]);

    const grupos = {
      eventos: eventos.map((e): ResultadoBusca => ({
        tipo: 'evento',
        titulo: e.nome,
        resumo: e.resumo,
        caminho: `/eventos/${e.slug}`,
      })),
      modalidades: modalidades.map((m): ResultadoBusca => ({
        tipo: 'modalidade',
        titulo: m.nome,
        resumo: `${m.evento.nome} · ${m.local}`,
        caminho: `/eventos/${m.evento.slug}/${m.slug}`,
      })),
      projetos: projetos.map((p): ResultadoBusca => ({
        tipo: 'projeto',
        titulo: p.nome,
        resumo: p.resumo,
        caminho: `/projetos/${p.slug}`,
      })),
      noticias: noticias.map((n): ResultadoBusca => ({
        tipo: 'noticia',
        titulo: n.titulo,
        resumo: `${DATA_BR.format(n.data)} · ${n.resumo}`,
        caminho: `/noticias/${n.slug}`,
      })),
    };
    const ordenado = {
      eventos: ordenarPorTitulo(grupos.eventos, palavras),
      modalidades: ordenarPorTitulo(grupos.modalidades, palavras),
      projetos: ordenarPorTitulo(grupos.projetos, palavras),
      noticias: ordenarPorTitulo(grupos.noticias, palavras),
    };
    return {
      termo,
      total: eventos.length + modalidades.length + projetos.length + noticias.length,
      ...ordenado,
    };
  }
}
