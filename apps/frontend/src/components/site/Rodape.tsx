import Image from "next/image";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { evento } from "@/lib/dados";

export function Rodape() {
  return (
    <footer className="mt-auto">
      <Image src="/marca/ondas.png" alt="" width={1600} height={554} className="block h-auto w-full" />
      <div className="bg-areia">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <span className="titulo text-2xl text-roxo">
              {evento.nome} {evento.edicao}
            </span>
            <p className="text-sm text-tinta-2">
              {evento.periodo} · {evento.local}. Inscrições gratuitas até {evento.inscricoesAte}.
            </p>
            <div className="flex gap-2">
              <a href="#" aria-label="Instagram do festival" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-tinta ring-1 ring-linha">
                <Icone nome="instagram" />
              </a>
              <a href="#" aria-label="WhatsApp da organização" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-tinta ring-1 ring-linha">
                <Icone nome="whatsapp" />
              </a>
              <a href="#" aria-label="E-mail da organização" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-tinta ring-1 ring-linha">
                <Icone nome="email" />
              </a>
            </div>
          </div>
          <nav aria-label="Rodapé" className="flex flex-col gap-2 text-sm font-semibold">
            <Link href="/modalidades" className="text-tinta hover:text-pink-escuro">Modalidades</Link>
            <Link href="/minha-conta" className="text-tinta hover:text-pink-escuro">Minhas inscrições</Link>
            <Link href="/minha-conta/documentos" className="text-tinta hover:text-pink-escuro">Documentos</Link>
            <Link href="/admin/login" className="text-tinta hover:text-pink-escuro">Área administrativa</Link>
          </nav>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <span className="text-xs font-semibold text-tinta-3">Realização</span>
            <Image src="/marca/prefeitura-saquarema.png" alt="Prefeitura de Saquarema" width={1000} height={338} className="h-auto w-52" />
          </div>
        </div>
        <p className="border-t border-linha px-4 py-4 text-center text-xs text-tinta-3">
          Protótipo visual com dados fictícios. Nenhuma inscrição real é feita aqui.
        </p>
      </div>
    </footer>
  );
}
