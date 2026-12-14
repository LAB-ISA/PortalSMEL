import type { IntegranteResumo, InscricaoDetalhe } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CartaoMinhaChave } from "@/components/site/conta/MinhaChave";
import { PesquisaSatisfacao } from "@/components/site/conta/PesquisaSatisfacao";
import { LinkConvite } from "@/components/site/inscricao/LinkConvite";
import { BotaoAcao, EnvioDocumento, IncluirAtleta } from "@/components/site/conta/AcoesInscricao";
import { AdicionarAgenda } from "@/components/ui/AdicionarAgenda";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo, StatusSelo } from "@/components/ui/Selos";
import { TopoPagina } from "@/components/ui/Topo";
import { buscarMinhaChave } from "@/lib/api/ao-vivo";
import { buscarDependentes, exigirUsuario } from "@/lib/api/conta";
import { buscarEventoPorSlug, buscarModalidade } from "@/lib/api/conteudo";
import { origemDoSite } from "@/lib/api/origem";
import { provaParaAgenda } from "@/lib/agenda-prova";
import { buscarMinhaInscricao } from "@/lib/api/inscricoes";
import { formatarDataIso } from "@/lib/conta";
import { botao, cx } from "@/lib/estilos";
import { formatarPrazo, LIMITE_ARQUIVOS_AUTORIZACAO, proximoPasso } from "@/lib/inscricao";
import { hrefModalidade } from "@/lib/portal";
import { ROTULO_NOTA } from "@/lib/satisfacao";

export const metadata: Metadata = { title: "Inscrição" };

const ENCERRADA = new Set(["cancelada", "recusada"]);

function explicacao(i: InscricaoDetalhe): { texto: string; classe: string } | null {
  const prazo = i.prazoEm ? ` Prazo: ${formatarPrazo(i.prazoEm)}; sem completar, a vaga passa para a lista de espera.` : "";
  if (i.filaConfirmarAte) {
    return {
      texto: `Abriu uma vaga na categoria! Confirme até ${formatarPrazo(i.filaConfirmarAte)} para ficar com ela.`,
      classe: "border-verde bg-verde-claro text-verde-escuro",
    };
  }
  switch (i.status) {
    case "confirmada":
      return { texto: "Sua vaga está garantida. No dia da prova, leve um documento com foto.", classe: "border-verde bg-verde-claro text-verde-escuro" };
    case "aguardando_equipe":
      return {
        texto: `Faltam atletas: ${i.formato === "dupla" ? "a dupla precisa" : `a equipe precisa de pelo menos ${i.atletasMin}`}. Mande o link para quem vai competir.${prazo}`,
        classe: "border-amarelo bg-amarelo-claro text-amarelo-profundo",
      };
    case "aguardando_autorizacao":
      return { texto: `Falta o responsável legal de um menor autorizar pelo link que mandamos por e-mail.${prazo}`, classe: "border-laranja bg-laranja-claro text-laranja-profundo" };
    case "pendente_documentos":
      return { texto: `Faltam documentos. Envie abaixo.${prazo}`, classe: "border-pink-escuro bg-pink-claro text-pink-profundo" };
    case "em_analise":
      return { texto: "Está tudo enviado. A organização confere os documentos em até 2 dias úteis.", classe: "border-azul bg-azul-claro text-azul-escuro" };
    case "lista_espera":
      return {
        texto: `A categoria está lotada${i.posicaoEspera ? ` e você é o número ${i.posicaoEspera} da fila` : ""}. Se uma vaga abrir, avisamos por e-mail e você tem 48 horas para confirmar.`,
        classe: "border-borda bg-nevoa text-tinta-2",
      };
    default:
      return null;
  }
}

