"use client";

import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";

/** Abre a impressão do navegador (que também salva em PDF). Some na folha impressa. */
export function BotaoImprimir({ rotulo = "Imprimir" }: { rotulo?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={`${botao("principal")} print:hidden`}>
      <Icone nome="imprimir" tamanho={18} /> {rotulo}
    </button>
  );
}
