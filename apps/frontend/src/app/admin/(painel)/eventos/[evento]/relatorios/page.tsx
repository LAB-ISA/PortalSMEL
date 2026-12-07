import type { Metadata } from "next";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Exportacoes } from "@/components/admin/Exportacoes";
import { CartaoGrafico, GraficoBarras, GraficoColunas, GraficoEmpilhado, GraficoLinha } from "@/components/admin/Graficos";
import { cidadesTop, faixasEtarias, festival, generoPorModalidade, inscricoesPorDia, modalidades, resumoStatus } from "@/lib/dados";
import { coresGrafico, statusInscricao } from "@/lib/estilos";

export const metadata: Metadata = { title: "Relatórios" };

export default async function PaginaRelatorios({ params }: PageProps<"/admin/eventos/[evento]/relatorios">) {
  const { evento } = await eventoDaRota(params);
  // Os números de exemplo são todos do Festival; os outros eventos ficam com o aviso até terem inscrições.
  if (evento.slug !== festival.slug) {
    return (
      <>
        <CabecalhoAdmin titulo="Relatórios" descricao="Números das inscrições para acompanhar o evento e prestar contas." />
        <SemDados titulo="Ainda sem números" texto="Os gráficos e as exportações aparecem quando este evento tiver inscrições." />
      </>
    );
  }
  const total = resumoStatus.reduce((s, x) => s + x.total, 0);
  const confirmadas = resumoStatus.find((s) => s.status === "confirmada")?.total ?? 0;
  const menores = faixasEtarias.find((f) => f.faixa === "12 a 17")?.total ?? 0;
  const deSaquarema = cidadesTop.find((c) => c.cidade === "Saquarema")?.total ?? 0;
  const media = Math.round(inscricoesPorDia.reduce((s, d) => s + d.total, 0) / inscricoesPorDia.length);

  return (
    <>
      <CabecalhoAdmin titulo="Relatórios" descricao="Números das inscrições para acompanhar os eventos e prestar contas." />

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="r-periodo" className="text-xs font-semibold text-tinta-3">
            Período
          </label>
          <select id="r-periodo" className="campo min-h-11 py-2 text-sm" defaultValue="abertura">
            <option value="abertura">Desde a abertura (17/11)</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="r-mod" className="text-xs font-semibold text-tinta-3">
            Modalidade
          </label>
          <select id="r-mod" className="campo min-h-11 py-2 text-sm" defaultValue="todas">
            <option value="todas">Todas</option>
            {modalidades
              .filter((m) => m.situacao === "aberta")
              .map((m) => (
                <option key={m.slug} value={m.slug}>
                  {m.nome}
                </option>
              ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="r-status" className="text-xs font-semibold text-tinta-3">
            Situação
          </label>
          <select id="r-status" className="campo min-h-11 py-2 text-sm" defaultValue="todas">
            <option value="todas">Todas</option>
            {resumoStatus.map((s) => (
              <option key={s.status} value={s.status}>
                {statusInscricao[s.status].rotulo}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Indicador rotulo="Inscrições" valor={String(total)} detalhe={`Média de ${media} por dia`} />
        <Indicador rotulo="Confirmadas" valor={`${Math.round((confirmadas / total) * 100)}%`} detalhe={`${confirmadas} de ${total}`} tom="bom" />
        <Indicador rotulo="Menores de idade" valor={String(menores)} detalhe="Todos com autorização exigida" />
        <Indicador rotulo="Moradores de Saquarema" valor={`${Math.round((deSaquarema / total) * 100)}%`} detalhe={`${deSaquarema} inscrições`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <CartaoGrafico
          titulo="Inscrições por dia"
          descricao="Desde a abertura, em 17/11"
          tabela={{ colunas: ["Dia", "Inscrições"], linhas: inscricoesPorDia.map((d) => [d.dia, d.total]) }}
        >
          <GraficoLinha serie="Inscrições" dados={inscricoesPorDia.map((d) => ({ rotulo: d.dia, valor: d.total }))} />
        </CartaoGrafico>

        <CartaoGrafico
          titulo="Vagas ocupadas por gênero"
          descricao="Por modalidade"
          legenda={[
            { nome: "Feminino", cor: coresGrafico[0] },
            { nome: "Masculino", cor: coresGrafico[1] },
          ]}
          tabela={{
            colunas: ["Modalidade", "Feminino", "Masculino", "Total"],
            linhas: generoPorModalidade.map((g) => [g.modalidade, g.feminino, g.masculino, g.feminino + g.masculino]),
          }}
        >
          <GraficoEmpilhado series={["Feminino", "Masculino"]} dados={generoPorModalidade.map((g) => ({ rotulo: g.modalidade, valores: [g.feminino, g.masculino] }))} />
        </CartaoGrafico>

        <CartaoGrafico
          titulo="Faixa etária"
          descricao="Idade de quem fez a inscrição"
          tabela={{ colunas: ["Faixa", "Inscrições"], linhas: faixasEtarias.map((f) => [f.faixa, f.total]) }}
        >
          <GraficoColunas serie="Inscrições" dados={faixasEtarias.map((f) => ({ rotulo: f.faixa, valor: f.total }))} />
        </CartaoGrafico>

        <CartaoGrafico
          titulo="De onde vêm os atletas"
          descricao="Cidade informada no cadastro"
          tabela={{ colunas: ["Cidade", "Inscrições"], linhas: cidadesTop.map((c) => [c.cidade, c.total]) }}
        >
          <GraficoBarras serie="Inscrições" dados={cidadesTop.map((c) => ({ rotulo: c.cidade, valor: c.total }))} />
        </CartaoGrafico>
      </div>

      <Exportacoes />
    </>
  );
}
