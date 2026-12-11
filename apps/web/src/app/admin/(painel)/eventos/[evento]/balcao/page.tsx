import type { InscricaoDetalhe } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import { EnvioDocumentoBalcao, InscricaoBalcao } from "@/components/admin/InscricaoBalcao";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Icone } from "@/components/ui/Icone";
import { DocumentoSelo, StatusSelo } from "@/components/ui/Selos";
import { exigirAdmin } from "@/lib/api/admin";
import { ErroApi } from "@/lib/api/cliente";
import { origemDoSite } from "@/lib/api/origem";
import { listarModalidadesAdmin } from "@/lib/api/painel";
import { buscarInscricaoBalcao } from "@/lib/api/painel-festival";
import { gruposDeCategorias } from "@/lib/balcao";
import { botao } from "@/lib/estilos";

export const metadata: Metadata = { title: "Inscrição no balcão" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PaginaBalcao({ params, searchParams }: PageProps<"/admin/eventos/[evento]/balcao">) {
  const [{ evento, base }, { token }, busca] = await Promise.all([eventoDaRota(params), exigirAdmin(), searchParams]);
  const idInscricao = typeof busca.inscricao === "string" && UUID.test(busca.inscricao) ? busca.inscricao : null;
  const descricao =
    "Para quem chega à Secretaria sem conseguir se inscrever pelo site: ache ou crie a conta pelo CPF, faça a inscrição e envie os documentos na hora. Valem as mesmas regras do site.";

  if (idInscricao) {
    let detalhe: InscricaoDetalhe | null = null;
    try {
      detalhe = await buscarInscricaoBalcao(token, idInscricao);
    } catch (e) {
      if (!(e instanceof ErroApi) || ![403, 404].includes(e.status)) throw e;
    }
    return (
      <>
        <CabecalhoAdmin titulo="Inscrição no balcão" descricao={descricao} />
        {detalhe ? (
          <DocumentosDaInscricao detalhe={detalhe} novaInscricao={`${base}/balcao`} origem={await origemDoSite()} />
        ) : (
          <SemDados titulo="Inscrição não encontrada" texto="Ela pode ser de uma modalidade que você não coordena." />
        )}
      </>
    );
  }

  // A API devolve só as modalidades que quem está logado pode gerir (o gestor vê só as dele).
  const minhas = await listarModalidadesAdmin(token, evento.slug);
  const grupos = gruposDeCategorias(evento.modalidades, new Set(minhas.map((m) => m.id)));
  return (
    <>
      <CabecalhoAdmin titulo="Inscrição no balcão" descricao={descricao} />
      {grupos.some((g) => g.categorias.length) ? (
        <InscricaoBalcao evento={evento.slug} grupos={grupos} />
      ) : (
        <SemDados titulo="Nenhuma categoria para inscrever" texto="Você só pode inscrever nas modalidades que coordena, e elas precisam ter categorias." />
      )}
    </>
  );
}

function DocumentosDaInscricao({ detalhe, novaInscricao, origem }: { detalhe: InscricaoDetalhe; novaInscricao: string; origem: string }) {
  const integrantes = detalhe.integrantes.filter((i) => i.podeEnviar && i.documentos.length);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <section aria-labelledby="passo-3" className="flex flex-col gap-4 cartao p-5">
        <h2 id="passo-3" className="flex items-center gap-3 text-lg font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-azul text-sm text-white">3</span>
          Documentos
        </h2>
        <div role="status" className="flex flex-col gap-1 rounded-xl border-2 border-turquesa bg-turquesa-claro p-3 text-sm text-turquesa-profundo">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            <Icone nome="check" /> Inscrição feita: protocolo {detalhe.protocolo} <StatusSelo status={detalhe.status} />
          </p>
          <p>
            {detalhe.modalidade} · {detalhe.categoria}
            {detalhe.posicaoEspera ? ` · ${detalhe.posicaoEspera}º na lista de espera` : ""}
          </p>
        </div>
        {detalhe.conviteToken && (
          <p className="text-sm">
            Os outros atletas entram pelo link:{" "}
            <span className="break-all font-mono text-xs">{`${origem}/convite?token=${detalhe.conviteToken}`}</span>
          </p>
        )}
        {integrantes.length === 0 ? (
          <p className="text-sm text-tinta-2">Nenhum documento para enviar.</p>
        ) : (
          integrantes.map((i) => (
            <div key={i.id} className="flex flex-col gap-3">
              <h3 className="font-bold">{i.nome}</h3>
              <ul className="flex flex-col gap-3">
                {i.documentos.map((d) => (
                  <li key={d.tipoSlug} className="flex flex-col gap-2 rounded-xl border border-linha p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{d.tipo}</span>
                      <DocumentoSelo status={d.status} />
                    </div>
                    {d.motivo && <p className="text-sm text-pink-profundo">Recusado: {d.motivo}</p>}
                    {(d.status === "pendente" || d.status === "recusado") && <EnvioDocumentoBalcao id={detalhe.id} integranteId={i.id} doc={d} />}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
        <p className="ajuda">Os documentos seguem para a análise normal, na seção Documentos do evento.</p>
      </section>
      <section aria-labelledby="titulo-historico-balcao" className="flex flex-col gap-2 cartao p-5">
        <h2 id="titulo-historico-balcao" className="text-lg font-bold">
          Histórico
        </h2>
        <ul className="flex flex-col gap-1 text-sm">
          {detalhe.linhaDoTempo.map((e, n) => (
            <li key={n}>
              <strong>{e.titulo}</strong>
              {e.descricao ? ` · ${e.descricao}` : ""}
            </li>
          ))}
        </ul>
      </section>
      <Link href={novaInscricao} className={`${botao("secundario")} self-start`}>
        <Icone nome="mais" tamanho={18} /> Nova inscrição
      </Link>
    </div>
  );
}
