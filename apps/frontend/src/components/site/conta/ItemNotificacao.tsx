import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import { ICONE_NOTIFICACAO, type NotificacaoNaTela } from "@/lib/notificacoes";

/**
 * Uma notificação: ícone, título curto, uma linha de detalhe, quando aconteceu e o link para resolver.
 * A linha inteira é o link. Não lida leva um ponto azul (e "nova" para leitor de tela); urgente fica em rosa.
 */
export function ItemNotificacao({ n, compacto = false, aoEscolher }: { n: NotificacaoNaTela; compacto?: boolean; aoEscolher?: () => void }) {
  return (
    <Link
      href={n.href}
      onClick={aoEscolher}
      className={cx(
        "group/notif flex items-start gap-3 rounded-lg transition-colors hover:bg-azul-claro/60 focus-visible:bg-azul-claro/60",
        compacto ? "px-3 py-2.5" : "px-3 py-3 sm:px-4",
        !n.lida && "bg-azul-claro/35",
      )}
    >
      <span
        aria-hidden
        className={cx(
          "mt-0.5 flex shrink-0 items-center justify-center rounded-full",
          compacto ? "h-9 w-9" : "h-10 w-10",
          n.urgente ? "bg-pink-claro text-pink-profundo" : n.tipo === "documento_aprovado" ? "bg-verde-claro text-verde-escuro" : "bg-azul-claro text-azul-escuro",
        )}
      >
        <Icone nome={ICONE_NOTIFICACAO[n.tipo]} tamanho={compacto ? 17 : 19} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-start justify-between gap-2">
          <span className={cx("font-bold leading-snug text-tinta", compacto ? "text-sm" : "text-[0.95rem]")}>
            {!n.lida && <span className="sr-only">Nova: </span>}
            {n.titulo}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 pt-0.5 text-xs font-semibold text-tinta-3">
            {n.quando}
            {!n.lida && <span aria-hidden className="h-2 w-2 rounded-full bg-azul" />}
          </span>
        </span>
        <span className={cx("text-tinta-2", compacto ? "line-clamp-2 text-xs leading-relaxed" : "text-sm leading-relaxed")}>{n.detalhe}</span>
        {n.acao && !compacto && (
          <span className="mt-1 inline-flex items-center gap-1 text-sm font-bold text-azul group-hover/notif:underline">
            {n.acao} <Icone nome="seta" tamanho={14} />
          </span>
        )}
      </span>
    </Link>
  );
}
