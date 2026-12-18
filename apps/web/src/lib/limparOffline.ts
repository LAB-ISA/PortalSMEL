/** Ao sair da conta: as telas do controle guardadas no aparelho somem (a fila de toques ainda não enviados fica). */
export async function limparGuardadoOffline(): Promise<void> {
  try {
    if ("caches" in window) for (const nome of await caches.keys()) if (nome.startsWith("smel-paginas-")) await caches.delete(nome);
    (await navigator.serviceWorker?.getRegistration("/admin/"))?.active?.postMessage({ tipo: "limpar" });
  } catch {
    // sem suporte: nada guardado para limpar
  }
}
