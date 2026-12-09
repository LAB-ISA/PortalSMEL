import type { LinhaPrestacao } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { CabecalhoAdmin, Indicador, SemDados } from "@/components/admin/CabecalhoAdmin";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { CartaoGrafico, GraficoBarras, GraficoColunas } from "@/components/admin/Graficos";
import { BotaoImprimir } from "@/components/ui/BotaoImprimir";
import { buscarPrestacaoContas } from "@/lib/api/painel-festival";
import { cx } from "@/lib/estilos";
import { formatarPrazo } from "@/lib/inscricao";
import { pct, taxaPresenca, variacao } from "@/lib/prestacao";

export const metadata: Metadata = { title: "Prestação de contas" };

const COLUNAS = ["", "Inscritos", "Presentes", "Faltas", "Presença"];

/** Tabela de uma quebra (modalidade, idade, gênero, bairro, cidade), com a presença de cada linha. */
function Tabela({ titulo, primeira, linhas }: { titulo: string; primeira: string; linhas: LinhaPrestacao[] }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{titulo}</caption>
      <thead>
        <tr className="border-b border-linha text-left text-tinta-3">
          {COLUNAS.map((c, i) => (
            <th key={c || "rotulo"} scope="col" className={cx("py-2 font-semibold", i > 0 && "text-right")}>
              {i === 0 ? primeira : c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l) => (
          <tr key={l.rotulo} className="border-b border-linha last:border-0">
            <th scope="row" className="py-2 pr-3 text-left font-semibold">
              {l.rotulo}
            </th>
            <td className="py-2 text-right tabular-nums">{l.inscritos}</td>
            <td className="py-2 text-right tabular-nums">{l.presentes}</td>
            <td className="py-2 text-right tabular-nums">{l.faltas}</td>
            <td className="py-2 text-right tabular-nums">{taxaPresenca(l)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const barras = (linhas: LinhaPrestacao[]) => linhas.map((l) => ({ rotulo: l.rotulo, valor: l.inscritos }));
const tabela = (primeira: string, linhas: LinhaPrestacao[]) => ({
  colunas: [primeira, "Inscritos", "Presentes", "Faltas"],
  linhas: linhas.map((l) => [l.rotulo, l.inscritos, l.presentes, l.faltas]),
});

/**
 * Relatório para prestar contas do evento: quantos participaram (atletas de inscrições confirmadas), por modalidade,
 * idade, gênero, bairro e cidade, quantos compareceram e como a edição se compara com as anteriores. Dá para imprimir
 * ou salvar em PDF.
 */
export default async function PaginaPrestacaoContas({ params }: PageProps<"/admin/eventos/[evento]/prestacao-contas">) {
  const { evento, token, nome } = await eventoDaRota(params);
  const r = await buscarPrestacaoContas(token, evento.slug);
  const s = r.resumo;
  const anterior = r.edicoes.filter((e) => !e.atual).at(-1);

  return (
    <>
      <CabecalhoAdmin
        rotuloAcima={nome}
        titulo="Prestação de contas"
        descricao={`Participantes são os atletas das inscrições confirmadas (uma dupla conta 2). Gerado em ${formatarPrazo(r.geradoEm)}.`}
        acoes={<BotaoImprimir rotulo="Imprimir ou salvar PDF" />}
      />

      {s.inscritos === 0 ? (
        <SemDados titulo="Ainda sem inscrições confirmadas" texto="O relatório aparece quando houver inscrições confirmadas neste evento." />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Indicador
              rotulo="Participantes inscritos"
              valor={String(s.inscritos)}
              detalhe={`${s.inscricoes} inscrições em ${s.modalidades} modalidades${anterior ? ` · ${variacao(s.inscritos, anterior.inscritos)} contra ${anterior.edicao}` : ""}`}
            />
            <Indicador
              rotulo="Compareceram"
              valor={String(s.presentes)}
              detalhe={`Presença de ${taxaPresenca(s)} no check-in${s.semRegistro ? ` · ${s.semRegistro} sem registro` : ""}`}
              tom="bom"
            />
            <Indicador rotulo="Mulheres" valor={pct(s.feminino, s.inscritos)} detalhe={`${s.feminino} atletas · ${s.masculino} homens`} />
            <Indicador
              rotulo="Moradores de Saquarema"
              valor={pct(s.moradoresSaquarema, s.inscritos)}
              detalhe={`${s.moradoresSaquarema} atletas · ${s.menores} menores de idade`}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <CartaoGrafico titulo="Por modalidade" descricao="Atletas inscritos" tabela={tabela("Modalidade", r.porModalidade)}>
              <GraficoBarras serie="Inscritos" dados={barras(r.porModalidade)} />
            </CartaoGrafico>
            <CartaoGrafico titulo="Por idade" descricao="Idade no primeiro dia do evento" tabela={tabela("Faixa", r.porFaixaEtaria)}>
              <GraficoColunas serie="Inscritos" dados={barras(r.porFaixaEtaria)} />
            </CartaoGrafico>
            <CartaoGrafico
              titulo="Por bairro"
              descricao={`Bairro do cadastro (do responsável, para dependentes). ${r.comBairro} de ${s.inscritos} atletas informaram.`}
              tabela={tabela("Bairro", r.porBairro)}
            >
              <GraficoBarras serie="Inscritos" dados={barras(r.porBairro)} />
            </CartaoGrafico>
            <CartaoGrafico titulo="Por cidade" descricao="Cidade do cadastro" tabela={tabela("Cidade", r.porCidade)}>
              <GraficoBarras serie="Inscritos" dados={barras(r.porCidade.slice(0, 12))} />
            </CartaoGrafico>
          </div>

          <section aria-labelledby="t-presenca" className="cartao flex flex-col gap-4 p-5 print:break-inside-avoid">
            <div>
              <h2 id="t-presenca" className="text-xl font-bold text-marinho">
                Presença contra inscrição
              </h2>
              <p className="text-sm text-tinta-2">
                Presença calculada sobre quem teve o check-in registrado (presente ou falta). Quem ficou sem registro aparece só em “Inscritos”.
              </p>
            </div>
            <div className="grid gap-6 lg:grid-cols-2">
              <Tabela titulo="Presença por modalidade" primeira="Modalidade" linhas={r.porModalidade} />
              <div className="flex flex-col gap-6">
                <Tabela titulo="Presença por gênero" primeira="Gênero" linhas={r.porGenero} />
                <Tabela titulo="Presença por idade" primeira="Faixa" linhas={r.porFaixaEtaria.filter((l) => l.inscritos > 0)} />
              </div>
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="t-edicoes" className="cartao flex flex-col gap-4 p-5 print:break-inside-avoid">
        <div>
          <h2 id="t-edicoes" className="text-xl font-bold text-marinho">
            Comparação entre edições
          </h2>
          <p className="text-sm text-tinta-2">
            Edições com o mesmo nome do evento ({evento.nome}). A variação é contra a edição anterior da lista.
          </p>
        </div>
        {r.edicoes.length < 2 ? (
          <p className="text-sm text-tinta-3">Esta é a primeira edição com inscrições confirmadas: ainda não há com o que comparar.</p>
        ) : (
          <div tabIndex={0} role="region" aria-label="Comparação entre edições (role para o lado)" className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-linha text-left text-tinta-3">
                  <th scope="col" className="py-2 font-semibold">Edição</th>
                  <th scope="col" className="py-2 text-right font-semibold">Modalidades</th>
                  <th scope="col" className="py-2 text-right font-semibold">Inscritos</th>
                  <th scope="col" className="py-2 text-right font-semibold">Compareceram</th>
                  <th scope="col" className="py-2 text-right font-semibold">Presença</th>
                  <th scope="col" className="py-2 text-right font-semibold">Mulheres</th>
                  <th scope="col" className="py-2 text-right font-semibold">Menores</th>
                  <th scope="col" className="py-2 text-right font-semibold">De Saquarema</th>
                </tr>
              </thead>
              <tbody>
                {r.edicoes.map((e, i) => {
                  const antes = r.edicoes[i - 1];
                  const v = variacao(e.inscritos, antes?.inscritos);
                  return (
                    <tr key={e.slug} className={cx("border-b border-linha last:border-0", e.atual && "bg-azul-claro/40 font-semibold")}>
                      <th scope="row" className="py-2 pr-3 text-left">
                        {e.edicao}
                        <span className="block text-xs font-normal text-tinta-3">{e.periodo}</span>
                      </th>
                      <td className="py-2 text-right tabular-nums">{e.modalidades}</td>
                      <td className="py-2 text-right tabular-nums">
                        {e.inscritos}
                        {v && <span className="block text-xs font-normal text-tinta-3">{v}</span>}
                      </td>
                      <td className="py-2 text-right tabular-nums">{e.presentes}</td>
                      <td className="py-2 text-right tabular-nums">{taxaPresenca(e)}</td>
                      <td className="py-2 text-right tabular-nums">{pct(e.feminino, e.inscritos)}</td>
                      <td className="py-2 text-right tabular-nums">{pct(e.menores, e.inscritos)}</td>
                      <td className="py-2 text-right tabular-nums">{pct(e.moradoresSaquarema, e.inscritos)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
