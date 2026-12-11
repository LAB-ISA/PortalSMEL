import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { TarefaDoDia } from "@/lib/hoje";

/** "O que fazer hoje" na entrada do painel: uma linha por tarefa, com o link para a tela que resolve. */
export function TarefasDoDia({ tarefas }: { tarefas: TarefaDoDia[] }) {
  return (
    <section aria-labelledby="titulo-hoje" className="flex flex-col gap-4">
      <h2 id="titulo-hoje" className="text-2xl font-bold text-marinho">
        O que fazer hoje
      </h2>
      {tarefas.length === 0 ? (
        <p className="cartao flex items-center gap-3 p-4 text-sm text-tinta-2">
          <Icone nome="check" className="text-verde-escuro" /> Nada pendente agora. Documentos, prazos e vagas estão em dia.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tarefas.map((t) => (
            <li key={`${t.href}|${t.texto}`}>
              <Link
                href={t.href}
                className={cx(
                  "cartao flex items-center gap-4 p-4 hover:bg-nevoa",
                  t.urgente && "border-l-4 border-l-pink-escuro",
                )}
              >
                <span
                  className={cx(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    t.urgente ? "bg-pink-claro text-pink-profundo" : "bg-azul-claro text-azul-escuro",
                  )}
                >
                  <Icone nome={t.urgente ? "relogio" : t.href.endsWith("/documentos") ? "documento" : "camadas"} tamanho={20} />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-bold text-marinho">
                    {t.urgente && <span className="sr-only">Urgente: </span>}
                    {t.texto}
                  </span>
                  <span className="text-sm text-tinta-2">{t.evento}</span>
                </span>
                <Icone nome="seta" tamanho={18} className="shrink-0 text-marinho" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
