import type { InscricaoResumo } from "@festival-de-verao/shared-types";
import { dataBrParaIso, idadeEm, validarCpf } from "./conta";

/** Inscrição no Festival: o que o assistente junta e as regras que dá para conferir antes de chamar a API. */

export const CAMISETAS = ["PP", "P", "M", "G", "GG", "XG"] as const;
export const PARENTESCOS = ["Mãe", "Pai", "Responsável legal"] as const;
/** Soma dos arquivos da autorização: cabe no limite das Server Actions (11 MB no next.config.ts). */
export const LIMITE_ARQUIVOS_AUTORIZACAO = 10 * 1024 * 1024;

export type AtletaRascunho =
  | { tipo: "dependente"; dependenteId: string; camiseta: string }
  | { tipo: "menor"; nome: string; nascimento: string; cpf: string; responsavelEmail: string; responsavelNome: string; camiseta: string };

export interface RascunhoInscricao {
  compete: boolean;
  camiseta: string;
  emergenciaNome: string;
  emergenciaTelefone: string;
  nomeEquipe: string;
  /** Dependentes e menores; adultos entram depois pelo link de convite. */
  atletas: AtletaRascunho[];
  aceiteRegulamento: boolean;
  aceiteTermo: boolean;
  aceiteImagem: boolean;
}

export function rascunhoVazio(): RascunhoInscricao {
  return {
    compete: true,
    camiseta: "M",
    emergenciaNome: "",
    emergenciaTelefone: "",
    nomeEquipe: "",
    atletas: [],
    aceiteRegulamento: false,
    aceiteTermo: false,
    aceiteImagem: false,
  };
}

interface CategoriaRegras {
  id: string;
  atletasMin: number;
  atletasMax: number;
}

export type IntegranteCorpo =
  | { tipo: "dependente"; dependenteId: string; camiseta?: string }
  | { tipo: "menor"; nome: string; nascimento: string; cpf: string; responsavelEmail: string; responsavelNome?: string; camiseta?: string };

