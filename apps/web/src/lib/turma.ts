/**
 * Leitura do formulário de turma do painel. Pura (recebe FormData, devolve os dados para a API ou os erros por campo),
 * para ser testada sem a tela. A API confere tudo de novo; aqui é para a pessoa ver o erro antes de enviar.
 */

export const DIAS_SEMANA = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"] as const;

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
  documentos: string[];
}

export type LeituraTurma = { dados: DadosTurma; valores: Record<string, string> } | { erros: Record<string, string>; valores: Record<string, string> };

const CAMPOS_TEXTO = ["nome", "horario", "local", "faixaEtaria"] as const;

function idade(v: string): number | null | typeof NaN {
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 120 ? n : NaN;
}

export function lerTurma(form: FormData): LeituraTurma {
  const t = (c: string) => String(form.get(c) ?? "").trim();
  const valores: Record<string, string> = {};
  for (const c of [...CAMPOS_TEXTO, "idadeMinima", "idadeMaxima", "vagas"]) valores[c] = t(c);
  const diasSemana = form.getAll("diasSemana").map(String).filter((d) => (DIAS_SEMANA as readonly string[]).includes(d));
  const documentos = [...new Set(form.getAll("documentos").map(String).filter(Boolean))];
  valores.diasSemana = diasSemana.join(",");
  valores.documentos = documentos.join(",");
  valores.matriculasAbertas = form.get("matriculasAbertas") ? "1" : "";

  const erros: Record<string, string> = {};
  if (valores.nome.length < 2) erros.nome = "Informe o nome da turma.";
  if (!diasSemana.length) erros.diasSemana = "Escolha pelo menos um dia da semana.";
  if (valores.horario.length < 2) erros.horario = "Informe o horário.";
  if (valores.local.length < 2) erros.local = "Informe o local.";
  if (valores.faixaEtaria.length < 2) erros.faixaEtaria = "Informe a faixa etária (ex.: 8 a 12 anos).";
  const idadeMinima = idade(valores.idadeMinima);
  const idadeMaxima = idade(valores.idadeMaxima);
  if (Number.isNaN(idadeMinima)) erros.idadeMinima = "Idade mínima inválida.";
  if (Number.isNaN(idadeMaxima)) erros.idadeMaxima = "Idade máxima inválida.";
  if (idadeMinima != null && idadeMaxima != null && !Number.isNaN(idadeMinima) && !Number.isNaN(idadeMaxima) && idadeMinima > idadeMaxima) {
    erros.idadeMaxima = "A idade máxima não pode ser menor que a mínima.";
  }
  const vagas = Number(valores.vagas);
  if (!Number.isInteger(vagas) || vagas < 1 || vagas > 1000) erros.vagas = "Informe as vagas (de 1 a 1000).";

  if (Object.keys(erros).length) return { erros, valores };
  return {
    valores,
    dados: {
      nome: valores.nome,
      diasSemana,
      horario: valores.horario,
      local: valores.local,
      faixaEtaria: valores.faixaEtaria,
      idadeMinima: idadeMinima as number | null,
      idadeMaxima: idadeMaxima as number | null,
      vagas,
      matriculasAbertas: Boolean(valores.matriculasAbertas),
      documentos,
    },
  };
}
