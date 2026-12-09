"use client";

import type { AutorizacaoResumo } from "@festival-de-verao/shared-types";
import { useActionState, useState } from "react";
import { autorizarMenor } from "@/app/(acesso)/acoes-convite";
import { AvisoErro } from "@/components/site/acesso/CampoAcesso";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo } from "@/components/ui/Selos";
import { aplicarMascaraCpf } from "@/lib/conta";
import { formatarMb } from "@/lib/documentos";
import { botao, cx } from "@/lib/estilos";
import { estadoInicial, type EstadoFormulario } from "@/lib/formulario";
import { CAMISETAS, LIMITE_ARQUIVOS_AUTORIZACAO, PARENTESCOS } from "@/lib/inscricao";
import { LIMITE_SEM_REDUZIR, podeSerFoto } from "@/lib/foto-documento";
import { prepararArquivos } from "@/lib/reduzir-foto";

/** Tamanho que o arquivo terá no envio: a foto grande chega reduzida. */
const tamanhoNoEnvio = (f: File | undefined) => (!f ? 0 : podeSerFoto(f.type) ? Math.min(f.size, LIMITE_SEM_REDUZIR) : f.size);

const declaracoes = [
  { nome: "aceiteParticipacao", texto: "Autorizo a participação na prova e nas atividades do evento." },
  { nome: "aceiteRegulamento", texto: "Li o regulamento da modalidade e o termo de responsabilidade." },
  { nome: "aceiteCondicao", texto: "Declaro estar ciente de que a prova exige boa condição física." },
  { nome: "aceiteAtendimento", texto: "Autorizo atendimento médico de emergência, se for preciso." },
];

