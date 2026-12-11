import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, cx } from "@/lib/estilos";
import { buscarDocumentos, exigirUsuario } from "@/lib/api/conta";
import { buscarEventos } from "@/lib/api/conteudo";
import { buscarMinhaInscricao, listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { buscarNotificacoes } from "@/lib/api/notificacoes";
import { pendenciasDaConta, type PendenciaConta } from "@/lib/pendencias-conta";

export const metadata: Metadata = { title: "Minha conta" };

/** Quantos próximos passos aparecem no topo; o resto fica nas notificações. */
const MAX_PASSOS = 3;

const DIA = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });

/** Cartão de atalho da visão geral (documentos, notificações, dados). */
function Atalho({ href, icone, titulo, children }: { href: string; icone: "documento" | "sino" | "editar"; titulo: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex min-w-0 flex-col gap-3 rounded-xl border border-linha bg-white p-5 transition-colors hover:border-azul">
      <span className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-lg font-bold text-marinho">
          <Icone nome={icone} tamanho={19} className="text-azul" /> {titulo}
        </span>
        <Icone nome="seta" tamanho={16} className="text-azul" />
      </span>
      {children}
    </Link>
  );
}

/**
 * Visão geral da conta, do mais urgente para o menos: próximos passos (no máximo três, curtos), a próxima prova em
 * destaque, os números das inscrições numa linha e os atalhos para documentos, notificações e dados. Os dados
 * pessoais completos ficam só em "Meus dados".
 */
