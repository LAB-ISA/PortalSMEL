"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TelaAviso } from "@/components/ui/Aviso";
import { botao } from "@/lib/estilos";

export default function ErroPainel({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <TelaAviso codigo="Ops" titulo="Esta parte do painel não abriu" texto="Nada do que você já salvou foi perdido. Tente de novo; se continuar, avise a equipe de tecnologia.">
      <button type="button" onClick={() => retry()} className={botao("principal")}>
        Tentar de novo
      </button>
      <Link href="/admin" className={botao("secundario")}>
        Ir para o painel
      </Link>
    </TelaAviso>
  );
}
