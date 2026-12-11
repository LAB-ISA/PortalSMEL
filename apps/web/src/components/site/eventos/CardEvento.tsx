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

/** Quantas modalidades aparecem como etiqueta sobre a imagem; o resto vira "+N". */
const MAX_ETIQUETAS = 2;

/**
 * Cartão de evento: imagem em cima (a logo do evento sobre a cor dele, quando o evento tem identidade própria,
 * ou a foto), com a situação no canto e as modalidades embaixo; corpo branco com nome, data, local e resumo.
 */
export function CardEvento({ evento }: { evento: Evento }) {
  const situacao = rotuloSituacao[evento.situacao];
  const nomes = [...new Set(evento.modalidades.map((m) => m.nome))];
  const etiquetas = nomes.slice(0, MAX_ETIQUETAS);
  const restantes = nomes.length - etiquetas.length;
  const logo = evento.identidade?.logo;

  return (
    <Link
      href={`/eventos/${evento.slug}`}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-marinho/5 bg-white shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)] transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] focus-visible:-translate-y-1 focus-visible:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
    >
      <div className="relative aspect-[16/10] overflow-hidden" style={logo ? { backgroundColor: evento.identidade?.corPrincipal } : undefined}>
        {logo ? (
          <Image
            src={logo}
            alt=""
            fill
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="object-contain p-8 pb-12 transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <Foto
            src={evento.imagem ?? undefined}
            icone="trofeu"
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"
            className="h-full w-full transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        )}
        <span className={cx("absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm", situacao.classe)}>
          {situacao.rotulo}
        </span>
        {etiquetas.length > 0 && (
          <ul className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5" aria-label="Modalidades">
            {etiquetas.map((n) => (
              <li key={n} className="rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-marinho">
                {n}
              </li>
            ))}
            {restantes > 0 && (
              <li className="rounded-full bg-marinho/85 px-2.5 py-0.5 text-xs font-semibold text-white">
                +{restantes} {restantes === 1 ? "modalidade" : "modalidades"}
              </li>
            )}
          </ul>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="titulo text-xl uppercase leading-tight text-marinho">
            {evento.nome} {evento.edicao}
          </span>
          <Icone
            nome="seta"
            tamanho={20}
            traco={2}
            className="mt-0.5 shrink-0 text-marinho transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          />
        </div>
        <ul className="flex flex-col gap-1.5 text-sm text-tinta-2">
          <li className="flex items-center gap-2">
            <Icone nome="calendario" tamanho={16} className="shrink-0 text-azul" /> {evento.periodo}
          </li>
          <li className="flex items-center gap-2">
            <Icone nome="pino" tamanho={16} className="shrink-0 text-azul" /> {evento.local}
          </li>
        </ul>
        <p className="text-sm text-tinta-3">{evento.resumo}</p>
      </div>
    </Link>
  );
}
