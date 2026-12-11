"use client";

import type { Dependente, Genero } from "@festival-de-verao/shared-types";
import { useActionState, useRef, useState, useTransition } from "react";
import { removerDependente, salvarDependente } from "@/app/(site)/minha-conta/acoes";
import { AvisoErro, AvisoOk, CampoAcesso } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { botao } from "@/lib/estilos";
import { formatarDataIso, mascararCpf, rotuloGenero, type DadosDependente } from "@/lib/conta";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

/** Cadastro ou edição de um dependente. Ao salvar com sucesso, avisa quem abriu para fechar o formulário. */
function FormularioDependente({
  dependente,
  aoSalvar,
  aoCancelar,
}: {
  dependente?: Dependente;
  aoSalvar: (mensagem: string) => void;
  aoCancelar: () => void;
}) {
  const [estado, acao, salvando] = useActionState(async (anterior: EstadoFormulario, dados: FormData) => {
    const novo = await salvarDependente(anterior, dados);
    if (novo.ok) aoSalvar(novo.mensagem ?? "Dependente salvo.");
    return novo;
  }, estadoInicial);
  const erros = estado.erros ?? {};
  const inicial: DadosDependente = dependente
    ? {
        nome: dependente.nomeCompleto,
        cpf: dependente.cpf,
        nascimento: formatarDataIso(dependente.dataNascimento),
        genero: dependente.genero ?? "",
      }
    : { nome: "", cpf: "", nascimento: "", genero: "" };
  const v = (estado.valores as Partial<DadosDependente> | undefined) ?? inicial;
  const titulo = dependente ? `Editar ${dependente.nomeCompleto}` : "Novo dependente";

  return (
    <form action={acao} noValidate aria-label={titulo} className="flex flex-col gap-4 rounded-xl border border-linha bg-white p-5 sm:p-6">
      <h2 className="text-xl font-bold text-marinho">{titulo}</h2>
      {dependente && <input type="hidden" name="id" value={dependente.id} />}
      <CampoAcesso id="nome" rotulo="Nome completo" autoComplete="off" defaultValue={v.nome} erro={erros.nome} />
      <div className="grid gap-4 sm:grid-cols-2">
        <CampoAcesso id="cpf" rotulo="CPF" mascara="cpf" inputMode="numeric" placeholder="000.000.000-00" autoComplete="off" defaultValue={v.cpf} erro={erros.cpf} />
        <CampoAcesso id="nascimento" rotulo="Data de nascimento" mascara="data" inputMode="numeric" placeholder="dd/mm/aaaa" autoComplete="off" defaultValue={v.nascimento} erro={erros.nascimento} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="genero" className="rotulo">
          Gênero <span className="font-normal text-tinta-3">(opcional)</span>
        </label>
        <select id="genero" name="genero" className="campo" defaultValue={v.genero ?? ""}>
          <option value="">Não informar</option>
          {(Object.keys(rotuloGenero) as Genero[]).map((g) => (
            <option key={g} value={g}>
              {rotuloGenero[g]}
            </option>
          ))}
        </select>
      </div>
      <AvisoErro texto={estado.erro} />
      <div className="flex flex-wrap gap-3 border-t border-linha pt-4">
        <button type="submit" disabled={salvando} className={botao("principal")}>
          {salvando ? "Salvando…" : dependente ? "Salvar alterações" : "Cadastrar dependente"}
        </button>
        <button type="button" onClick={aoCancelar} className={botao("fantasma")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Lista dos dependentes com cadastro, edição e remoção (confirmada num diálogo). */
export function GestaoDependentes({ dependentes }: { dependentes: Dependente[] }) {
  // null: formulário fechado; "novo": cadastro; id: edição.
  const [aberto, setAberto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<EstadoFormulario>({});
  const [removendo, setRemovendo] = useState<Dependente | null>(null);
  const [pendente, iniciar] = useTransition();
  const dialogo = useRef<HTMLDialogElement>(null);

  const emEdicao = aberto && aberto !== "novo" ? dependentes.find((d) => d.id === aberto) : undefined;

  function pedirRemocao(d: Dependente) {
    setRemovendo(d);
    dialogo.current?.showModal();
  }

  function confirmarRemocao() {
    if (!removendo) return;
    const id = removendo.id;
    iniciar(async () => {
      const resultado = await removerDependente(id);
      setAviso(resultado);
      dialogo.current?.close();
      if (resultado.ok && aberto === id) setAberto(null);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <AvisoOk texto={aviso.ok ? aviso.mensagem : undefined} />
      <AvisoErro texto={aviso.erro} />

      {dependentes.length === 0 && aberto === null && (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-linha bg-white p-6">
          <Icone nome="pessoas" tamanho={28} className="text-azul" />
          <p className="text-tinta-2">
            Cadastre aqui filhos ou outras pessoas por quem você responde. Assim você matricula e inscreve essas pessoas sem preencher tudo de novo.
          </p>
        </div>
      )}

      {dependentes.length > 0 && (
        <ul className="flex flex-col gap-3">
          {dependentes.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-linha bg-white p-4 sm:p-5">
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="font-bold text-marinho">{d.nomeCompleto}</p>
                <p className="text-sm text-tinta-3">
                  Nascimento {formatarDataIso(d.dataNascimento)} · CPF {mascararCpf(d.cpf)}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAviso({});
                    setAberto(d.id);
                  }}
                  className={botao("fantasma", "sm")}
                  aria-label={`Editar ${d.nomeCompleto}`}
                >
                  <Icone nome="editar" tamanho={16} /> Editar
                </button>
                <button type="button" onClick={() => pedirRemocao(d)} className={botao("fantasma", "sm")} aria-label={`Remover ${d.nomeCompleto}`}>
                  <Icone nome="lixo" tamanho={16} /> Remover
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {aberto === null ? (
        <button
          type="button"
          onClick={() => {
            setAviso({});
            setAberto("novo");
          }}
          className={`${botao("principal")} self-start`}
        >
          <Icone nome="mais" tamanho={16} /> Adicionar dependente
        </button>
      ) : (
        <FormularioDependente
          key={aberto}
          dependente={emEdicao}
          aoSalvar={(mensagem) => {
            setAviso({ ok: true, mensagem });
            setAberto(null);
          }}
          aoCancelar={() => setAberto(null)}
        />
      )}

      <dialog
        ref={dialogo}
        aria-labelledby="remover-titulo"
        onClose={() => setRemovendo(null)}
        className="m-auto max-w-md rounded-xl border border-linha bg-white p-6 backdrop:bg-tinta/50"
      >
        <div className="flex flex-col gap-4">
          <h2 id="remover-titulo" className="text-xl font-bold text-marinho">
            Remover {removendo?.nomeCompleto}?
          </h2>
          <p className="text-tinta-2">Os documentos enviados para essa pessoa também serão apagados. Isso não pode ser desfeito.</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={confirmarRemocao} disabled={pendente} className={botao("principal")}>
              {pendente ? "Removendo…" : "Remover"}
            </button>
            <button type="button" onClick={() => dialogo.current?.close()} className={botao("fantasma")}>
              Cancelar
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
