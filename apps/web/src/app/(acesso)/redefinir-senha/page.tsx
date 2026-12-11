import type { Metadata } from "next";
import { Suspense } from "react";
import { CartaoAcesso, CartaoAcessoCarregando } from "@/components/site/acesso/CartaoAcesso";
import { FormularioRedefinirSenha } from "@/components/site/acesso/FormularioRedefinirSenha";

export const metadata: Metadata = { title: "Criar senha nova", robots: { index: false } };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/redefinir-senha">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <CartaoAcesso>
      <FormularioRedefinirSenha token={typeof token === "string" ? token : ""} />
    </CartaoAcesso>
  );
}

export default function PaginaRedefinirSenha({ searchParams }: PageProps<"/redefinir-senha">) {
  return (
    <Suspense fallback={<CartaoAcessoCarregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
