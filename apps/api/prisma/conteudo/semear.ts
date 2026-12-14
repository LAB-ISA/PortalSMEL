// Upserts do conteúdo que a equipe mantém no código (eventos, modalidades, categorias, projetos e turmas).
//
// Regra "seed não desfaz o que a organização editou": o `create` leva tudo e o `update` só leva o que é do código
// (aparência do evento, ordem, publicado, destaque e ativo). Textos, datas, atletas, vagas, idades, prazos, documentos
// exigidos e a aparência da modalidade (cor, ícone e pictograma) são editados pelo painel e nunca entram no `update`.
//
// Chaves: evento e projeto por `slug`; modalidade por evento + slug; categoria por modalidade + slug; turma por
// projeto + nome. Categoria que só existe no banco (criada pelo painel) não é tocada.
import { GeneroCategoria as GeneroPrisma, Prisma, PrismaClient } from '@prisma/client';
import type {
  CorOnda,
  FaseMataMata,
  GeneroCategoria,
  Grupo,
  IconeConteudo,
  IdPictograma,
  TipoModalidade,
} from '@festival-de-verao/shared-types';

export interface DadosCategoria {
  slug: string;
  nome: string;
  descricao: string | null;
  genero: GeneroCategoria;
  atletasMin: number;
  atletasMax: number;
  limiteVagas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  /** ISO com fuso (ex.: 2027-02-01T00:00:00-03:00). */
  inscricoesInicio?: string;
  inscricoesFim?: string;
}

export interface DadosModalidade {
  slug: string;
  nome: string;
  descricao: string | null;
  local: string;
  dataResumo: string;
  horarioResumo: string;
  /** AAAA-MM-DD. */
  dataProva: string | null;
  contatoNome: string | null;
  contatoWhatsapp: string | null;
  cor: CorOnda;
  icone: IconeConteudo;
  pictograma: IdPictograma | null;
  /** Competição (padrão) ou aulão; só vale na criação: depois quem muda é o painel. */
  tipo?: TipoModalidade;
  /** Slugs de `TipoDocumento`, na ordem em que aparecem. */
  documentos: string[];
  categorias: DadosCategoria[];
}

export interface DadosEvento {
  /** Id fixo (só o Festival 2027 tem, porque a migration também o cria). */
  id?: string;
  slug: string;
  nome: string;
  edicao: string;
  resumo: string;
  periodo: string;
  local: string;
  /** AAAA-MM-DD. */
  dataInicio: string;
  dataFim: string;
  destaque: boolean;
  publicado: boolean;
  identidade: { corPrincipal: string; corTexto: string; logo: string | null } | null;
  modalidades: DadosModalidade[];
}

export interface DadosTurma {
  nome: string;
  diasSemana: string[];
  horario: string;
  local: string;
  faixaEtaria: string;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  vagas: number;
  matriculasAbertas: boolean;
  /** Slugs dos tipos de documento pedidos na matrícula (só na criação da turma, como os da modalidade). */
  documentos?: string[];
}

export interface DadosProjeto {
  slug: string;
  nome: string;
  resumo: string;
  descricao: string;
  publico: string;
  responsavel: string;
  contatoWhatsapp: string;
  icone: IconeConteudo;
  ativo: boolean;
  turmas: DadosTurma[];
}

export interface DadosNoticia {
  slug: string;
  titulo: string;
  /** AAAA-MM-DD. */
  data: string;
  resumo: string;
  paragrafos: string[];
  eventoSlug: string | null;
  publicada: boolean;
}

export interface DadosResultado {
  modalidadeSlug: string;
  categoriaSlug: string;
  publicado: boolean;
  classificacao: { posicao: number; nome: string }[];
  grupos: Grupo[] | null;
  mataMata: FaseMataMata[] | null;
}

type PrismaSemear = Pick<
  PrismaClient,
  'evento' | 'modalidade' | 'categoria' | 'projeto' | 'turma' | 'noticia' | 'resultado'
>;

/** Ids do que foi semeado: modalidade por slug e, dentro dela, categoria por slug. */
export interface EventoSemeado {
  id: string;
  modalidades: Record<string, { id: string; categorias: Record<string, string> }>;
}

