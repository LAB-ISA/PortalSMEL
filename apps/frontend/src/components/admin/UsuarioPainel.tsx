import { sairAdmin } from "@/app/admin/acoes";
import { Icone } from "@/components/ui/Icone";
import { exigirAdmin } from "@/lib/api/admin";
import { usuarioDaBarra } from "@/lib/painel-usuario";

/** Pessoa da organização logada, no rodapé da barra lateral. Sem sessão válida, volta ao login do painel. */
export async function UsuarioPainel() {
  const { admin } = await exigirAdmin();
  const u = usuarioDaBarra(admin);
  return (
    <div className="flex items-center gap-3 rounded-xl px-3 py-2">
      <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amarelo text-sm font-bold text-tinta">
        {u.iniciais}
      </span>
      <span className="flex min-w-0 flex-1 flex-col" title={u.email}>
        <span className="truncate text-sm font-bold text-white">{u.nome}</span>
        <span className="truncate text-xs text-white/80">{u.papel}</span>
      </span>
      <form action={sairAdmin}>
        <button type="submit" aria-label="Sair" className="flex h-10 w-10 items-center justify-center rounded-xl text-white/80 hover:bg-white/10">
          <Icone nome="sair" tamanho={18} />
        </button>
      </form>
    </div>
  );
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
