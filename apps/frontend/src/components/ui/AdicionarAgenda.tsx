import type { ProvaAgenda } from "@/lib/agenda";
import { linkGoogleAgenda } from "@/lib/agenda";
import { botao, cx } from "@/lib/estilos";
import { Icone } from "./Icone";

/** "Adicionar ao calendário": Google Agenda e o arquivo .ics (Apple, Outlook, Android). */
export function AdicionarAgenda({ prova, eventoSlug, modalidadeSlug, className }: { prova: ProvaAgenda; eventoSlug: string; modalidadeSlug: string; className?: string }) {
  return (
    <div className={cx("flex flex-wrap items-center gap-2", className)}>
      <span className="flex items-center gap-1.5 text-sm font-semibold text-tinta-2">
        <Icone nome="calendario" tamanho={18} /> Adicionar ao calendário:
      </span>
      <a href={linkGoogleAgenda(prova)} target="_blank" rel="noopener noreferrer" className={botao("secundario", "sm")}>
        Google Agenda<span className="sr-only"> (abre em outra aba)</span>
      </a>
      <a href={`/agenda/${eventoSlug}/${modalidadeSlug}`} download className={botao("secundario", "sm")}>
        Apple, Outlook e outros (.ics)
      </a>
    </div>
  );
}
