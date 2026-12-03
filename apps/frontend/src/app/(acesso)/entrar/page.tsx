import type { Metadata } from "next";
import { FormularioAcesso } from "@/components/site/FormularioAcesso";

export const metadata: Metadata = { title: "Entrar" };

export default function PaginaEntrar() {
  return (
    <div className="w-full max-w-md self-start rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:mt-4 sm:p-8">
      <FormularioAcesso />
    </div>
  );
}
