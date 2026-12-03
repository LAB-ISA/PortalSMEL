"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";

type Aba = "entrar" | "criar";

export function FormularioAcesso() {
  const router = useRouter();
  const [aba, setAba] = useState<Aba>("entrar");
  const [verSenha, setVerSenha] = useState(false);
  const [emailEnviado, setEmailEnviado] = useState<string | null>(null);
  const [email, setEmail] = useState("marina.costa@email.com");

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
          <button type="button" onClick={() => router.push("/minha-conta")} className={botao("principal")}>
            Já confirmei, entrar
          </button>
          <button type="button" className={botao("fantasma")}>
            Reenviar e-mail
          </button>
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
            : "Uma conta serve para todas as provas do festival. É grátis."}
        </p>
      </div>

      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (aba === "entrar") router.push("/minha-conta");
          else setEmailEnviado(email || "seu e-mail");
        }}
      >
        {aba === "criar" && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="nome" className="rotulo">
              Nome completo
            </label>
            <input id="nome" className="campo" autoComplete="name" placeholder="Como está no documento" />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className="rotulo">
            E-mail
          </label>
          <input id="email" type="email" className="campo" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {aba === "criar" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="cpf" className="rotulo">
                CPF
              </label>
              <input id="cpf" className="campo" inputMode="numeric" placeholder="000.000.000-00" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nascimento" className="rotulo">
                Data de nascimento
              </label>
              <input id="nascimento" className="campo" inputMode="numeric" placeholder="dd/mm/aaaa" />
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="senha" className="rotulo">
              Senha
            </label>
            {aba === "entrar" && (
              <a href="#" className="text-sm font-semibold text-pink-escuro hover:underline">
                Esqueci minha senha
              </a>
            )}
          </div>
          <div className="relative">
            <input
              id="senha"
              type={verSenha ? "text" : "password"}
              className="campo w-full pr-14"
              autoComplete={aba === "entrar" ? "current-password" : "new-password"}
              defaultValue="festival2027"
            />
            <button
              type="button"
              onClick={() => setVerSenha((v) => !v)}
              aria-label={verSenha ? "Esconder senha" : "Mostrar senha"}
              className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl text-tinta-3 hover:bg-areia"
            >
              <Icone nome="olho" tamanho={20} />
            </button>
          </div>
          {aba === "criar" && <p className="ajuda">Pelo menos 8 caracteres, com letras e números.</p>}
        </div>

        {aba === "criar" && (
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-pink-escuro" />
            <span>
              Li e aceito os <a href="#" className="font-semibold text-pink-escuro underline">termos de uso</a> e a{" "}
              <a href="#" className="font-semibold text-pink-escuro underline">política de privacidade</a>.
            </span>
          </label>
        )}

        <button type="submit" className={cx(botao("principal", "lg"), "mt-2")}>
          {aba === "entrar" ? "Entrar" : "Criar conta"}
        </button>
      </form>

      <p className="text-center text-sm text-tinta-3">
        É da organização?{" "}
        <Link href="/admin/login" className="font-bold text-tinta hover:underline">
          Acesse a área administrativa
        </Link>
      </p>
    </div>
  );
}
