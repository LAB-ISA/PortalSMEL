import type { Evento, NomeIcone, Projeto } from "./tipos";

/**
 * Regras da área administrativa separada por evento e projeto.
 * Funções puras: as páginas passam os dados que vêm da API.
 */

export const baseEvento = (slug: string) => `/admin/eventos/${slug}`;
export const baseProjeto = (slug: string) => `/admin/projetos/${slug}`;

export interface SecaoAdmin {
  /** Caminho depois da base do evento ("" é a visão geral). */
  caminho: string;
  rotulo: string;
  icone: NomeIcone;
}

/** Seções da área de um evento, na ordem do menu, em quatro grupos. "Prova" junta o que se usa no dia: check-in, chaveamento e placares. */
export const secoesEvento: { titulo: string; itens: SecaoAdmin[] }[] = [
  {
    titulo: "Evento",
    itens: [
      { caminho: "", rotulo: "Visão geral", icone: "casa" },
      { caminho: "/dados", rotulo: "Dados do evento", icone: "editar" },
      { caminho: "/modalidades", rotulo: "Modalidades", icone: "bola" },
      { caminho: "/estrutura", rotulo: "Estrutura e material", icone: "lista" },
    ],
  },
  {
    titulo: "Inscrições",
    itens: [
      { caminho: "/inscricoes", rotulo: "Inscrições", icone: "pessoas" },
      { caminho: "/balcao", rotulo: "Inscrição no balcão", icone: "cracha" },
      { caminho: "/lista-de-espera", rotulo: "Lista de espera", icone: "fila" },
      { caminho: "/avisos", rotulo: "Avisos", icone: "email" },
    ],
  },
  {
    titulo: "Prova",
    itens: [
      { caminho: "/check-in", rotulo: "Check-in", icone: "check" },
      { caminho: "/chaveamento", rotulo: "Chaveamento", icone: "chave" },
      { caminho: "/chaveamento/partidas", rotulo: "Controle de Partidas", icone: "tocar" },
      { caminho: "/resultados", rotulo: "Resultados", icone: "trofeu" },
      { caminho: "/fotos", rotulo: "Fotos", icone: "camera" },
    ],
  },
  {
    titulo: "DADOS",
    itens: [
      { caminho: "/relatorios", rotulo: "Relatórios", icone: "grafico" },
      { caminho: "/prestacao-contas", rotulo: "Prestação de contas", icone: "documento" },
      { caminho: "/satisfacao", rotulo: "Satisfação", icone: "joinha" },
    ],
  },
];

/** Nome da seção para um caminho da área do evento (para o título da aba e a trilha). */
export function rotuloSecao(caminho: string): string | undefined {
  return secoesEvento.flatMap((g) => g.itens).find((s) => s.caminho === caminho)?.rotulo;
}

/** Slug do evento ou projeto aberto a partir do endereço, ou undefined na tela inicial e nas páginas do portal. */
export function areaAtual(pathname: string): { tipo: "evento" | "projeto"; slug: string } | undefined {
  const achado = /^\/admin\/(eventos|projetos)\/([^/]+)/.exec(pathname);
  if (!achado) return undefined;
  return { tipo: achado[1] === "eventos" ? "evento" : "projeto", slug: decodeURIComponent(achado[2]) };
}

/** Item do menu ativo: a visão geral só no endereço exato; as outras seções também nas subpáginas. */
export function itemAtivo(pathname: string, href: string, exato = false): boolean {
  const limpo = pathname.replace(/\/$/, "");
  return exato ? limpo === href : limpo === href || limpo.startsWith(`${href}/`);
}

/** Ids das categorias de um evento, para filtrar inscrições, documentos e fila. */
export function categoriasDoEvento(evento: Pick<Evento, "modalidades">): Set<string> {
  return new Set(evento.modalidades.flatMap((m) => m.categorias.map((c) => c.id)));
}

/** Só os itens (inscrição, documento, pessoa na fila) das categorias deste evento. */
export function doEvento<T extends { categoriaId: string }>(itens: T[], evento: Pick<Evento, "modalidades">): T[] {
  const ids = categoriasDoEvento(evento);
  return itens.filter((i) => ids.has(i.categoriaId));
}

/** "Modalidade · Categoria" de cada categoria do evento, pelo id. */
export function provasDoEvento(evento: Pick<Evento, "modalidades">): Record<string, string> {
  return Object.fromEntries(evento.modalidades.flatMap((m) => m.categorias.map((c) => [c.id, `${m.nome} · ${c.nome}`])));
}

/** Números do cartão do evento: modalidades, categorias, vagas, ocupadas e fila. */
export function resumoEvento(evento: Pick<Evento, "modalidades">) {
  const categorias = evento.modalidades.flatMap((m) => m.categorias);
  const vagas = categorias.reduce((s, c) => s + c.vagas, 0);
  const inscritos = categorias.reduce((s, c) => s + Math.min(c.inscritos, c.vagas), 0);
  return {
    modalidades: evento.modalidades.length,
    categorias: categorias.length,
    vagas,
    inscritos,
    ocupacao: vagas ? Math.round((inscritos / vagas) * 100) : 0,
    espera: categorias.reduce((s, c) => s + c.listaEspera, 0),
  };
}

/** Números do cartão do projeto: turmas, vagas, matrículas e fila. */
export function resumoProjeto(projeto: Pick<Projeto, "turmas">) {
  const vagas = projeto.turmas.reduce((s, t) => s + t.vagas, 0);
  const inscritos = projeto.turmas.reduce((s, t) => s + Math.min(t.inscritos, t.vagas), 0);
  return {
    turmas: projeto.turmas.length,
    abertas: projeto.turmas.filter((t) => t.matriculasAbertas).length,
    vagas,
    inscritos,
    ocupacao: vagas ? Math.round((inscritos / vagas) * 100) : 0,
    espera: projeto.turmas.reduce((s, t) => s + t.listaEspera, 0),
  };
}
