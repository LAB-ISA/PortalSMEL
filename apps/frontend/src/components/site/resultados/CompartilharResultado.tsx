"use client";

import { useState, useSyncExternalStore } from "react";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { linkWhatsapp } from "@/lib/portal";

const nada = () => () => {};
const botaoBase = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold transition-colors duration-200";
const botaoClasse = cx(botaoBase, "border border-marinho/20 bg-white text-marinho hover:border-marinho hover:bg-nevoa");

/** Botões para compartilhar o resultado: WhatsApp, copiar o link e, no celular, o compartilhar do aparelho. */
export function CompartilharResultado({ titulo, texto }: { titulo: string; texto: string }) {
  const [aviso, setAviso] = useState("");
  const temCompartilharNativo = useSyncExternalStore(
    nada,
    () => typeof navigator.share === "function",
    () => false,
  );

  function abrirWhatsapp() {
    window.open(linkWhatsapp(texto, window.location.href), "_blank", "noopener,noreferrer");
  }

  async function copiarLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setAviso("Link copiado.");
    } catch {
      setAviso("Não deu para copiar. Copie o endereço na barra do navegador.");
    }
  }

  async function compartilhar() {
    try {
      await navigator.share({ title: titulo, text: texto, url: window.location.href });
    } catch {
      // A pessoa fechou a janela de compartilhar; nada a fazer.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={abrirWhatsapp} className={cx(botaoBase, "bg-verde-escuro text-white hover:brightness-110")}>
          <Icone nome="whatsapp" tamanho={18} />
          WhatsApp
        </button>
        <button type="button" onClick={copiarLink} className={botaoClasse}>
          <Icone nome="compartilhar" tamanho={18} />
          Copiar link
        </button>
        {temCompartilharNativo && (
          <button type="button" onClick={compartilhar} className={botaoClasse}>
            <Icone nome="mais" tamanho={18} />
            Mais opções
          </button>
        )}
      </div>
      <p role="status" className="min-h-5 text-sm font-semibold text-verde-escuro">
        {aviso}
      </p>
    </div>
  );
}
