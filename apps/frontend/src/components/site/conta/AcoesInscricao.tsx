"use client";

import type { DocumentoExigido } from "@festival-de-verao/shared-types";
import { useActionState } from "react";
import { acaoInscricao, enviarDocumentoIntegrante } from "@/app/(site)/minha-conta/acoes-inscricao";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import type { NomeIcone } from "@/lib/tipos";

type Variante = Parameters<typeof botao>[0];

/** Um botão que dispara uma operação da inscrição; as que não têm volta pedem confirmação antes. */
export function BotaoAcao({
  acao,
  id,
  integranteId,
  rotulo,
  icone,
  variante = "secundario",
  confirmar,
  className,
}: {
  acao: "novo-link" | "remover" | "reenviar" | "cancelar" | "confirmar-vaga";
  id: string;
  integranteId?: string;
  rotulo: string;
  icone?: NomeIcone;
  variante?: Variante;
  confirmar?: string;
  className?: string;
}) {
  const [estado, despachar, enviando] = useActionState(acaoInscricao, estadoInicial);
  return (
    <form
      action={despachar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
      className={cx("flex flex-col gap-1", className)}
    >
      <input type="hidden" name="acao" value={acao} />
      <input type="hidden" name="id" value={id} />
      {integranteId && <input type="hidden" name="integranteId" value={integranteId} />}
      <button type="submit" disabled={enviando} className={botao(variante, "sm")}>
        {icone && <Icone nome={icone} tamanho={16} />} {enviando ? "Aguarde…" : rotulo}
      </button>
      <p role="status" className={cx("text-xs font-semibold", estado.erro ? "text-pink-profundo" : "text-verde-escuro")}>
        {estado.erro ?? estado.mensagem}
      </p>
    </form>
  );
}

export function EnvioDocumento({ id, integranteId, doc, limiteBytes }: { id: string; integranteId: string; doc: DocumentoExigido; limiteBytes: number }) {
  const [estado, enviar, enviando] = useActionState(enviarDocumentoIntegrante, estadoInicial);
  const campo = `arquivo-${integranteId}-${doc.tipoSlug}`;
  return (
    <form action={enviar} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="integranteId" value={integranteId} />
      <input type="hidden" name="tipoSlug" value={doc.tipoSlug} />
      <input type="hidden" name="limiteBytes" value={limiteBytes} />
      <label htmlFor={campo} className="sr-only">
        Arquivo de {doc.tipo}
      </label>
      <input id={campo} name="arquivo" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="min-w-0 flex-1 text-sm" />
      <button type="submit" disabled={enviando} className={botao("principal", "sm")}>
        <Icone nome="upload" tamanho={16} /> {enviando ? "Enviando…" : "Enviar"}
      </button>
      {(estado.erro || estado.mensagem) && (
        <p role="status" className={cx("text-xs font-semibold sm:basis-full", estado.erro ? "text-pink-profundo" : "text-verde-escuro")}>
          {estado.erro ?? estado.mensagem}
        </p>
      )}
    </form>
  );
}
