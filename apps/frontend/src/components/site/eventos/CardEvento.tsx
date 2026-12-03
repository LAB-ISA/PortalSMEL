import Image from "next/image";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Evento, SituacaoEvento } from "@/lib/tipos";

export const rotuloSituacao: Record<SituacaoEvento, { rotulo: string; classe: string }> = {
  aberto: { rotulo: "Inscrições abertas", classe: "bg-verde-claro text-verde-escuro" },
  em_breve: { rotulo: "Em breve", classe: "bg-azul-claro text-azul-escuro" },
  encerrado: { rotulo: "Encerrado", classe: "bg-areia text-tinta-2" },
};

/** Faixa de cor do evento: a identidade dele, ou o azul da Prefeitura quando não tem. */
export function estiloFaixa(evento: Evento) {
  return evento.identidade
    ? { className: "", style: { backgroundColor: evento.identidade.corPrincipal, color: evento.identidade.corTexto } }
    : { className: "bg-marinho text-white", style: undefined };
}

export function CardEvento({ evento }: { evento: Evento }) {
  const faixa = estiloFaixa(evento);
  const situacao = rotuloSituacao[evento.situacao];

  return (
    <Link
      href={`/eventos/${evento.slug}`}
      className="group flex flex-col overflow-hidden rounded-md border border-linha bg-white transition-colors hover:border-marinho"
    >
      {evento.imagem && (
        <Foto src={evento.imagem} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" className="aspect-[16/9]" />
      )}
      <div className={cx("flex min-h-24 items-center justify-between gap-3 px-5 py-4", faixa.className)} style={faixa.style}>
        <span className="font-placar text-3xl font-bold leading-none">{evento.nome}</span>
        {evento.identidade?.logo && (
          <Image src={evento.identidade.logo} alt="" width={900} height={740} className="h-16 w-auto shrink-0" />
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <span className={cx("self-start rounded-sm px-2 py-0.5 text-xs font-bold", situacao.classe)}>{situacao.rotulo}</span>
        <p className="text-sm text-tinta-2">{evento.resumo}</p>
        <ul className="mt-auto flex flex-col gap-1.5 text-sm text-tinta-2">
          <li className="flex items-center gap-2">
            <Icone nome="calendario" tamanho={16} className="text-azul" /> {evento.periodo}
          </li>
          <li className="flex items-center gap-2">
            <Icone nome="pino" tamanho={16} className="text-azul" /> {evento.local}
          </li>
        </ul>
      </div>
    </Link>
  );
}
