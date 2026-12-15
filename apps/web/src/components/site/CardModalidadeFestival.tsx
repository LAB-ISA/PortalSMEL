import Image from "next/image";
import Link from "next/link";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { corOnda, cx, textoFaixa } from "@/lib/estilos";
import type { Modalidade } from "@/lib/tipos";
import { hrefModalidade, totaisModalidade, unidadeVaga, rotuloFormato } from "@/lib/portal";
import { fotoModalidade } from "@/lib/visualModalidade";
import { proximaAbertura, textoAbertura } from "@/lib/abertura";

/** Sombra suave dos cartões do Festival, parados. */
export const sombraCartaoFestival = "shadow-[0_1px_2px_rgb(15_47_87/0.08),0_8px_24px_-6px_rgb(15_47_87/0.16)]";

const sombra =
  sombraCartaoFestival +
  " hover:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] focus-visible:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)]";

/**
 * Cartão de modalidade do Festival no modelo dos cartões de evento do portal (foto em cima, sombra suave, sobe ao passar o mouse),
 * com a cara do Festival: faixa e selo do ícone na cor da modalidade; o título na Gilroy do portal.
 * Sem foto da modalidade, a imagem vira a cor dela com as ondas do Festival e o ícone grande.
 */
export function CardModalidadeFestival({ modalidade: m }: { modalidade: Modalidade }) {
  const t = totaisModalidade(m);
  const ocupacao = t.vagas ? Math.round((t.inscritos / t.vagas) * 100) : 0;
  const emBreve = m.situacao === "em_breve";
  // Sem categoria (prova nova ou aulão só na programação): sem formato, contagem nem vagas.
  const semCategorias = m.categorias.length === 0;
  const esgotada = !emBreve && t.restantes === 0;
  const atletas = m.atletasMin === m.atletasMax ? `${m.atletasMin} atleta${m.atletasMin > 1 ? "s" : ""}` : `${m.atletasMin} a ${m.atletasMax} atletas`;
  // Renderizado no pedido (as páginas fazem connection() antes): a hora é a de agora.
  const abreEm = emBreve ? proximaAbertura(m.categorias, new Date()) : null;
  const situacao = emBreve
    ? { rotulo: abreEm ? textoAbertura(abreEm) : "Em breve", classe: "bg-amarelo text-tinta" }
    : esgotada
      ? { rotulo: "Esgotada", classe: "bg-tinta text-white" }
      : { rotulo: "Inscrições abertas", classe: "bg-white text-turquesa-profundo" };

  return (
    <Link
      href={hrefModalidade(m)}
      className={cx(
        "group flex w-full flex-col overflow-hidden rounded-2xl border border-marinho/5 bg-white transition-[transform,box-shadow] duration-300 hover:-translate-y-1 focus-visible:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0",
        sombra,
      )}
    >
      <CapaModalidadeFestival modalidade={m} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw">
        <span className={cx("absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm", situacao.classe)}>{situacao.rotulo}</span>
        {!semCategorias && (
        <ul className="absolute bottom-4 right-3 flex flex-wrap justify-end gap-1.5" aria-label="Formato">
          <li className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-tinta">
            <Icone nome={m.formato === "individual" ? "cracha" : "pessoas"} tamanho={13} traco={2.2} />
            {rotuloFormato(m)}
          </li>
          <li className="rounded-full bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-tinta">{atletas}</li>
        </ul>
        )}
      </CapaModalidadeFestival>

      <div className="flex flex-1 flex-col gap-3 p-5 pt-9">
        <div className="flex items-start justify-between gap-3">
          <span className="titulo text-[1.75rem] leading-tight text-roxo">{m.nome}</span>
          <Icone
            nome="seta"
            tamanho={20}
            traco={2}
            className="mt-1.5 shrink-0 text-roxo transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          />
        </div>
        <ul className="flex flex-col gap-1.5 text-sm text-tinta-2">
          <li className="flex items-center gap-2">
            <Icone nome="calendario" tamanho={16} className="shrink-0 text-pink-escuro" /> {m.data}
          </li>
          <li className="flex items-center gap-2">
            <Icone nome="pino" tamanho={16} className="shrink-0 text-pink-escuro" /> {m.local}
          </li>
          {!semCategorias && (
            <li className="flex items-center gap-2">
              <Icone nome="bola" tamanho={16} className="shrink-0 text-pink-escuro" /> {m.categorias.length} categorias
            </li>
          )}
        </ul>
        <div className="mt-auto flex flex-col gap-1.5 pt-1">
          {emBreve ? (
            <span className="text-sm font-bold text-roxo">{abreEm ? `Inscrições: ${textoAbertura(abreEm).toLowerCase()}` : "Inscrições em breve"}</span>
          ) : (
            <>
              <div className="flex items-baseline justify-between text-sm">
                <span className={cx("font-bold", esgotada ? "text-tinta-2" : "text-turquesa-escuro")}>
                  {esgotada ? "Esgotada" : `${t.restantes} ${unidadeVaga(m, t.restantes)} livres`}
                </span>
                <span className="tabular-nums text-tinta-3">{ocupacao}% ocupado</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[#efebe5]" aria-hidden>
                <div className={cx("h-full rounded-full", ocupacao >= 80 ? "bg-laranja" : "bg-turquesa")} style={{ width: `${ocupacao}%` }} />
              </div>
            </>
          )}
        </div>
        <span className="flex items-center gap-1 text-sm font-bold text-pink-escuro group-hover:underline">
          {semCategorias ? "Ver detalhes" : "Ver categorias"} <Icone nome="seta" tamanho={16} />
        </span>
      </div>
    </Link>
  );
}

/**
 * Topo dos cartões do Festival: a foto da modalidade (ou a cor dela com as ondas e o ícone grande) e a faixa na cor
 * da modalidade com o selo do ícone, metade sobre a foto, metade sobre o corpo. O corpo que vem depois precisa de
 * `pt-9` para o selo não cobrir o texto. `children` fica por cima da foto (selos de situação e formato).
 */
export function CapaModalidadeFestival({
  modalidade: m,
  sizes,
  proporcao = "aspect-[16/10]",
  children,
}: {
  modalidade: Modalidade;
  sizes: string;
  proporcao?: string;
  children?: React.ReactNode;
}) {
  const cor = corOnda[m.cor];
  const foto = fotoModalidade(m);
  return (
    <>
      <div className={cx("relative overflow-hidden", proporcao, !foto && cor.faixa)}>
        {foto ? (
          <Image
            src={foto.src}
            alt=""
            fill
            sizes={sizes}
            style={{ objectPosition: foto.posicao }}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <>
            <Image src="/marca/ondas.png" alt="" fill sizes="400px" className="object-cover object-bottom opacity-35 mix-blend-multiply" />
            <span className={cx("absolute inset-0 flex items-center justify-center", textoFaixa[m.cor])}>
              <PictogramaModalidade
                modalidade={m}
                tamanho={96}
                className="transition-transform duration-500 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
            </span>
          </>
        )}
        {children}
      </div>

      {/* Faixa na cor da modalidade e o selo com o ícone, metade sobre a foto, metade sobre o corpo. */}
      <div aria-hidden className={cx("relative h-1.5", cor.faixa)}>
        <span
          className={cx(
            "absolute -top-7 left-5 flex size-14 items-center justify-center rounded-full shadow-[0_4px_12px_-2px_rgb(15_47_87/0.25)] ring-4 ring-white",
            cor.faixa,
            textoFaixa[m.cor],
          )}
        >
          <PictogramaModalidade modalidade={m} tamanho={40} />
        </span>
      </div>
    </>
  );
}
