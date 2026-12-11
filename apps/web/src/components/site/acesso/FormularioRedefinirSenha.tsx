"use client";

import Link from "next/link";
import { useActionState } from "react";
import { redefinirSenha } from "@/app/(acesso)/acoes";
import { AvisoErro, CampoSenha } from "@/components/site/acesso/CampoAcesso";
import { CaixaAcesso, TituloAcesso } from "@/components/site/acesso/CartaoAcesso";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

export function FormularioRedefinirSenha({ token }: { token: string }) {
  const [estado, acao, enviando] = useActionState(redefinirSenha, estadoInicial);
  return (
    <>
      <TituloAcesso titulo="Criar senha nova" subtitulo="Escolha uma senha que você não usa em outros sites." />
      <CaixaAcesso>
        <div className="acesso-cascata flex flex-col gap-6">
      {token ? (
        <form action={acao} className="flex flex-col gap-4" noValidate>
          <input type="hidden" name="token" value={token} />
          <CampoSenha id="senha" rotulo="Senha nova" autoComplete="new-password" ajuda="Pelo menos 8 caracteres, com letras e números." erro={estado.erros?.senha} />
          <CampoSenha id="confirmacao" rotulo="Repita a senha nova" autoComplete="new-password" erro={estado.erros?.confirmacao} />
          <AvisoErro texto={estado.erro} />
          <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
            {enviando ? "Salvando…" : "Salvar senha nova"}
          </button>
        </form>
      ) : (
        <AvisoErro texto="Link de recuperação incompleto. Abra o link do e-mail de novo." />
      )}
      {(estado.erro || !token) && (
        <Link href="/esqueci-senha" className="text-center text-sm font-bold text-azul hover:underline">
          Pedir outro link
        </Link>
      )}
        </div>
      </CaixaAcesso>
    </>
  );
}
