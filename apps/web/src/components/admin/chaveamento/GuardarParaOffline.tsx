"use client";

import { useEffect, useState } from "react";
import { Icone } from "@/components/ui/Icone";

const MAX_TELAS = 40;

/**
 * Na lista do Controle de Partidas: baixa em segundo plano as telas das partidas que ainda vão acontecer, para
 * abrirem sem sinal, e explica como instalar o painel como app. Só roda com internet e com o serviço do painel ligado.
 */
export function GuardarParaOffline({ hrefs }: { hrefs: string[] }) {
  const [feitas, setFeitas] = useState(0);
  const lista = hrefs.slice(0, MAX_TELAS);
  const chave = lista.join("|");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !navigator.onLine) return;
    let parado = false;
    void (async () => {
      await navigator.serviceWorker.ready;
      // A primeira visita ainda não é controlada pelo serviço: espera ele assumir.
      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((ok) => {
          navigator.serviceWorker.addEventListener("controllerchange", () => ok(), { once: true });
          window.setTimeout(ok, 4_000);
        });
      }
      const alvos = [window.location.pathname + window.location.search, ...chave.split("|").filter(Boolean)];
      let ok = 0;
      for (const href of alvos) {
        if (parado) return;
        try {
          const r = await fetch(href, { credentials: "same-origin", headers: { "X-Smel-Offline": "1" } });
          if (r.ok && !r.redirected) ok++;
        } catch {
          // sem sinal agora: fica para a próxima visita
        }
        if (!parado) setFeitas(ok - 1 < 0 ? 0 : ok - 1);
      }
    })();
    return () => {
      parado = true;
    };
  }, [chave]);

  if (typeof window !== "undefined" && !("serviceWorker" in navigator)) return null;
  return (
    <details className="cartao group p-4 text-sm text-tinta-2 print:hidden">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-marinho [&::-webkit-details-marker]:hidden">
        <Icone nome="chevron" tamanho={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        Usar sem sinal
        {lista.length > 0 && (
          <span className="font-normal text-tinta-2">
            · {feitas} de {lista.length} partidas guardadas neste aparelho
          </span>
        )}
      </summary>
      <div className="flex flex-col gap-2 pt-2">
        <p>Com internet, abra esta lista e espere as partidas serem guardadas. Depois, sem sinal, dá para abrir a partida, iniciar, marcar pontos, pausar e finalizar. Tudo é enviado sozinho quando o sinal voltar.</p>
        <p>
          Para abrir como um app: no Android, no Chrome, toque nos três pontos e em <strong>Instalar app</strong>. No iPhone, no Safari, toque em Compartilhar e em <strong>Adicionar à Tela de Início</strong>.
        </p>
      </div>
    </details>
  );
}
