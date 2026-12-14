import type { Metadata } from "next";
import Link from "next/link";
import { CartaoParticipacao } from "@/components/site/conta/CartaoParticipacao";
import { exigirUsuario } from "@/lib/api/conta";
import { listarMeuHistorico } from "@/lib/api/historico-atleta";
import { botao, cx } from "@/lib/estilos";
import { agruparPorAno, filtrarPorPessoa, pessoasDoHistorico, resumoHistorico } from "@/lib/historico-atleta";

export const metadata: Metadata = { title: "Meu histórico" };

export default async function PaginaMeuHistorico({ searchParams }: { searchParams: Promise<{ pessoa?: string }> }) {
  const { token } = await exigirUsuario();
  const [historico, { pessoa }] = await Promise.all([listarMeuHistorico(token), searchParams]);
  const pessoas = pessoasDoHistorico(historico);
  // Só filtra por quem de fato aparece no histórico (valor de fora da lista é ignorado).
  const escolhida = pessoas.some((x) => x.id === pessoa) ? pessoa! : null;
  const lista = filtrarPorPessoa(historico, escolhida);
  const resumo = resumoHistorico(lista);
  const variasPessoas = pessoas.length > 1;

  return (
    <section aria-labelledby="titulo-historico" className="flex flex-col gap-5">
      <h1 id="titulo-historico" className="text-4xl font-bold text-marinho">
        Meu histórico
      </h1>

      {historico.length === 0 ? (
        <div className="flex flex-col items-start gap-3 rounded-xl border border-linha bg-white p-6">
          <p className="text-tinta-2">Suas participações aparecem aqui depois da inscrição confirmada.</p>
          <Link href="/eventos" className={botao("principal", "sm")}>
            Ver eventos
          </Link>
        </div>
      ) : (
        <>
          {variasPessoas && (
            <nav aria-label="Filtrar por pessoa" className="flex flex-wrap gap-2">
              {[{ id: null, nome: "Todos" }, ...pessoas.map((x) => ({ id: x.id, nome: x.tipo === "eu" ? "Eu" : x.nome }))].map((x) => (
                <Link
                  key={x.id ?? "todos"}
                  href={x.id ? `/minha-conta/historico?pessoa=${encodeURIComponent(x.id)}` : "/minha-conta/historico"}
                  aria-current={escolhida === x.id ? "page" : undefined}
                  className={cx(
                    "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold",
                    escolhida === x.id ? "border-marinho bg-marinho text-white" : "border-linha bg-white text-marinho hover:bg-nevoa",
                  )}
                >
                  {x.nome}
                </Link>
              ))}
            </nav>
          )}

          <dl className="grid grid-cols-3 gap-2 sm:gap-3">
            {[
              ["Participações", resumo.participacoes],
              ["Presenças", resumo.presencas],
              ["Pódios", resumo.podios],
            ].map(([rotulo, valor]) => (
              <div key={rotulo} className="flex flex-col gap-0.5 rounded-xl border border-linha bg-white p-3 sm:p-4">
                <dt className="text-xs font-bold text-tinta-3 sm:text-sm">{rotulo}</dt>
                <dd className="font-placar text-3xl font-bold text-marinho sm:text-4xl">{valor}</dd>
              </div>
            ))}
          </dl>

          {agruparPorAno(lista).map(({ ano, itens }) => (
            <section key={ano} aria-labelledby={`ano-${ano}`} className="flex flex-col gap-3">
              <h2 id={`ano-${ano}`} className="border-b border-linha pb-1 font-placar text-2xl font-bold text-marinho">
                {ano}
              </h2>
              <ul className="flex flex-col gap-3">
                {itens.map((p) => (
                  <CartaoParticipacao key={`${p.inscricaoId}-${p.pessoa.id}`} p={p} mostrarPessoa={variasPessoas} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
