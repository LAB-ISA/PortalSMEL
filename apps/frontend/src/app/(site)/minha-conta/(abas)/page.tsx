import { PictogramaModalidade } from "@/components/site/PictogramaModalidade";
import type { Metadata } from "next";
import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { botao, cx } from "@/lib/estilos";
import { buscarDocumentos, exigirUsuario } from "@/lib/api/conta";
import { buscarEventos } from "@/lib/api/conteudo";
import { buscarMinhaInscricao, listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { formatarDataIso, formatarTelefone, mascararCpf, rotuloGenero } from "@/lib/conta";
import { pendenciasDaConta, type PendenciaConta } from "@/lib/pendencias-conta";

export const metadata: Metadata = { title: "Minha conta" };

export default async function PaginaVisaoGeral() {
  const { perfil, token } = await exigirUsuario();
  const [documentosDoPerfil, todas, eventos] = await Promise.all([buscarDocumentos(token), listarMinhasInscricoes(token), buscarEventos()]);
  const minhasInscricoes = todas.filter((i) => i.status !== "cancelada" && i.status !== "recusada");
  const nomeTipo = Object.fromEntries(documentosDoPerfil.tipos.map((t) => [t.slug, t.nome]));
  const meusDocumentos = documentosDoPerfil.pessoas.flatMap(({ pessoa, documentos }) =>
    documentos.map((d) => ({ ...d, pessoa, tipo: nomeTipo[d.tipoSlug] ?? d.tipoSlug })),
  );
  const recusados = meusDocumentos.filter((d) => d.status === "RECUSADO");

  // A lista não traz os documentos: o detalhe só das que esperam documento, para dizer qual falta.
  const detalhes = (
    await Promise.all(minhasInscricoes.filter((i) => i.status === "pendente_documentos").map((i) => buscarMinhaInscricao(token, i.id).catch(() => null)))
  ).filter((d) => d !== null);
  const pendencias: PendenciaConta[] = [
    ...pendenciasDaConta(minhasInscricoes, detalhes),
    ...recusados.map((d) => ({
      texto: `${d.tipo}${d.pessoa.tipo === "dependente" ? ` de ${d.pessoa.nome}` : ""} foi recusado no seu perfil. Envie um novo arquivo.`,
      acao: "Enviar agora" as const,
      href: "/minha-conta/documentos",
      urgente: false,
    })),
  ];

  const confirmadas = minhasInscricoes.filter((i) => i.status === "confirmada").length;
  const numeros = [
    { rotulo: "Inscrições", valor: minhasInscricoes.length },
    { rotulo: "Confirmadas", valor: confirmadas },
    { rotulo: "Em andamento", valor: minhasInscricoes.length - confirmadas },
  ];
  const docsOk = meusDocumentos.filter((d) => d.status === "APROVADO").length;

  // A prova mais próxima entre as inscrições (pela data da modalidade).
  const proxima = minhasInscricoes
    .filter((i) => i.status !== "lista_espera")
    .flatMap((i) => {
      const modalidade = eventos.find((e) => e.slug === i.eventoSlug)?.modalidades.find((m) => m.slug === i.modalidadeSlug);
      return modalidade ? [{ i, modalidade }] : [];
    })
    .sort((a, b) => a.modalidade.dataISO.localeCompare(b.modalidade.dataISO))[0];

  const naoInformado = "Não informado";
  // Em três colunas: o e-mail ocupa duas, então as linhas fecham em 3 + 3 + 3 (e em 2 + 2 + 2 + 2 no tablet).
  const dados: { rotulo: string; valor: string; largo?: boolean }[] = [
    { rotulo: "Nome completo", valor: perfil.nomeCompleto },
    { rotulo: "E-mail", valor: perfil.email, largo: true },
    { rotulo: "Telefone", valor: perfil.telefone ? formatarTelefone(perfil.telefone) : naoInformado },
    { rotulo: "Cidade", valor: perfil.cidade ?? naoInformado },
    { rotulo: "Bairro", valor: perfil.bairro ?? naoInformado },
    { rotulo: "Data de nascimento", valor: formatarDataIso(perfil.dataNascimento) },
    { rotulo: "CPF", valor: mascararCpf(perfil.cpf) },
    { rotulo: "Gênero", valor: perfil.genero ? rotuloGenero[perfil.genero] : naoInformado },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* No celular o cartão do perfil, logo acima, já mostra o nome: a saudação fica só para leitor de tela. */}
      <h1 className="sr-only text-4xl font-bold leading-none text-marinho lg:not-sr-only">Olá, {perfil.nomeCompleto.split(" ")[0]}</h1>

      {pendencias.length > 0 && (
        <section aria-labelledby="titulo-pendencias" className="flex flex-col gap-3 rounded-xl border border-laranja bg-laranja-claro p-5">
          <h2 id="titulo-pendencias" className="flex items-center gap-2 text-2xl font-bold text-laranja-profundo">
            <Icone nome="sino" /> {pendencias.length} {pendencias.length === 1 ? "pendência precisa" : "pendências precisam"} de você
          </h2>
          <ul className="flex flex-col gap-2">
            {pendencias.map((p) => (
              <li key={`${p.href}|${p.texto}`} className="flex flex-col gap-3 rounded-lg bg-white px-4 py-3 ring-1 ring-laranja/30 sm:flex-row sm:items-center">
                <Icone nome={p.acao === "Confirmar vaga" ? "check" : p.acao === "Enviar agora" ? "upload" : "pessoas"} tamanho={20} className="hidden shrink-0 text-laranja-escuro sm:block" />
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-sm font-semibold text-tinta">{p.texto}</span>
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

      <section aria-labelledby="titulo-numeros">
        <h2 id="titulo-numeros" className="sr-only">
          Suas inscrições em números
        </h2>
        <ul className="grid grid-cols-3 gap-3 sm:gap-4">
          {numeros.map((n) => (
            <li key={n.rotulo} className="flex flex-col gap-1.5 rounded-xl border border-linha bg-white p-4 sm:p-5">
              <span className="font-placar text-4xl font-bold leading-none text-marinho">{n.valor}</span>
              <span className="text-xs font-semibold text-tinta-3 sm:text-sm">{n.rotulo}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className={cx("grid gap-6", proxima && "lg:grid-cols-2")}>
        {proxima && (
          <section aria-labelledby="titulo-proxima" className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-5">
            <h2 id="titulo-proxima" className="text-2xl font-bold text-marinho">
              Sua próxima prova
            </h2>
            <div className="flex items-start gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-azul-claro text-azul-escuro">
                <PictogramaModalidade modalidade={proxima.modalidade} tamanho={26} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="font-bold text-tinta">
                  {proxima.i.modalidade}, {proxima.i.categoria}
                </p>
                <p className="text-sm text-tinta-3">
                  {proxima.modalidade.data}, {proxima.modalidade.local}
                </p>
                <span className="mt-1 self-start">
                  <StatusSelo status={proxima.i.status} />
                </span>
              </div>
            </div>
            <Link href={`/minha-conta/inscricoes/${proxima.i.id}`} className="mt-auto self-start text-sm font-bold text-azul hover:underline">
              Ver inscrição
            </Link>
          </section>
        )}

        <Link href="/minha-conta/documentos" className="flex flex-col gap-3 rounded-xl border border-linha bg-white p-5 transition-colors hover:border-azul">
          <span className="flex items-center justify-between">
            <span className="text-2xl font-bold text-marinho">Documentos</span>
            <Icone nome="seta" tamanho={18} className="text-azul" />
          </span>
          <span className="flex gap-1" aria-hidden>
            {meusDocumentos.length === 0 && <span className="h-2 flex-1 rounded-full bg-nevoa" />}
            {meusDocumentos.map((d) => (
              <span key={d.id} className={cx("h-2 flex-1 rounded-full", d.status === "APROVADO" ? "bg-verde" : d.status === "EM_ANALISE" ? "bg-azul" : "bg-pink-escuro")} />
            ))}
          </span>
          <span className="text-sm text-tinta-2">
            {meusDocumentos.length === 0
              ? "Nenhum documento enviado ainda"
              : `${docsOk} de ${meusDocumentos.length} aprovados${recusados.length > 0 ? `, ${recusados.length} precisam de novo envio` : ""}`}
          </span>
        </Link>
      </div>

      <section aria-labelledby="titulo-dados" className="flex flex-col gap-5 rounded-xl border border-linha bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="titulo-dados" className="text-3xl font-bold text-marinho">
            Seus dados
          </h2>
          <Link href="/minha-conta/dados" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-azul hover:underline">
            <Icone nome="editar" tamanho={16} /> Editar
          </Link>
        </div>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {dados.map((d) => (
            <div key={d.rotulo} className={cx("flex flex-col gap-0.5 border-b border-linha pb-3", d.largo && "lg:col-span-2")}>
              <dt className="text-xs font-semibold text-tinta-3">{d.rotulo}</dt>
              <dd className="break-words font-semibold text-tinta">{d.valor}</dd>
            </div>
          ))}
        </dl>
        <p className="flex items-start gap-2 text-xs text-tinta-3">
          <Icone nome="escudo" tamanho={16} className="mt-px shrink-0" />
          CPF e data de nascimento só podem ser corrigidos pela Secretaria, porque valem para as categorias por idade.
        </p>
      </section>
    </div>
  );
}
