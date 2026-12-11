import { MenuUsuarioPainel } from "@/components/admin/MenuUsuarioPainel";
import { exigirAdmin } from "@/lib/api/admin";
import { usuarioDaBarra } from "@/lib/painel-usuario";

/** Pessoa da organização logada, no rodapé da barra lateral, com o menu da conta. Sem sessão válida, volta ao login do painel. */
export async function UsuarioPainel() {
  const { admin } = await exigirAdmin();
  return <MenuUsuarioPainel usuario={usuarioDaBarra(admin)} />;
}

export function UsuarioPainelCarregando() {
  return (
    <div aria-hidden className="flex animate-pulse items-center gap-3 rounded-xl px-3 py-2">
      <span className="h-9 w-9 shrink-0 rounded-full bg-white/20" />
      <span className="flex flex-1 flex-col gap-1.5">
        <span className="h-3.5 w-3/4 rounded bg-white/20" />
        <span className="h-3 w-1/2 rounded bg-white/10" />
      </span>
    </div>
  );
}
