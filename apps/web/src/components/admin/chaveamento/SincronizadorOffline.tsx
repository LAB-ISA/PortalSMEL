"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cx } from "@/lib/estilos";
import { sincronizar, useFilaOffline } from "@/lib/useFilaOffline";

const assinarRede = (aviso: () => void) => {
  window.addEventListener("online", aviso);
  window.addEventListener("offline", aviso);
  return () => {
    window.removeEventListener("online", aviso);
    window.removeEventListener("offline", aviso);
  };
};

/** De quanto em quanto tempo tenta enviar o que ficou guardado (o sinal pode voltar sem o navegador avisar). */
const TENTAR_MS = 15_000;
/** Quanto tempo o "Tudo enviado" fica na tela. */
const ENVIADO_MS = 4_000;

/**
 * Fica em todas as telas do painel: registra o serviço que guarda o Controle de Partidas para abrir sem sinal, envia os
 * toques guardados assim que dá e mostra o estado: sem internet, enviando, tudo enviado ou conflito para resolver.
 */
export function SincronizadorOffline({ adminId }: { adminId: string }) {
  const fila = useFilaOffline();
  const online = useSyncExternalStore(assinarRede, () => navigator.onLine, () => true);
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/admin-sw.js", { scope: "/admin/", updateViaCache: "none" }).catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    const tentar = () => void sincronizar(adminId);
    tentar();
    const id = window.setInterval(tentar, TENTAR_MS);
    const aoVoltar = () => document.visibilityState === "visible" && tentar();
    window.addEventListener("online", tentar);
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("online", tentar);
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [adminId]);

  useEffect(() => {
    if (!fila.enviadoEm) return;
    // Só o aviso passageiro de "Tudo enviado": o estado muda dentro do temporizador, não no corpo do efeito.
    const ligar = window.setTimeout(() => setEnviado(true), 0);
    const desligar = window.setTimeout(() => setEnviado(false), ENVIADO_MS);
    return () => {
      window.clearTimeout(ligar);
      window.clearTimeout(desligar);
    };
  }, [fila.enviadoEm]);

  const minhas = fila.ops.filter((o) => o.adminId === adminId);
  const pendentes = minhas.filter((o) => o.estado === "pendente").length;
  const conflitos = minhas.filter((o) => o.estado === "conflito");

  let texto: string | null = null;
  let alerta = true;
  let href: string | undefined;
  if (conflitos.length) {
    const partidas = new Set(conflitos.map((o) => `${o.categoriaId}/${o.partidaId}`)).size;
    texto = `${partidas} ${partidas === 1 ? "conflito" : "conflitos"} para resolver`;
    href = conflitos[0].href;
  } else if (pendentes && !online) texto = `Sem internet: ${pendentes} ${pendentes === 1 ? "esperando" : "esperando"}`;
  else if (pendentes && fila.sincronizando) texto = `Enviando ${pendentes}…`;
  else if (pendentes) texto = `${pendentes} esperando para enviar`;
  else if (enviado) {
    texto = "Tudo enviado";
    alerta = false;
  }

  if (!texto) return null;
  return (
    <p role="status" className={cx("fixed bottom-3 right-3 z-40 max-w-[calc(100vw-1.5rem)] rounded-full px-4 py-2 text-sm font-bold shadow-lg print:hidden", alerta ? "bg-pink-profundo text-white" : "bg-verde-escuro text-white")}>
      {href ? (
        <Link href={href} className="underline">
          {texto}
        </Link>
      ) : (
        texto
      )}
    </p>
  );
}
