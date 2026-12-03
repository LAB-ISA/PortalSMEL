import Image from "next/image";
import Link from "next/link";
import { DivisoriaOnda } from "@/components/site/DivisoriaOnda";
import { Icone } from "@/components/ui/Icone";
import { festival } from "@/lib/dados";

export function Rodape() {
  return (
    <footer className="relative mt-auto overflow-hidden bg-linear-to-b from-areia-2 to-areia">
      {/* O fundo começa no tom da seção de cima (areia-2, quase branco) e escurece para areia: sem linha de corte. */}
      {/* Ondas de fundo, desfocadas e balançando, atrás do conteúdo (mesmo efeito do topo da página inicial).
          A máscara fica no contêiner do tamanho do rodapé, para as ondas surgirem aos poucos a partir do topo. */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent,black_55%)]" aria-hidden>
        <div className="ondas-balanco absolute -inset-x-6 -bottom-6">
          <Image src="/marca/ondas.png" alt="" width={1600} height={554} sizes="100vw" className="block h-auto w-full opacity-70 blur-[6px]" />
        </div>
      </div>
      {/* Véu claro na parte de baixo, para o texto do rodapé continuar legível sobre as cores das ondas. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-72 bg-linear-to-b from-areia/0 via-areia/75 to-areia/90" aria-hidden />
      {/* Borda de cima do rodapé: a divisória em ondas de ponta-cabeça, com a frente no tom da seção de cima. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 -scale-y-100">
        <DivisoriaOnda frente="fill-areia-2" />
      </div>
      <div className="relative z-10 pt-12 md:pt-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.2fr_1fr_1fr]">
          <div className="flex flex-col gap-3">
            <span className="titulo text-2xl text-roxo">
              {festival.nome} {festival.edicao}
            </span>
            <p className="text-sm text-tinta-2">
              {festival.periodo} · {festival.local}. Inscrições gratuitas até {festival.inscricoesAte}.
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
