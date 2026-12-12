"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { criarConta, entrar, reenviarConfirmacao } from "@/app/(acesso)/acoes";
import { AvisoErro, AvisoOk, CampoAcesso, CampoSenha } from "@/components/site/acesso/CampoAcesso";
import { CaixaAcesso, TituloAcesso } from "@/components/site/acesso/CartaoAcesso";
import { ModalTermos, type SecaoTermos } from "@/components/site/acesso/ModalTermos";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { MENSAGEM_CODIGO_VENCIDO } from "@/lib/codigo-painel";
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

function FormEntrar({ volta, senhaRedefinida, codigoVencido }: { volta?: string; senhaRedefinida?: boolean; codigoVencido?: boolean }) {
  const [estado, acao, enviando] = useActionState(entrar, estadoInicial);
  return (
    <div className="flex flex-col gap-4">
      {senhaRedefinida && <AvisoOk texto="Senha redefinida. Entre com a nova senha." />}
      {codigoVencido && <AvisoErro texto={MENSAGEM_CODIGO_VENCIDO} />}
      <form action={acao} className="acesso-cascata flex flex-col gap-4" noValidate>
        <input type="hidden" name="volta" value={volta ?? ""} />
        <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} required />
        <CampoSenha
          id="senha"
          rotulo="Senha"
          autoComplete="current-password"
          extra={
            <Link href="/esqueci-senha" className="-my-3 inline-block py-3 text-sm font-semibold text-azul hover:underline">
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

function FormCriar({ aoCriar, diasRetencao }: { aoCriar: (email: string) => void; diasRetencao: number }) {
  const [estado, acao, enviando] = useActionState(async (anterior: typeof estadoInicial, dados: FormData) => {
    const novo = await criarConta(anterior, dados);
    if (novo.ok && novo.email) aoCriar(novo.email);
    return novo;
  }, estadoInicial);
  const [modalTermos, setModalTermos] = useState<SecaoTermos | null>(null);
  const erros = estado.erros ?? {};
  const v = estado.valores ?? {};

  return (
    <>
      <form action={acao} className="acesso-cascata flex flex-col gap-4" noValidate>
        <CampoAcesso id="nome" rotulo="Nome completo" autoComplete="name" placeholder="Como está no documento" defaultValue={v.nome} erro={erros.nome} />
        <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} erro={erros.email} />
        <div className="grid gap-4 sm:grid-cols-2">
          <CampoAcesso id="cpf" rotulo="CPF" mascara="cpf" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" defaultValue={v.cpf} erro={erros.cpf} />
          <CampoAcesso id="nascimento" rotulo="Data de nascimento" mascara="data" inputMode="numeric" placeholder="dd/mm/aaaa" autoComplete="bday" defaultValue={v.nascimento} erro={erros.nascimento} />
        </div>
        <CampoSenha id="senha" rotulo="Senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres, com letras e números." erro={erros.senha} />
        <div className="flex flex-col gap-1">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="termos"
              defaultChecked={v.termos === "on"}
              className="mt-0.5 h-5 w-5 shrink-0 accent-azul"
              aria-invalid={Boolean(erros.termos)}
              aria-describedby={erros.termos ? "termos-erro" : undefined}
            />
            <span>
              Li e aceito os{" "}
              <button
                type="button"
                onClick={() => setModalTermos("termos")}
                className="font-semibold text-azul underline hover:text-azul-escuro"
              >
                termos de uso
              </button>{" "}
              e a{" "}
              <button
                type="button"
                onClick={() => setModalTermos("privacidade")}
                className="font-semibold text-azul underline hover:text-azul-escuro"
              >
                política de privacidade
              </button>
              .
            </span>
          </label>
          {erros.termos && (
            <p id="termos-erro" className="text-sm font-semibold text-pink-profundo">
              {erros.termos}
            </p>
          )}
        </div>
        {!estado.cadastroRecusado && <AvisoErro texto={estado.erro} />}
        <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-2")}>
          {enviando ? "Criando…" : "Criar conta"}
        </button>
      </form>
      {/* E-mail ou CPF já cadastrados. Pode ser uma conta que nunca foi confirmada: oferece outro link, sem dizer se a conta existe. */}
      {estado.cadastroRecusado && estado.email && (
        <div role="alert" className="flex flex-col gap-2 rounded-md border border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
          <p className="font-semibold">{estado.erro}</p>
          <p>Se você já se cadastrou e ainda não confirmou o e-mail, peça um novo link de confirmação.</p>
          <ReenviarConfirmacao email={estado.email} rotulo="Reenviar link de confirmação" />
        </div>
      )}
      <ModalTermos secao={modalTermos} aoTrocarSecao={setModalTermos} aoFechar={() => setModalTermos(null)} diasRetencao={diasRetencao} />
    </>
  );
}

export function FormularioAcesso({
  volta,
  senhaRedefinida,
  codigoVencido,
  abaInicial = "entrar",
  diasRetencao,
}: {
  volta?: string;
  senhaRedefinida?: boolean;
  /** O código do painel venceu (ou teve erros demais): a pessoa volta para a senha com o aviso. */
  codigoVencido?: boolean;
  abaInicial?: Aba;
  /** Prazo para apagar documentos, citado na política de privacidade do cadastro (vem da API). */
  diasRetencao: number;
}) {
  const [aba, setAba] = useState<Aba>(abaInicial);
  const [emailEnviado, setEmailEnviado] = useState<string | null>(null);

  if (emailEnviado) {
    return (
      <>
        <TituloAcesso titulo="Confira seu e-mail" subtitulo="Falta só confirmar para usar a conta." />
        <CaixaAcesso>
          <div className="acesso-cascata flex flex-col items-center gap-4 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-azul-claro text-azul">
              <Icone nome="email" tamanho={30} />
            </span>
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
        </CaixaAcesso>
      </>
    );
  }

  const entrando = aba === "entrar";
  return (
    <>
      <TituloAcesso
        key={`titulo-${aba}`}
        titulo={entrando ? "Entrar" : "Criar conta"}
        subtitulo={
          entrando
            ? "Acesse sua conta para acompanhar inscrições e enviar documentos."
            : "Uma conta serve para todas as inscrições e matrículas do portal. É grátis."
        }
      />
      <CaixaAcesso key={`caixa-${aba}`}>
        {entrando ? <FormEntrar volta={volta} senhaRedefinida={senhaRedefinida} codigoVencido={codigoVencido} /> : <FormCriar aoCriar={setEmailEnviado} diasRetencao={diasRetencao} />}
        <p className="mt-6 text-center text-sm text-tinta-2">
          {entrando ? "Ainda não tem uma conta?" : "Já tem uma conta?"}{" "}
          <button type="button" onClick={() => setAba(entrando ? "criar" : "entrar")} className="font-bold text-azul hover:underline">
            {entrando ? "Criar conta" : "Entrar"}
          </button>
        </p>
      </CaixaAcesso>
    </>
  );
}
