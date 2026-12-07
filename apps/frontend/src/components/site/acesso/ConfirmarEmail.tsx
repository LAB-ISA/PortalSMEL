"use client";

import Link from "next/link";
import { useActionState } from "react";
import { confirmarEmail } from "@/app/(acesso)/acoes";
import { AvisoErro } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

/**
 * Confirma o e-mail só quando a pessoa clica (o token não é gasto por pré-carregamento do link nem por antivírus
 * que abre links de e-mail).
 */
export function ConfirmarEmail({ token }: { token: string }) {
  const [estado, acao, enviando] = useActionState(confirmarEmail, estadoInicial);
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-turquesa-claro text-turquesa-profundo ring-2 ring-tinta">
        <Icone nome="email" tamanho={30} />
      </span>
      <h1 className="titulo text-4xl text-roxo">Confirme seu e-mail</h1>
      {token ? (
        <form action={acao} className="flex w-full flex-col gap-3">
          <input type="hidden" name="token" value={token} />
          <p className="text-tinta-2">Falta um clique para ativar sua conta.</p>
          <AvisoErro texto={estado.erro} />
          <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "w-full")}>
            {enviando ? "Confirmando…" : "Confirmar meu e-mail"}
          </button>
        </form>
      ) : (
        <AvisoErro texto="Link de confirmação incompleto. Abra o link do e-mail de novo." />
      )}
      {(estado.erro || !token) && (
        <Link href="/entrar" className="text-sm font-bold text-pink-escuro hover:underline">
          Pedir outro link
        </Link>
      )}
    </div>
  );
}
