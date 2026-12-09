import type { Metadata } from "next";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { Exportacoes } from "@/components/admin/Exportacoes";
import { CartaoGrafico, GraficoBarras, GraficoColunas, GraficoEmpilhado, GraficoLinha } from "@/components/admin/Graficos";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarRelatorioEvento } from "@/lib/api/painel-festival";
import { botao, coresGrafico } from "@/lib/estilos";

export const metadata: Metadata = { title: "Relatórios" };

const OPCOES_STATUS = [
  { valor: "todas", rotulo: "Todas (ativas)" },
  { valor: "CONFIRMADA", rotulo: "Confirmada" },
  { valor: "EM_ANALISE", rotulo: "Em análise" },
  { valor: "PENDENTE_DOCUMENTOS", rotulo: "Faltam documentos" },
  { valor: "AGUARDANDO_EQUIPE", rotulo: "Aguardando equipe" },
  { valor: "AGUARDANDO_AUTORIZACAO", rotulo: "Aguardando autorização" },
  { valor: "LISTA_ESPERA", rotulo: "Lista de espera" },
  { valor: "CANCELADA", rotulo: "Cancelada" },
] as const;

export default async function PaginaRelatorios({
  params,
  searchParams,
}: PageProps<"/admin/eventos/[evento]/relatorios">) {
  const [{ evento }, { token }, filtros] = await Promise.all([eventoDaRota(params), exigirAdmin(), searchParams]);
  // Valores fora das opções (endereço editado à mão) voltam ao padrão em vez de virar erro da API.
  const periodo = ["abertura", "7", "30"].includes(String(filtros.periodo)) ? String(filtros.periodo) : "abertura";
  const modalidadeSlug = evento.modalidades.some((m) => m.slug === filtros.modalidade) ? String(filtros.modalidade) : "todas";
  const status = OPCOES_STATUS.some((s) => s.valor === filtros.status) ? String(filtros.status) : "todas";

  const relatorio = await buscarRelatorioEvento(token, evento.slug, { periodo, modalidadeSlug, status });
  const categoriasExportacao = evento.modalidades.flatMap((m) =>
    m.categorias.map((c) => ({ id: c.id, rotulo: `${m.nome} · ${c.nome}` })),
  );

  const total = relatorio.totalInscricoes;
  const pctConfirmadas = total > 0 ? Math.round((relatorio.confirmadas / total) * 100) : 0;
  const pctSaquarema = total > 0 ? Math.round((relatorio.moradoresSaquarema / total) * 100) : 0;

  return (
    <>
      <CabecalhoAdmin titulo="Relatórios" descricao="Números reais das inscrições para acompanhar o evento e prestar contas." />

      <form method="GET" className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="r-periodo" className="text-xs font-semibold text-tinta-3">
            Período
          </label>
          <select id="r-periodo" name="periodo" className="campo min-h-11 py-2 text-sm" defaultValue={periodo}>
            <option value="abertura">Todo o período</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="r-mod" className="text-xs font-semibold text-tinta-3">
            Modalidade
          </label>
          <select id="r-mod" name="modalidade" className="campo min-h-11 py-2 text-sm" defaultValue={modalidadeSlug}>
            <option value="todas">Todas</option>
            {evento.modalidades.map((m) => (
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
          <select id="r-status" name="status" className="campo min-h-11 py-2 text-sm" defaultValue={status}>
            {OPCOES_STATUS.map((s) => (
              <option key={s.valor} value={s.valor}>
                {s.rotulo}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={botao("secundario", "sm")}>
          Aplicar filtros
        </button>
      </form>

      {total === 0 ? (
        <SemDados
          titulo="Nenhuma inscrição encontrada"
          texto="Ainda não há inscrições para os filtros selecionados. Quando chegarem inscrições, os gráficos aparecem aqui."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Indicador rotulo="Inscrições" valor={String(total)} detalhe={`Média de ${relatorio.mediaPorDia} por dia`} />
            <Indicador rotulo="Confirmadas" valor={`${pctConfirmadas}%`} detalhe={`${relatorio.confirmadas} de ${total}`} tom="bom" />
            <Indicador rotulo="Menores de idade" valor={String(relatorio.menores)} detalhe="Inscrições com atletas menores" />
            <Indicador rotulo="Moradores de Saquarema" valor={`${pctSaquarema}%`} detalhe={`${relatorio.moradoresSaquarema} inscrições`} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <CartaoGrafico
              titulo="Inscrições por dia"
              descricao="Datas com registro de inscrição"
              tabela={{ colunas: ["Dia", "Inscrições"], linhas: relatorio.inscricoesPorDia.map((d) => [d.dia, d.total]) }}
            >
              <GraficoLinha serie="Inscrições" dados={relatorio.inscricoesPorDia.map((d) => ({ rotulo: d.dia, valor: d.total }))} />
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
                linhas: relatorio.generoPorModalidade.map((g) => [g.modalidade, g.feminino, g.masculino, g.feminino + g.masculino]),
              }}
            >
              <GraficoEmpilhado
                series={["Feminino", "Masculino"]}
                dados={relatorio.generoPorModalidade.map((g) => ({ rotulo: g.modalidade, valores: [g.feminino, g.masculino] }))}
              />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="Faixa etária"
              descricao="Idade dos atletas inscritos"
              tabela={{ colunas: ["Faixa", "Atletas"], linhas: relatorio.faixasEtarias.map((f) => [f.faixa, f.total]) }}
            >
              <GraficoColunas serie="Atletas" dados={relatorio.faixasEtarias.map((f) => ({ rotulo: f.faixa, valor: f.total }))} />
            </CartaoGrafico>

            <CartaoGrafico
              titulo="De onde vêm os atletas"
              descricao="Cidade informada no cadastro"
              tabela={{ colunas: ["Cidade", "Inscrições"], linhas: relatorio.cidadesTop.map((c) => [c.cidade, c.total]) }}
            >
              <GraficoBarras serie="Inscrições" dados={relatorio.cidadesTop.map((c) => ({ rotulo: c.cidade, valor: c.total }))} />
            </CartaoGrafico>
          </div>
        </>
      )}

      <Exportacoes evento={evento.slug} categorias={categoriasExportacao} />
    </>
  );
}
