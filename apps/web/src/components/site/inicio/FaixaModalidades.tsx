import Link from "next/link";
import { fonteVitrine } from "@/components/ui/fonteVitrine";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { circuloSobreRoxo, cx } from "@/lib/estilos";
import type { Modalidade } from "@/lib/tipos";
import { hrefModalidade } from "@/lib/portal";

// Quantas vezes a lista se repete no trilho. O trilho anda metade do caminho por volta,
// então metade das cópias precisa cobrir a tela mais larga sem sobrar espaço vazio.
const COPIAS = 4;

/** Fio com as cores do Festival, em cima e embaixo da faixa: um padrão que se repete, sem depender da largura dos nomes. */
function FioCores() {
  return (
    <div
      aria-hidden
      className="h-1.5 bg-[repeating-linear-gradient(90deg,var(--color-turquesa)_0_32px,var(--color-amarelo)_32px_64px,var(--color-laranja)_64px_96px,var(--color-magenta)_96px_128px,var(--color-ciano)_128px_160px)]"
    />
  );
}


/**
 * Faixa contínua com as modalidades cadastradas, no roxo do Festival.
 * Cada modalidade aparece com o ícone dentro de um círculo na cor dela e leva à página da modalidade.
 */
export function FaixaModalidades({ modalidades }: { modalidades: Modalidade[] }) {
  return (
    <section aria-label="Modalidades do festival" className="faixa relative z-10 overflow-hidden bg-roxo">
      <FioCores />
      <div className="faixa-trilho flex w-max py-3 md:py-4">
        {Array.from({ length: COPIAS }, (_, copia) => (
          // As cópias existem só para o trilho não ter buraco. Elas continuam clicáveis com o mouse,
          // mas ficam fora do leitor de tela e do Tab, para a lista não ser lida quatro vezes.
          <ul
            key={copia}
            aria-hidden={copia > 0 || undefined}
            className={cx("flex shrink-0 items-center gap-12 pr-12 md:gap-16 md:pr-16", copia > 0 && "faixa-copia")}
          >
            {modalidades.map((m) => (
              <li key={m.id} className="flex">
                <Link
                  href={hrefModalidade(m)}
                  tabIndex={copia > 0 ? -1 : undefined}
                  className={`${fonteVitrine} group inline-flex items-center gap-3 whitespace-nowrap rounded-lg text-[1.375rem] leading-tight text-white transition-colors duration-200 hover:text-amarelo focus-visible:outline-amarelo md:gap-3.5 md:text-[1.875rem]`}
                >
                  <span
                    className={cx(
                      "flex size-10 shrink-0 items-center justify-center rounded-full ring-2 ring-white/90 transition-transform duration-200 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 md:size-12",
                      circuloSobreRoxo(m.cor),
                    )}
                  >
                    <PictogramaModalidade modalidade={m} tamanho={28} />
                  </span>
                  <span className="leading-none decoration-2 underline-offset-[6px] group-hover:underline">{m.nome}</span>
                  {m.situacao === "em_breve" && (
                    <span className="self-center rounded-full bg-amarelo px-2.5 py-1.5 font-sans text-xs font-bold leading-none text-tinta">em breve</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
      <FioCores />
    </section>
  );
}
