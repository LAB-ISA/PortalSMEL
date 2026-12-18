import { exigirAdmin } from "@/lib/api/admin";
import { SincronizadorOffline } from "./chaveamento/SincronizadorOffline";

/** Lê a sessão no servidor (o aparelho só envia os toques de quem está logado) e liga o envio em segundo plano. */
export async function SincronizadorDoPainel() {
  const { admin } = await exigirAdmin();
  return <SincronizadorOffline adminId={admin.id} />;
}
