"use client";

import { useActionState } from "react";
import { confirmarCodigo, reenviarCodigo, usarOutraConta } from "@/app/(acesso)/acoes-codigo";
import { AvisoErro, AvisoOk, CampoAcesso } from "@/components/site/acesso/CampoAcesso";
import { CaixaAcesso, TituloAcesso } from "@/components/site/acesso/CartaoAcesso";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

export function FormularioCodigo({ emailMascarado, volta }: { emailMascarado: string; volta?: string }) {
  const [estado, acao, enviando] = useActionState(confirmarCodigo, estadoInicial);
  const [reenvio, reenviar, reenviando] = useActionState(reenviarCodigo, estadoInicial);

  return (
    <>
      <TituloAcesso titulo="Código de acesso" subtitulo={`Digite o código que enviamos para ${emailMascarado}. Ele vale por 10 minutos.`} />
      <CaixaAcesso>
        <div className="acesso-cascata flex flex-col gap-6">
          <form action={acao} className="flex flex-col gap-4" noValidate>
            {volta && <input type="hidden" name="volta" value={volta} />}
            <CampoAcesso
              id="codigo"
              rotulo="Código"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              autoFocus
              ajuda="Este navegador fica lembrado por 30 dias depois do código."
              erro={estado.erros?.codigo}
            />
            <AvisoErro texto={estado.erro} />
            <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
              {enviando ? "Conferindo…" : "Entrar"}
            </button>
          </form>

          <form action={reenviar} className="flex flex-col gap-3">
            {reenvio.ok && <AvisoOk texto={reenvio.mensagem ?? "Enviamos um código novo."} />}
            <AvisoErro texto={reenvio.erro} />
            <button type="submit" disabled={reenviando} className={botao("secundario")}>
              {reenviando ? "Enviando…" : "Reenviar código"}
            </button>
          </form>

          <form action={usarOutraConta}>
            <button type="submit" className="-my-3 w-full py-3 text-center text-sm font-bold text-tinta hover:underline">
              Usar outra conta
            </button>
          </form>
        </div>
      </CaixaAcesso>
    </>
  );
}
