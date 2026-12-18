"use client";

import { useEffect, useState } from "react";

/** Para os telões: a TV não apaga no meio do jogo, e diz se a tela já está cheia. */
export function useTelaAcesa(): boolean {
  const [cheia, setCheia] = useState(false);

  useEffect(() => {
    let trava: WakeLockSentinel | null = null;
    const pedir = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then(
        (t) => (trava = t),
        () => undefined,
      );
    };
    const aoMudar = () => setCheia(!!document.fullscreenElement);
    pedir();
    document.addEventListener("visibilitychange", pedir);
    document.addEventListener("fullscreenchange", aoMudar);
    return () => {
      document.removeEventListener("visibilitychange", pedir);
      document.removeEventListener("fullscreenchange", aoMudar);
      void trava?.release().catch(() => undefined);
    };
  }, []);

  return cheia;
}
