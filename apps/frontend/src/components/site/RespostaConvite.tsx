"use client";

import type { ConviteResumo } from "@festival-de-verao/shared-types";
import Link from "next/link";
import { useActionState, useState } from "react";
import { cadastrarNaEquipe, entrarNaEquipe } from "@/app/(acesso)/acoes-convite";
import { AvisoErro, CampoAcesso, CampoSenha } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { CAMISETAS } from "@/lib/inscricao";

interface Props {
  convite: string;
  resumo: ConviteResumo;
  /** Quem está logado, ou null. */
  conta: { nome: string; email: string } | null;
}

/** Página do link da equipe: quem tem conta entra com um clique; quem não tem cria a conta aqui e já entra. */
export function RespostaConvite({ convite, resumo: r, conta }: Props) {
  const grupo = r.atletasMax === 2 ? "dupla" : "equipe";
  const voltaLogin = `/entrar?volta=${encodeURIComponent(`/convite?token=${encodeURIComponent(convite)}`)}`;
  const idades =
    r.idadeMinima && r.idadeMaxima ? `${r.idadeMinima} a ${r.idadeMaxima} anos` : r.idadeMinima ? `${r.idadeMinima} anos ou mais` : r.idadeMaxima ? `até ${r.idadeMaxima} anos` : null;

  return (
    <div className="flex flex-col gap-5">
      <span className="inline-flex items-center gap-2 self-start rounded-full bg-amarelo-claro px-3 py-1 text-xs font-bold text-amarelo-profundo">
        <Icone nome="pessoas" tamanho={14} /> Convite para {grupo}
      </span>
      <h1 className="titulo text-4xl leading-tight text-roxo">
        {r.responsavel} chamou você para {r.equipe ? `a equipe ${r.equipe}` : `a ${grupo}`}
      </h1>

      <dl className="grid gap-3 rounded-2xl bg-areia p-4 text-sm">
        {[
          { icone: "trofeu" as const, rotulo: "Prova", valor: r.prova },
          { icone: "calendario" as const, rotulo: "Data", valor: r.data },
          { icone: "pino" as const, rotulo: "Local", valor: r.local },
          ...(idades ? [{ icone: "cracha" as const, rotulo: "Idade", valor: idades }] : []),
        ].map((d) => (
          <div key={d.rotulo}>
            <dt className="flex items-center gap-2 text-tinta-3">
              <Icone nome={d.icone} tamanho={18} className="shrink-0 text-pink-escuro" />
              {d.rotulo}
            </dt>
            <dd className="pl-6.5 font-semibold">{d.valor}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between text-sm">
          <span className="font-bold">Já estão</span>
          <span className="text-tinta-3">
            {r.vagasRestantes === 0 ? "Completa" : `${r.vagasRestantes} ${r.vagasRestantes === 1 ? "lugar livre" : "lugares livres"}`}
          </span>
        </div>
        {r.membros.length > 0 ? (
          <ul className="flex flex-wrap gap-2 text-sm">
            {r.membros.map((nome, k) => (
              <li key={k} className="rounded-full bg-turquesa-claro px-3 py-1 font-semibold">
                {nome}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-tinta-3">Nenhum atleta entrou ainda. Você será o primeiro.</p>
        )}
      </div>

      {r.vagasRestantes === 0 ? (
        <p className="rounded-2xl bg-areia p-4 text-sm font-semibold">A {grupo} já está completa. Fale com {r.responsavel}.</p>
      ) : conta ? (
        <EntrarComConta convite={convite} conta={conta} grupo={grupo} />
      ) : (
        <CriarContaNaEquipe convite={convite} grupo={grupo} voltaLogin={voltaLogin} />
      )}
    </div>
  );
}

function SeletorCamiseta({ padrao }: { padrao?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor="camiseta" className="rotulo">
        Tamanho da camiseta
      </label>
      <select id="camiseta" name="camiseta" className="campo" defaultValue={padrao ?? "M"}>
        {CAMISETAS.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </select>
    </div>
  );
}

function EntrarComConta({ convite, conta, grupo }: { convite: string; conta: { nome: string; email: string }; grupo: string }) {
  const [estado, acao, enviando] = useActionState(entrarNaEquipe, estadoInicial);
  return (
    <form action={acao} className="flex flex-col gap-4">
      <input type="hidden" name="convite" value={convite} />
      <p className="flex items-start gap-2 text-sm text-tinta-2">
        <Icone nome="cracha" tamanho={18} className="mt-0.5 shrink-0 text-tinta-3" />
        <span>
          Você vai entrar como <strong>{conta.nome}</strong> ({conta.email}).
        </span>
      </p>
      <SeletorCamiseta />
      <AvisoErro texto={estado.erro} />
      <button type="submit" disabled={enviando} className={botao("principal", "lg")}>
        {enviando ? "Entrando…" : `Entrar na ${grupo}`}
      </button>
    </form>
  );
}

function CriarContaNaEquipe({ convite, grupo, voltaLogin }: { convite: string; grupo: string; voltaLogin: string }) {
  const [estado, acao, enviando] = useActionState(cadastrarNaEquipe, estadoInicial);
  const [modalFechado, setModalFechado] = useState(false);
  const erros = estado.erros ?? {};
  const v = estado.valores ?? {};

  if (estado.ok) {
    return (
      <>
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-turquesa bg-turquesa-claro p-5 text-center" role="status">
          <Icone nome="email" tamanho={32} className="text-marinho" />
          <h2 className="titulo text-2xl text-marinho">Confirme seu e-mail para continuar</h2>
          <p className="text-sm text-tinta-2">
            Sua conta foi criada e você já entrou na {grupo}. Mandamos um link de confirmação para <strong>{estado.email}</strong>.
          </p>
          <p className="text-sm text-tinta-2">
            Abra esse e-mail antes de tentar entrar no site. Sem confirmar, você não consegue fazer login nem enviar seus documentos para concluir a inscrição.
          </p>
          <Link href="/entrar" className={cx(botao("principal", "sm"), "mt-1")}>
            Ir para o login
          </Link>
        </div>

        {!modalFechado && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-tinta/60 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmar-email"
          >
            <div className="flex w-full max-w-md flex-col gap-4 rounded-3xl bg-white p-6 text-center shadow-2xl">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amarelo-claro text-marinho">
                <Icone nome="email" tamanho={28} />
              </span>
              <h2 id="titulo-confirmar-email" className="titulo text-2xl leading-tight text-marinho">
                Falta confirmar seu e-mail
              </h2>
              <p className="text-sm text-tinta-2">
                Sua conta foi criada e você já entrou na {grupo}. Enviamos um link de confirmação para <strong>{estado.email}</strong>.
              </p>
              <p className="rounded-2xl bg-areia p-3 text-sm text-tinta">
                Você precisa clicar nesse link antes de fazer login. Depois de confirmar, entre no site para enviar seus documentos e concluir a inscrição.
              </p>
              <p className="text-xs text-tinta-3">Não chegou? Dê uma olhada na caixa de spam.</p>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <button type="button" autoFocus onClick={() => setModalFechado(true)} className={botao("principal", "md")}>
                  Entendi
                </button>
                <Link href="/entrar" className={botao("secundario", "md")}>
                  Ir para o login
                </Link>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <form action={acao} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1 rounded-2xl border-2 border-dashed border-linha p-4 text-sm">
        <p>
          <strong>Crie sua conta</strong> e entre na {grupo} de uma vez.
        </p>
        <p>
          Já tem conta?{" "}
          <Link href={voltaLogin} className="font-semibold text-pink-escuro underline">
            Entre com ela
          </Link>
          .
        </p>
      </div>
      <input type="hidden" name="convite" value={convite} />
      <CampoAcesso id="nome" rotulo="Nome completo" autoComplete="name" placeholder="Como está no documento" defaultValue={v.nome} erro={erros.nome} />
      <CampoAcesso id="email" rotulo="E-mail" type="email" autoComplete="email" inputMode="email" defaultValue={estado.email} erro={erros.email} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoAcesso id="cpf" rotulo="CPF" mascara="cpf" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" defaultValue={v.cpf} erro={erros.cpf} />
        <CampoAcesso id="nascimento" rotulo="Data de nascimento" mascara="data" inputMode="numeric" placeholder="dd/mm/aaaa" autoComplete="bday" defaultValue={v.nascimento} erro={erros.nascimento} />
      </div>
      <CampoSenha id="senha" rotulo="Senha" autoComplete="new-password" ajuda="Pelo menos 8 caracteres, com letras e números." erro={erros.senha} />
      <SeletorCamiseta padrao={v.camiseta} />
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="termos"
            defaultChecked={v.termos === "on"}
            className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro"
            aria-invalid={Boolean(erros.termos)}
            aria-describedby={erros.termos ? "termos-erro" : undefined}
          />
          <span>Li e aceito os termos de uso e a política de privacidade.</span>
        </label>
        {erros.termos && (
          <p id="termos-erro" className="text-sm font-semibold text-pink-profundo">
            {erros.termos}
          </p>
        )}
      </div>
      <AvisoErro texto={estado.erro} />
      <button type="submit" disabled={enviando} className={cx(botao("principal", "lg"), "mt-1")}>
        {enviando ? "Criando…" : `Criar conta e entrar na ${grupo}`}
      </button>
    </form>
  );
}
