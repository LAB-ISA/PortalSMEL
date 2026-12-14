"use client";

import type { PessoaAtendimento } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import {
  desbloquearLoginAtendimento,
  excluirContaAtendimento,
  reenviarConfirmacaoAtendimento,
} from "@/app/admin/(painel)/acoes-atendimento";
import { Icone } from "@/components/ui/Icone";
import { acoesDaPessoa, PALAVRA_EXCLUSAO, situacoesDaPessoa } from "@/lib/atendimento";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { formatarData } from "@/lib/portal";

function Retorno({ estado }: { estado: EstadoFormulario }) {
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

function BotaoAcao({
  id,
  acao,
  rotulo,
}: {
  id: string;
  acao: (e: EstadoFormulario, f: FormData) => Promise<EstadoFormulario>;
  rotulo: string;
}) {
  const [estado, enviar, pendente] = useActionState(acao, estadoInicial);
  return (
    <form action={enviar} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className={botao("secundario", "sm")} disabled={pendente}>
        {pendente ? "Enviando…" : rotulo}
      </button>
      <Retorno estado={estado} />
    </form>
  );
}

function ExcluirConta({ pessoa }: { pessoa: PessoaAtendimento }) {
  const [aberto, setAberto] = useState(false);
  const [estado, enviar, pendente] = useActionState(excluirContaAtendimento, estadoInicial);
  const campo = `excluir-${pessoa.id}`;
  if (!aberto) {
    return (
      <button type="button" className={botao("perigo", "sm")} onClick={() => setAberto(true)}>
        <Icone nome="lixo" /> Excluir conta a pedido
      </button>
    );
  }
  return (
    <form action={enviar} className="flex w-full flex-col gap-3 rounded-xl border-2 border-pink-escuro bg-pink-claro/40 p-4">
      <input type="hidden" name="id" value={pessoa.id} />
      <p className="text-sm text-tinta-2">
        Só exclua se a própria pessoa pediu. As inscrições e matrículas ativas são canceladas (a vaga vai para a fila), os
        documentos são apagados e o nome e o CPF somem do sistema. <strong>Não tem volta.</strong> A pessoa recebe um e-mail
        avisando.
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={campo} className="rotulo">
          Digite {PALAVRA_EXCLUSAO} para confirmar
        </label>
        <input
          id={campo}
          name="confirmacao"
          className="campo"
          autoComplete="off"
          required
          aria-invalid={estado.erros?.confirmacao ? true : undefined}
          aria-describedby={estado.erros?.confirmacao ? `${campo}-erro` : undefined}
        />
        {estado.erros?.confirmacao && (
          <p id={`${campo}-erro`} className="text-sm font-semibold text-pink-profundo">
            {estado.erros.confirmacao}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="submit" className={botao("perigo", "sm")} disabled={pendente}>
          {pendente ? "Excluindo…" : `Excluir a conta de ${pessoa.nomeCompleto}`}
        </button>
        <button type="button" className={botao("fantasma", "sm")} onClick={() => setAberto(false)}>
          Voltar
        </button>
      </div>
      <Retorno estado={estado} />
    </form>
  );
}

/** Uma conta encontrada no atendimento, com o que dá para fazer por ela. */
export function CartaoAtendimento({ pessoa }: { pessoa: PessoaAtendimento }) {
  const situacoes = situacoesDaPessoa(pessoa);
  // As ações que existiam quando a tela abriu: depois de desbloquear, por exemplo, a tela atualiza e a conta não está
  // mais bloqueada, mas o botão fica para a mensagem de resultado continuar à vista.
  const [acoes] = useState(() => acoesDaPessoa(pessoa));
  return (
    <li className="flex flex-col gap-4 rounded-2xl border border-marinho/10 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-lg font-bold text-marinho">{pessoa.nomeCompleto}</h3>
          <p className="text-sm break-all text-tinta-2">{pessoa.semEmail ? "Sem e-mail" : pessoa.email}</p>
        </div>
        {situacoes.length > 0 && (
          <ul className="flex flex-wrap gap-2" aria-label="Situação da conta">
            {situacoes.map((s) => (
              <li
                key={s.rotulo}
                className={cx(
                  "rounded-full px-3 py-1 text-xs font-bold",
                  s.tom === "alerta" ? "bg-pink-claro text-pink-profundo" : "bg-nevoa text-tinta-2",
                )}
              >
                {s.rotulo}
              </li>
            ))}
          </ul>
        )}
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs font-semibold text-tinta-3">CPF</dt>
          <dd className="font-mono">{pessoa.cpfMascarado}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-tinta-3">Nascimento</dt>
          <dd>{formatarData(pessoa.dataNascimento)}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-tinta-3">Telefone</dt>
          <dd>{pessoa.telefone ?? "Não informado"}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-tinta-3">Inscrições ativas</dt>
          <dd>{pessoa.inscricoesAtivas}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-tinta-3">Matrículas ativas</dt>
          <dd>{pessoa.matriculasAtivas}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-tinta-3">Dependentes</dt>
          <dd>{pessoa.dependentes}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-start gap-3 border-t border-marinho/10 pt-4">
        {acoes.reenviar && <BotaoAcao id={pessoa.id} acao={reenviarConfirmacaoAtendimento} rotulo="Reenviar confirmação de e-mail" />}
        {acoes.desbloquear && <BotaoAcao id={pessoa.id} acao={desbloquearLoginAtendimento} rotulo="Desbloquear login" />}
        <ExcluirConta pessoa={pessoa} />
      </div>
    </li>
  );
}
