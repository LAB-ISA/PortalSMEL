import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioDados } from "@/components/admin/FormularioDados";
import { FotoCapa } from "@/components/admin/GestaoFotos";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { rotuloSituacao } from "@/components/site/eventos/CardEvento";
import { formatarData } from "@/lib/portal";
import { isoParaDataHoraLocal } from "@/lib/data-hora-brasilia";
import { salvarEvento } from "../../../acoes-conteudo";

export const metadata: Metadata = { title: "Dados do evento" };

/** Nome, datas, local e texto do evento como aparecem no site. Situação e prazo de inscrição são calculados. */
export default async function PaginaDadosEvento({ params }: PageProps<"/admin/eventos/[evento]/dados">) {
  const { evento } = await eventoDaRota(params);

  return (
    <>
      <CabecalhoAdmin titulo="Dados do evento" descricao="O que aparece no cartão e na página do evento no site." />
      <FotoCapa
        item={{
          id: `evento-${evento.id}`,
          tipo: "Evento",
          alvo: "evento",
          alvoId: evento.id,
          nome: `${evento.nome} ${evento.edicao}`,
          imagem: evento.imagem,
          href: `/eventos/${evento.slug}`,
        }}
      />
      <FormularioDados
        acao={salvarEvento}
        ocultos={{ id: evento.id }}
        campos={[
          { id: "nome", rotulo: "Nome do evento", valor: evento.nome },
          { id: "edicao", rotulo: "Edição", valor: evento.edicao, ajuda: "Ano ou número da edição, como aparece depois do nome." },
          { id: "resumo", rotulo: "Resumo", valor: evento.resumo, tipo: "longo", ajuda: "Uma ou duas frases para o cartão do evento." },
          { id: "dataInicio", rotulo: "Começa em", valor: evento.dataInicio, tipo: "data" },
          { id: "dataFim", rotulo: "Termina em", valor: evento.dataFim, tipo: "data" },
          {
            id: "abreEm",
            rotulo: "Inscrições abrem em",
            valor: isoParaDataHoraLocal(evento.abreEm),
            tipo: "dataHora",
            opcional: true,
            ajuda: "Horário de Brasília. Vale para todas as modalidades e categorias do evento. Vazio = sem limite.",
          },
          {
            id: "fechaEm",
            rotulo: "Inscrições fecham em",
            valor: isoParaDataHoraLocal(evento.fechaEm),
            tipo: "dataHora",
            opcional: true,
            ajuda: "Horário de Brasília. Vazio = sem limite.",
          },
          { id: "periodo", rotulo: "Período, como aparece no site", valor: evento.periodo },
          { id: "local", rotulo: "Local", valor: evento.local },
          {
            id: "inscricoesAte",
            rotulo: "Inscrições até",
            valor: evento.inscricoesAte ? formatarData(evento.inscricoesAte) : "",
            tipo: "leitura",
            ajuda: "Vem do prazo das categorias.",
          },
          {
            id: "situacao",
            rotulo: "Situação",
            valor: rotuloSituacao[evento.situacao].rotulo,
            tipo: "leitura",
            ajuda: "Calculada pelas datas do evento e das inscrições.",
          },
        ]}
      />
    </>
  );
}
