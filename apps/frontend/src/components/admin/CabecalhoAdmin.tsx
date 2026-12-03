/** Título das páginas do painel, com ações opcionais à direita. */
export function CabecalhoAdmin({ titulo, descricao, acoes }: { titulo: string; descricao?: string; acoes?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold leading-tight text-azul-escuro sm:text-4xl">{titulo}</h1>
        {descricao && <p className="max-w-2xl text-tinta-2">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  );
}

/** Bloco de número em destaque (rótulo, valor e variação opcional). */
export function Indicador({
  rotulo,
  valor,
  detalhe,
  tom = "neutro",
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  tom?: "neutro" | "bom" | "atencao";
}) {
  return (
    <div className="flex flex-col gap-1 rounded-3xl border border-linha bg-white p-4 sm:p-5">
      <span className="text-sm font-semibold text-tinta-3">{rotulo}</span>
      <span className="text-3xl font-semibold leading-tight text-tinta sm:text-4xl">{valor}</span>
      {detalhe && (
        <span
          className={
            tom === "bom" ? "text-sm font-semibold text-turquesa-escuro" : tom === "atencao" ? "text-sm font-semibold text-laranja-escuro" : "text-sm text-tinta-3"
          }
        >
          {detalhe}
        </span>
      )}
    </div>
  );
}
