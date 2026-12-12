import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FormularioAcesso } from "@/components/site/FormularioAcesso";
import { CartaoAcesso, CartaoAcessoCarregando } from "@/components/site/acesso/CartaoAcesso";
import { adminAtual } from "@/lib/api/admin";
import { usuarioAtual } from "@/lib/api/conta";
import { buscarPrivacidade } from "@/lib/api/privacidade";
import { destinoAposLogin } from "@/lib/rota-protegida";

export const metadata: Metadata = { title: "Entrar" };

async function Conteudo({ searchParams }: { searchParams: PageProps<"/entrar">["searchParams"] }) {
  const { volta, senha, aba, codigo } = await searchParams;
  const voltaTexto = typeof volta === "string" ? volta : undefined;

  let destinoLogado: string | null = null;
  try {
    if (await usuarioAtual()) {
      destinoLogado = destinoAposLogin("usuario", voltaTexto);
    } else if (await adminAtual()) {
      destinoLogado = destinoAposLogin("admin", voltaTexto);
    }
  } catch {
    // Se a API falhar, mantém a tela de acesso em vez de derrubar /entrar.
  }
  if (destinoLogado) redirect(destinoLogado);
  const { diasRetencaoDocumentos } = await buscarPrivacidade();

  return (
    <CartaoAcesso>
      <FormularioAcesso
        volta={voltaTexto}
        senhaRedefinida={senha === "redefinida"}
        codigoVencido={codigo === "vencido"}
        abaInicial={aba === "criar" ? "criar" : "entrar"}
        diasRetencao={diasRetencaoDocumentos}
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
