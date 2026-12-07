import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmarEmail } from "@/components/site/acesso/ConfirmarEmail";
import { CartaoAcesso, CartaoAcessoCarregando } from "@/components/site/acesso/CartaoAcesso";

export const metadata: Metadata = { title: "Confirmar e-mail", robots: { index: false } };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/confirmar-email">["searchParams"] }) {
  const { token } = await searchParams;
  return (
    <CartaoAcesso>
      <ConfirmarEmail token={typeof token === "string" ? token : ""} />
    </CartaoAcesso>
  );
}

export default function PaginaConfirmarEmail({ searchParams }: PageProps<"/confirmar-email">) {
  return (
    <Suspense fallback={<CartaoAcessoCarregando />}>
      <Conteudo searchParams={searchParams} />
    </Suspense>
  );
}