/** Dia AAAA-MM-DD como Date para colunas `@db.Date`. */
export function dia(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export async function semearEvento(
  prisma: Pick<PrismaSemear, 'evento' | 'modalidade' | 'categoria'>,
  dados: DadosEvento,
): Promise<EventoSemeado> {
  const aparencia = {
    destaque: dados.destaque,
    publicado: dados.publicado,
    corPrincipal: dados.identidade?.corPrincipal ?? null,
    corTexto: dados.identidade?.corTexto ?? null,
    logo: dados.identidade?.logo ?? null,
  };
  const evento = await prisma.evento.upsert({
    where: { slug: dados.slug },
    create: {
      ...(dados.id ? { id: dados.id } : {}),
      slug: dados.slug,
      nome: dados.nome,
      edicao: dados.edicao,
      resumo: dados.resumo,
      periodo: dados.periodo,
      local: dados.local,
      dataInicio: dia(dados.dataInicio),
      dataFim: dia(dados.dataFim),
      ...aparencia,
    },
    update: aparencia,
  });

  const semeado: EventoSemeado = { id: evento.id, modalidades: {} };
  for (const mod of dados.modalidades) {
    const visual = { cor: mod.cor, icone: mod.icone, pictograma: mod.pictograma };
    const modalidade = await prisma.modalidade.upsert({
      where: { eventoId_slug: { eventoId: evento.id, slug: mod.slug } },
      create: {
        eventoId: evento.id,
        slug: mod.slug,
        nome: mod.nome,
        descricao: mod.descricao,
        local: mod.local,
        dataResumo: mod.dataResumo,
        horarioResumo: mod.horarioResumo,
        dataProva: mod.dataProva ? dia(mod.dataProva) : null,
        contatoNome: mod.contatoNome,
        contatoWhatsapp: mod.contatoWhatsapp,
        tipo: mod.tipo ?? 'competicao',
        ...visual,
        documentos: {
          create: mod.documentos.map((slug, i) => ({ ordem: i + 1, tipo: { connect: { slug } } })),
        },
      },
      // Cor, ícone e pictograma da modalidade são escolhidos no painel: o código só dá o valor inicial.
      update: {},
    });

    const categorias: Record<string, string> = {};
    for (const cat of mod.categorias) {
      const categoria = await prisma.categoria.upsert({
        where: { modalidadeId_slug: { modalidadeId: modalidade.id, slug: cat.slug } },
        create: {
          modalidadeId: modalidade.id,
          slug: cat.slug,
          nome: cat.nome,
          descricao: cat.descricao,
          genero: cat.genero.toUpperCase() as GeneroPrisma,
          atletasMin: cat.atletasMin,
          atletasMax: cat.atletasMax,
          limiteVagas: cat.limiteVagas,
          idadeMinima: cat.idadeMinima,
          idadeMaxima: cat.idadeMaxima,
          inscricoesInicio: cat.inscricoesInicio ? new Date(cat.inscricoesInicio) : null,
          inscricoesFim: cat.inscricoesFim ? new Date(cat.inscricoesFim) : null,
        },
        update: {},
      });
      categorias[cat.slug] = categoria.id;
    }
    semeado.modalidades[mod.slug] = { id: modalidade.id, categorias };
  }
  return semeado;
}

export async function semearProjeto(
  prisma: Pick<PrismaSemear, 'projeto' | 'turma'>,
  dados: DadosProjeto,
): Promise<void> {
  const codigo = { icone: dados.icone, ativo: dados.ativo };
  const projeto = await prisma.projeto.upsert({
    where: { slug: dados.slug },
    create: {
      slug: dados.slug,
      nome: dados.nome,
      resumo: dados.resumo,
      descricao: dados.descricao,
      publico: dados.publico,
      responsavel: dados.responsavel,
      contatoWhatsapp: dados.contatoWhatsapp,
      ...codigo,
    },
    update: codigo,
  });

  for (const [i, turma] of dados.turmas.entries()) {
    const doCodigo = {
      diasSemana: turma.diasSemana,
      horario: turma.horario,
      local: turma.local,
      faixaEtaria: turma.faixaEtaria,
      idadeMinima: turma.idadeMinima,
      idadeMaxima: turma.idadeMaxima,
      ordem: i + 1,
    };
    await prisma.turma.upsert({
      where: { projetoId_nome: { projetoId: projeto.id, nome: turma.nome } },
      create: {
        projetoId: projeto.id,
        nome: turma.nome,
        vagas: turma.vagas,
        matriculasAbertas: turma.matriculasAbertas,
        ...doCodigo,
        documentos: {
          create: (turma.documentos ?? []).map((slug, k) => ({ ordem: k + 1, tipo: { connect: { slug } } })),
        },
      },
      update: doCodigo,
    });
  }
}

/** Notícia é da organização: o seed só cria, nunca atualiza. */
export async function semearNoticia(
  prisma: Pick<PrismaSemear, 'noticia'>,
  dados: DadosNoticia,
): Promise<void> {
  await prisma.noticia.upsert({
    where: { slug: dados.slug },
    create: {
      slug: dados.slug,
      titulo: dados.titulo,
      data: dia(dados.data),
      resumo: dados.resumo,
      corpo: dados.paragrafos.join('\n\n'),
      publicada: dados.publicada,
      ...(dados.eventoSlug ? { evento: { connect: { slug: dados.eventoSlug } } } : {}),
    },
    update: {},
  });
}

const json = (valor: unknown) => valor as Prisma.InputJsonValue;

/** Resultado é da organização: o seed só cria, nunca atualiza. */
export async function semearResultado(
  prisma: Pick<PrismaSemear, 'resultado'>,
  categoriaId: string,
  dados: DadosResultado,
): Promise<void> {
  await prisma.resultado.upsert({
    where: { categoriaId },
    create: {
      categoriaId,
      publicado: dados.publicado,
      classificacao: json(dados.classificacao),
      grupos: dados.grupos ? json(dados.grupos) : Prisma.DbNull,
      mataMata: dados.mataMata ? json(dados.mataMata) : Prisma.DbNull,
    },
    update: {},
  });
}
