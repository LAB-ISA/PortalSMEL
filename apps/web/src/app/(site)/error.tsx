"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TelaAviso } from "@/components/ui/Aviso";
import { botao } from "@/lib/estilos";

export default function ErroSite({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <TelaAviso codigo="Ops" titulo="Não conseguimos abrir esta página" texto="Pode ser instabilidade na conexão. Tente de novo; se continuar, volte mais tarde.">
      <button type="button" onClick={() => retry()} className={botao("principal")}>
        Tentar de novo
      </button>
      <Link href="/" className={botao("secundario")}>
        Voltar ao início
      </Link>
    </TelaAviso>
  );
}
