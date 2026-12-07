import { cx } from "@/lib/estilos";

/** Cartão branco das telas de acesso (entrar, senha, confirmação). */
export function CartaoAcesso({ children, largo = false }: { children: React.ReactNode; largo?: boolean }) {
  return (
    <div className={cx("w-full self-start rounded-xl border border-linha bg-white p-6 shadow-[0_6px_24px_rgba(31,79,134,0.08)] sm:p-8", largo ? "max-w-lg" : "max-w-md")}>
      {children}
    </div>
  );
}

/** Esqueleto enquanto o conteúdo que depende da URL carrega. */
export function CartaoAcessoCarregando() {
  return (
    <CartaoAcesso>
      <div aria-hidden className="flex animate-pulse flex-col gap-4">
        <div className="h-11 rounded-full bg-nevoa" />
        <div className="h-10 w-2/3 rounded bg-nevoa" />
        <div className="h-12 rounded bg-nevoa" />
        <div className="h-12 rounded bg-nevoa" />
        <div className="h-14 rounded bg-nevoa" />
      </div>
      <span className="sr-only">Carregando…</span>
    </CartaoAcesso>
  );
}
