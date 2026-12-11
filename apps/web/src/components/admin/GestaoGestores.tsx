"use client";

import type { GestorAdmin } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import { criarGestor, salvarGestor } from "@/app/admin/(painel)/acoes-conteudo";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { gerarSenhaProvisoria, MINIMO_SENHA } from "@/lib/senha";

function Aviso({ estado }: { estado: EstadoFormulario }) {
  if (!estado.erro && !estado.mensagem) return null;
  return (
    <p
      role={estado.erro ? "alert" : "status"}
      className={cx(
        "flex items-start gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
        estado.erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
      )}
    >
      <Icone nome={estado.erro ? "alerta" : "check"} className="mt-0.5 shrink-0" /> <span>{estado.erro ?? estado.mensagem}</span>
    </p>
  );
}

/** Campo da senha provisória com o botão que sorteia uma (sem letras que se confundem, como l e 1). */
function CampoSenha({ id, erro }: { id: string; erro?: string }) {
  const [senha, setSenha] = useState("");
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="rotulo">
        Senha provisória
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id={id}
          name="senha"
          className="campo min-w-0 flex-1 font-mono"
          required
          minLength={MINIMO_SENHA}
          maxLength={100}
          autoComplete="off"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={`${id}-ajuda${erro ? ` ${id}-erro` : ""}`}
        />
        <button type="button" className={botao("secundario")} onClick={() => setSenha(gerarSenhaProvisoria())}>
          Gerar senha
        </button>
      </div>
      <p id={`${id}-ajuda`} className="ajuda">
        Pelo menos {MINIMO_SENHA} caracteres. Repasse ao gestor: no primeiro acesso o painel pede uma senha nova.
      </p>
      {erro && (
        <p id={`${id}-erro`} className="text-sm font-semibold text-pink-profundo">
          {erro}
        </p>
      )}
    </div>
  );
}

/** Cadastro e lista dos gestores de modalidade (só a administração geral chega aqui). */
export function GestaoGestores({ gestores }: { gestores: GestorAdmin[] }) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <NovoGestor />
      <section aria-labelledby="titulo-gestores" className="flex flex-col gap-3">
        <h2 id="titulo-gestores" className="text-lg font-bold">
          Gestores cadastrados
        </h2>
        {gestores.length === 0 ? (
          <p className="cartao p-4 text-sm text-tinta-2">Nenhum gestor ainda. Enquanto isso, só a administração geral cuida das modalidades.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {gestores.map((g) => (
              <ItemGestor key={g.id} gestor={g} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function NovoGestor() {
  const [estado, enviar, enviando] = useActionState(criarGestor, estadoInicial);
  const v = estado.valores ?? {};
  const erros = estado.erros ?? {};
  return (
    // `key` muda depois de cadastrar, para o formulário voltar limpo.
    <form key={estado.ok ? estado.mensagem : "novo"} action={enviar} aria-labelledby="titulo-novo-gestor" className="flex flex-col gap-4 cartao p-5" noValidate>
      <h2 id="titulo-novo-gestor" className="text-lg font-bold">
        Novo gestor
      </h2>
      {(["nome", "email"] as const).map((campo) => (
        <div key={campo} className="flex flex-col gap-1.5">
          <label htmlFor={`novo-gestor-${campo}`} className="rotulo">
            {campo === "nome" ? "Nome" : "E-mail"}
          </label>
          <input
            id={`novo-gestor-${campo}`}
            name={campo}
            type={campo === "email" ? "email" : "text"}
            autoComplete="off"
            className="campo"
            required
            maxLength={campo === "nome" ? 150 : 180}
            defaultValue={v[campo]}
            aria-invalid={erros[campo] ? true : undefined}
            aria-describedby={erros[campo] ? `novo-gestor-${campo}-erro` : undefined}
          />
          {erros[campo] && (
            <p id={`novo-gestor-${campo}-erro`} className="text-sm font-semibold text-pink-profundo">
              {erros[campo]}
            </p>
          )}
        </div>
      ))}
      <CampoSenha id="novo-gestor-senha" erro={erros.senha} />
      <Aviso estado={estado} />
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        <Icone nome="mais" tamanho={18} /> {enviando ? "Cadastrando…" : "Cadastrar gestor"}
      </button>
    </form>
  );
}

function ItemGestor({ gestor: g }: { gestor: GestorAdmin }) {
  const [estado, enviar, enviando] = useActionState(salvarGestor, estadoInicial);
  return (
    <li className={cx("flex flex-col gap-3 cartao p-4", !g.ativo && "opacity-75")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{g.nome}</h3>
        {!g.ativo ? (
          <span className="rounded-full bg-pink-claro px-2.5 py-0.5 text-xs font-semibold text-pink-profundo">Desativado</span>
        ) : g.deveTrocarSenha ? (
          <span className="rounded-full bg-amarelo-claro px-2.5 py-0.5 text-xs font-semibold text-amarelo-profundo">Aguardando o primeiro acesso</span>
        ) : null}
      </div>
      <p className="text-sm text-tinta-2">{g.email}</p>
      <p className="text-sm text-tinta-2">
        {g.modalidadesCoordenadas.length > 0 ? (
          <>
            <span className="font-semibold">Cuida de:</span> {g.modalidadesCoordenadas.map((m) => m.nome).join(", ")}
          </>
        ) : (
          "Ainda não cuida de nenhuma modalidade."
        )}
      </p>
      <Aviso estado={estado} />
      <div className="flex flex-wrap items-start gap-2">
        <details className="flex-1">
          <summary className={cx(botao("fantasma"), "cursor-pointer")}>
            <Icone nome="editar" tamanho={18} /> Editar nome
          </summary>
          <form action={enviar} className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="id" value={g.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`nome-${g.id}`} className="rotulo">
                Nome
              </label>
              <input id={`nome-${g.id}`} name="nome" className="campo" required maxLength={150} defaultValue={g.nome} />
            </div>
            <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
              <Icone nome="check" tamanho={18} /> Salvar
            </button>
          </form>
        </details>
        <details className="flex-1">
          <summary className={cx(botao("fantasma"), "cursor-pointer")}>
            <Icone nome="escudo" tamanho={18} /> Nova senha provisória
          </summary>
          <form action={enviar} className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="id" value={g.id} />
            <CampoSenha id={`senha-${g.id}`} />
            <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
              <Icone nome="check" tamanho={18} /> Definir senha
            </button>
          </form>
        </details>
        <form action={enviar}>
          <input type="hidden" name="id" value={g.id} />
          <input type="hidden" name="ativo" value={g.ativo ? "nao" : "sim"} />
          <button type="submit" disabled={enviando} className={botao("fantasma")}>
            {g.ativo ? "Desativar" : "Reativar"}
          </button>
        </form>
      </div>
    </li>
  );
}
