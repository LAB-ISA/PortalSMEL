import Image from "next/image";
import Link from "next/link";
import { eventoDaRota, paramsEventos } from "@/components/admin/areaEvento";
import { rotuloSituacao } from "@/components/site/eventos/CardEvento";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";

export function generateStaticParams() {
  return paramsEventos();
}

/**
 * Área de um evento no painel: uma faixa no alto diz em qual evento a pessoa está, com o caminho de volta
 * para a lista de eventos e o link para ver o evento no site. As páginas da área vêm embaixo.
 */
export default async function LayoutEvento({ children, params }: LayoutProps<"/admin/eventos/[evento]">) {
  const { evento } = await eventoDaRota(params);
  const situacao = rotuloSituacao[evento.situacao];
  const marca = evento.identidade;

  return (
    <>
      <nav aria-label="Você está em" className="flex flex-wrap items-center gap-1.5 text-sm text-tinta-2">
        <Link href="/admin" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-azul hover:underline">
          <Icone nome="seta" tamanho={16} className="rotate-180" /> Eventos e projetos
        </Link>
        <Icone nome="seta" tamanho={13} className="text-tinta-3" />
        <span aria-current="page" className="font-semibold text-tinta">
          {evento.nome} {evento.edicao}
        </span>
      </nav>
      <section aria-label="Evento" className="cartao flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
        <span
          className={cx("flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl", !marca && "bg-marinho text-white")}
          style={marca ? { backgroundColor: marca.corPrincipal } : undefined}
        >
          {marca?.logo ? (
            <Image src={marca.logo} alt="" width={120} height={100} className="h-auto w-14" />
          ) : (
            <Icone nome="calendario" tamanho={28} />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-xl font-bold leading-tight text-marinho">
              {evento.nome} {evento.edicao}
            </span>
            <span className={cx("rounded-full px-2.5 py-0.5 text-xs font-bold", situacao.classe)}>{situacao.rotulo}</span>
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-tinta-2">
            <span className="flex items-center gap-1.5">
              <Icone nome="calendario" tamanho={15} className="text-azul" /> {evento.periodo}
            </span>
            <span className="flex items-center gap-1.5">
              <Icone nome="pino" tamanho={15} className="text-azul" /> {evento.local}
            </span>
          </span>
        </div>
        <Link
          href={`/eventos/${evento.slug}`}
          className="inline-flex min-h-10 items-center gap-2 self-start rounded-md border border-marinho/25 px-4 text-sm font-semibold text-marinho hover:bg-nevoa sm:self-center"
        >
          <Icone nome="olho" tamanho={16} /> Ver no site
        </Link>
      </section>
      {children}
    </>
  );
}
