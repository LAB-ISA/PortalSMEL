import type { Metadata } from "next";
import Link from "next/link";
import { CabecalhoAdmin } from "@/components/admin/CabecalhoAdmin";
import { CartaoArea } from "@/components/admin/CartaoArea";
import { TarefasDoDia } from "@/components/admin/TarefasDoDia";
import { rotuloSituacao } from "@/components/site/eventos/CardEvento";
import { Icone } from "@/components/ui/Icone";
import { baseEvento, baseProjeto, resumoEvento, resumoProjeto } from "@/lib/admin";
import { exigirAdmin } from "@/lib/api/admin";
import { listarEventosAdmin, listarProjetosAdmin } from "@/lib/api/painel";
import { buscarPendenciasEventos } from "@/lib/api/painel-festival";
import { tarefasDoDia } from "@/lib/hoje";
import { ordenarEventos } from "@/lib/portal";

export const metadata: Metadata = { title: "Eventos e projetos" };

/** Selo dos eventos e projetos que a equipe do site ainda não publicou. */
const NAO_PUBLICADO = { rotulo: "Não publicado", classe: "bg-nevoa text-tinta-2" };

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Tela inicial do painel: cada evento e cada projeto num cartão. O cartão abre a área dele,
 * com menu próprio. Embaixo, o que vale para o portal inteiro (notícias, fotos e redes sociais). Eventos e projetos
 * novos são criados pela equipe do site, não por aqui.
 */
export default async function PaginaInicioAdmin() {
  const { admin, token } = await exigirAdmin();
  // Projetos, notícias, fotos e redes são só da equipe do site (ADMIN); o gestor vê os eventos das modalidades dele.
  const ehAdmin = admin.role === "ADMIN";
  const [eventos, projetos, pendencias] = await Promise.all([
    listarEventosAdmin(token),
    ehAdmin ? listarProjetosAdmin(token) : Promise.resolve([]),
    buscarPendenciasEventos(token).catch(() => []),
  ]);
  const pendenciasPorEvento = new Map(pendencias.map((p) => [p.eventoSlug, p]));
  const tarefas = tarefasDoDia(pendencias, eventos.map((e) => ({ slug: e.slug, nome: `${e.nome} ${e.edicao}` })));
  return (
    <>
      <CabecalhoAdmin
        titulo="Eventos e projetos"
        descricao="Escolha um evento ou projeto para ver as inscrições e mudar as informações dele."
      />

      <TarefasDoDia tarefas={tarefas} />

      <section aria-labelledby="titulo-eventos" className="flex flex-col gap-4">
        <h2 id="titulo-eventos" className="text-2xl font-bold text-marinho">
          Eventos
        </h2>
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {ordenarEventos(eventos).map((e) => {
            const r = resumoEvento(e);
            const p = pendenciasPorEvento.get(e.slug);
            const docs = p?.documentosPendentes ?? 0;
            const fila = p?.listaEspera ?? 0;
            return (
              <li key={e.slug}>
                <CartaoArea
                  href={baseEvento(e.slug)}
                  nome={`${e.nome} ${e.edicao}`}
                  imagem={e.imagem ?? undefined}
                  icone="trofeu"
                  identidade={e.identidade ?? undefined}
                  situacao={e.publicado ? rotuloSituacao[e.situacao] : NAO_PUBLICADO}
                  linhas={[
                    { icone: "calendario", texto: e.periodo },
                    { icone: "pino", texto: e.local },
                  ]}
                  numeros={[
                    { rotulo: "Modalidades", valor: String(r.modalidades) },
                    { rotulo: "Vagas", valor: r.vagas.toLocaleString("pt-BR") },
                    { rotulo: "Ocupadas", valor: `${r.ocupacao}%` },
                  ]}
                  alertas={[
                    ...(docs ? [plural(docs, "documento para analisar", "documentos para analisar")] : []),
                    ...(fila ? [plural(fila, "pessoa na fila", "pessoas na fila")] : []),
                  ]}
                />
              </li>
            );
          })}
        </ul>
      </section>

      {ehAdmin && (
      <section aria-labelledby="titulo-projetos" className="flex flex-col gap-4">
        <h2 id="titulo-projetos" className="text-2xl font-bold text-marinho">
          Projetos
        </h2>
        <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projetos.map((p) => {
            const r = resumoProjeto(p);
            return (
              <li key={p.slug}>
                <CartaoArea
                  href={baseProjeto(p.slug)}
                  nome={p.nome}
                  imagem={p.imagem ?? undefined}
                  icone={p.icone}
                  situacao={!p.ativo ? NAO_PUBLICADO : r.abertas ? { rotulo: "Matrículas abertas", classe: "bg-verde-claro text-verde-escuro" } : { rotulo: "Matrículas fechadas", classe: "bg-nevoa text-tinta-2" }}
                  linhas={[{ icone: "pessoas", texto: p.publico }]}
                  numeros={[
                    { rotulo: "Turmas", valor: String(r.turmas) },
                    { rotulo: "Vagas", valor: String(r.vagas) },
                    { rotulo: "Ocupadas", valor: `${r.ocupacao}%` },
                  ]}
                  alertas={r.espera ? [plural(r.espera, "pessoa na fila", "pessoas na fila")] : []}
                />
              </li>
            );
          })}
        </ul>
      </section>
      )}

      <section aria-labelledby="titulo-portal" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="titulo-portal" className="text-2xl font-bold text-marinho">
            Portal
          </h2>
          <p className="text-sm text-tinta-2">Vale para o site inteiro, não para um evento só.</p>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { href: "/admin/documentos", icone: "escudo" as const, titulo: "Documentos", texto: "Analisar arquivos de eventos, projetos e perfil." },
            { href: "/admin/noticias", icone: "documento" as const, titulo: "Notícias", texto: "Escrever, publicar e tirar notícias do site." },
            { href: "/admin/fotos", icone: "upload" as const, titulo: "Fotos do site", texto: "Capas dos eventos, projetos e notícias." },
            { href: "/admin/redes", icone: "instagram" as const, titulo: "Redes sociais", texto: "Instagram da Secretaria nas páginas de resultado." },
          ]
            .filter((i) => ehAdmin || i.href === "/admin/documentos")
            .map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="cartao flex h-full items-center gap-4 p-4 hover:bg-nevoa">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-azul-claro text-azul-escuro">
                  <Icone nome={i.icone} tamanho={22} />
                </span>
                <span className="flex flex-1 flex-col">
                  <span className="font-bold text-marinho">{i.titulo}</span>
                  <span className="text-sm text-tinta-2">{i.texto}</span>
                </span>
                <Icone nome="seta" tamanho={18} className="shrink-0 text-marinho" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
