// Funções puras do portal: busca, ordenação, destaque, inscrições abertas, agenda e datas.
// Recebem os dados por parâmetro para serem testadas sem depender de dados.ts.
import type { Evento, Modalidade, Noticia, Projeto, SituacaoEvento } from "./tipos";

export const nomesMeses = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** Lê "AAAA-MM-DD" sem usar Date, para a data não mudar com o fuso nem entre servidor e navegador. */
function partesData(iso: string) {
  const [ano, mes, dia] = iso.split("-").map(Number);
  return { ano, mes, dia };
}

export function formatarData(iso: string): string {
  const { ano, mes, dia } = partesData(iso);
  return `${dia} de ${nomesMeses[mes - 1]} de ${ano}`;
}

export function formatarDataCurta(iso: string): string {
  const { mes, dia } = partesData(iso);
  return `${dia}/${mes}`;
}

export function chaveModalidade(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function buscarEvento(eventos: Evento[], slug: string): Evento | undefined {
  return eventos.find((e) => e.slug === slug);
}

export function buscarModalidadeDoEvento(evento: Evento, slug: string): Modalidade | undefined {
  return evento.modalidades.find((m) => m.slug === slug);
}

export function hrefModalidade(m: Modalidade): string {
  return `/eventos/${m.eventoSlug}/${m.slug}`;
}

const ordemSituacao: Record<SituacaoEvento, number> = { aberto: 0, em_breve: 1, encerrado: 2 };

/** Abertos primeiro, depois em breve (do mais próximo), depois encerrados (do mais recente). */
export function ordenarEventos(eventos: Evento[]): Evento[] {
  return [...eventos].sort((a, b) => {
    const porSituacao = ordemSituacao[a.situacao] - ordemSituacao[b.situacao];
    if (porSituacao !== 0) return porSituacao;
    const porData = a.dataInicio.localeCompare(b.dataInicio);
    return a.situacao === "encerrado" ? -porData : porData;
  });
}

export function eventoEmDestaque(eventos: Evento[]): Evento | undefined {
  return eventos.find((e) => e.destaque && e.situacao !== "encerrado") ?? eventos.find((e) => e.situacao === "aberto");
}

export interface ItemInscricaoAberta {
  tipo: "evento" | "projeto";
  slug: string;
  titulo: string;
  subtitulo: string;
  href: string;
  vagasRestantes: number;
}

function restantes(vagas: number, ocupadas: number) {
  return Math.max(0, vagas - ocupadas);
}

export function inscricoesAbertas(eventos: Evento[], projetos: Projeto[]): ItemInscricaoAberta[] {
  const deEventos = eventos
    .filter((e) => e.situacao === "aberto")
    .map<ItemInscricaoAberta>((e) => ({
      tipo: "evento",
      slug: e.slug,
      titulo: e.nome,
      subtitulo: e.periodo,
      href: `/eventos/${e.slug}`,
      vagasRestantes: e.modalidades
        .filter((m) => m.situacao === "aberta")
        .flatMap((m) => m.categorias)
        .reduce((soma, c) => soma + restantes(c.vagas, c.inscritos), 0),
    }));

  const deProjetos = projetos
    .map((p) => ({ p, turmas: p.turmas.filter((t) => t.matriculasAbertas) }))
    .filter(({ turmas }) => turmas.length > 0)
    .map<ItemInscricaoAberta>(({ p, turmas }) => ({
      tipo: "projeto",
      slug: p.slug,
      titulo: p.nome,
      subtitulo: p.publico,
      href: `/projetos/${p.slug}`,
      vagasRestantes: turmas.reduce((soma, t) => soma + restantes(t.vagas, t.inscritos), 0),
    }));

  return [...deEventos, ...deProjetos];
}

export interface FiltroAgenda {
  mes?: number;
  modalidade?: string;
}

function primeiro(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] : valor;
}

