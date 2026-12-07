import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";

/** Páginas curtas fora do site: entrar, aceitar convite, autorização do responsável. */
export default function LayoutAcesso({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-pink-fundo">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" aria-label="Festival de Verão Saquarema, início">
          <Image src="/marca/logo-festival.png" alt="" width={900} height={740} priority className="h-14 w-auto sm:h-16" />
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-sm font-bold text-tinta hover:bg-areia">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Voltar ao site
        </Link>
      </header>
      <main id="conteudo" className="flex flex-1 justify-center px-4 pb-10 pt-2 sm:px-6">
        {children}
      </main>
      <Image src="/marca/ondas.png" alt="" width={1600} height={554} className="-mb-px h-auto w-full" />
      <footer className="bg-areia px-4 py-4 text-center text-xs text-tinta-3">Secretaria de Esporte e Lazer · Prefeitura de Saquarema</footer>
    </div>
  );
}
