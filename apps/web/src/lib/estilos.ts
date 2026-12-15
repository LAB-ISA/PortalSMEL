import type { CorOnda, Formato, StatusDocumento, StatusInscricao } from "./tipos";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

type VarianteBotao = "principal" | "chamada" | "secundario" | "fantasma" | "perigo" | "sucesso" | "festival";

export function botao(variante: VarianteBotao = "principal", tamanho: "md" | "lg" | "sm" = "md") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60 select-none";
  const tamanhos = {
    sm: "min-h-10 px-4 text-sm",
    md: "min-h-12 px-5 text-[0.95rem]",
    lg: "min-h-14 px-7 text-lg font-bold",
  };
  const variantes: Record<VarianteBotao, string> = {
    principal: "bg-marinho text-white hover:bg-azul-escuro",
    chamada: "bg-amarelo text-marinho hover:brightness-95",
    secundario: "border border-marinho/25 bg-white text-marinho hover:border-marinho hover:bg-nevoa",
    fantasma: "text-marinho hover:bg-nevoa",
    perigo: "border border-pink-escuro bg-white text-pink-profundo hover:bg-pink-claro",
    sucesso: "bg-verde-escuro text-white hover:brightness-95",
    // Ação principal no Festival: o formato padrão na cor do Festival (contraste de 5,8:1 com o branco).
    festival: "bg-pink-escuro text-white hover:bg-pink-profundo",
  };
  return cx(base, tamanhos[tamanho], variantes[variante]);
}

/** Botões no visual do Festival de Verão (arredondados, sombra dura, na Gilroy do portal). Só na página do Festival. */
export function botaoFestival(variante: "principal" | "chamada" | "secundario" = "principal", tamanho: "md" | "lg" = "md") {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-transform active:translate-y-0.5 select-none";
  const tamanhos = { md: "min-h-12 px-5 text-[0.95rem]", lg: "min-h-14 px-7 text-lg titulo" };
  const variantes = {
    principal: "bg-pink-escuro text-white shadow-solida hover:bg-pink-profundo",
    chamada: "bg-amarelo text-tinta shadow-solida hover:brightness-95",
    secundario: "border-2 border-tinta bg-white text-tinta hover:bg-areia",
  };
  return cx(base, tamanhos[tamanho], variantes[variante]);
}

// Faixa de cor das ondas para cards de modalidade (texto sempre em tinta).
// `borda`: a cor da modalidade como fio (cartões e listas do portal).
export const corOnda: Record<CorOnda, { faixa: string; claro: string; texto: string; borda: string }> = {
  turquesa: { faixa: "bg-turquesa", claro: "bg-turquesa-claro", texto: "text-turquesa-profundo", borda: "border-turquesa" },
  amarelo: { faixa: "bg-amarelo", claro: "bg-amarelo-claro", texto: "text-amarelo-profundo", borda: "border-amarelo" },
  laranja: { faixa: "bg-laranja", claro: "bg-laranja-claro", texto: "text-laranja-profundo", borda: "border-laranja" },
  magenta: { faixa: "bg-magenta", claro: "bg-pink-claro", texto: "text-pink-profundo", borda: "border-magenta" },
  roxo: { faixa: "bg-roxo", claro: "bg-roxo-claro", texto: "text-roxo", borda: "border-roxo" },
  ciano: { faixa: "bg-ciano", claro: "bg-turquesa-claro", texto: "text-turquesa-profundo", borda: "border-ciano" },
};

export const textoFaixa: Record<CorOnda, string> = {
  turquesa: "text-tinta",
  amarelo: "text-tinta",
  laranja: "text-tinta",
  magenta: "text-black",
  roxo: "text-white",
  ciano: "text-tinta",
};

/** Círculo do ícone da modalidade sobre fundo roxo (faixa e topo do Festival): o roxo sumiria, então essa cor vira preto. */
export function circuloSobreRoxo(cor: CorOnda) {
  return cor === "roxo" ? "bg-tinta text-white" : cx(corOnda[cor].faixa, textoFaixa[cor]);
}

export const nomeFormato: Record<Formato, string> = {
  individual: "Individual",
  dupla: "Dupla",
  equipe: "Equipe",
};

export const statusInscricao: Record<StatusInscricao, { rotulo: string; classe: string; icone: "check" | "relogio" | "alerta" | "pessoas" | "escudo" | "fila" | "parar" }> = {
  confirmada: { rotulo: "Confirmada", classe: "bg-verde-claro text-verde-escuro ring-verde/40", icone: "check" },
  em_analise: { rotulo: "Em análise", classe: "bg-azul-claro text-azul-escuro ring-azul/30", icone: "relogio" },
  pendente_documentos: { rotulo: "Documentos pendentes", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "alerta" },
  aguardando_equipe: { rotulo: "Aguardando equipe", classe: "bg-amarelo-claro text-amarelo-profundo ring-amarelo/60", icone: "pessoas" },
  aguardando_autorizacao: { rotulo: "Aguardando autorização", classe: "bg-laranja-claro text-laranja-profundo ring-laranja/40", icone: "escudo" },
  lista_espera: { rotulo: "Lista de espera", classe: "bg-nevoa text-tinta-2 ring-linha", icone: "fila" },
  recusada: { rotulo: "Recusada", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "parar" },
  cancelada: { rotulo: "Cancelada", classe: "bg-[#ece9e5] text-tinta-2 ring-borda", icone: "parar" },
};

export const statusDocumento: Record<StatusDocumento, { rotulo: string; classe: string; icone: "check" | "relogio" | "alerta" | "upload" }> = {
  aprovado: { rotulo: "Aprovado", classe: "bg-verde-claro text-verde-escuro ring-verde/40", icone: "check" },
  em_analise: { rotulo: "Em análise", classe: "bg-azul-claro text-azul-escuro ring-azul/30", icone: "relogio" },
  recusado: { rotulo: "Recusado", classe: "bg-pink-claro text-pink-profundo ring-pink-escuro/30", icone: "alerta" },
  pendente: { rotulo: "Não enviado", classe: "bg-laranja-claro text-laranja-profundo ring-laranja/40", icone: "upload" },
};

// Ordem fixa das séries nos gráficos (validada para daltonismo). Nunca reciclar cores.
export const coresGrafico = ["var(--color-grafico-1)", "var(--color-grafico-2)"] as const;
