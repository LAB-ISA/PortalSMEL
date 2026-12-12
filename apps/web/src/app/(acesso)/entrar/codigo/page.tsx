import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CartaoAcesso, CartaoAcessoCarregando } from "@/components/site/acesso/CartaoAcesso";
import { FormularioCodigo } from "@/components/site/acesso/FormularioCodigo";
import { lerDesafio } from "@/lib/api/sessao";

export const metadata: Metadata = { title: "Código de acesso" };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/entrar/codigo">["searchParams"] }) {
  const desafio = await lerDesafio();
  if (!desafio) redirect("/entrar");
  const { volta } = await searchParams;
  return (
    <CartaoAcesso>
      <FormularioCodigo emailMascarado={desafio.emailMascarado} volta={typeof volta === "string" ? volta : undefined} />
    </CartaoAcesso>
  );
}

/** Segunda etapa do login do painel: o código de 6 dígitos que foi para o e-mail. */
export default function PaginaCodigo({ searchParams }: PageProps<"/entrar/codigo">) {
  return (
    <Suspense fallback={<CartaoAcessoCarregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
