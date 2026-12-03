import type { CorOnda, Formato, StatusDocumento, StatusInscricao } from "./tipos";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type VarianteBotao = "principal" | "chamada" | "secundario" | "fantasma" | "perigo" | "sucesso";

export function botao(variante: VarianteBotao = "principal", tamanho: "md" | "lg" | "sm" = "md") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-transform active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 select-none";
  const tamanhos = {
    sm: "min-h-10 px-4 text-sm",
    md: "min-h-12 px-5 text-[0.95rem]",
    lg: "min-h-14 px-7 text-lg titulo",
  };
  const variantes: Record<VarianteBotao, string> = {
    principal: "bg-pink-escuro text-white shadow-solida hover:bg-pink-profundo",
    chamada: "bg-amarelo text-tinta shadow-solida hover:brightness-95",
    secundario: "border-2 border-tinta bg-white text-tinta hover:bg-areia",
    fantasma: "text-tinta hover:bg-areia",
    perigo: "border-2 border-pink-escuro bg-white text-pink-profundo hover:bg-pink-claro",
    sucesso: "bg-turquesa-escuro text-white shadow-solida hover:bg-turquesa-profundo",
  };
  return cx(base, tamanhos[tamanho], variantes[variante]);
}

// Faixa de cor das ondas para cards de modalidade (texto sempre em tinta).
export const corOnda: Record<CorOnda, { faixa: string; claro: string; texto: string }> = {
  turquesa: { faixa: "bg-turquesa", claro: "bg-turquesa-claro", texto: "text-turquesa-profundo" },
  amarelo: { faixa: "bg-amarelo", claro: "bg-amarelo-claro", texto: "text-amarelo-profundo" },
  laranja: { faixa: "bg-laranja", claro: "bg-laranja-claro", texto: "text-laranja-profundo" },
  magenta: { faixa: "bg-magenta", claro: "bg-pink-claro", texto: "text-pink-profundo" },
  roxo: { faixa: "bg-roxo", claro: "bg-roxo-claro", texto: "text-roxo" },
  ciano: { faixa: "bg-ciano", claro: "bg-turquesa-claro", texto: "text-turquesa-profundo" },
};

export const textoFaixa: Record<CorOnda, string> = {
  turquesa: "text-tinta",
  amarelo: "text-tinta",
  laranja: "text-tinta",
  magenta: "text-tinta",
  roxo: "text-white",
  ciano: "text-tinta",
};

export const nomeFormato: Record<Formato, string> = {
  individual: "Individual",
  dupla: "Dupla",
  equipe: "Equipe",
};

export const statusInscricao: Record<StatusInscricao, { rotulo: string; classe: string; icone: "check" | "relogio" | "alerta" | "pessoas" | "escudo" | "fila" | "parar" }> = {
  confirmada: { rotulo: "Confirmada", classe: "bg-turquesa-claro text-turquesa-profundo ring-turquesa/40", icone: "check" },
  em_analise: { rotulo: "Em análise", classe: "bg-roxo-claro text-roxo ring-roxo/25", icone: "relogio" },
  pendente_documentos: { rotulo: "Documentos pendentes", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "alerta" },
  aguardando_equipe: { rotulo: "Aguardando equipe", classe: "bg-amarelo-claro text-amarelo-profundo ring-amarelo/60", icone: "pessoas" },
  aguardando_autorizacao: { rotulo: "Aguardando autorização", classe: "bg-laranja-claro text-laranja-profundo ring-laranja/40", icone: "escudo" },
  lista_espera: { rotulo: "Lista de espera", classe: "bg-areia text-tinta-2 ring-borda", icone: "fila" },
  recusada: { rotulo: "Recusada", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "parar" },
  cancelada: { rotulo: "Cancelada", classe: "bg-[#ece9e5] text-tinta-2 ring-borda", icone: "parar" },
};

export const statusDocumento: Record<StatusDocumento, { rotulo: string; classe: string; icone: "check" | "relogio" | "alerta" | "upload" }> = {
  aprovado: { rotulo: "Aprovado", classe: "bg-turquesa-claro text-turquesa-profundo ring-turquesa/40", icone: "check" },
  em_analise: { rotulo: "Em análise", classe: "bg-roxo-claro text-roxo ring-roxo/25", icone: "relogio" },
  recusado: { rotulo: "Recusado", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "alerta" },
  pendente: { rotulo: "Não enviado", classe: "bg-laranja-claro text-laranja-profundo ring-laranja/40", icone: "upload" },
};

// Ordem fixa das séries nos gráficos (validada para daltonismo). Nunca reciclar cores.
export const coresGrafico = ["var(--color-grafico-1)", "var(--color-grafico-2)"] as const;
