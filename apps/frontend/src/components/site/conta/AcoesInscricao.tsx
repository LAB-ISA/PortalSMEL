"use client";

import type { DocumentoExigido } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import { acaoInscricao, enviarDocumentoIntegrante, incluirAtleta } from "@/app/(site)/minha-conta/acoes-inscricao";
import { BotaoCamera } from "@/components/ui/BotaoCamera";
import { Icone } from "@/components/ui/Icone";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { CAMISETAS } from "@/lib/inscricao";
import { prepararArquivos } from "@/lib/reduzir-foto";
import type { NomeIcone } from "@/lib/tipos";

type Variante = Parameters<typeof botao>[0];

/** Um botão que dispara uma operação da inscrição; as que não têm volta pedem confirmação antes. */
export function BotaoAcao({
  acao,
  id,
  integranteId,
  rotulo,
  icone,
  variante = "secundario",
  confirmar,
  className,
}: {
  acao: "novo-link" | "remover" | "reenviar" | "cancelar" | "sair" | "confirmar-vaga";
  id: string;
  integranteId?: string;
  rotulo: string;
  icone?: NomeIcone;
  variante?: Variante;
  confirmar?: string;
  className?: string;
}) {
  const [estado, despachar, enviando] = useActionState(acaoInscricao, estadoInicial);
  return (
    <form
      action={despachar}
      onSubmit={(e) => {
        if (confirmar && !window.confirm(confirmar)) e.preventDefault();
      }}
      className={cx("flex flex-col gap-1", className)}
    >
      <input type="hidden" name="acao" value={acao} />
      <input type="hidden" name="id" value={id} />
      {integranteId && <input type="hidden" name="integranteId" value={integranteId} />}
      <button type="submit" disabled={enviando} className={botao(variante, "sm")}>
        {icone && <Icone nome={icone} tamanho={16} />} {enviando ? "Aguarde…" : rotulo}
      </button>
      <p role="status" className={cx("text-xs font-semibold", estado.erro ? "text-pink-profundo" : "text-verde-escuro")}>
        {estado.erro ?? estado.mensagem}
      </p>
    </form>
  );
}

export function EnvioDocumento({ id, integranteId, doc, limiteBytes }: { id: string; integranteId: string; doc: DocumentoExigido; limiteBytes: number }) {
  const [estado, enviar, enviando] = useActionState(
    async (anterior: EstadoFormulario, dados: FormData) => enviarDocumentoIntegrante(anterior, await prepararArquivos(dados)),
    estadoInicial,
  );
  const campo = `arquivo-${integranteId}-${doc.tipoSlug}`;
  return (
    <form action={enviar} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="integranteId" value={integranteId} />
      <input type="hidden" name="tipoSlug" value={doc.tipoSlug} />
      <input type="hidden" name="limiteBytes" value={limiteBytes} />
      <label htmlFor={campo} className="sr-only">
        Arquivo de {doc.tipo}
      </label>
      <input id={campo} name="arquivo" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="min-w-0 flex-1 text-sm" />
      <button type="submit" disabled={enviando} className={botao("principal", "sm")}>
        <Icone nome="upload" tamanho={16} /> {enviando ? "Enviando…" : "Enviar"}
      </button>
      <BotaoCamera nome="arquivo_camera" descricao={doc.tipo} desativado={enviando} />
      {(estado.erro || estado.mensagem) && (
        <p role="status" className={cx("text-xs font-semibold sm:basis-full", estado.erro ? "text-pink-profundo" : "text-verde-escuro")}>
          {estado.erro ?? estado.mensagem}
        </p>
      )}
    </form>
  );
}

function Campo({ id, rotulo, nome, padrao, ...resto }: { id: string; rotulo: string; nome: string; padrao?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="rotulo">
        {rotulo}
      </label>
      <input id={id} name={nome} defaultValue={padrao} className="campo" {...resto} />
    </div>
  );
}

/** Inclui um dependente ou um menor sem conta (para completar a equipe ou trocar quem saiu). Adultos entram pelo link. */
export function IncluirAtleta({ id, dependentes }: { id: string; dependentes: { id: string; nome: string }[] }) {
  const [estado, enviar, enviando] = useActionState(incluirAtleta, estadoInicial);
  const v = estado.valores ?? {};
  const [tipo, setTipo] = useState<"dependente" | "menor">(dependentes.length > 0 ? "dependente" : "menor");
  return (
    <details className="rounded-md border border-linha bg-white p-4">
      <summary className="cursor-pointer font-bold text-azul">Incluir dependente ou menor de idade</summary>
      <form action={enviar} className="mt-4 flex flex-col gap-4">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="tipo" value={tipo} />
        {dependentes.length > 0 && (
          <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label="Quem vai entrar">
            <label className="flex items-center gap-2">
              <input type="radio" name="tipo-escolha" checked={tipo === "dependente"} onChange={() => setTipo("dependente")} className="h-5 w-5" /> Um dependente meu
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="tipo-escolha" checked={tipo === "menor"} onChange={() => setTipo("menor")} className="h-5 w-5" /> Menor sem conta
            </label>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          {tipo === "dependente" ? (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="incluir-dependente" className="rotulo">
                Dependente
              </label>
              <select id="incluir-dependente" name="dependenteId" className="campo" defaultValue={v.dependenteId}>
                {dependentes.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nome}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <>
              <Campo id="incluir-nome" nome="nome" rotulo="Nome completo do atleta" padrao={v.nome} />
              <Campo id="incluir-nasc" nome="nascimento" rotulo="Data de nascimento" placeholder="dd/mm/aaaa" inputMode="numeric" padrao={v.nascimento} />
              <Campo id="incluir-cpf" nome="cpf" rotulo="CPF do atleta" placeholder="000.000.000-00" inputMode="numeric" padrao={v.cpf} />
              <Campo id="incluir-rnome" nome="responsavelNome" rotulo="Nome do responsável legal" padrao={v.responsavelNome} />
              <Campo id="incluir-remail" nome="responsavelEmail" rotulo="E-mail do responsável legal" type="email" padrao={v.responsavelEmail} />
            </>
          )}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="incluir-camiseta" className="rotulo">
              Camiseta
            </label>
            <select id="incluir-camiseta" name="camiseta" className="campo" defaultValue={v.camiseta ?? ""}>
              <option value="">Escolher depois</option>
              {CAMISETAS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        <button type="submit" disabled={enviando} className={cx(botao("principal", "sm"), "self-start")}>
          <Icone nome="mais" tamanho={16} /> {enviando ? "Incluindo…" : "Incluir"}
        </button>
        <p role="status" className={cx("text-sm font-semibold", estado.erro ? "text-pink-profundo" : "text-verde-escuro")}>
          {estado.erro ?? estado.mensagem}
        </p>
      </form>
    </details>
  );
}
