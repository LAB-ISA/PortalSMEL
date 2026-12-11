import Image from "next/image";
import Link from "next/link";
import { TelaAviso } from "@/components/ui/Aviso";
import { FioBrasao } from "@/components/ui/Topo";
import { botao } from "@/lib/estilos";

/** 404 de endereços fora de qualquer seção (sem o cabeçalho do portal, por isso leva a própria marca). */
export default function NaoEncontradaGeral() {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <div className="border-b border-linha">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6 lg:h-[76px]">
          <Link href="/" aria-label="Secretaria de Esporte e Lazer de Saquarema, página inicial">
            <Image src="/marca/secretaria-esporte-lazer.png" alt="" width={1704} height={428} className="h-10 w-auto md:h-12" />
          </Link>
        </div>
      </div>
      <main className="flex flex-1 flex-col">
        <TelaAviso codigo="404" titulo="Página não encontrada" texto="O endereço pode ter mudado ou a página saiu do ar.">
          <Link href="/" className={botao("principal")}>
            Voltar ao início
          </Link>
        </TelaAviso>
      </main>
      <FioBrasao />
    </div>
  );
}
