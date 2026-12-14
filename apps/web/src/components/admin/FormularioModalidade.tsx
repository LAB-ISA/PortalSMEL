"use client";

import type { TipoDocumentoResumo, TipoModalidade } from "@festival-de-verao/shared-types";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { CardModalidade } from "@/components/site/CardModalidade";
import { CardModalidadeFestival } from "@/components/site/CardModalidadeFestival";
import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import { Icone } from "@/components/ui/Icone";
import { botao, corOnda, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";
import { SLUG_FESTIVAL, rotuloFormato } from "@/lib/portal";
import type { Modalidade, SituacaoModalidade } from "@/lib/tipos";
import { salvarModalidade } from "@/app/admin/(painel)/acoes-conteudo";

const situacoes: Record<SituacaoModalidade, string> = {
  em_breve: "Em breve",
  aberta: "Inscrições abertas",
  encerrada: "Encerrada",
};

/** O que só o painel sabe da modalidade em edição: documentos por slug, data da prova e o id do evento. */
export interface DadosModalidadeAdmin {
  documentos: string[];
  dataProva: string | null;
}

/**
 * Cria ou edita uma modalidade de um evento. A organização cuida dos textos, da data e dos documentos; o formato, os
 * atletas e as idades vêm das categorias, e a aparência (cor, ícone) é da equipe do site.
 * `base`: endereço da área do evento no painel (ex.: /admin/eventos/festival-de-verao-2027).
 */
export function FormularioModalidade({
  inicial,
  admin,
  tipos,
  eventoId,
  eventoSlug,
  base,
}: {
  inicial?: Modalidade;
  admin?: DadosModalidadeAdmin;
  tipos: TipoDocumentoResumo[];
  eventoId: string;
  eventoSlug: string;
  base: string;
}) {
  const [estado, enviar, enviando] = useActionState(salvarModalidade, estadoInicial);
  const v = estado.valores;
  const [f, setF] = useState({
    nome: inicial?.nome ?? "",
    descricao: inicial?.descricao ?? "",
    local: inicial?.local ?? "",
    data: inicial?.data ?? "",
  });
  const [tipo, setTipo] = useState<TipoModalidade>(inicial?.tipo ?? "competicao");
  const [docs, setDocs] = useState<string[]>(admin?.documentos ?? tipos.slice(0, 1).map((t) => t.slug));

  const muda = <K extends keyof typeof f>(k: K, valor: (typeof f)[K]) => setF((x) => ({ ...x, [k]: valor }));
  // Na ordem em que o formulário manda (a dos tipos). A pergunta da API só vale para a lista que ela viu.
  const marcados = tipos.filter((t) => docs.includes(t.slug)).map((t) => t.slug);
  const pergunta = estado.confirmar && estado.valores?.documentos === marcados.join(",") ? estado.confirmar : null;

  const previa: Modalidade = {
    id: inicial?.id ?? "nova",
    slug: inicial?.slug ?? "nova",
    nome: f.nome || "Nome da modalidade",
    formato: inicial?.formato ?? "individual",
    tipo,
    atletasMin: inicial?.atletasMin ?? 1,
    atletasMax: inicial?.atletasMax ?? 1,
    descricao: f.descricao,
    local: f.local || "Local",
    data: f.data || "Data",
    horario: inicial?.horario ?? "",
    idadeMinima: inicial?.idadeMinima ?? 0,
    cor: inicial?.cor ?? "turquesa",
    icone: inicial?.icone ?? "bola",
    pictograma: inicial?.pictograma ?? null,
    imagem: inicial?.imagem ?? null,
    imagemDescricao: inicial?.imagemDescricao ?? null,
    situacao: inicial?.situacao ?? "em_breve",
    documentos: tipos.filter((t) => docs.includes(t.slug)).map((t) => t.nome),
    responsavel: inicial?.responsavel ?? "",
    eventoSlug,
    dataISO: inicial?.dataISO ?? "2027-01-09",
    categorias: inicial?.categorias ?? [],
  };

  const cartao = "flex flex-col gap-4 cartao p-5 sm:p-6";

  return (
    <form
      // Sem `action`: o React limparia o formulário depois de cada envio e as caixas de documento voltariam ao estado
      // inicial (o aviso de documento novo mandaria a lista antiga). O botão clicado vai junto (confirmarDocumentos).
      onSubmit={(e) => {
        e.preventDefault();
        const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => enviar(dados));
      }}
      className="grid gap-6 lg:grid-cols-[1fr_320px]"
    >
      <input type="hidden" name="eventoSlug" value={eventoSlug} />
      {inicial ? <input type="hidden" name="id" value={inicial.id} /> : <input type="hidden" name="eventoId" value={eventoId} />}
      <div className="flex flex-col gap-6">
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

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Informações</legend>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-nome" className="rotulo">
              Nome da modalidade
            </label>
            <input id="m-nome" name="nome" className="campo" required maxLength={120} value={f.nome} onChange={(e) => muda("nome", e.target.value)} placeholder="Ex.: Corrida na areia 5 km" />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="m-desc" className="rotulo">
              Descrição para o participante
            </label>
            <textarea id="m-desc" name="descricao" rows={3} className="campo py-3" value={f.descricao} onChange={(e) => muda("descricao", e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-local" className="rotulo">
                Local
              </label>
              <input id="m-local" name="local" className="campo" required value={f.local} onChange={(e) => muda("local", e.target.value)} placeholder="Praia de Itaúna" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-resp" className="rotulo">
                Coordenação
              </label>
              <input id="m-resp" name="responsavel" className="campo" defaultValue={v?.responsavel ?? inicial?.responsavel ?? ""} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-data" className="rotulo">
                Data, como aparece no site
              </label>
              <input id="m-data" name="data" className="campo" required value={f.data} onChange={(e) => muda("data", e.target.value)} placeholder="16 e 17 de janeiro" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-hora" className="rotulo">
                Horário
              </label>
              <input id="m-hora" name="horario" className="campo" required defaultValue={v?.horario ?? inicial?.horario ?? ""} placeholder="7h às 13h" />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m-dia" className="rotulo">
                Dia da prova
              </label>
              <input id="m-dia" name="dataProva" type="date" className="campo" defaultValue={v?.dataProva ?? admin?.dataProva ?? ""} aria-describedby="m-dia-ajuda" />
              <p id="m-dia-ajuda" className="ajuda">
                Ordena a modalidade no calendário. Vazio: o primeiro dia do evento.
              </p>
            </div>
          </div>
        </fieldset>

        <fieldset className={cartao} aria-describedby="m-tipo-ajuda">
          <legend className="float-left mb-1 w-full text-lg font-bold">Tipo</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["competicao", "Competição", "Prova com categorias, vagas e resultados."],
                ["aulao", "Aulão", "Aula aberta. Aparece no filtro Aulões do site."],
              ] as const
            ).map(([valor, rotulo, explicacao]) => (
              <label
                key={valor}
                className={cx("flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border-2 px-4 py-3 text-sm", tipo === valor ? "border-turquesa bg-turquesa-claro" : "border-linha")}
              >
                <input type="radio" name="tipo" value={valor} checked={tipo === valor} onChange={() => setTipo(valor)} className="mt-0.5 h-5 w-5 accent-turquesa-escuro" />
                <span className="flex flex-col">
                  <span className="font-semibold">{rotulo}</span>
                  <span className="text-tinta-2">{explicacao}</span>
                </span>
              </label>
            ))}
          </div>
          <p id="m-tipo-ajuda" className="ajuda">
            Na página do evento, o botão Aulões mostra só os aulões; Individual, Dupla e Equipe mostram só as competições.
          </p>
        </fieldset>

        <section aria-labelledby="titulo-formato" className={cartao}>
          <h2 id="titulo-formato" className="text-lg font-bold">
            Formato da inscrição
          </h2>
          {inicial && inicial.categorias.length > 0 ? (
            <p className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span>
                <span className="text-tinta-3">Formato </span>
                <strong>{rotuloFormato(inicial)}</strong>
              </span>
              <span>
                <span className="text-tinta-3">Atletas por inscrição </span>
                <strong>{inicial.atletasMin === inicial.atletasMax ? inicial.atletasMin : `${inicial.atletasMin} a ${inicial.atletasMax}`}</strong>
              </span>
              <span>
                <span className="text-tinta-3">Idade mínima </span>
                <strong>{inicial.idadeMinima > 0 ? `${inicial.idadeMinima} anos` : "Livre"}</strong>
              </span>
            </p>
          ) : null}
          <p className="ajuda">
            Individual, dupla ou equipe, o número de atletas e as idades vêm das categorias. Menores de 18 anos sempre precisam da
            autorização do responsável, enviada por e-mail.
          </p>
        </section>

        <fieldset className={cartao}>
          <legend className="float-left mb-1 w-full text-lg font-bold">Documentos exigidos</legend>
          <div className="flex flex-col gap-2">
            {tipos.map((t) => {
              const marcado = docs.includes(t.slug);
              return (
                <label key={t.slug} className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-2 text-sm", marcado ? "border-turquesa bg-turquesa-claro" : "border-linha")}>
                  <input
                    type="checkbox"
                    name="documentos"
                    value={t.slug}
                    className="h-5 w-5 accent-turquesa-escuro"
                    checked={marcado}
                    onChange={(e) => setDocs((x) => (e.target.checked ? [...x, t.slug] : x.filter((y) => y !== t.slug)))}
                  />
                  <span className="font-semibold">{t.nome}</span>
                </label>
              );
            })}
          </div>
          {inicial && (
            <p className="ajuda">
              Quem já está inscrito também passa a precisar de um documento novo. Antes de salvar, mostramos quantas inscrições
              mudam; cada responsável recebe um e-mail e tem 7 dias para enviar.
            </p>
          )}
          <p className="ajuda">
            Precisa de outro documento?{" "}
            <Link href="/admin/tipos-documento" className="font-bold text-azul hover:underline">
              Cadastre em Tipos de documento
            </Link>{" "}
            (administração geral).
          </p>
        </fieldset>

        <section aria-labelledby="titulo-aparencia" className={cartao}>
          <h2 id="titulo-aparencia" className="text-lg font-bold">
            Aparência e situação
          </h2>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className={cx("flex size-12 items-center justify-center rounded-full", corOnda[previa.cor].faixa, previa.cor === "roxo" ? "text-white" : "text-tinta")}>
              <PictogramaModalidade modalidade={previa} tamanho={24} />
            </span>
            {inicial && (
              <span>
                <span className="text-tinta-3">Situação </span>
                <strong>{situacoes[inicial.situacao]}</strong>
              </span>
            )}
          </div>
          <p className="ajuda">
            A aparência é definida pela equipe do site. A situação é calculada pelas datas de inscrição das categorias.
          </p>
          {inicial && (
            <p className="text-sm text-tinta-2">
              Esta modalidade tem {inicial.categorias.length} {inicial.categorias.length === 1 ? "categoria" : "categorias"}.{" "}
              <Link href={`${base}/modalidades/${inicial.slug}/categorias`} className="font-bold text-azul hover:underline">
                Gerenciar categorias e vagas
              </Link>
            </p>
          )}
        </section>

        {pergunta && (
          <div role="alert" className="flex flex-col gap-3 rounded-2xl border-2 border-laranja bg-laranja-claro p-4 text-sm text-laranja-profundo">
            <p className="flex items-start gap-2 font-semibold">
              <Icone nome="alerta" className="mt-0.5 shrink-0" /> {pergunta}
            </p>
            <p>Nada foi salvo ainda. Confirme para salvar e avisar os inscritos, ou desmarque o documento novo.</p>
            <button type="submit" name="confirmarDocumentos" value="sim" disabled={enviando} className={cx(botao("principal"), "self-start")}>
              <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : "Salvar e avisar os inscritos"}
            </button>
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Link href={`${base}/modalidades`} className={botao("fantasma")}>
            Cancelar
          </Link>
          <button type="submit" disabled={enviando} className={botao("principal")}>
            <Icone nome="check" tamanho={18} /> {enviando ? "Salvando…" : inicial ? "Salvar alterações" : "Criar modalidade"}
          </button>
        </div>
      </div>

      <aside className="flex flex-col gap-3 lg:sticky lg:top-8 lg:self-start">
        <span className="text-sm font-bold text-tinta-3">Prévia no site</span>
        <div inert className="pointer-events-none">
          {previa.eventoSlug === SLUG_FESTIVAL ? <CardModalidadeFestival modalidade={previa} /> : <CardModalidade modalidade={previa} />}
        </div>
        <p className="ajuda">É assim que o card aparece na página de modalidades.</p>
      </aside>
    </form>
  );
}
