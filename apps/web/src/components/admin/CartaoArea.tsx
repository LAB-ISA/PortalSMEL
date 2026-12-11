import Image from "next/image";
import Link from "next/link";
import { Foto } from "@/components/ui/Foto";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { IdentidadeVisual, NomeIcone } from "@/lib/tipos";

/**
 * Cartão de um evento ou projeto na tela inicial do painel, no modelo dos cartões do site:
 * imagem em cima (logo na cor do evento, quando ele tem identidade própria), situação no canto,
 * nome, data e os números que pedem atenção. O cartão inteiro abre a área do evento ou projeto.
 */
export function CartaoArea({
  href,
  nome,
  imagem,
  icone,
  identidade,
  situacao,
  linhas,
  numeros,
  alertas = [],
}: {
  href: string;
  nome: string;
  imagem?: string;
  /** Ícone da capa padrão quando não há foto. */
  icone?: NomeIcone;
  identidade?: IdentidadeVisual;
  situacao: { rotulo: string; classe: string };
  linhas: { icone: "calendario" | "pino" | "pessoas"; texto: string }[];
  numeros: { rotulo: string; valor: string }[];
  alertas?: string[];
}) {
  return (
    <Link
      href={href}
      className="cartao group flex h-full flex-col overflow-hidden transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-[0_2px_4px_rgb(15_47_87/0.10),0_20px_40px_-10px_rgb(15_47_87/0.28)] focus-visible:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0"
    >
      <div className="relative aspect-[16/7] overflow-hidden" style={identidade?.logo ? { backgroundColor: identidade.corPrincipal } : undefined}>
        {identidade?.logo ? (
          <Image src={identidade.logo} alt="" fill sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw" className="object-contain p-5" />
        ) : (
          <Foto src={imagem} icone={icone} sizes="(min-width: 1280px) 400px, (min-width: 768px) 50vw, 100vw" className="h-full w-full" />
        )}
        <span className={cx("absolute right-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-sm", situacao.classe)}>{situacao.rotulo}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <span className="text-lg font-bold leading-tight text-marinho">{nome}</span>
          <Icone
            nome="seta"
            tamanho={20}
            traco={2}
            className="mt-0.5 shrink-0 text-marinho transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0"
          />
        </div>
        <ul className="flex flex-col gap-1 text-sm text-tinta-2">
          {linhas.map((l) => (
            <li key={l.texto} className="flex items-center gap-2">
              <Icone nome={l.icone} tamanho={15} className="shrink-0 text-azul" /> {l.texto}
            </li>
          ))}
        </ul>
        <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-linha pt-3">
          {numeros.map((n) => (
            <div key={n.rotulo} className="flex flex-col">
              <dt className="text-xs text-tinta-3">{n.rotulo}</dt>
              <dd className="text-lg font-bold tabular-nums text-marinho">{n.valor}</dd>
            </div>
          ))}
        </dl>
        {alertas.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {alertas.map((a) => (
              <li key={a} className="inline-flex items-center gap-1 rounded-full bg-amarelo-claro px-2.5 py-1 text-xs font-bold text-amarelo-profundo">
                <Icone nome="sino" tamanho={13} /> {a}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Link>
  );
}
