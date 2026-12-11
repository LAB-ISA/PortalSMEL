"use client";

import type { TipoDocumentoResumo, Turma } from "@festival-de-verao/shared-types";
import { useActionState } from "react";
import { salvarTurma } from "@/app/admin/(painel)/acoes-projetos";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { DIAS_SEMANA } from "@/lib/turma";

/**
 * Cria ou edita uma turma: nome, dias, horário, local, faixa etária (texto do site e idades conferidas na matrícula),
 * vagas, se aceita matrícula e os documentos pedidos. Na edição, avisa o que a mudança faz com quem já está matriculado.
 */
export function FormularioTurma({
  projetoSlug,
  turma,
  tipos,
}: {
  projetoSlug: string;
  turma?: Turma;
  tipos: TipoDocumentoResumo[];
}) {
  const [estado, enviar, enviando] = useActionState(salvarTurma, estadoInicial);
  const v = estado.valores;
  const e = estado.erros ?? {};
  // Depois de um erro, o formulário volta com o que foi digitado; sem erro, com os dados salvos.
  const dias = v ? v.diasSemana.split(",").filter(Boolean) : (turma?.diasSemana ?? []);
  const docs = v ? v.documentos.split(",").filter(Boolean) : (turma?.documentos?.map((d) => d.slug) ?? []);
  const abertas = v ? Boolean(v.matriculasAbertas) : (turma?.matriculasAbertas ?? true);
  const ocupadas = turma ? Math.min(turma.inscritos, turma.vagas) : 0;

  const campo = (id: string, rotulo: string, valor: string | number | null | undefined, extra?: { ajuda?: string; tipo?: string; max?: number }) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`t-${id}`} className="rotulo">
        {rotulo}
      </label>
      <input
        id={`t-${id}`}
        name={id}
        type={extra?.tipo ?? "text"}
        inputMode={extra?.tipo === "number" ? "numeric" : undefined}
        min={extra?.tipo === "number" ? 0 : undefined}
        maxLength={extra?.max}
        defaultValue={v?.[id] ?? (valor == null ? "" : String(valor))}
        aria-invalid={Boolean(e[id])}
        aria-describedby={e[id] || extra?.ajuda ? `t-${id}-ajuda` : undefined}
        className="campo"
      />
      {(e[id] || extra?.ajuda) && (
        <p id={`t-${id}-ajuda`} className={e[id] ? "text-sm font-semibold text-pink-profundo" : "ajuda"}>
          {e[id] ?? extra?.ajuda}
        </p>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      {(estado.erro || estado.mensagem) && (
        <p
          role={estado.erro ? "alert" : "status"}
          className={cx(
            "flex items-center gap-3 rounded-2xl border-2 p-4 text-sm font-semibold",
            estado.erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
          )}
        >
          <Icone nome={estado.erro ? "alerta" : "check"} /> {estado.erro ?? estado.mensagem}
        </p>
      )}

      {/* key: depois de salvar, o formulário remonta com os dados novos em vez de guardar os antigos. */}
      <form key={estado.ok ? "salvo" : "editando"} action={enviar} className="cartao grid gap-5 p-5 sm:p-6 md:grid-cols-2">
        <input type="hidden" name="projeto" value={projetoSlug} />
        {turma && <input type="hidden" name="turmaId" value={turma.id} />}
        {campo("nome", "Nome da turma", turma?.nome, { max: 120, ajuda: "Ex.: Sub-12 manhã. Não pode repetir no projeto." })}
        {campo("faixaEtaria", "Faixa etária (texto do site)", turma?.faixaEtaria, { max: 60, ajuda: "Ex.: 8 a 12 anos." })}

        <fieldset className="flex flex-col gap-2 md:col-span-2" aria-describedby={e.diasSemana ? "t-dias-erro" : undefined}>
          <legend className="rotulo mb-1">Dias da semana</legend>
          <div className="flex flex-wrap gap-2">
            {DIAS_SEMANA.map((d) => (
              <label key={d} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-linha bg-white px-3 text-sm has-[:checked]:border-azul has-[:checked]:bg-azul-claro/40">
                <input type="checkbox" name="diasSemana" value={d} defaultChecked={dias.includes(d)} />
                {d}
              </label>
            ))}
          </div>
          {e.diasSemana && (
            <p id="t-dias-erro" className="text-sm font-semibold text-pink-profundo">
              {e.diasSemana}
            </p>
          )}
        </fieldset>

        {campo("horario", "Horário", turma?.horario, { max: 60, ajuda: "Ex.: 8h às 9h30." })}
        {campo("local", "Local", turma?.local, { max: 200 })}
        {campo("idadeMinima", "Idade mínima (opcional)", turma?.idadeMinima, { tipo: "number", ajuda: "Conferida na hora da matrícula." })}
        {campo("idadeMaxima", "Idade máxima (opcional)", turma?.idadeMaxima, { tipo: "number" })}
        {campo("vagas", "Vagas", turma?.vagas, {
          tipo: "number",
          ajuda: turma
            ? `${ocupadas} ocupadas agora. Aumentar chama a fila na hora; não dá para ficar abaixo das ocupadas.`
            : undefined,
        })}

        <label className="flex min-h-11 items-center gap-3 self-end text-sm font-semibold">
          <input type="checkbox" name="matriculasAbertas" defaultChecked={abertas} className="size-5" />
          Aceitando matrículas pelo site
        </label>

        <fieldset className="flex flex-col gap-2 md:col-span-2">
          <legend className="rotulo mb-1">Documentos pedidos na matrícula</legend>
          {turma && (
            <p className="ajuda">Mudar a lista recalcula as matrículas ativas: quem não tiver um documento novo volta a ficar pendente.</p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {tipos.map((t) => (
              <label key={t.slug} className="flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border border-linha bg-white p-3 text-sm has-[:checked]:border-azul has-[:checked]:bg-azul-claro/40">
                <input type="checkbox" name="documentos" value={t.slug} defaultChecked={docs.includes(t.slug)} className="mt-0.5" />
                <span>
                  <span className="font-semibold">{t.nome}</span>
                  {t.descricao && <span className="block text-xs text-tinta-3">{t.descricao}</span>}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="md:col-span-2">
          <button type="submit" disabled={enviando} className={botao("principal")}>
            {enviando ? "Salvando…" : turma ? "Salvar turma" : "Criar turma"}
          </button>
        </div>
      </form>
    </div>
  );
}
