import type { Metadata } from "next";
import Link from "next/link";
import { FormularioLoginAdmin } from "@/components/admin/FormularioLoginAdmin";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { Icone } from "@/components/ui/Icone";

export const metadata: Metadata = { title: "Acesso da organização" };

export default function PaginaLoginAdmin() {
  return (
    <div className="grid min-h-dvh bg-areia-2 lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-azul-escuro px-6 pb-8 pt-6 text-white lg:px-12 lg:py-10">
        <Link href="/" className="inline-flex min-h-11 items-center gap-1 self-start rounded-full px-3 text-sm font-bold hover:bg-white/15">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Site do participante
        </Link>
        <div className="flex flex-col items-start gap-4 py-6 lg:py-0">
          <span className="rounded-2xl bg-white px-4 py-3">
            <MarcaSecretaria grande />
          </span>
          <h1 className="text-4xl font-bold leading-tight lg:text-5xl">Painel da Secretaria</h1>
          <p className="max-w-md text-base font-medium text-white/90">
            Eventos, modalidades, vagas, inscrições, documentos e relatórios da Secretaria de Esporte e Lazer em um só lugar.
          </p>
        </div>
      </section>

      <section className="flex items-start justify-center px-4 py-10 sm:px-6 lg:items-center">
        <div className="w-full max-w-md rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:p-8">
          <FormularioLoginAdmin />
        </div>
      </section>
    </div>
  );
}
