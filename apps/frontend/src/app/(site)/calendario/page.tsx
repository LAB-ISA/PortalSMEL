import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icone } from "@/components/ui/Icone";
import { TopoPagina } from "@/components/ui/Topo";
import { cx } from "@/lib/estilos";
import { eventos } from "@/lib/dados";
import { agenda, chaveModalidade, type FiltroAgenda, formatarData, lerFiltroAgenda, nomesMeses } from "@/lib/portal";

export const metadata: Metadata = { title: "Calendário" };

// Opções de modalidade: uma por nome, juntando eventos diferentes (ex.: "Surf" em mais de um evento).
const opcoesModalidade = [
  ...new Map(eventos.flatMap((e) => e.modalidades).map((m) => [chaveModalidade(m.nome), m.nome])).entries(),
].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

function hrefFiltro(filtro: FiltroAgenda) {
  const busca = new URLSearchParams();
  if (filtro.mes) busca.set("mes", String(filtro.mes));
  if (filtro.modalidade) busca.set("modalidade", filtro.modalidade);
  const texto = busca.toString();
  return texto ? `/calendario?${texto}` : "/calendario";
}

function Filtro({ href, ativo, children }: { href: string; ativo: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={ativo ? "true" : undefined}
      className={cx(
        "inline-flex min-h-10 items-center rounded-full border px-3.5 text-sm font-semibold capitalize transition-colors",
        ativo ? "border-azul bg-azul text-white" : "border-linha bg-white text-tinta-2 hover:border-azul hover:text-azul-escuro",
      )}
    >
      {children}
    </Link>
  );
}

async function Agenda({ searchParams }: Pick<PageProps<"/calendario">, "searchParams">) {
  const filtro = lerFiltroAgenda(await searchParams, opcoesModalidade.map(([chave]) => chave));
  const itens = agenda(eventos, filtro);

  // Agrupa por mês e ano, na ordem em que os itens já vêm (por data).
  const grupos = new Map<string, typeof itens>();
  for (const item of itens) {
    const [ano, mes] = item.dataISO.split("-");
    const chave = `${nomesMeses[Number(mes) - 1]} de ${ano}`;
    grupos.set(chave, [...(grupos.get(chave) ?? []), item]);
  }

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label="Filtrar por mês" className="flex flex-col gap-2">
        <span className="text-sm font-bold text-tinta">Mês</span>
        <div className="flex flex-wrap gap-2">
          <Filtro href={hrefFiltro({ modalidade: filtro.modalidade })} ativo={!filtro.mes}>
            Todos
          </Filtro>
          {nomesMeses.map((nome, i) => (
            <Filtro key={nome} href={hrefFiltro({ ...filtro, mes: i + 1 })} ativo={filtro.mes === i + 1}>
              {nome}
            </Filtro>
          ))}
        </div>
      </nav>
      <nav aria-label="Filtrar por modalidade" className="flex flex-col gap-2">
        <span className="text-sm font-bold text-tinta">Modalidade</span>
        <div className="flex flex-wrap gap-2">
          <Filtro href={hrefFiltro({ mes: filtro.mes })} ativo={!filtro.modalidade}>
            Todas
          </Filtro>
          {opcoesModalidade.map(([chave, nome]) => (
            <Filtro key={chave} href={hrefFiltro({ ...filtro, modalidade: chave })} ativo={filtro.modalidade === chave}>
              {nome}
            </Filtro>
          ))}
        </div>
      </nav>

      {itens.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-2xl bg-areia p-6">
          <p className="font-semibold text-tinta">
            {filtro.mes && !filtro.modalidade ? `Nenhum evento em ${nomesMeses[filtro.mes - 1]}.` : "Nenhum evento para esse filtro."}
          </p>
          <Link href="/calendario" className="inline-flex min-h-11 items-center gap-1 font-bold text-azul hover:underline">
            Ver todos <Icone nome="seta" tamanho={18} />
          </Link>
        </div>
      ) : (
        [...grupos.entries()].map(([mes, lista]) => (
          <section key={mes} aria-labelledby={`mes-${mes}`} className="flex flex-col gap-3">
            <h2 id={`mes-${mes}`} className="text-xl font-bold capitalize text-azul-escuro">
              {mes}
            </h2>
            <ul className="flex flex-col overflow-hidden rounded-2xl border border-linha bg-white">
              {lista.map((item) => (
                <li key={item.href} className="border-b border-linha last:border-b-0">
                  <Link href={item.href} className="flex flex-col gap-1 px-5 py-4 hover:bg-azul-claro/50 sm:flex-row sm:items-center sm:gap-6">
                    <span className="w-48 shrink-0 text-sm font-bold text-verde-escuro">{formatarData(item.dataISO)}</span>
                    <span className="flex flex-1 flex-col">
                      <span className="font-semibold text-tinta">{item.titulo}</span>
                      <span className="text-sm text-tinta-3">
                        {item.evento} · {item.local}
                      </span>
                    </span>
                    <Icone nome="seta" tamanho={18} className="hidden text-azul sm:block" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

export default function PaginaCalendario(props: PageProps<"/calendario">) {
  return (
    <>
      <TopoPagina
        titulo="Calendário"
        subtitulo="Todas as provas e eventos do ano, por data. Filtre por mês ou modalidade."
        trilha={[{ href: "/", rotulo: "Início" }]}
      />
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Suspense fallback={<p className="text-tinta-3">Carregando o calendário…</p>}>
          <Agenda searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}