function Integrante({ g, i }: { g: IntegranteResumo; i: InscricaoDetalhe }) {
  const ativa = !ENCERRADA.has(i.status);
  const marcas = [g.responsavel && "Responsável", g.dependente && "Dependente", g.menor && "Menor de idade"].filter(Boolean) as string[];
  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="titulo flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-marinho text-white" aria-hidden>
            {g.nome[0]}
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="flex flex-wrap items-center gap-2 font-bold">
              {g.nome}
              {marcas.map((m) => (
                <span key={m} className="rounded-sm bg-nevoa px-2 py-0.5 text-xs font-bold text-tinta-2">
                  {m}
                </span>
              ))}
            </span>
            <span className={cx("text-sm font-semibold", g.situacao === "confirmado" ? "text-verde-escuro" : "text-laranja-escuro")}>
              {g.situacao === "confirmado" ? "Na equipe" : "Falta a autorização do responsável legal"}
            </span>
          </div>
        </div>
        {i.souResponsavel && ativa && !g.responsavel && (
          <div className="flex flex-wrap items-start gap-2 pl-13 sm:pl-0">
            {g.situacao === "falta_autorizacao" && <BotaoAcao acao="reenviar" id={i.id} integranteId={g.id} rotulo="Reenviar e-mail" icone="email" variante="fantasma" />}
            <BotaoAcao
              acao="remover"
              id={i.id}
              integranteId={g.id}
              rotulo="Remover"
              icone="lixo"
              variante="fantasma"
              confirmar={`Remover ${g.nome} da inscrição?`}
            />
          </div>
        )}
      </div>
      {g.documentos.length > 0 && (
        <ul className="flex flex-col gap-2 sm:pl-13">
          {g.documentos.map((d) => (
            <li key={d.tipoSlug} className="flex flex-col gap-2 rounded-md bg-nevoa p-3">
              <div className="flex flex-wrap items-center gap-3">
                <Icone nome="documento" className="shrink-0 text-tinta-3" />
                <span className="flex-1 text-sm font-semibold">{d.tipo}</span>
                <DocumentoSelo status={d.status} />
              </div>
              {d.motivo && <p className="text-sm text-pink-profundo">Recusado: {d.motivo}</p>}
              {g.podeEnviar && (d.status === "pendente" || d.status === "recusado") && (
                <EnvioDocumento id={i.id} integranteId={g.id} doc={d} limiteBytes={LIMITE_ARQUIVOS_AUTORIZACAO} />
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default async function PaginaInscricaoDetalhe({ params }: PageProps<"/minha-conta/inscricoes/[id]">) {
  await connection();
  const { id } = await params;
  const { token } = await exigirUsuario();
  const i = await buscarMinhaInscricao(token, id);
  if (!i) notFound();
  const podeIncluir = i.souResponsavel && !ENCERRADA.has(i.status) && i.integrantes.length < i.atletasMax;
  const [m, evento, dependentes, origem, minhaChave] = await Promise.all([
    buscarModalidade(i.eventoSlug, i.modalidadeSlug),
    buscarEventoPorSlug(i.eventoSlug),
    podeIncluir ? buscarDependentes(token) : Promise.resolve([]),
    origemDoSite(),
    i.status === "confirmada" ? buscarMinhaChave(token, i.id) : Promise.resolve(null),
  ]);
  const info = explicacao(i);
  const ativa = !ENCERRADA.has(i.status);
  const passo = proximoPasso(i);
  const grupo = i.formato === "dupla" ? "Dupla" : i.formato === "equipe" ? "Equipe" : "Atleta";

  return (
    <>
      <TopoPagina
        titulo={`${i.modalidade} · ${i.categoria}`}
        trilha={[
          { href: "/minha-conta", rotulo: "Minha conta" },
          { href: "/minha-conta/inscricoes", rotulo: "Inscrições" },
        ]}
        subtitulo={
          <span className="flex flex-wrap items-center gap-3">
            <StatusSelo status={i.status} />
            <span>
              Protocolo <strong>{i.protocolo}</strong> · feita em {formatarDataIso(i.criadaEm)}
            </span>
          </span>
        }
      />

      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-8">
          {info && (
            <div className={cx("flex flex-col gap-3 rounded-md border p-5 text-sm font-semibold", info.classe)}>
              <p className="flex items-start gap-3">
                <Icone nome={i.status === "confirmada" ? "check" : "alerta"} className="mt-0.5 shrink-0" />
                {info.texto}
              </p>
              {i.status === "confirmada" && (
                <Link href={`/minha-conta/inscricoes/${i.id}/comprovante`} className={cx(botao("principal"), "self-start")}>
                  <Icone nome="imprimir" tamanho={18} /> Ver o comprovante
                </Link>
              )}
              {i.filaConfirmarAte && i.souResponsavel && (
                <BotaoAcao acao="confirmar-vaga" id={i.id} rotulo="Confirmar a vaga" icone="check" variante="principal" className="self-start" />
              )}
            </div>
          )}

          {ativa && i.status !== "lista_espera" && m?.dataISO && evento && (
            <AdicionarAgenda prova={provaParaAgenda(evento, m, origem)} eventoSlug={i.eventoSlug} modalidadeSlug={i.modalidadeSlug} />
          )}

          {i.presente && (
            <section aria-labelledby="titulo-depois-prova" className="flex flex-col gap-4 rounded-md border border-linha bg-white p-5">
              <h2 id="titulo-depois-prova" className="text-2xl font-bold text-marinho">
                Depois da prova
              </h2>
              <p className="text-sm text-tinta-2">Sua presença foi registrada no check-in. O certificado de participação já está disponível.</p>
              <Link href={`/minha-conta/inscricoes/${i.id}/certificado`} className={cx(botao("secundario"), "self-start")}>
                <Icone nome="imprimir" tamanho={18} /> Certificado de participação
              </Link>
              {i.souResponsavel &&
                (i.avaliacao ? (
                  <p role="status" className="text-sm text-tinta-2">
                    Você respondeu a pesquisa de satisfação: nota <strong>{i.avaliacao.nota}</strong> ({ROTULO_NOTA[i.avaliacao.nota]}). Obrigado!
                  </p>
                ) : (
                  <div className="flex flex-col gap-3 border-t border-linha pt-4">
                    <h3 className="text-lg font-bold text-marinho">Como foi?</h3>
                    <PesquisaSatisfacao inscricaoId={i.id} />
                  </div>
                ))}
            </section>
          )}

          {minhaChave && <CartaoMinhaChave chave={minhaChave} />}

          {i.conviteToken && (
            <section aria-labelledby="titulo-link" className="flex flex-col gap-3 rounded-md border border-linha bg-white p-5">
              <h2 id="titulo-link" className="text-2xl font-bold text-marinho">
                Chame sua {i.formato === "dupla" ? "dupla" : "equipe"}
              </h2>
              <p className="text-sm text-tinta-2">
                Quem abrir o link cria a conta ali mesmo (ou entra com a que já tem) e já entra. Se o link cair em mãos erradas, gere um novo:
                o anterior para de valer.
              </p>
              <LinkConvite token={i.conviteToken} prova={`${i.modalidade} · ${i.categoria}`} />
              <BotaoAcao
                acao="novo-link"
                id={i.id}
                rotulo="Gerar link novo"
                icone="editar"
                variante="fantasma"
                confirmar="Gerar um link novo? O link atual para de funcionar."
                className="self-start"
              />
            </section>
          )}

          <section aria-labelledby="titulo-equipe" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="titulo-equipe" className="text-4xl font-bold text-marinho">
                {grupo}
              </h2>
              <span className="text-sm text-tinta-3">
                {i.equipe ? `${i.equipe} · ` : ""}
                {i.integrantes.length} de {i.atletasMin === i.atletasMax ? i.atletasMax : `${i.atletasMin} a ${i.atletasMax}`} atletas
              </span>
            </div>
            {i.integrantes.length > 0 ? (
              <ul className="flex flex-col divide-y divide-linha overflow-hidden rounded-md border border-linha bg-white">
                {i.integrantes.map((g) => (
                  <Integrante key={g.id} g={g} i={i} />
                ))}
              </ul>
            ) : (
              <p className="rounded-md border border-linha bg-white p-5 text-sm text-tinta-2">
                Nenhum atleta entrou ainda. Compartilhe o link acima com quem vai competir{podeIncluir ? " ou inclua um dependente/menor abaixo." : "."}
              </p>
            )}
            {podeIncluir && <IncluirAtleta id={i.id} dependentes={dependentes.map((d) => ({ id: d.id, nome: d.nomeCompleto }))} />}
            {!i.souResponsavel && <p className="text-sm text-tinta-3">Você vê só os seus documentos; os dos outros atletas ficam com cada um.</p>}
          </section>

          {i.linhaDoTempo.length > 0 && (
            <section aria-labelledby="titulo-andamento" className="flex flex-col gap-4">
              <h2 id="titulo-andamento" className="text-4xl font-bold text-marinho">
                Andamento
              </h2>
              <ol className="flex flex-col gap-4 border-l-2 border-linha pl-5">
                {i.linhaDoTempo.map((e, k) => (
                  <li key={k} className="relative flex flex-col">
                    <span aria-hidden className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-verde ring-2 ring-white" />
                    <span className="font-bold text-marinho">{e.titulo}</span>
                    {e.descricao && <span className="text-sm text-tinta-2">{e.descricao}</span>}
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
          {m && (
            <dl className="flex flex-col gap-3 rounded-md bg-nevoa p-5 text-sm">
              {[
                { icone: "calendario" as const, rotulo: "Data", valor: m.data },
                { icone: "relogio" as const, rotulo: "Horário", valor: m.horario },
                { icone: "pino" as const, rotulo: "Local", valor: m.local },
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
          )}
          {m && (
            <Link href={hrefModalidade(m)} className={botao("secundario", "sm")}>
              Ver regulamento e categorias
            </Link>
          )}
          {i.souResponsavel && ativa && (
            <>
              <BotaoAcao
                acao="cancelar"
                id={i.id}
                rotulo="Cancelar inscrição"
                variante="perigo"
                confirmar="Cancelar esta inscrição? A vaga vai para a lista de espera e isso não tem volta."
              />
              <p className="ajuda text-center">Ao cancelar, a vaga vai para o primeiro da lista de espera.</p>
            </>
          )}
          {!i.souResponsavel && ativa && (
            <>
              <BotaoAcao
                acao="sair"
                id={i.id}
                rotulo={i.formato === "dupla" ? "Sair da dupla" : "Sair da equipe"}
                variante="perigo"
                confirmar={`Sair da ${i.formato === "dupla" ? "dupla" : "equipe"}? Você não poderá desfazer esta ação.`}
              />
              <p className="ajuda text-center">Você sai só desta inscrição; o responsável recebe um aviso por e-mail.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
