"use client";

import { useState, useSyncExternalStore } from "react";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { linkWhatsapp } from "@/lib/portal";
import type { NomeIcone } from "@/lib/tipos";

const nada = () => () => {};

/** Uma opção de compartilhar: ícone num círculo colorido, nome e uma linha explicando. Todas com o mesmo tamanho. */
function Opcao({ icone, cor, nome, detalhe, onClick }: { icone: NomeIcone; cor: string; nome: string; detalhe: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-16 w-full items-center gap-3 rounded-md border border-linha bg-white px-4 py-3 text-left transition-colors duration-200 hover:border-marinho/40 hover:bg-nevoa"
    >
      <span aria-hidden className={cx("flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white", cor)}>
        <Icone nome={icone} tamanho={20} />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="font-semibold text-marinho">{nome}</span>
        <span className="text-xs text-tinta-3">{detalhe}</span>
      </span>
      <Icone nome="seta" tamanho={16} className="ml-auto shrink-0 text-tinta-3 transition-colors group-hover:text-marinho" />
    </button>
  );
}

/** Opções para compartilhar o resultado: WhatsApp, copiar o link e, onde houver, o compartilhar do aparelho. */
export function CompartilharResultado({ titulo, texto }: { titulo: string; texto: string }) {
  const [aviso, setAviso] = useState<{ texto: string; ok: boolean } | null>(null);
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
      setAviso({ texto: "Link copiado.", ok: true });
    } catch {
      setAviso({ texto: "Não deu para copiar. Copie o endereço na barra do navegador.", ok: false });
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
    <div className="flex flex-col gap-2">
      <Opcao icone="whatsapp" cor="bg-verde-escuro" nome="WhatsApp" detalhe="Envia o resultado com o link" onClick={abrirWhatsapp} />
      <Opcao icone="compartilhar" cor="bg-azul" nome="Copiar link" detalhe="Para colar onde quiser" onClick={copiarLink} />
      {temCompartilharNativo && <Opcao icone="mais" cor="bg-marinho" nome="Mais opções" detalhe="Instagram, e-mail e outros apps" onClick={compartilhar} />}
      <p role="status" className={cx("flex min-h-6 items-center gap-1.5 text-sm font-semibold", aviso?.ok ? "text-verde-escuro" : "text-pink-profundo")}>
        {aviso?.ok && <Icone nome="check" tamanho={16} traco={2.2} />}
        {aviso?.texto}
      </p>
    </div>
  );
}
