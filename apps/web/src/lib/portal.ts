// Funções puras do portal: busca, ordenação, destaque, inscrições abertas, agenda e datas.
// Recebem os dados por parâmetro para serem testadas sem depender de dados.ts.
import type { Categoria, Evento, Formato, Modalidade, Noticia, Projeto, Resultado, SituacaoEvento } from "./tipos";

/** O Festival de Verão tem página e identidade próprias no site. */
export const SLUG_FESTIVAL = "festival-de-verao-2027";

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

/** "AAAA-MM-DD" de um dia que existe no calendário (rejeita vazio, texto e datas como 2026-02-31). */
function dataValida(iso: string | null | undefined): iso is string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const { ano, mes, dia } = partesData(iso);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

/**
 * Frase do prazo das inscrições: "Inscrições abertas até 20 de dezembro de 2026". Sem prazo (nenhuma categoria com
 * data de fim) ou com data inválida, só "Inscrições abertas", sem o "até" solto. A data já vem como o dia de
 * Saquarema (a API converte), então aqui não há conta de fuso.
 */
export function textoPrazoInscricoes(inscricoesAte: string | null | undefined): string {
  return dataValida(inscricoesAte) ? `Inscrições abertas até ${formatarData(inscricoesAte)}` : "Inscrições abertas";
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

/**
 * Eventos do carrossel do topo da home: os de inscrição aberta (o marcado como destaque primeiro, depois pela data).
 * Com menos de dois abertos, entram também os "em breve", do mais próximo, para o topo não ficar parado num só.
 * Encerrados nunca entram. Sem nenhum aberto nem em breve, sobra o destaque de sempre (ou nada).
 */
export function eventosDoCarrossel(eventos: Evento[], maximo = 4): Evento[] {
  const visiveis = eventos.filter((e) => e.publicado !== false);
  const porData = (a: Evento, b: Evento) => a.dataInicio.localeCompare(b.dataInicio);
  const abertos = visiveis.filter((e) => e.situacao === "aberto").sort((a, b) => Number(b.destaque) - Number(a.destaque) || porData(a, b));
  const emBreve = abertos.length < 2 ? visiveis.filter((e) => e.situacao === "em_breve").sort(porData) : [];
  const lista = [...abertos, ...emBreve].slice(0, maximo);
  if (lista.length > 0) return lista;
  const destaque = eventoEmDestaque(visiveis);
  return destaque ? [destaque] : [];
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
  /** Slug do evento: decide o tema do dia no calendário (lib/temaEvento). */
  eventoSlug: string;
  modalidadeSlug: string;
  local: string;
  href: string;
  chave: string;
  /** Horário da prova como cadastrado (pode vir vazio). */
  horario: string;
  /** Cor do evento no calendário: a da identidade dele, ou o azul da Prefeitura. */
  cor: string;
}

const corPadraoAgenda = "#2f6fb3";

export function agenda(eventos: Evento[], filtro: FiltroAgenda): ItemAgenda[] {
  return eventos
    .flatMap((e) =>
      e.modalidades.map<ItemAgenda>((m) => ({
        dataISO: m.dataISO,
        titulo: m.nome,
        evento: e.nome,
        eventoSlug: e.slug,
        modalidadeSlug: m.slug,
        local: m.local,
        href: hrefModalidade(m),
        chave: chaveModalidade(m.nome),
        horario: m.horario,
        cor: e.identidade?.corPrincipal ?? corPadraoAgenda,
      })),
    )
    .filter((item) => (filtro.mes ? partesData(item.dataISO).mes === filtro.mes : true))
    .filter((item) => (filtro.modalidade ? item.chave === filtro.modalidade : true))
    .sort((a, b) => a.dataISO.localeCompare(b.dataISO));
}

export function noticiasRecentes(noticias: Noticia[], quantidade: number): Noticia[] {
  return [...noticias].sort((a, b) => b.dataISO.localeCompare(a.dataISO)).slice(0, quantidade);
}

export const diasDaSemanaCurtos = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

/** Dia da semana de "AAAA-MM-DD" (0 = domingo), pelo método de Sakamoto: sem Date, sem fuso. */
export function diaDaSemana(iso: string): number {
  const { ano, mes, dia } = partesData(iso);
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
  const a = mes < 3 ? ano - 1 : ano;
  return (a + Math.floor(a / 4) - Math.floor(a / 100) + Math.floor(a / 400) + t[mes - 1] + dia) % 7;
}

export interface MesAno {
  ano: number;
  mes: number;
}

export interface DiaGrade {
  iso: string;
  dia: number;
  /** Falso nos dias dos meses vizinhos que completam a primeira e a última semana. */
  doMes: boolean;
}

const isoDe = (ano: number, mes: number, dia: number) => `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;

function diasNoMes(ano: number, mes: number) {
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  return [31, bissexto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1];
}

/** Lê o mês da URL no formato AAAA-MM; qualquer outra coisa é ignorada. */
export function lerMes(valor: string | string[] | undefined): MesAno | undefined {
  const texto = primeiro(valor);
  const achado = texto?.match(/^(\d{4})-(\d{2})$/);
  if (!achado) return undefined;
  const mes = Number(achado[2]);
  return mes >= 1 && mes <= 12 ? { ano: Number(achado[1]), mes } : undefined;
}

export function deslocarMes({ ano, mes }: MesAno, delta: number): MesAno {
  const total = ano * 12 + (mes - 1) + delta;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}

export const textoMes = ({ ano, mes }: MesAno) => `${ano}-${String(mes).padStart(2, "0")}`;

/** Semanas do mês (domingo a sábado), completadas com os dias dos meses vizinhos, como no Google Agenda. */
export function semanasDoMes(ano: number, mes: number): DiaGrade[][] {
  const inicio = diaDaSemana(isoDe(ano, mes, 1));
  const anterior = deslocarMes({ ano, mes }, -1);
  const seguinte = deslocarMes({ ano, mes }, 1);
  const diasAnterior = diasNoMes(anterior.ano, anterior.mes);

  const dias: DiaGrade[] = [];
  for (let i = inicio - 1; i >= 0; i--) {
    const dia = diasAnterior - i;
    dias.push({ iso: isoDe(anterior.ano, anterior.mes, dia), dia, doMes: false });
  }
  for (let dia = 1; dia <= diasNoMes(ano, mes); dia++) dias.push({ iso: isoDe(ano, mes, dia), dia, doMes: true });
  for (let dia = 1; dias.length % 7 !== 0; dia++) dias.push({ iso: isoDe(seguinte.ano, seguinte.mes, dia), dia, doMes: false });

  const semanas: DiaGrade[][] = [];
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
  return semanas;
}

/** Mês em que o calendário abre: o da próxima prova a partir de hoje; sem próximas, o mês de hoje. */
export function mesInicial(itens: ItemAgenda[], hojeISO: string): MesAno {
  const proxima = itens.find((i) => i.dataISO >= hojeISO);
  const { ano, mes } = partesData(proxima?.dataISO ?? hojeISO);
  return { ano, mes };
}

/** Agrupa itens (ex.: inscrições) pelo evento, na ordem de `ordenarEventos`; itens de evento desconhecido ficam de fora. */
export function agruparPorEvento<T>(itens: T[], eventoDe: (item: T) => string | undefined, eventos: Evento[]): { evento: Evento; itens: T[] }[] {
  return ordenarEventos(eventos)
    .map((evento) => ({ evento, itens: itens.filter((i) => eventoDe(i) === evento.slug) }))
    .filter((g) => g.itens.length > 0);
}

/** Texto comparável para busca: sem acento, minúsculo e sem espaços nas pontas. */
export function normalizarBusca(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/** Notícias cujo título ou resumo contém o termo (sem diferenciar acento nem maiúscula). */
export function buscarNoticias(noticias: Noticia[], termo: string): Noticia[] {
  const t = normalizarBusca(termo);
  if (!t) return noticias;
  return noticias.filter((n) => normalizarBusca(`${n.titulo} ${n.resumo}`).includes(t));
}

/** Locais onde há turmas, sem repetir e em ordem alfabética (para o filtro de projetos). */
export function locaisDosProjetos(projetos: Projeto[]): string[] {
  return [...new Set(projetos.flatMap((p) => p.turmas.map((t) => t.local)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export interface FiltroProjetos {
  termo?: string;
  local?: string;
  soAbertas?: boolean;
}

/** Projetos que batem com o texto (nome, público ou resumo), o local de alguma turma e, se pedido, matrícula aberta. */
export function filtrarProjetos(projetos: Projeto[], { termo = "", local, soAbertas = false }: FiltroProjetos): Projeto[] {
  const t = normalizarBusca(termo);
  return projetos.filter(
    (p) =>
      (!t || normalizarBusca(`${p.nome} ${p.publico} ${p.resumo}`).includes(t)) &&
      (!local || p.turmas.some((tu) => tu.local === local)) &&
      (!soAbertas || p.turmas.some((tu) => tu.matriculasAbertas)),
  );
}

type Colocado = Resultado["classificacao"][number];

/** Separa os três primeiros colocados (o pódio) dos demais, em ordem de posição. */
export function separarPodio(classificacao: Colocado[]): { podio: Colocado[]; demais: Colocado[] } {
  const ordenada = [...classificacao].sort((a, b) => a.posicao - b.posicao);
  return { podio: ordenada.slice(0, 3), demais: ordenada.slice(3) };
}

/** Texto curto para compartilhar o resultado de um evento: o campeão de cada categoria. */
export function textoCompartilharResultado(evento: Pick<Evento, "nome" | "edicao">, resultados: Resultado[]): string {
  const campeoes = resultados
    .map((r) => {
      const campeao = separarPodio(r.classificacao).podio[0];
      return campeao ? `${r.categoria}, campeão ${campeao.nome}` : undefined;
    })
    .filter(Boolean)
    .join("; ");
  return `Resultados da ${evento.nome} ${evento.edicao}: ${campeoes}.`;
}

/** Link de compartilhar no WhatsApp. O endereço é fixo (wa.me); só o texto, codificado, vem dos dados. */
export function linkWhatsapp(texto: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${texto} ${url}`)}`;
}

/** Notícias ligadas a um evento, das mais recentes para as mais antigas. */
export function noticiasDoEvento(noticias: Noticia[], eventoSlug: string): Noticia[] {
  return noticias.filter((n) => n.eventoSlug === eventoSlug).sort((a, b) => b.dataISO.localeCompare(a.dataISO));
}

/** Vagas que ainda sobram na categoria (nunca negativo). */
export function vagasRestantes(c: Categoria) {
  return Math.max(0, c.vagas - c.inscritos);
}

/** Somas das categorias da modalidade, para os cartões e a página dela. */
export function totaisModalidade(m: Modalidade) {
  const vagas = m.categorias.reduce((s, c) => s + c.vagas, 0);
  const inscritos = m.categorias.reduce((s, c) => s + c.inscritos, 0);
  const espera = m.categorias.reduce((s, c) => s + c.listaEspera, 0);
  return { vagas, inscritos, espera, restantes: Math.max(0, vagas - inscritos) };
}

/** "vaga", "dupla" ou "equipe", no singular ou no plural, conforme o formato da modalidade. */
export function unidadeVaga(m: Modalidade, n: number) {
  if (m.formato === "dupla") return n === 1 ? "dupla" : "duplas";
  if (m.formato === "equipe") return n === 1 ? "equipe" : "equipes";
  return n === 1 ? "vaga" : "vagas";
}

/** Idade da categoria para mostrar: "Idade livre" ou a faixa seguida de "anos" ("18+ anos", "7 a 12 anos"). */
export function textoIdade(faixaEtaria: string): string {
  return faixaEtaria === "livre" ? "Idade livre" : `${faixaEtaria} anos`;
}

const ORDEM_FORMATOS: Formato[] = ["individual", "dupla", "equipe"];
const NOME_FORMATO: Record<Formato, string> = { individual: "individual", dupla: "dupla", equipe: "equipe" };

/** Formato da modalidade pelas categorias (mesma regra da API: 1 atleta, 2 ou mais). Se misturam: "Individual e dupla". */
export function rotuloFormato(m: Pick<Modalidade, "formato" | "categorias">): string {
  const presentes = new Set(m.categorias.map((c) => (c.atletasMax <= 1 ? "individual" : c.atletasMax === 2 ? "dupla" : "equipe")));
  const nomes = ORDEM_FORMATOS.filter((f) => presentes.has(f)).map((f) => NOME_FORMATO[f]);
  if (nomes.length === 0) nomes.push(NOME_FORMATO[m.formato]);
  const texto = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Título do mês no calendário: "Janeiro de 2027". */
export function tituloMes({ ano, mes }: MesAno): string {
  const nome = nomesMeses[mes - 1];
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} de ${ano}`;
}

