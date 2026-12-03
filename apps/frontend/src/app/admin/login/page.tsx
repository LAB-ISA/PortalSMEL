import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { FormularioLoginAdmin } from "@/components/admin/FormularioLoginAdmin";
import { Icone } from "@/components/ui/Icone";

export const metadata: Metadata = { title: "Acesso da organização" };

export default function PaginaLoginAdmin() {
  return (
    <div className="grid min-h-dvh bg-areia-2 lg:grid-cols-[1.1fr_1fr]">
      <section className="relative flex flex-col justify-between overflow-hidden bg-pink-fundo px-6 pb-0 pt-6 text-white lg:px-12 lg:pt-10">
        <Link href="/" className="inline-flex min-h-11 items-center gap-1 self-start rounded-full px-3 text-sm font-bold hover:bg-white/15">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Site do participante
        </Link>
        <div className="flex flex-col items-start gap-4 py-6 lg:py-0">
          <Image src="/marca/logo-festival.png" alt="Festival de Verão Saquarema" width={900} height={740} priority className="h-24 w-auto lg:h-48" />
          <h1 className="titulo text-4xl leading-tight lg:text-6xl">Painel da organização</h1>
          <p className="max-w-md text-base font-medium text-white/90">
            Modalidades, vagas, inscrições, documentos e relatórios do festival em um só lugar.
          </p>
        </div>
        <Image src="/marca/ondas.png" alt="" width={1600} height={554} className="-mx-6 -mb-px hidden h-auto w-[calc(100%+3rem)] max-w-none lg:-mx-12 lg:block lg:w-[calc(100%+6rem)]" />
      </section>

      <section className="flex items-start justify-center px-4 py-10 sm:px-6 lg:items-center">
        <div className="w-full max-w-md rounded-3xl border-2 border-tinta bg-white p-6 shadow-solida sm:p-8">
          <FormularioLoginAdmin />
        </div>
      </section>
    </div>
  );
}
