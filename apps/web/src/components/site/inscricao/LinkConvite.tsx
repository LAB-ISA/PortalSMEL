"use client";

import { useState, useSyncExternalStore } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { linkConvite } from "@/lib/inscricao";

const semAssinatura = () => () => {};

/** O link que o responsável manda para a equipe, com copiar e compartilhar (no celular abre o menu do sistema). */
export function LinkConvite({ token, prova, className }: { token: string; prova: string; className?: string }) {
  const origem = useSyncExternalStore(semAssinatura, () => window.location.origin, () => "");
  const podeCompartilhar = useSyncExternalStore(semAssinatura, () => typeof navigator.share === "function", () => false);
  const [aviso, setAviso] = useState("");
  const link = linkConvite(origem, token);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
      setAviso("Link copiado.");
    } catch {
      setAviso("Não deu para copiar. Selecione o link e copie.");
    }
  }

  async function compartilhar() {
    try {
      await navigator.share({ title: "Entre na minha equipe", text: `Entre na minha equipe em ${prova}:`, url: link });
    } catch {
      // Cancelado pela pessoa: nada a fazer.
    }
  }

  return (
    <div className={cx("flex flex-col gap-3", className)}>
      <label htmlFor="link-convite" className="rotulo">
        Link da equipe
      </label>
      <input id="link-convite" readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="campo font-mono text-sm" />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copiar} className={botao("principal", "sm")}>
          <Icone nome="documento" tamanho={16} /> Copiar link
        </button>
        {podeCompartilhar && (
          <button type="button" onClick={compartilhar} className={botao("secundario", "sm")}>
            <Icone nome="compartilhar" tamanho={16} /> Compartilhar
          </button>
        )}
      </div>
      <p role="status" className="min-h-5 text-sm font-semibold text-verde-escuro">
        {aviso}
      </p>
    </div>
  );
}