/** Converte os parâmetros da URL num filtro válido; o que for inválido é ignorado. */
export function lerFiltroAgenda(
  busca: { mes?: string | string[]; modalidade?: string | string[] },
  chavesValidas: string[],
): FiltroAgenda {
  const filtro: FiltroAgenda = {};
  const mesTexto = primeiro(busca.mes);
  if (mesTexto && /^\d{1,2}$/.test(mesTexto)) {
    const mes = Number(mesTexto);
    if (mes >= 1 && mes <= 12) filtro.mes = mes;
  }
  const modalidade = primeiro(busca.modalidade);
  if (modalidade && chavesValidas.includes(modalidade)) filtro.modalidade = modalidade;
  return filtro;
}

export interface ItemAgenda {
  dataISO: string;
  titulo: string;
  evento: string;
  local: string;
  href: string;
  chave: string;
}

export function agenda(eventos: Evento[], filtro: FiltroAgenda): ItemAgenda[] {
  return eventos
    .flatMap((e) =>
      e.modalidades.map<ItemAgenda>((m) => ({
        dataISO: m.dataISO,
        titulo: m.nome,
        evento: e.nome,
        local: m.local,
        href: hrefModalidade(m),
        chave: chaveModalidade(m.nome),
      })),
    )
    .filter((item) => (filtro.mes ? partesData(item.dataISO).mes === filtro.mes : true))
    .filter((item) => (filtro.modalidade ? item.chave === filtro.modalidade : true))
    .sort((a, b) => a.dataISO.localeCompare(b.dataISO));
}

export function noticiasRecentes(noticias: Noticia[], quantidade: number): Noticia[] {
  return [...noticias].sort((a, b) => b.dataISO.localeCompare(a.dataISO)).slice(0, quantidade);
}

export interface GrupoAgenda {
  /** Sem espaços, para servir de id no HTML (ex.: "mes-2027-01"). */
  id: string;
  titulo: string;
  itens: ItemAgenda[];
}

/** Agrupa a agenda por mês e ano, mantendo a ordem em que os itens chegam. */
export function agruparAgendaPorMes(itens: ItemAgenda[]): GrupoAgenda[] {
  const grupos = new Map<string, GrupoAgenda>();
  for (const item of itens) {
    const [ano, mes] = item.dataISO.split("-");
    const id = `mes-${ano}-${mes}`;
    const grupo = grupos.get(id) ?? { id, titulo: `${nomesMeses[Number(mes) - 1]} de ${ano}`, itens: [] };
    grupo.itens.push(item);
    grupos.set(id, grupo);
  }
  return [...grupos.values()];
}

export const diasDaSemanaCurtos = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

/** Dia da semana de "AAAA-MM-DD" (0 = domingo), pelo método de Sakamoto: sem Date, sem fuso. */
export function diaDaSemana(iso: string): number {
  const { ano, mes, dia } = partesData(iso);
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  const a = mes < 3 ? ano - 1 : ano;
  return (a + Math.floor(a / 4) - Math.floor(a / 100) + Math.floor(a / 400) + t[mes - 1] + dia) % 7;
}

function diasNoMes(ano: number, mes: number) {
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
}

/** Semanas do mês, de domingo a sábado; `null` nos dias que são de outro mês. */
export function gradeDoMes(ano: number, mes: number): (number | null)[][] {
  const inicio = diaDaSemana(`${ano}-${String(mes).padStart(2, "0")}-01`);
  const dias: (number | null)[] = [...Array<null>(inicio).fill(null)];
  for (let d = 1; d <= diasNoMes(ano, mes); d++) dias.push(d);
  while (dias.length % 7 !== 0) dias.push(null);
  const semanas: (number | null)[][] = [];
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
  return semanas;
}

/** Quantas provas cada mês tem (índices 1 a 12), juntando os anos; respeita o filtro de modalidade. */
export function provasPorMes(eventos: Evento[], modalidade?: string): number[] {
  const contagem = Array<number>(13).fill(0);
  for (const item of agenda(eventos, { modalidade })) contagem[partesData(item.dataISO).mes]++;
  return contagem;
}
