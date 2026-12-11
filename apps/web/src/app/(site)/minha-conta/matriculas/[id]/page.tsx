import type { MatriculaDetalhe } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BotaoMatricula, EnvioDocumentoMatricula } from "@/components/site/conta/AcoesMatricula";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo, StatusSelo } from "@/components/ui/Selos";
import { TopoPagina } from "@/components/ui/Topo";
import { exigirUsuario } from "@/lib/api/conta";
import { buscarMinhaMatricula } from "@/lib/api/matriculas";
import { formatarDataIso } from "@/lib/conta";
import { botao, cx } from "@/lib/estilos";
import { formatarPrazo, LIMITE_ARQUIVOS_AUTORIZACAO } from "@/lib/inscricao";
import { proximoPassoMatricula } from "@/lib/matricula";

export const metadata: Metadata = { title: "Matrícula" };

function explicacao(m: MatriculaDetalhe): { texto: string; classe: string } | null {
  if (m.filaConfirmarAte && m.status !== "cancelada") {
    return {
      texto: `Abriu uma vaga na turma! Confirme até ${formatarPrazo(m.filaConfirmarAte)} para ficar com ela.`,
      classe: "border-verde bg-verde-claro text-verde-escuro",
    };
  }
  switch (m.status) {
    case "confirmada":
      return { texto: `A vaga de ${m.aluno} está garantida. É só ir para a aula no dia e horário da turma.`, classe: "border-verde bg-verde-claro text-verde-escuro" };
    case "pendente_documentos":
      return {
        texto: `Faltam documentos. Envie abaixo.${m.prazoEm ? ` Prazo: ${formatarPrazo(m.prazoEm)}; sem os documentos, a vaga passa para a lista de espera.` : ""}`,
        classe: "border-pink-escuro bg-pink-claro text-pink-profundo",
      };
    case "em_analise":
      return { texto: "Está tudo enviado. A coordenação confere os documentos em até 2 dias úteis.", classe: "border-azul bg-azul-claro text-azul-escuro" };
    case "lista_espera":
      return {
        texto: `A turma está lotada${m.posicaoEspera ? ` e esta matrícula é a número ${m.posicaoEspera} da fila` : ""}. Se uma vaga abrir, avisamos por e-mail e você tem 48 horas para confirmar.`,
        classe: "border-borda bg-nevoa text-tinta-2",
      };
    default:
      return null;
  }
}

