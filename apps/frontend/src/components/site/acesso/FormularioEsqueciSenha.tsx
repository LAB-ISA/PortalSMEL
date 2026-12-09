"use client";

import Link from "next/link";
import { useActionState } from "react";
import { esqueciSenha } from "@/app/(acesso)/acoes";
import { AvisoErro, AvisoOk, CampoAcesso } from "@/components/site/acesso/CampoAcesso";
import { CaixaAcesso, TituloAcesso } from "@/components/site/acesso/CartaoAcesso";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

export function FormularioEsqueciSenha() {
  const [estado, acao, enviando] = useActionState(esqueciSenha, estadoInicial);
  return (
    <>
      <TituloAcesso titulo="Esqueci minha senha" subtitulo="Informe o e-mail da sua conta. Enviaremos um link para criar uma senha nova." />
      <CaixaAcesso>
        <div className="acesso-cascata flex flex-col gap-6">
      {estado.ok ? (
        <AvisoOk texto={`${estado.mensagem} O link vale por 30 minutos.`} />
      ) : (
        <form action={acao} className="flex flex-col gap-4" noValidate>
          <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} erro={estado.erros?.email} />
          <AvisoErro texto={estado.erro} />
          <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
            {enviando ? "Enviando…" : "Enviar link"}
          </button>
        </form>
      )}
      <Link href="/entrar" className="-my-3 py-3 text-center text-sm font-bold text-tinta hover:underline">
        Voltar para o login
      </Link>
        </div>
      </CaixaAcesso>
    </>
  );
}
