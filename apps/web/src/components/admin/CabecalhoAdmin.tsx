/**
 * Título das páginas do painel, sempre no mesmo padrão: título, uma linha de explicação e a ação principal à direita.
 * Use `rotuloAcima` para dizer onde a pessoa está (ex.: o nome do evento) sem repetir no título.
 */
export function CabecalhoAdmin({
  titulo,
  descricao,
  acoes,
  rotuloAcima,
}: {
  titulo: string;
  descricao?: string;
  acoes?: React.ReactNode;
  rotuloAcima?: string;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-marinho/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1">
        {rotuloAcima && <span className="text-sm font-semibold text-azul">{rotuloAcima}</span>}
        <h1 className="text-3xl font-bold leading-tight text-marinho sm:text-4xl">{titulo}</h1>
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
    <div className="cartao flex flex-col gap-1 p-4 sm:p-5">
      <span className="text-sm font-semibold text-tinta-3">{rotulo}</span>
      <span className="text-3xl font-bold leading-tight text-marinho sm:text-4xl">{valor}</span>
      {detalhe && (
        <span
          className={
            tom === "bom" ? "text-sm font-semibold text-verde-escuro" : tom === "atencao" ? "text-sm font-semibold text-laranja-escuro" : "text-sm text-tinta-3"
          }
        >
          {detalhe}
        </span>
      )}
    </div>
  );
}

/** Aviso de seção ainda sem dados para este evento (nada é inventado: diz o que falta e o que fazer). */
export function SemDados({ titulo, texto, children }: { titulo: string; texto: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-marinho/15 bg-white px-6 py-12 text-center">
      <p className="text-lg font-bold text-marinho">{titulo}</p>
      <p className="max-w-md text-sm text-tinta-2">{texto}</p>
      {children}
    </div>
  );
}