export default async function PaginaVisaoGeral() {
  const { perfil, token } = await exigirUsuario();
  const [documentosDoPerfil, todas, eventos, notificacoes] = await Promise.all([
    buscarDocumentos(token),
    listarMinhasInscricoes(token),
    buscarEventos(),
    buscarNotificacoes(token).catch(() => ({ itens: [], naoLidas: 0 })),
  ]);
  const minhasInscricoes = todas.filter((i) => i.status !== "cancelada" && i.status !== "recusada");
  const nomeTipo = Object.fromEntries(documentosDoPerfil.tipos.map((t) => [t.slug, t.nome]));
  const meusDocumentos = documentosDoPerfil.pessoas.flatMap(({ pessoa, documentos }) =>
    documentos.map((d) => ({ ...d, pessoa, tipo: nomeTipo[d.tipoSlug] ?? d.tipoSlug })),
  );
  const recusados = meusDocumentos.filter((d) => d.status === "RECUSADO");

  // A lista não traz os documentos: o detalhe só das que esperam documento, para dizer quantos faltam.
  const detalhes = (
    await Promise.all(minhasInscricoes.filter((i) => i.status === "pendente_documentos").map((i) => buscarMinhaInscricao(token, i.id).catch(() => null)))
  ).filter((d) => d !== null);
  const pendencias: PendenciaConta[] = [
    ...pendenciasDaConta(minhasInscricoes, detalhes),
    ...recusados.map((d) => ({
      titulo: `Enviar de novo: ${d.tipo}${d.pessoa.tipo === "dependente" ? ` de ${d.pessoa.nome.split(" ")[0]}` : ""}`,
      onde: "Recusado em Meus documentos",
      acao: "Enviar de novo" as const,
      href: "/minha-conta/documentos",
      urgente: false,
    })),
  ];

  const confirmadas = minhasInscricoes.filter((i) => i.status === "confirmada").length;
  const numeros = [
    { rotulo: minhasInscricoes.length === 1 ? "inscrição" : "inscrições", valor: minhasInscricoes.length },
    { rotulo: confirmadas === 1 ? "confirmada" : "confirmadas", valor: confirmadas },
    { rotulo: "em andamento", valor: minhasInscricoes.length - confirmadas },
  ];
  const docsOk = meusDocumentos.filter((d) => d.status === "APROVADO").length;

  // A prova mais próxima que ainda não passou (pela data da modalidade; sem data, fica por último).
  const hoje = DIA.format(new Date());
  const proxima = minhasInscricoes
    .filter((i) => i.status !== "lista_espera")
    .flatMap((i) => {
      const modalidade = eventos.find((e) => e.slug === i.eventoSlug)?.modalidades.find((m) => m.slug === i.modalidadeSlug);
      const dia = modalidade?.dataISO.slice(0, 10) ?? "";
      return modalidade && (!dia || dia >= hoje) ? [{ i, modalidade, dia: dia || "9999" }] : [];
    })
    .sort((a, b) => a.dia.localeCompare(b.dia))[0];
  const provaHoje = proxima?.dia === hoje;

  return (
    <div className="flex flex-col gap-6">
      {/* No celular o cartão do perfil, logo acima, já mostra o nome: a saudação fica só para leitor de tela. */}
      <h1 className="sr-only text-4xl font-bold leading-none text-marinho lg:not-sr-only">Olá, {perfil.nomeCompleto.split(" ")[0]}</h1>

      {minhasInscricoes.length === 0 && (
        <section aria-labelledby="titulo-vazio" className="flex flex-col items-start gap-4 rounded-xl border border-linha bg-white p-5 sm:flex-row sm:items-center sm:p-6">
          <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-amarelo-claro text-amarelo-profundo">
            <Icone nome="trofeu" tamanho={26} />
          </span>
          <div className="flex flex-1 flex-col gap-1">
            <h2 id="titulo-vazio" className="text-2xl font-bold text-marinho">
              Você ainda não se inscreveu
            </h2>
            <p className="text-sm text-tinta-2">Escolha uma modalidade nos eventos abertos. A inscrição é gratuita e tudo acontece por aqui.</p>
          </div>
          <Link href="/eventos" className={cx(botao("principal", "md"), "w-full sm:w-auto")}>
            Ver eventos abertos <Icone nome="seta" tamanho={16} />
          </Link>
        </section>
      )}

      {pendencias.length > 0 && (
        <section aria-labelledby="titulo-passos" className="flex flex-col gap-3 rounded-xl border border-l-4 border-linha border-l-laranja bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="titulo-passos" className="flex items-center gap-2 text-xl font-bold text-marinho">
              <Icone nome="alerta" tamanho={20} className="text-laranja-escuro" /> Próximos passos
            </h2>
            {pendencias.length > MAX_PASSOS && (
              <Link href="/minha-conta/inscricoes" className="text-sm font-bold text-azul hover:underline">
                Ver todos ({pendencias.length})
              </Link>
            )}
          </div>
          <ul className="flex flex-col divide-y divide-linha">
            {pendencias.slice(0, MAX_PASSOS).map((p) => (
              <li key={`${p.href}|${p.titulo}`} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="font-bold text-tinta">{p.titulo}</span>
                  <span className="text-sm text-tinta-2">
                    {p.onde}
                    {p.ate && <>, {p.ate}</>}
                  </span>
                  {p.prazo && (
                    <span
                      className={cx(
                        "inline-flex items-center gap-1 self-start rounded-full px-2.5 py-0.5 text-xs font-bold",
                        p.urgente ? "bg-pink-claro text-pink-profundo" : "bg-amarelo-claro text-amarelo-profundo",
                      )}
                    >
                      <Icone nome="relogio" tamanho={13} traco={2.2} /> {p.prazo}
                    </span>
                  )}
                </span>
                <Link href={p.href} className={cx(botao(p.urgente ? "principal" : "secundario", "sm"), "shrink-0 self-start sm:self-center")}>
                  {p.acao}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {proxima && (
        <section aria-labelledby="titulo-proxima" className="flex flex-col gap-4 rounded-xl bg-marinho p-5 text-white sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white text-marinho">
            <PictogramaModalidade modalidade={proxima.modalidade} tamanho={34} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 id="titulo-proxima" className="text-xs font-bold uppercase tracking-wider text-amarelo">
              {provaHoje ? "Sua prova é hoje" : "Sua próxima prova"}
            </h2>
            <p className="text-2xl font-bold leading-tight">
              {proxima.i.modalidade}
              <span className="block text-base font-semibold text-white/80">{proxima.i.categoria}</span>
            </p>
            <ul className="flex flex-col gap-1 text-sm text-white/90 sm:flex-row sm:flex-wrap sm:gap-x-5">
              <li className="flex items-center gap-1.5">
                <Icone nome="calendario" tamanho={16} className="shrink-0 text-amarelo" /> {proxima.modalidade.data}
              </li>
              {proxima.modalidade.horario && (
                <li className="flex items-center gap-1.5">
                  <Icone nome="relogio" tamanho={16} className="shrink-0 text-amarelo" /> {proxima.modalidade.horario}
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <Icone nome="pino" tamanho={16} className="shrink-0 text-amarelo" /> {proxima.modalidade.local}
              </li>
            </ul>
            <span className="self-start">
              <StatusSelo status={proxima.i.status} />
            </span>
          </div>
          <Link
            href={`/minha-conta/inscricoes/${proxima.i.id}`}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-md bg-white px-5 text-sm font-bold text-marinho transition-colors hover:bg-amarelo"
          >
            Ver inscrição <Icone nome="seta" tamanho={15} />
          </Link>
        </section>
      )}

      {minhasInscricoes.length > 0 && (
        <section aria-labelledby="titulo-numeros" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl border border-linha bg-white px-4 py-2 sm:px-5">
          <h2 id="titulo-numeros" className="sr-only">
            Suas inscrições em números
          </h2>
          <ul className="flex flex-wrap items-baseline gap-x-5 gap-y-1 py-1">
            {numeros.map((n) => (
              <li key={n.rotulo} className="flex items-baseline gap-1.5">
                <span className="font-placar text-2xl font-bold leading-none text-marinho">{n.valor}</span>
                <span className="text-sm font-semibold text-tinta-3">{n.rotulo}</span>
              </li>
            ))}
          </ul>
          <Link href="/minha-conta/inscricoes" className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-azul hover:underline">
            Ver inscrições <Icone nome="seta" tamanho={14} />
          </Link>
        </section>
      )}

      <nav aria-label="Atalhos da visão geral" className="grid gap-4 sm:grid-cols-3">
        <Atalho href="/minha-conta/documentos" icone="documento" titulo="Documentos">
          <span className="flex gap-1" aria-hidden>
            {meusDocumentos.length === 0 && <span className="h-2 flex-1 rounded-full bg-nevoa" />}
            {meusDocumentos.map((d) => (
              <span key={d.id} className={cx("h-2 flex-1 rounded-full", d.status === "APROVADO" ? "bg-verde" : d.status === "EM_ANALISE" ? "bg-azul" : "bg-pink-escuro")} />
            ))}
          </span>
          <span className="text-sm text-tinta-2">
            {meusDocumentos.length === 0
              ? "Nenhum documento enviado ainda"
              : `${docsOk} de ${meusDocumentos.length} aprovados${recusados.length > 0 ? `, ${recusados.length} para enviar de novo` : ""}`}
          </span>
        </Atalho>

        <Atalho href="/minha-conta/notificacoes" icone="sino" titulo="Notificações">
          <span className="flex items-center gap-1.5 text-sm text-tinta-2">
            {notificacoes.naoLidas > 0 ? (
              <>
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-escuro px-1.5 font-placar text-xs font-bold text-white">
                  {notificacoes.naoLidas}
                </span>
                {notificacoes.naoLidas === 1 ? "nova notificação" : "novas notificações"}
              </>
            ) : (
              "Nenhuma novidade"
            )}
          </span>
        </Atalho>

        <Atalho href="/minha-conta/dados" icone="editar" titulo="Meus dados">
          <span className="flex min-w-0 flex-col text-sm text-tinta-2">
            <span className="truncate font-semibold text-tinta">{perfil.nomeCompleto}</span>
            <span className="truncate">{perfil.email}</span>
          </span>
        </Atalho>
      </nav>
    </div>
  );
}