export default async function PaginaMatriculaDetalhe({ params }: PageProps<"/minha-conta/matriculas/[id]">) {
  await connection();
  const { id } = await params;
  const { token } = await exigirUsuario();
  const m = await buscarMinhaMatricula(token, id);
  if (!m) notFound();
  const info = explicacao(m);
  const passo = proximoPassoMatricula(m);
  const ativa = m.status !== "cancelada";

  return (
    <>
      <TopoPagina
        titulo={`${m.projeto} · ${m.turma}`}
        trilha={[
          { href: "/minha-conta", rotulo: "Minha conta" },
          { href: "/minha-conta/inscricoes", rotulo: "Inscrições" },
        ]}
        subtitulo={
          <span className="flex flex-wrap items-center gap-3">
            <StatusSelo status={m.status} />
            <span>
              Protocolo <strong>{m.protocolo}</strong> · feita em {formatarDataIso(m.criadaEm)}
            </span>
          </span>
        }
      />

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-8">
          {info && (
            <div className={cx("flex flex-col gap-3 rounded-md border p-5 text-sm font-semibold", info.classe)}>
              <p className="flex items-start gap-3">
                <Icone nome={m.status === "confirmada" && !m.filaConfirmarAte ? "check" : "alerta"} className="mt-0.5 shrink-0" />
                {info.texto}
              </p>
              {m.filaConfirmarAte && ativa && (
                <BotaoMatricula acao="confirmar-vaga" id={m.id} rotulo="Confirmar a vaga" icone="check" variante="principal" className="self-start" />
              )}
            </div>
          )}

          <section aria-labelledby="titulo-aluno" className="flex flex-col gap-4">
            <h2 id="titulo-aluno" className="text-4xl font-bold text-marinho">
              Aluno
            </h2>
            <div className="flex flex-col gap-3 rounded-md border border-linha bg-white p-4">
              <div className="flex items-center gap-3">
                <span className="titulo flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-marinho text-white" aria-hidden>
                  {m.aluno[0]}
                </span>
                <span className="flex flex-wrap items-center gap-2 font-bold">
                  {m.aluno}
                  {m.paraDependente && <span className="rounded-sm bg-nevoa px-2 py-0.5 text-xs font-bold text-tinta-2">Dependente</span>}
                </span>
              </div>
              {m.documentos.length > 0 ? (
                <ul className="flex flex-col gap-2 sm:pl-13">
                  {m.documentos.map((d) => (
                    <li key={d.tipoSlug} className="flex flex-col gap-2 rounded-md bg-nevoa p-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <Icone nome="documento" className="shrink-0 text-tinta-3" />
                        <span className="flex-1 text-sm font-semibold">{d.tipo}</span>
                        <DocumentoSelo status={d.status} />
                      </div>
                      {d.motivo && <p className="text-sm text-pink-profundo">Recusado: {d.motivo}</p>}
                      {m.podeEnviar && (d.status === "pendente" || d.status === "recusado") && (
                        <EnvioDocumentoMatricula id={m.id} doc={d} limiteBytes={LIMITE_ARQUIVOS_AUTORIZACAO} />
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-tinta-2 sm:pl-13">Esta turma não pede documentos.</p>
              )}
            </div>
          </section>

          {m.linhaDoTempo.length > 0 && (
            <section aria-labelledby="titulo-andamento" className="flex flex-col gap-4">
              <h2 id="titulo-andamento" className="text-4xl font-bold text-marinho">
                Andamento
              </h2>
              <ol className="flex flex-col gap-4 border-l-2 border-linha pl-5">
                {m.linhaDoTempo.map((e, k) => (
                  <li key={k} className="relative flex flex-col">
                    <span aria-hidden className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-verde ring-2 ring-white" />
                    <span className="font-bold text-marinho">{e.titulo}</span>
                    <span className="text-xs font-semibold text-tinta-3">{formatarPrazo(e.data)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
          <div className="flex flex-col gap-1 rounded-md border border-linha bg-white p-5">
            <span className="text-xs font-semibold text-tinta-3">Próximo passo</span>
            <span className="font-bold text-marinho">{passo.titulo}</span>
          </div>
          <dl className="flex flex-col gap-3 rounded-md bg-nevoa p-5 text-sm">
            {[
              { icone: "calendario" as const, rotulo: "Dias", valor: m.diasSemana.join(", ") },
              { icone: "relogio" as const, rotulo: "Horário", valor: m.horario },
              { icone: "pino" as const, rotulo: "Local", valor: m.local },
              { icone: "cracha" as const, rotulo: "Idade", valor: m.faixaEtaria },
            ].map((d) => (
              <div key={d.rotulo}>
                <dt className="flex items-center gap-2 text-tinta-3">
                  <Icone nome={d.icone} tamanho={18} className="shrink-0 text-azul" />
                  {d.rotulo}
                </dt>
                <dd className="pl-6.5 font-semibold">{d.valor}</dd>
              </div>
            ))}
          </dl>
          <Link href={`/projetos/${m.projetoSlug}`} className={botao("secundario", "sm")}>
            Ver o projeto
          </Link>
          {ativa && (
            <>
              <BotaoMatricula
                acao="cancelar"
                id={m.id}
                rotulo="Cancelar matrícula"
                variante="perigo"
                confirmar="Cancelar esta matrícula? A vaga vai para a lista de espera e isso não tem volta."
              />
              <p className="ajuda text-center">Ao cancelar, a vaga vai para o primeiro da lista de espera.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
