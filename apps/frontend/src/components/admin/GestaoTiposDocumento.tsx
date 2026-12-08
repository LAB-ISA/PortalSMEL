"use client";

import type { TipoDocumentoAdmin } from "@festival-de-verao/shared-types";
import { useActionState } from "react";
import { criarTipoDocumento, salvarTipoDocumento } from "@/app/admin/(painel)/acoes-conteudo";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";

function Aviso({ estado }: { estado: EstadoFormulario }) {
  if (!estado.erro && !estado.mensagem) return null;
  return (
    <p
      role={estado.erro ? "alert" : "status"}
      className={cx(
        "flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
        estado.erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
      )}
    >
      <Icone nome={estado.erro ? "alerta" : "check"} /> {estado.erro ?? estado.mensagem}
    </p>
  );
}

const ALCANCE = {
  sim: { titulo: "Vale para todas as inscrições", ajuda: "Fica no perfil da pessoa e é aproveitado nas próximas inscrições. Ex.: RG, atestado médico." },
  nao: { titulo: "Um por inscrição", ajuda: "A pessoa envia de novo em cada inscrição. Ex.: termo de responsabilidade assinado." },
} as const;

/** Lista e cadastro dos tipos de documento que as modalidades e turmas podem pedir. */
export function GestaoTiposDocumento({ tipos, podeEditar }: { tipos: TipoDocumentoAdmin[]; podeEditar: boolean }) {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {podeEditar ? (
        <NovoTipo />
      ) : (
        <p className="cartao p-4 text-sm text-tinta-2">Só a administração geral cadastra e edita tipos de documento. Fale com ela se precisar de um novo.</p>
      )}
      <section aria-labelledby="titulo-tipos" className="flex flex-col gap-3">
        <h2 id="titulo-tipos" className="text-lg font-bold">
          Documentos cadastrados
        </h2>
        <ul className="flex flex-col gap-3">
          {tipos.map((t) => (
            <ItemTipo key={t.id} tipo={t} podeEditar={podeEditar} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function NovoTipo() {
  const [estado, enviar, enviando] = useActionState(criarTipoDocumento, estadoInicial);
  const v = estado.valores ?? {};
  return (
    <form action={enviar} aria-labelledby="titulo-novo-tipo" className="flex flex-col gap-4 cartao p-5">
      <h2 id="titulo-novo-tipo" className="text-lg font-bold">
        Novo tipo de documento
      </h2>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="novo-nome" className="rotulo">
          Nome
        </label>
        <input id="novo-nome" name="nome" className="campo" required maxLength={120} defaultValue={v.nome} placeholder="Ex.: Carteira da federação" />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="novo-desc" className="rotulo">
          Explicação para o participante (opcional)
        </label>
        <textarea id="novo-desc" name="descricao" rows={2} maxLength={500} className="campo py-3" defaultValue={v.descricao} placeholder="Ex.: dentro da validade, frente e verso." />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="rotulo mb-1">Como a pessoa envia</legend>
        {(["sim", "nao"] as const).map((valor) => (
          <label key={valor} className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-linha px-4 py-3 text-sm has-[:checked]:border-turquesa has-[:checked]:bg-turquesa-claro">
            <input type="radio" name="reaproveitavel" value={valor} required defaultChecked={v.reaproveitavel === valor} className="mt-0.5 h-5 w-5 shrink-0 accent-turquesa-escuro" />
            <span>
              <strong className="block">{ALCANCE[valor].titulo}</strong>
              <span className="text-tinta-2">{ALCANCE[valor].ajuda}</span>
            </span>
          </label>
        ))}
        <p className="ajuda">Não dá para mudar isso depois, porque os documentos já enviados dependem dessa escolha.</p>
      </fieldset>
      <Aviso estado={estado} />
      <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
        <Icone nome="mais" tamanho={18} /> {enviando ? "Cadastrando…" : "Cadastrar documento"}
      </button>
    </form>
  );
}

function ItemTipo({ tipo: t, podeEditar }: { tipo: TipoDocumentoAdmin; podeEditar: boolean }) {
  const [estado, enviar, enviando] = useActionState(salvarTipoDocumento, estadoInicial);
  const alcance = ALCANCE[t.reaproveitavel ? "sim" : "nao"];
  return (
    <li className={cx("flex flex-col gap-3 cartao p-4", !t.ativo && "opacity-75")}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-bold">{t.nome}</h3>
        <span className="rounded-full bg-areia px-2.5 py-0.5 text-xs font-semibold text-tinta-2">{alcance.titulo}</span>
        {!t.ativo && <span className="rounded-full bg-pink-claro px-2.5 py-0.5 text-xs font-semibold text-pink-profundo">Desativado</span>}
      </div>
      {t.descricao && <p className="text-sm text-tinta-2">{t.descricao}</p>}
      <p className="text-sm text-tinta-2">
        {t.emUso.length > 0 ? (
          <>
            <span className="font-semibold">Pedido em:</span> {t.emUso.join(", ")}
          </>
        ) : (
          "Nenhuma modalidade ou turma pede este documento."
        )}
      </p>
      <Aviso estado={estado} />
      {podeEditar && (
        <div className="flex flex-wrap items-start gap-2">
          <details className="flex-1">
            <summary className={cx(botao("fantasma"), "cursor-pointer")}>
              <Icone nome="editar" tamanho={18} /> Editar
            </summary>
            <form action={enviar} className="mt-3 flex flex-col gap-3">
              <input type="hidden" name="id" value={t.id} />
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`nome-${t.id}`} className="rotulo">
                  Nome
                </label>
                <input id={`nome-${t.id}`} name="nome" className="campo" required maxLength={120} defaultValue={t.nome} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={`desc-${t.id}`} className="rotulo">
                  Explicação para o participante
                </label>
                <textarea id={`desc-${t.id}`} name="descricao" rows={2} maxLength={500} className="campo py-3" defaultValue={t.descricao ?? ""} />
              </div>
              <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
                <Icone nome="check" tamanho={18} /> Salvar
              </button>
            </form>
          </details>
          <form action={enviar}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="ativo" value={t.ativo ? "nao" : "sim"} />
            <button type="submit" disabled={enviando} className={botao("fantasma")}>
              {t.ativo ? "Desativar" : "Ativar"}
            </button>
          </form>
        </div>
      )}
    </li>
  );
}
