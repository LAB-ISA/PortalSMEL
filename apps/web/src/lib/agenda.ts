import { horaInicio } from "./portal";

/** "Adicionar ao calendário" de uma prova: arquivo .ics (Apple, Outlook, Android) e link do Google Agenda. */

export interface ProvaAgenda {
  /** Identificador estável (o id da modalidade), para o calendário reconhecer o mesmo evento. */
  id: string;
  titulo: string;
  /** AAAA-MM-DD. */
  dataISO: string;
  /** Como cadastrado ("08:30h às 16h"); sem hora reconhecível, vira evento de dia inteiro. */
  horario: string;
  local: string;
  descricao: string;
  url: string;
}

/** Saquarema está em UTC−3 o ano todo (sem horário de verão desde 2019). */
const DESLOCAMENTO_HORAS = 3;
const DURACAO_HORAS = 4;

const doisDigitos = (n: number) => String(n).padStart(2, "0");
const carimbo = (d: Date) =>
  `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}T${doisDigitos(d.getUTCHours())}${doisDigitos(d.getUTCMinutes())}${doisDigitos(d.getUTCSeconds())}Z`;
const soData = (d: Date) => `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}`;

function datas(p: ProvaAgenda): { diaInteiro: boolean; inicio: string; fim: string } {
  const [ano, mes, dia] = p.dataISO.split("-").map(Number);
  const hora = horaInicio(p.horario);
  if (!hora) {
    const inicio = new Date(Date.UTC(ano, mes - 1, dia));
    const fim = new Date(Date.UTC(ano, mes - 1, dia + 1));
    return { diaInteiro: true, inicio: soData(inicio), fim: soData(fim) };
  }
  const [h, min] = hora.split(":").map(Number);
  const inicio = new Date(Date.UTC(ano, mes - 1, dia, h + DESLOCAMENTO_HORAS, min));
  const fim = new Date(inicio.getTime() + DURACAO_HORAS * 3_600_000);
  return { diaInteiro: false, inicio: carimbo(inicio), fim: carimbo(fim) };
}

const localCompleto = (p: ProvaAgenda) => `${p.local}, Saquarema - RJ`;
const descricaoCompleta = (p: ProvaAgenda) => `${p.descricao}\n\n${p.url}`;

/** Texto escapado como pede o formato iCalendar (barra, ponto e vírgula, vírgula e quebra de linha). */
const escapar = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Dobra a linha em pedaços de até 75 bytes (UTF-8), sem partir letra acentuada; a continuação começa com espaço. */
export function dobrarLinha(linha: string): string {
  const codificador = new TextEncoder();
  const partes: string[] = [];
  let atual = "";
  let bytes = 0;
  for (const letra of linha) {
    const tamanho = codificador.encode(letra).length;
    const limite = partes.length === 0 ? 75 : 74; // a continuação já gasta 1 byte com o espaço
    if (bytes + tamanho > limite) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += letra;
    bytes += tamanho;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

function vevent(p: ProvaAgenda, agora: Date): string[] {
  const d = datas(p);
  return [
    "BEGIN:VEVENT",
    `UID:${p.id}@esporte.saquarema.rj.gov.br`,
    `DTSTAMP:${carimbo(agora)}`,
    d.diaInteiro ? `DTSTART;VALUE=DATE:${d.inicio}` : `DTSTART:${d.inicio}`,
    d.diaInteiro ? `DTEND;VALUE=DATE:${d.fim}` : `DTEND:${d.fim}`,
    `SUMMARY:${escapar(p.titulo)}`,
    `LOCATION:${escapar(localCompleto(p))}`,
    `DESCRIPTION:${escapar(descricaoCompleta(p))}`,
    `URL:${p.url}`,
    "END:VEVENT",
  ];
}

/** Um arquivo .ics com várias provas (um VEVENT por prova), como o evento inteiro no Calendário. */
export function gerarIcsVarias(provas: ProvaAgenda[], agora = new Date()): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Prefeitura de Saquarema//Esporte e Lazer//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...provas.flatMap((p) => vevent(p, agora)),
    "END:VCALENDAR",
  ]
    .map(dobrarLinha)
    .join("\r\n")
    .concat("\r\n");
}

export function gerarIcs(p: ProvaAgenda, agora = new Date()): string {
  return gerarIcsVarias([p], agora);
}

export function linkGoogleAgenda(p: ProvaAgenda): string {
  const d = datas(p);
  const busca = new URLSearchParams({
    action: "TEMPLATE",
    text: p.titulo,
    dates: `${d.inicio}/${d.fim}`,
    location: localCompleto(p),
    details: descricaoCompleta(p),
    ctz: "America/Sao_Paulo",
  });
  return `https://calendar.google.com/calendar/render?${busca.toString()}`;
}
