import { useId } from "react";
import { Icone } from "@/components/ui/Icone";
import { cx } from "@/lib/estilos";
import type { Jogo, NomeIcone } from "@/lib/tipos";

export const cartao = "flex flex-col gap-4 cartao p-5";

/** Rótulo + campo. `children` recebe o id para ligar o rótulo ao campo. */
export function Campo({ rotulo, className, children }: { rotulo: string; className?: string; children: (id: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className={cx("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      {children(id)}
    </div>
  );
}

/** Campo numérico vazio vira `null` (placar ainda não lançado). */
export function numeroOuVazio(valor: string): number | null {
  return valor.trim() === "" ? null : Number(valor);
}

export function novoId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `novo-${Math.random().toString(36).slice(2)}`;
}

export function jogoNovo(parcial: Partial<Jogo> = {}): Jogo {
  return { id: novoId(), rodada: 1, dataISO: "", horario: "", local: "", mandante: "", visitante: "", golsMandante: null, golsVisitante: null, penaltis: null, ...parcial };
}

/** Botão só com ícone (subir, descer, remover), com nome para leitor de tela. */
export function BotaoIcone({
  icone,
  rotulo,
  onClick,
  disabled,
  perigo,
  girar,
}: {
  icone: NomeIcone;
  rotulo: string;
  onClick: () => void;
  disabled?: boolean;
  perigo?: boolean;
  /** Vira o ícone de cabeça para baixo (seta para cima a partir da seta para baixo). */
  girar?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={rotulo}
      title={rotulo}
      className={cx(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-linha bg-white transition-colors disabled:cursor-not-allowed disabled:opacity-35",
        perigo ? "text-pink-profundo hover:border-pink-escuro hover:bg-pink-claro" : "text-tinta-2 hover:border-azul hover:bg-nevoa",
      )}
    >
      <Icone nome={icone} tamanho={18} className={girar ? "rotate-180" : undefined} />
    </button>
  );
}
