import type { Metadata } from "next";
import { Suspense } from "react";
import { FormularioAcesso } from "@/components/site/FormularioAcesso";
import { CartaoAcesso, CartaoAcessoCarregando } from "@/components/site/acesso/CartaoAcesso";

export const metadata: Metadata = { title: "Entrar" };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { volta, senha, aba } = await searchParams;
  return (
    <CartaoAcesso>
      <FormularioAcesso
        volta={typeof volta === "string" ? volta : undefined}
        senhaRedefinida={senha === "redefinida"}
        abaInicial={aba === "criar" ? "criar" : "entrar"}
      />
    </CartaoAcesso>
  );
}

export default function PaginaEntrar({ searchParams }: PageProps<"/entrar">) {
  return (
    <Suspense fallback={<CartaoAcessoCarregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
