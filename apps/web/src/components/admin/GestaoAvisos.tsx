"use client";

import type { AvisoInscritosAdmin } from "@festival-de-verao/shared-types";
import { useActionState, useState, useTransition } from "react";
import { enviarAviso } from "@/app/admin/(painel)/acoes-conteudo";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial } from "@/lib/formulario";

interface ModalidadeAviso {
  id: string;
  nome: string;
  categorias: { id: string; nome: string }[];
}

const quando = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date(iso));

/** Formulário do aviso em massa (com confirmação de quantas pessoas recebem) e o histórico dos avisos do evento. */
export function GestaoAvisos({ modalidades, historico }: { modalidades: ModalidadeAviso[]; historico: AvisoInscritosAdmin[] }) {
  const [estado, enviar, enviando] = useActionState(enviarAviso, estadoInicial);
  const [, iniciar] = useTransition();
  const [campos, setCampos] = useState({ modalidadeId: modalidades[0]?.id ?? "", categoriaId: "", listaEspera: false, assunto: "", mensagem: "" });
  const [enviadoKey, setEnviadoKey] = useState<string | undefined>(undefined);
  // Depois de enviar, o formulário volta limpo (uma vez por envio confirmado).
  if (estado.ok && estado.mensagem !== enviadoKey) {
    setEnviadoKey(estado.mensagem);
    setCampos((c) => ({ ...c, assunto: "", mensagem: "" }));
  }
  const modalidade = modalidades.find((m) => m.id === campos.modalidadeId);
  const v = estado.valores;
  // A pergunta só vale para o que a API contou: se mudar a escolha ou o texto, pergunta de novo.
  const pergunta =
    estado.confirmar &&
    v &&
    v.modalidadeId === campos.modalidadeId &&
    v.categoriaId === campos.categoriaId &&
    v.listaEspera === (campos.listaEspera ? "sim" : "nao") &&
    v.assunto === campos.assunto.trim() &&
    v.mensagem === campos.mensagem.trim()
      ? estado.confirmar
      : null;
  const erros = estado.erros ?? {};

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <form
        // Sem `action`: o React limparia os campos a cada envio (e a confirmação precisa deles).
        onSubmit={(e) => {
          e.preventDefault();
          const dados = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          iniciar(() => enviar(dados));
        }}
        aria-labelledby="titulo-novo-aviso"
        className="flex flex-col gap-4 cartao p-5"
        noValidate
      >
        <h2 id="titulo-novo-aviso" className="text-lg font-bold">
          Novo aviso
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="aviso-modalidade" className="rotulo">
              Modalidade
            </label>
            <select
              id="aviso-modalidade"
              name="modalidadeId"
              className="campo"
              value={campos.modalidadeId}
              onChange={(e) => setCampos((c) => ({ ...c, modalidadeId: e.target.value, categoriaId: "" }))}
            >
              {modalidades.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="aviso-categoria" className="rotulo">
              Categoria
            </label>
            <select id="aviso-categoria" name="categoriaId" className="campo" value={campos.categoriaId} onChange={(e) => setCampos((c) => ({ ...c, categoriaId: e.target.value }))}>
              <option value="">Todas as categorias</option>
              {modalidade?.categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="incluirListaEspera"
            value="sim"
            checked={campos.listaEspera}
            onChange={(e) => setCampos((c) => ({ ...c, listaEspera: e.target.checked }))}
            className="mt-0.5 h-5 w-5 shrink-0 accent-turquesa-escuro"
          />
          <span>
            <strong className="block">Incluir quem está na lista de espera</strong>
            <span className="text-tinta-2">Sem marcar, o aviso vai só para quem tem vaga (confirmada ou em andamento).</span>
          </span>
        </label>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="aviso-assunto" className="rotulo">
            Assunto
          </label>
          <input
            id="aviso-assunto"
            name="assunto"
            className="campo"
            maxLength={150}
            value={campos.assunto}
            onChange={(e) => setCampos((c) => ({ ...c, assunto: e.target.value }))}
            placeholder="Ex.: Prova adiada por causa da chuva"
            aria-invalid={erros.assunto ? true : undefined}
            aria-describedby={erros.assunto ? "aviso-assunto-erro" : undefined}
          />
          {erros.assunto && (
            <p id="aviso-assunto-erro" className="text-sm font-semibold text-pink-profundo">
              {erros.assunto}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="aviso-mensagem" className="rotulo">
            Mensagem
          </label>
          <textarea
            id="aviso-mensagem"
            name="mensagem"
            rows={6}
            maxLength={5000}
            className="campo py-3"
            value={campos.mensagem}
            onChange={(e) => setCampos((c) => ({ ...c, mensagem: e.target.value }))}
            aria-invalid={erros.mensagem ? true : undefined}
            aria-describedby={`aviso-mensagem-ajuda${erros.mensagem ? " aviso-mensagem-erro" : ""}`}
          />
          <p id="aviso-mensagem-ajuda" className="ajuda">
            Deixe uma linha em branco para separar parágrafos. O e-mail começa com &quot;Olá, nome!&quot; e termina com o link das inscrições.
          </p>
          {erros.mensagem && (
            <p id="aviso-mensagem-erro" className="text-sm font-semibold text-pink-profundo">
              {erros.mensagem}
            </p>
          )}
        </div>
        {(estado.erro || estado.mensagem) && (
          <p
            role={estado.erro ? "alert" : "status"}
            className={cx(
              "flex items-center gap-2 rounded-xl border-2 p-3 text-sm font-semibold",
              estado.erro ? "border-pink-escuro bg-pink-claro text-pink-profundo" : "border-turquesa bg-turquesa-claro text-turquesa-profundo",
            )}
          >
            <Icone nome={estado.erro ? "alerta" : "check"} /> {estado.erro ?? estado.mensagem}
          </p>
        )}
        {pergunta ? (
          <div role="alert" className="flex flex-col gap-3 rounded-xl border-2 border-amarelo bg-amarelo-claro p-4 text-sm text-amarelo-profundo">
            <p className="font-bold">{pergunta}</p>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="confirmado" value="sim" disabled={enviando} className={botao("principal")}>
                <Icone nome="email" tamanho={18} /> {enviando ? "Enviando…" : "Confirmar e enviar"}
              </button>
            </div>
          </div>
        ) : (
          <button type="submit" disabled={enviando} className={cx(botao("principal"), "self-start")}>
            <Icone nome="email" tamanho={18} /> {enviando ? "Conferindo…" : "Revisar o envio"}
          </button>
        )}
      </form>

      <section aria-labelledby="titulo-historico" className="flex flex-col gap-3">
        <h2 id="titulo-historico" className="text-lg font-bold">
          Avisos enviados
        </h2>
        {historico.length === 0 ? (
          <p className="cartao p-4 text-sm text-tinta-2">Nenhum aviso enviado neste evento ainda.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {historico.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 cartao p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold">{a.assunto}</h3>
                  <span className="text-xs text-tinta-2">{quando(a.criadoEm)}</span>
                </div>
                <p className="text-sm text-tinta-2">
                  {a.modalidade} · {a.categoria ?? "todas as categorias"}
                  {a.incluiuListaEspera && " · com lista de espera"} · por {a.enviadoPor}
                </p>
                <p className="whitespace-pre-line text-sm">{a.mensagem}</p>
                <p className="flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full bg-turquesa-claro px-2.5 py-0.5 text-turquesa-profundo">
                    {a.enviados} de {a.destinatarios} enviados
                  </span>
                  {a.pendentes > 0 && <span className="rounded-full bg-areia px-2.5 py-0.5 text-tinta-2">{a.pendentes} na fila</span>}
                  {a.falhas > 0 && <span className="rounded-full bg-pink-claro px-2.5 py-0.5 text-pink-profundo">{a.falhas} não entregues</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
