"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { criarConta, entrar, reenviarConfirmacao } from "@/app/(acesso)/acoes";
import { AvisoErro, AvisoOk, CampoAcesso, CampoSenha } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

type Aba = "entrar" | "criar";

/** Botão "reenviar link de confirmação" para um e-mail; mostra o retorno da API. */
function ReenviarConfirmacao({ email, rotulo }: { email: string; rotulo: string }) {
  const [estado, acao, enviando] = useActionState(reenviarConfirmacao, estadoInicial);
  return (
    <form action={acao} className="flex flex-col gap-2">
      <input type="hidden" name="email" value={email} />
      <button type="submit" disabled={enviando} className={botao("fantasma")}>
        {enviando ? "Enviando…" : rotulo}
      </button>
      <AvisoOk texto={estado.mensagem} />
      <AvisoErro texto={estado.erro} />
    </form>
  );
}

function FormEntrar({ volta, senhaRedefinida }: { volta?: string; senhaRedefinida?: boolean }) {
  const [estado, acao, enviando] = useActionState(entrar, estadoInicial);
  return (
    <div className="flex flex-col gap-4">
      {senhaRedefinida && <AvisoOk texto="Senha redefinida. Entre com a nova senha." />}
      <form action={acao} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="volta" value={volta ?? ""} />
        <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} required />
        <CampoSenha
          id="senha"
          rotulo="Senha"
          autoComplete="current-password"
          extra={
            <Link href="/esqueci-senha" className="text-sm font-semibold text-pink-escuro hover:underline">
              Esqueci minha senha
            </Link>
          }
        />
        {!estado.naoConfirmado && <AvisoErro texto={estado.erro} />}
        <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
          {enviando ? "Entrando…" : "Entrar"}
        </button>
      </form>
      {estado.naoConfirmado && estado.email && (
        <div className="flex flex-col gap-2 rounded-md border border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
          <p className="font-semibold">{estado.erro}</p>
          <ReenviarConfirmacao email={estado.email} rotulo="Reenviar link de confirmação" />
        </div>
      )}
    </div>
  );
}

function FormCriar({ aoCriar }: { aoCriar: (email: string) => void }) {
  const [estado, acao, enviando] = useActionState(async (anterior: typeof estadoInicial, dados: FormData) => {
    const novo = await criarConta(anterior, dados);
    if (novo.ok && novo.email) aoCriar(novo.email);
    return novo;
  }, estadoInicial);
  const erros = estado.erros ?? {};
  const v = estado.valores ?? {};

  return (
    <form action={acao} className="flex flex-col gap-4" noValidate>
      <CampoAcesso id="nome" rotulo="Nome completo" autoComplete="name" placeholder="Como está no documento" defaultValue={v.nome} erro={erros.nome} />
      <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} erro={erros.email} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoAcesso id="cpf" rotulo="CPF" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" defaultValue={v.cpf} erro={erros.cpf} />
        <CampoAcesso id="nascimento" rotulo="Data de nascimento" inputMode="numeric" placeholder="dd/mm/aaaa" autoComplete="bday" defaultValue={v.nascimento} erro={erros.nascimento} />
      </div>
      <CampoSenha id="senha" rotulo="Senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres, com letras e números." erro={erros.senha} />
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="termos"
            className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro"
            aria-invalid={Boolean(erros.termos)}
            aria-describedby={erros.termos ? "termos-erro" : undefined}
          />
          <span>
            Li e aceito os <a href="#" className="font-semibold text-pink-escuro underline">termos de uso</a> e a{" "}
            <a href="#" className="font-semibold text-pink-escuro underline">política de privacidade</a>.
          </span>
        </label>
        {erros.termos && (
          <p id="termos-erro" className="text-sm font-semibold text-pink-profundo">
            {erros.termos}
          </p>
        )}
      </div>
      <AvisoErro texto={estado.erro} />
      <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
        {enviando ? "Criando…" : "Criar conta"}
      </button>
    </form>
  );
}

export function FormularioAcesso({ volta, senhaRedefinida }: { volta?: string; senhaRedefinida?: boolean }) {
  const [aba, setAba] = useState<Aba>("entrar");
  const [emailEnviado, setEmailEnviado] = useState<string | null>(null);

  if (emailEnviado) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-turquesa-claro text-turquesa-profundo ring-2 ring-tinta">
          <Icone nome="email" tamanho={30} />
        </span>
        <h1 className="titulo text-4xl text-roxo">Confira seu e-mail</h1>
        <p className="text-tinta-2">
          Enviamos um link de confirmação para <strong className="text-tinta">{emailEnviado}</strong>. Ele vale por 24 horas.
        </p>
        <p className="ajuda">Não chegou? Veja a caixa de spam ou peça outro link.</p>
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              setEmailEnviado(null);
              setAba("entrar");
            }}
            className={botao("principal")}
          >
            Ir para o login
          </button>
          <ReenviarConfirmacao email={emailEnviado} rotulo="Reenviar e-mail" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Acesso" className="grid grid-cols-2 gap-1 rounded-full bg-areia p-1">
        {(
          [
            ["entrar", "Entrar"],
            ["criar", "Criar conta"],
          ] as const
        ).map(([id, rotulo]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={aba === id}
            onClick={() => setAba(id)}
            className={cx("min-h-11 rounded-full text-sm font-bold transition-colors", aba === id ? "bg-tinta text-white" : "text-tinta-2 hover:bg-white")}
          >
            {rotulo}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <h1 className="titulo text-4xl text-roxo">{aba === "entrar" ? "Que bom te ver" : "Crie sua conta"}</h1>
        <p className="text-sm text-tinta-2">
          {aba === "entrar"
            ? "Entre para acompanhar suas inscrições e enviar documentos."
            : "Uma conta serve para todas as inscrições e matrículas do portal. É grátis."}
        </p>
      </div>

      {aba === "entrar" ? <FormEntrar volta={volta} senhaRedefinida={senhaRedefinida} /> : <FormCriar aoCriar={setEmailEnviado} />}

      <p className="text-center text-sm text-tinta-3">
        É da organização?{" "}
        <Link href="/admin/login" className="font-bold text-tinta hover:underline">
          Acesse a área administrativa
        </Link>
      </p>
    </div>
  );
}
