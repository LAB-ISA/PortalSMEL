import { Icone } from "./Icone";
import { cx, nomeFormato, statusDocumento, statusInscricao } from "@/lib/estilos";
import type { Categoria, Formato, Modalidade, StatusDocumento, StatusInscricao } from "@/lib/tipos";
import { unidadeVaga, vagasRestantes } from "@/lib/portal";

export function StatusSelo({ status, className }: { status: StatusInscricao; className?: string }) {
  const s = statusInscricao[status];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-bold ring-1 ring-inset",
        s.classe,
        className,
      )}
    >
      <Icone nome={s.icone} tamanho={14} traco={2.2} />
      {s.rotulo}
    </span>
  );
}

export function DocumentoSelo({ status }: { status: StatusDocumento }) {
  const s = statusDocumento[status];
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-bold ring-1 ring-inset", s.classe)}>
      <Icone nome={s.icone} tamanho={14} traco={2.2} />
      {s.rotulo}
    </span>
  );
}

export function FormatoSelo({ formato, className }: { formato: Formato; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-sm bg-white px-2 py-0.5 text-xs font-bold text-marinho ring-1 ring-linha", className)}>
      <Icone nome={formato === "individual" ? "cracha" : "pessoas"} tamanho={13} traco={2.2} />
      {nomeFormato[formato]}
    </span>
  );
}

/** Indicador de vagas: barra + texto. Cores fixas por situação, sempre com texto. */
export function IndicadorVagas({ categoria, modalidade, compacto }: { categoria: Categoria; modalidade: Modalidade; compacto?: boolean }) {
  const restantes = vagasRestantes(categoria);
  const ocupacao = categoria.vagas ? Math.min(100, Math.round((categoria.inscritos / categoria.vagas) * 100)) : 100;
  const lotada = restantes === 0;
  const ultimas = !lotada && restantes / categoria.vagas <= 0.2;
  const cor = lotada ? "bg-tinta-3" : ultimas ? "bg-laranja" : "bg-verde";
  const texto = lotada
    ? categoria.listaEspera > 0
      ? `Lotada · ${categoria.listaEspera} na lista de espera`
      : "Lotada"
    : `${restantes} ${unidadeVaga(modalidade, restantes)} ${restantes === 1 ? "restante" : "restantes"}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className={cx("flex items-baseline justify-between gap-2", compacto ? "text-xs" : "text-sm")}>
        <span className={cx("font-bold", lotada ? "text-tinta-2" : ultimas ? "text-laranja-escuro" : "text-verde-escuro")}>
          {texto}
        </span>
        <span className="text-tinta-3 tabular-nums">
          {categoria.inscritos}/{categoria.vagas}
        </span>
      </div>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-nevoa"
        role="progressbar"
        aria-label={`Ocupação de ${categoria.nome}`}
        aria-valuemin={0}
        aria-valuemax={categoria.vagas}
        aria-valuenow={categoria.inscritos}
      >
        <div className={cx("h-full rounded-full", cor)} style={{ width: `${ocupacao}%` }} />
      </div>
    </div>
  );
}
