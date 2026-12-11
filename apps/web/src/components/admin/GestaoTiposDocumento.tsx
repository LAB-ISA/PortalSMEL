"use client";

import type { TipoDocumentoAdmin } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import { criarTipoDocumento, salvarTipoDocumento } from "@/app/admin/(painel)/acoes-conteudo";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { agruparUsos, resumoUsos } from "@/lib/usos-documento";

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

/**
 * Tipos de documento que as modalidades e turmas podem pedir, em cartões numa grade (3 colunas no computador,
 * 2 no tablet, 1 no celular). O cadastro fica recolhido num botão; os desativados vêm separados, no fim.
 */
export function GestaoTiposDocumento({ tipos, podeEditar }: { tipos: TipoDocumentoAdmin[]; podeEditar: boolean }) {
  const ativos = tipos.filter((t) => t.ativo);
  const desativados = tipos.filter((t) => !t.ativo);
  return (
    <div className="flex flex-col gap-6">
      {podeEditar ? (
        <details className="group cartao max-w-3xl">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 py-3 font-bold text-marinho [&::-webkit-details-marker]:hidden">
            <Icone nome="mais" tamanho={18} /> Novo tipo de documento
            <Icone nome="chevron" tamanho={18} className="ml-auto transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="border-t border-linha px-5 pb-5 pt-4">
            <NovoTipo />
          </div>
        </details>
      ) : (
        <p className="cartao max-w-3xl p-4 text-sm text-tinta-2">Só a administração geral cadastra e edita tipos de documento. Fale com ela se precisar de um novo.</p>
      )}
      <ListaTipos id="titulo-tipos" titulo={`Documentos cadastrados (${ativos.length})`} tipos={ativos} podeEditar={podeEditar} />
      {desativados.length > 0 && (
        <ListaTipos id="titulo-desativados" titulo={`Desativados (${desativados.length})`} tipos={desativados} podeEditar={podeEditar} />
      )}
    </div>
  );
}

function ListaTipos({ id, titulo, tipos, podeEditar }: { id: string; titulo: string; tipos: TipoDocumentoAdmin[]; podeEditar: boolean }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-lg font-bold">
        {titulo}
      </h2>
      <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
        {tipos.map((t) => (
          <ItemTipo key={t.id} tipo={t} podeEditar={podeEditar} />
        ))}
      </ul>
    </section>
  );
}

function NovoTipo() {
  const [estado, enviar, enviando] = useActionState(criarTipoDocumento, estadoInicial);
  const v = estado.valores ?? {};
  return (
    <form action={enviar} aria-label="Novo tipo de documento" className="flex flex-col gap-4">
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
  const [editando, setEditando] = useState(false);
  const alcance = ALCANCE[t.reaproveitavel ? "sim" : "nao"];
  const grupos = agruparUsos(t.emUso);
  return (
    <li className={cx("cartao flex h-full flex-col gap-3 p-5", !t.ativo && "opacity-80")}>
      <div className="flex flex-col gap-2">
        <h3 className="text-lg font-bold leading-tight text-marinho">{t.nome}</h3>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-areia px-2.5 py-0.5 text-xs font-semibold text-tinta-2">{alcance.titulo}</span>
          {!t.ativo && <span className="rounded-full bg-pink-claro px-2.5 py-0.5 text-xs font-semibold text-pink-profundo">Desativado</span>}
        </div>
      </div>
      {t.descricao && <p className="line-clamp-2 text-sm text-tinta-2">{t.descricao}</p>}
      {grupos.length > 0 ? (
        <details className="group text-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-tinta [&::-webkit-details-marker]:hidden">
            <Icone nome="documento" tamanho={18} className="shrink-0 text-turquesa-escuro" />
            <span className="flex-1">{resumoUsos(grupos)}</span>
            <span className="text-xs font-bold text-azul-escuro underline-offset-2 group-hover:underline">
              <span className="group-open:hidden">Ver onde</span>
              <span className="hidden group-open:inline">Esconder</span>
            </span>
            <Icone nome="chevron" tamanho={16} className="text-azul-escuro transition-transform group-open:rotate-180 motion-reduce:transition-none" />
          </summary>
          <div className="mt-1 flex flex-col gap-3 rounded-xl bg-nevoa p-3">
            {grupos.map((g) => (
              <div key={`${g.tipo}:${g.nome}`} className="flex flex-col gap-1.5">
                <span className="text-xs font-bold text-tinta-2">{g.nome}</span>
                <ul className="flex flex-wrap gap-1.5">
                  {g.itens.map((nome) => (
                    <li key={nome} className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-tinta ring-1 ring-linha">
                      {nome}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
      ) : (
        <p className="flex min-h-11 items-center gap-2 text-sm text-tinta-2">
          <Icone nome="documento" tamanho={18} className="shrink-0 text-tinta-3" />
          {resumoUsos(grupos)}
        </p>
      )}
      <Aviso estado={estado} />
      {podeEditar && editando && (
        <form action={enviar} className="flex flex-col gap-3 border-t border-linha pt-3">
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
      )}
      {podeEditar && (
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-linha pt-3">
          <button type="button" onClick={() => setEditando((v) => !v)} aria-expanded={editando} className={botao("fantasma")}>
            <Icone nome={editando ? "fechar" : "editar"} tamanho={18} /> {editando ? "Cancelar" : "Editar"}
          </button>
          <form action={enviar}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="ativo" value={t.ativo ? "nao" : "sim"} />
            <button type="submit" disabled={enviando} className={cx(botao("fantasma"), "text-tinta-2")}>
              {t.ativo ? "Desativar" : "Ativar"}
            </button>
          </form>
        </div>
      )}
    </li>
  );
}