export interface CorpoInscricao {
  categoriaId: string;
  responsavelCompete: boolean;
  nomeEquipe?: string;
  camiseta?: string;
  emergenciaNome?: string;
  emergenciaTelefone?: string;
  aceiteRegulamento: true;
  aceiteTermo: true;
  aceiteImagem: boolean;
  integrantes: IntegranteCorpo[];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function formatoDe(atletasMax: number): "individual" | "dupla" | "equipe" {
  if (atletasMax <= 1) return "individual";
  return atletasMax === 2 ? "dupla" : "equipe";
}

/** Quantos dependentes/menores ainda cabem, além do responsável (quando ele compete). */
export function vagasParaAtletas(c: Pick<CategoriaRegras, "atletasMax">, compete: boolean): number {
  return Math.max(0, c.atletasMax - (compete ? 1 : 0));
}

function opcional(valor: string): string | undefined {
  const t = valor.trim();
  return t ? t : undefined;
}

/** Um dependente ou menor, como a API espera (no POST /inscricoes ou no POST /inscricoes/:id/integrantes). */
export function montarIntegrante(a: AtletaRascunho, hoje = new Date()): { integrante: IntegranteCorpo } | { erro: string } {
  const camiseta = opcional(a.camiseta);
  if (a.tipo === "dependente") {
    if (!a.dependenteId) return { erro: "Escolha o dependente." };
    return { integrante: { tipo: "dependente", dependenteId: a.dependenteId, ...(camiseta ? { camiseta } : {}) } };
  }
  const nome = a.nome.trim();
  if (nome.length < 3) return { erro: "Informe o nome completo do atleta menor de idade." };
  const nascimento = dataBrParaIso(a.nascimento);
  if (!nascimento) return { erro: `${nome}: data de nascimento inválida (use dd/mm/aaaa).` };
  if (idadeEm(nascimento, hoje) >= 18) return { erro: `${nome} é maior de idade: mande o link de convite para entrar com a própria conta.` };
  if (!validarCpf(a.cpf)) return { erro: `${nome}: CPF inválido.` };
  if (!EMAIL.test(a.responsavelEmail.trim())) return { erro: `${nome}: informe um e-mail válido para o responsável.` };
  const responsavelNome = opcional(a.responsavelNome);
  return {
    integrante: {
      tipo: "menor",
      nome,
      nascimento,
      cpf: a.cpf.replace(/\D/g, ""),
      responsavelEmail: a.responsavelEmail.trim(),
      ...(responsavelNome ? { responsavelNome } : {}),
      ...(camiseta ? { camiseta } : {}),
    },
  };
}

/** Valida o rascunho e monta o corpo do POST /inscricoes. A API confere tudo de novo. */
export function montarCorpoInscricao(
  r: RascunhoInscricao,
  categoria: CategoriaRegras,
  hoje = new Date(),
): { corpo: CorpoInscricao } | { erro: string } {
  const formato = formatoDe(categoria.atletasMax);
  const total = (r.compete ? 1 : 0) + r.atletas.length;
  if (formato === "individual" && total === 0) return { erro: "Inclua pelo menos um atleta." };
  if (formato === "individual" && total !== 1) return { erro: "A inscrição individual é de um atleta só." };
  if (total > categoria.atletasMax) return { erro: `Esta categoria aceita no máximo ${categoria.atletasMax} atletas.` };
  if (formato === "equipe" && !r.nomeEquipe.trim()) return { erro: "Dê um nome para a equipe." };

  const dependentes = r.atletas.flatMap((a) => (a.tipo === "dependente" ? [a.dependenteId] : []));
  if (new Set(dependentes).size !== dependentes.length) return { erro: "O mesmo dependente aparece duas vezes." };

  const integrantes: IntegranteCorpo[] = [];
  for (const a of r.atletas) {
    const montado = montarIntegrante(a, hoje);
    if ("erro" in montado) return montado;
    integrantes.push(montado.integrante);
  }

  if (!r.aceiteRegulamento || !r.aceiteTermo) return { erro: "Aceite o regulamento e o termo de responsabilidade." };

  const nomeEquipe = formato === "individual" ? undefined : opcional(r.nomeEquipe);
  const emergenciaNome = opcional(r.emergenciaNome);
  const emergenciaTelefone = opcional(r.emergenciaTelefone);
  return {
    corpo: {
      categoriaId: categoria.id,
      responsavelCompete: r.compete,
      ...(nomeEquipe ? { nomeEquipe } : {}),
      ...(r.compete && r.camiseta ? { camiseta: r.camiseta } : {}),
      ...(emergenciaNome ? { emergenciaNome } : {}),
      ...(emergenciaTelefone ? { emergenciaTelefone } : {}),
      aceiteRegulamento: true,
      aceiteTermo: true,
      aceiteImagem: r.aceiteImagem,
      integrantes,
    },
  };
}

const MAX_ATLETAS_RASCUNHO = 30;

/** Lê o rascunho que o formulário manda em JSON (campo oculto). Campo com tipo errado vira o padrão; lixo vira null. */
export function lerRascunho(json: string): RascunhoInscricao | null {
  let bruto: unknown;
  try {
    bruto = JSON.parse(json);
  } catch {
    return null;
  }
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const o = bruto as Record<string, unknown>;
  const lista = Array.isArray(o.atletas) ? o.atletas : [];
  if (lista.length > MAX_ATLETAS_RASCUNHO) return null;
  const txt = (v: unknown) => (typeof v === "string" ? v : "");
  const sim = (v: unknown) => v === true;
  const base = rascunhoVazio();

  const atletas: AtletaRascunho[] = [];
  for (const item of lista) {
    if (!item || typeof item !== "object") continue;
    const a = item as Record<string, unknown>;
    if (a.tipo === "dependente") atletas.push({ tipo: "dependente", dependenteId: txt(a.dependenteId), camiseta: txt(a.camiseta) });
    else if (a.tipo === "menor")
      atletas.push({
        tipo: "menor",
        nome: txt(a.nome),
        nascimento: txt(a.nascimento),
        cpf: txt(a.cpf),
        responsavelEmail: txt(a.responsavelEmail),
        responsavelNome: txt(a.responsavelNome),
        camiseta: txt(a.camiseta),
      });
  }

  return {
    compete: typeof o.compete === "boolean" ? o.compete : base.compete,
    camiseta: typeof o.camiseta === "string" ? o.camiseta : base.camiseta,
    emergenciaNome: txt(o.emergenciaNome),
    emergenciaTelefone: txt(o.emergenciaTelefone),
    nomeEquipe: txt(o.nomeEquipe),
    atletas,
    aceiteRegulamento: sim(o.aceiteRegulamento),
    aceiteTermo: sim(o.aceiteTermo),
    aceiteImagem: sim(o.aceiteImagem),
  };
}

/** Link que o responsável compartilha com a equipe. */
export function linkConvite(origem: string, token: string): string {
  return `${origem.replace(/\/+$/, "")}/convite?token=${encodeURIComponent(token)}`;
}

const FORMATO_PRAZO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** "14/12 às 23:30", no horário de Brasília. */
export function formatarPrazo(iso: string): string {
  const p = Object.fromEntries(FORMATO_PRAZO.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month} às ${p.hour}:${p.minute}`;
}

/** O que falta na inscrição, em uma linha; urgente = depende de quem está vendo. */
export function proximoPasso(
  i: Pick<InscricaoResumo, "status" | "souResponsavel" | "posicaoEspera" | "filaConfirmarAte">,
): { titulo: string; urgente: boolean } {
  if (i.filaConfirmarAte) return { titulo: `Abriu uma vaga! Confirme até ${formatarPrazo(i.filaConfirmarAte)}`, urgente: i.souResponsavel };
  switch (i.status) {
    case "aguardando_equipe":
      return i.souResponsavel ? { titulo: "Chame o resto da equipe pelo link", urgente: true } : { titulo: "Aguardando o resto da equipe", urgente: false };
    case "aguardando_autorizacao":
      return { titulo: "Falta a autorização do responsável de um menor", urgente: i.souResponsavel };
    case "pendente_documentos":
      return { titulo: "Envie os documentos que faltam", urgente: true };
    case "em_analise":
      return { titulo: "A organização está conferindo os documentos", urgente: false };
    case "confirmada":
      return { titulo: "Tudo certo", urgente: false };
    case "lista_espera":
      return { titulo: i.posicaoEspera ? `Posição ${i.posicaoEspera} na lista de espera` : "Na lista de espera", urgente: false };
    case "recusada":
      return { titulo: "Inscrição recusada", urgente: false };
    case "cancelada":
      return { titulo: "Inscrição cancelada", urgente: false };
  }
}