export function AutorizacaoResponsavel({ link, resumo: r }: { link: string; resumo: AutorizacaoResumo }) {
  // As fotos são reduzidas antes de sair do navegador (lib/reduzir-foto).
  const [estado, acao, enviando] = useActionState(
    async (anterior: EstadoFormulario, dados: FormData) => autorizarMenor(anterior, await prepararArquivos(dados)),
    estadoInicial,
  );
  const [marcadas, setMarcadas] = useState<boolean[]>(declaracoes.map(() => false));
  const [tamanhos, setTamanhos] = useState<Record<string, number>>({});
  const tudo = marcadas.every(Boolean);
  const total = Object.values(tamanhos).reduce((a, b) => a + b, 0);
  const grande = total > LIMITE_ARQUIVOS_AUTORIZACAO;
  const v = estado.valores ?? {};
  const faltam = r.documentos.filter((d) => d.status === "pendente" || d.status === "recusado");

  if (estado.ok) {
    return (
      <div className="flex flex-col items-center gap-4 text-center" role="status">
        <span className="flex h-16 w-16 items-center justify-center rounded-full bg-turquesa text-tinta ring-2 ring-tinta">
          <Icone nome="check" tamanho={30} traco={2.6} />
        </span>
        <h1 className="titulo text-4xl text-roxo">Autorização registrada</h1>
        <p className="text-tinta-2">{estado.mensagem} Avisamos quem fez a inscrição de {r.atleta}.</p>
      </div>
    );
  }

  return (
    <form action={acao} className="flex flex-col gap-5">
      <input type="hidden" name="link" value={link} />
      <span className="inline-flex items-center gap-2 self-start rounded-full bg-laranja-claro px-3 py-1 text-xs font-bold text-laranja-profundo">
        <Icone nome="escudo" tamanho={14} /> Autorização do responsável
      </span>
      <h1 className="titulo text-4xl leading-tight text-roxo">
        {r.atleta}, {r.idade} anos, quer participar
      </h1>
      <p className="text-sm text-tinta-2">Como {r.atleta} é menor de idade, a inscrição só segue depois da sua autorização. Leva menos de 2 minutos.</p>

      <dl className="grid gap-3 rounded-2xl bg-areia p-4 text-sm sm:grid-cols-2">
        {[
          { rotulo: "Prova", valor: r.prova },
          ...(r.equipe ? [{ rotulo: "Equipe", valor: r.equipe }] : []),
          { rotulo: "Data", valor: r.data },
          { rotulo: "Local", valor: r.local },
        ].map((d) => (
          <div key={d.rotulo}>
            <dt className="text-tinta-3">{d.rotulo}</dt>
            <dd className="font-semibold">{d.valor}</dd>
          </div>
        ))}
      </dl>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-bold">Seus dados</legend>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label htmlFor="resp-nome" className="rotulo">
            Nome completo
          </label>
          <input id="resp-nome" name="nome" className="campo" autoComplete="name" required minLength={3} defaultValue={v.nome ?? r.responsavelNome ?? ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resp-cpf" className="rotulo">
            CPF
          </label>
          <input
            id="resp-cpf"
            name="cpf"
            className="campo"
            inputMode="numeric"
            maxLength={14}
            placeholder="000.000.000-00"
            required
            defaultValue={v.cpf}
            onChange={(e) => {
              e.currentTarget.value = aplicarMascaraCpf(e.currentTarget.value);
            }}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resp-parentesco" className="rotulo">
            Parentesco
          </label>
          <select id="resp-parentesco" name="parentesco" className="campo" defaultValue={v.parentesco ?? PARENTESCOS[0]}>
            {PARENTESCOS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="resp-camiseta" className="rotulo">
            Camiseta de {r.atleta.split(" ")[0]}
          </label>
          <select id="resp-camiseta" name="camiseta" className="campo" defaultValue={v.camiseta ?? ""}>
            <option value="">Manter a escolhida</option>
            {CAMISETAS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
      </fieldset>

      {r.documentos.length > 0 && (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-1 text-lg font-bold">Documentos de {r.atleta.split(" ")[0]}</legend>
          <p className="text-sm text-tinta-3">
            Foto ou PDF. Se preferir, quem fez a inscrição envia depois. Até {formatarMb(LIMITE_ARQUIVOS_AUTORIZACAO)} somando tudo.
          </p>
          <ul className="flex flex-col gap-3">
            {r.documentos.map((d) => {
              const falta = faltam.includes(d);
              return (
                <li key={d.tipoSlug} className="flex flex-col gap-2 rounded-2xl border-2 border-linha p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{d.tipo}</span>
                    <DocumentoSelo status={d.status} />
                  </div>
                  {d.motivo && <p className="text-sm text-pink-profundo">Recusado: {d.motivo}</p>}
                  {falta && (
                    <>
                      <label htmlFor={`arq-${d.tipoSlug}`} className="sr-only">
                        Arquivo de {d.tipo}
                      </label>
                      <input
                        id={`arq-${d.tipoSlug}`}
                        name={`arquivo_${d.tipoSlug}`}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,application/pdf"
                        className="text-sm"
                        onChange={(e) => setTamanhos((t) => ({ ...t, [d.tipoSlug]: tamanhoNoEnvio(e.target.files?.[0]) }))}
                      />
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {grande && <p className="text-sm font-semibold text-pink-profundo">Os arquivos somam {formatarMb(total)}. Escolha arquivos menores ou deixe algum para depois.</p>}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-lg font-bold">Declarações</legend>
        {declaracoes.map((d, k) => (
          <label key={d.nome} className={cx("flex min-h-12 items-start gap-3 rounded-2xl border-2 p-3 text-sm", marcadas[k] ? "border-turquesa bg-turquesa-claro" : "border-linha")}>
            <input
              type="checkbox"
              name={d.nome}
              checked={marcadas[k]}
              onChange={(e) => setMarcadas((m) => m.map((x, j) => (j === k ? e.target.checked : x)))}
              className="mt-0.5 h-5 w-5 shrink-0 accent-turquesa-escuro"
            />
            {d.texto}
          </label>
        ))}
      </fieldset>

      <AvisoErro texto={estado.erro} />
      <button type="submit" disabled={!tudo || grande || enviando} className={botao("principal", "lg")}>
        {enviando ? "Enviando…" : "Autorizar"}
      </button>
      <p className="ajuda text-center">{tudo ? "A autorização fica registrada com data e hora." : "Marque as quatro declarações para autorizar."}</p>
    </form>
  );
}
