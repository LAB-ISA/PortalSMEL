import type { Metadata } from "next";
import { CartaoAcesso } from "@/components/site/acesso/CartaoAcesso";
import { FormularioEsqueciSenha } from "@/components/site/acesso/FormularioEsqueciSenha";

export const metadata: Metadata = { title: "Esqueci minha senha" };

export default function PaginaEsqueciSenha() {
  return (
    <CartaoAcesso>
      <FormularioEsqueciSenha />
    </CartaoAcesso>
  );
}
