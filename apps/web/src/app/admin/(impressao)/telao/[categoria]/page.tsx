import { montarChave, ROTULO_FORMATO_CHAVEAMENTO } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { MarcaSecretaria } from "@/components/admin/MarcaSecretaria";
import { AtualizarTelao } from "@/components/admin/chaveamento/AtualizarTelao";
import { CartaoPartida, VisaoChave } from "@/components/admin/chaveamento/VisaoChave";
import { exigirAdmin } from "@/lib/api/admin";
import { buscarChaveamento } from "@/lib/api/chaveamento";
import { ErroApi } from "@/lib/api/cliente";

export const metadata: Metadata = { title: "Modo telão" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Modo telão: a chave em tela cheia, letras grandes e nenhum controle do painel. Atualiza sozinho. */
export default function PaginaTelao(props: PageProps<"/admin/telao/[categoria]">) {
  return (
    <Suspense fallback={<main id="conteudo" className="min-h-dvh bg-nevoa" aria-busy="true" />}>
      <Telao {...props} />
    </Suspense>
  );
}

async function Telao({ params }: PageProps<"/admin/telao/[categoria]">) {
  await connection();
  const [{ categoria }, { token }] = await Promise.all([params, exigirAdmin()]);
  if (!UUID.test(categoria)) notFound();
  const c = await buscarChaveamento(token, categoria).catch((e: unknown) => {
    if (e instanceof ErroApi && (e.status === 404 || e.status === 400)) notFound();
    throw e;
  });
  const nomes = Object.fromEntries(c.participantes.map((p) => [p.id, p.nome]));
  const chave = c.estrutura ? montarChave(c.estrutura, c.placares, nomes) : null;
  const noSorteio = c.participantes.filter((p) => p.situacao === "NO_SORTEIO");

  return (
    <main id="conteudo" className="flex min-h-dvh flex-col gap-8 bg-nevoa p-6 text-tinta lg:p-10">
      <header className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-col gap-1">
          <span className="text-2xl font-semibold text-azul">{c.modalidade}</span>
          <h1 className="text-5xl font-bold leading-tight text-marinho">{c.categoria}</h1>
          {c.estrutura && <span className="text-xl text-tinta-2">{ROTULO_FORMATO_CHAVEAMENTO[c.estrutura.formato]}</span>}
        </div>
        <div className="rounded-xl bg-white px-4 py-3">
          <MarcaSecretaria />
        </div>
      </header>

      {!chave ? (
        <section aria-label="Participantes" className="flex flex-col gap-4">
          <h2 className="text-3xl font-bold text-marinho">Aguardando o sorteio · {noSorteio.length} participantes</h2>
          <ul className="grid gap-3 text-2xl sm:grid-cols-2 xl:grid-cols-4">
            {noSorteio.map((p) => (
              <li key={p.id} className="rounded-xl bg-white p-4 font-semibold">
                {p.nome}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          {chave.proximas.length > 0 && (
            <section aria-label="Próximas partidas" className="flex flex-col gap-4">
              <h2 className="text-3xl font-bold text-marinho">Próximas partidas</h2>
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
                {chave.proximas.slice(0, 4).map((p) => (
                  <CartaoPartida key={p.id} p={p} agenda={c.agenda} registros={c.registros} escala="telao" />
                ))}
              </div>
            </section>
          )}
          <VisaoChave chave={chave} agenda={c.agenda} registros={c.registros} escala="telao" />
        </>
      )}
      <AtualizarTelao />
    </main>
  );
}