/** Primeira hora do horário cadastrado ("Início às 08:00h" → "08:00"); vazio quando o texto não tem hora. */
export function horaInicio(horario: string): string {
  const achou = /(\d{1,2})\s*(?::|h)\s*(\d{2})?/i.exec(horario);
  if (!achou) return "";
  const hora = Number(achou[1]);
  if (hora > 23) return "";
  return `${String(hora).padStart(2, "0")}:${achou[2] ?? "00"}`;
}

/** Filtros da lista de modalidades do Festival: todas, um formato (só competições) ou os aulões. */
export type FiltroModalidade = "todas" | Formato | "aulao";

/**
 * Lista do Festival filtrada. Individual, dupla e equipe mostram só as competições (o aulão, sem categoria, contaria
 * como individual); "aulao" mostra só os aulões. A busca olha nome e local; "só com vagas" pede categoria com vaga.
 */
export function filtrarModalidades(
  modalidades: Modalidade[],
  { filtro, busca, soComVagas }: { filtro: FiltroModalidade; busca: string; soComVagas: boolean },
): Modalidade[] {
  const termo = busca.trim().toLowerCase();
  return modalidades.filter((m) => {
    if (filtro === "aulao" && m.tipo !== "aulao") return false;
    if (filtro !== "todas" && filtro !== "aulao" && (m.tipo === "aulao" || m.formato !== filtro)) return false;
    if (termo && !m.nome.toLowerCase().includes(termo) && !m.local.toLowerCase().includes(termo)) return false;
    if (soComVagas && !m.categorias.some((c) => c.inscritos < c.vagas)) return false;
    return true;
  });
}

/** O botão "Aulões" só aparece quando o evento tem algum. */
export function temAuloes(modalidades: Modalidade[]): boolean {
  return modalidades.some((m) => m.tipo === "aulao");
}
