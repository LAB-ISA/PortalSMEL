import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import type { Modalidade } from "@/lib/tipos";
import { hrefModalidade } from "@/lib/portal";

// Quantas vezes a lista se repete no trilho. O trilho anda metade do caminho por volta,
// então metade das cópias precisa cobrir a tela mais larga sem sobrar espaço vazio.
const COPIAS = 4;

/** Faixa contínua com as modalidades cadastradas. Cada nome leva à página da modalidade. */
export function FaixaModalidades({ modalidades }: { modalidades: Modalidade[] }) {
  return (
    <section aria-label="Modalidades do festival" className="faixa relative z-10 overflow-hidden bg-tinta">
      <div className="faixa-trilho flex w-max py-3.5 md:py-5">
        {Array.from({ length: COPIAS }, (_, copia) => (
          <ul key={copia} className={copia > 0 ? "faixa-copia flex shrink-0" : "flex shrink-0"} inert={copia > 0}>
            {modalidades.map((m) => (
              <li key={m.id}>
                <Link
                  href={hrefModalidade(m)}
                  className="group titulo inline-flex items-center gap-2.5 whitespace-nowrap rounded-lg px-[18px] text-[1.375rem] leading-tight text-white transition-colors duration-200 hover:text-amarelo focus-visible:outline-amarelo md:gap-3.5 md:px-7 md:text-[1.875rem]"
                >
                  <Icone nome={m.icone} tamanho={26} traco={2} className="shrink-0 text-amarelo" />
                  <span className="decoration-2 underline-offset-[6px] group-hover:underline">{m.nome}</span>
                  {m.situacao === "em_breve" && (
                    <span className="rounded-full border border-amarelo px-2.5 py-1 font-sans text-xs font-semibold text-amarelo">em breve</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </section>
  );
}
