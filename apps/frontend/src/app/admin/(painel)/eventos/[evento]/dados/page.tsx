import type { Metadata } from "next";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { FormularioDados } from "@/components/admin/FormularioDados";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { rotuloSituacao } from "@/components/site/eventos/CardEvento";
import type { SituacaoEvento } from "@/lib/tipos";
import { formatarData } from "@/lib/portal";

export const metadata: Metadata = { title: "Dados do evento" };

/** Nome, datas, local e texto do evento como aparecem no site. */
export default async function PaginaDadosEvento({ params }: PageProps<"/admin/eventos/[evento]/dados">) {
  const { evento } = await eventoDaRota(params);
  const situacoes = Object.entries(rotuloSituacao) as [SituacaoEvento, { rotulo: string }][];

  return (
    <>
      <CabecalhoAdmin titulo="Dados do evento" descricao="O que aparece no cartão e na página do evento no site." />
      <FormularioDados
        campos={[
          { id: "nome", rotulo: "Nome do evento", valor: evento.nome },
          { id: "edicao", rotulo: "Edição", valor: evento.edicao, ajuda: "Ano ou número da edição, como aparece depois do nome." },
          { id: "resumo", rotulo: "Resumo", valor: evento.resumo, tipo: "longo", ajuda: "Uma ou duas frases para o cartão do evento." },
          { id: "dataInicio", rotulo: "Começa em", valor: evento.dataInicio, tipo: "data" },
          { id: "dataFim", rotulo: "Termina em", valor: evento.dataFim, tipo: "data" },
          { id: "periodo", rotulo: "Período, como aparece no site", valor: evento.periodo },
          { id: "inscricoesAte", rotulo: "Inscrições até", valor: evento.inscricoesAte ? formatarData(evento.inscricoesAte) : "" },
          { id: "local", rotulo: "Local", valor: evento.local },
          {
            id: "situacao",
            rotulo: "Situação",
            valor: evento.situacao,
            tipo: "opcoes",
            opcoes: situacoes.map(([valor, s]) => ({ valor, rotulo: s.rotulo })),
          },
        ]}
      />
    </>
  );
}
