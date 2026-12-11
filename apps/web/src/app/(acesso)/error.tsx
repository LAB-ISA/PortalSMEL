"use client";

import Link from "next/link";
import { useEffect } from "react";
import { TelaAviso } from "@/components/ui/Aviso";
import { botao } from "@/lib/estilos";

export default function ErroAcesso({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <TelaAviso
      codigo="Ops"
      titulo="Não foi possível carregar o acesso"
      texto="Houve uma instabilidade ao falar com o servidor. Tente de novo em instantes."
    >
      <button type="button" onClick={() => retry()} className={botao("principal")}>
        Tentar de novo
      </button>
      <Link href="/" className={botao("secundario")}>
        Voltar ao início
      </Link>
    </TelaAviso>
  );
}
