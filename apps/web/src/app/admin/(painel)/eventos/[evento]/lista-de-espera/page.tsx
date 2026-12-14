import type { InscricaoPainelItem } from "@festival-de-verao/shared-types";
import type { Metadata } from "next";
import { CabecalhoAdmin, SemDados } from "@/components/admin/CabecalhoAdmin";
import {
  GestaoListaEspera,
  type ItemConvocadoFilaPainel,
  type ItemListaEsperaPainel,
} from "@/components/admin/GestaoListaEspera";
import { eventoDaRota } from "@/components/admin/areaEvento";
import { exigirAdmin } from "@/lib/api/admin";
import { listarInscricoesPainel } from "@/lib/api/painel-festival";

export const metadata: Metadata = { title: "Lista de espera" };

function ehSaquarema(cidade?: string | null): boolean {
  if (!cidade) return false;
  return cidade.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "saquarema";
}

function dadosResidenciaFila(i: InscricaoPainelItem): {
  todosSaquarema: boolean;
  comprovanteStatus: "aprovado" | "em_analise" | "pendente" | null;
} {
  const todosSaquarema =
    i.integrantes.length > 0 && i.integrantes.every((m) => ehSaquarema(m.cidade ?? i.cidade));
  const comps = i.integrantes.flatMap((m) => m.documentos.filter((d) => d.tipoSlug === "comprovante-residencia"));
  if (comps.length === 0) return { todosSaquarema, comprovanteStatus: null };
  if (comps.every((d) => d.status === "aprovado")) return { todosSaquarema, comprovanteStatus: "aprovado" };
  if (comps.some((d) => d.status === "pendente" || d.status === "recusado")) {
    return { todosSaquarema, comprovanteStatus: "pendente" };
  }
  return { todosSaquarema, comprovanteStatus: "em_analise" };
}

export default async function PaginaListaEspera({ params }: PageProps<"/admin/eventos/[evento]/lista-de-espera">) {
  const [{ evento }, { token }] = await Promise.all([eventoDaRota(params), exigirAdmin()]);
  const inscricoes = await listarInscricoesPainel(token, evento.slug);
  const naFila = inscricoes.filter((i) => i.status === "lista_espera");
  const convocadas: ItemConvocadoFilaPainel[] = inscricoes
    .filter((i) => i.status !== "lista_espera" && i.filaConfirmarAte)
    .map((i) => ({
      id: i.id,
      protocolo: i.protocolo,
      atleta: i.atleta,
      email: i.email,
      telefone: i.telefone,
      equipe: i.equipe ?? undefined,
      prova: `${i.modalidadeNome} · ${i.categoriaNome}`,
      filaConfirmarAte: i.filaConfirmarAte!,
    }));

  const pessoas: ItemListaEsperaPainel[] = naFila.map((i, idx) => {
    const res = dadosResidenciaFila(i);
    return {
      id: i.id,
      protocolo: i.protocolo,
      posicao: i.posicaoFilaEspera ?? idx + 1,
      atleta: i.atleta,
      email: i.email,
      equipe: i.equipe ?? undefined,
      categoriaId: i.categoriaId,
      entrouEm: new Date(i.criadaEm).toLocaleDateString("pt-BR"),
      todosSaquarema: res.todosSaquarema,
      comprovanteStatus: res.comprovanteStatus,
    };
  });

  const grupos = evento.modalidades.flatMap((m) =>
    m.categorias
      .filter((c) => pessoas.some((p) => p.categoriaId === c.id))
      .map((c) => ({ categoriaId: c.id, prova: `${m.nome} · ${c.nome}`, vagas: c.vagas, inscritos: c.inscritos })),
  );

  return (
    <>
      <CabecalhoAdmin
        titulo="Lista de espera"
        descricao="Moradores de Saquarema com comprovante aprovado têm prioridade por ordem de chegada. Se o próximo morador ainda estiver com o comprovante em análise, a vaga aguarda a conferência antes de seguir para o restante da fila."
      />
      {pessoas.length || convocadas.length ? (
        <GestaoListaEspera pessoas={pessoas} grupos={grupos} convocadas={convocadas} eventoSlug={evento.slug} />
      ) : (
        <SemDados titulo="Ninguém na fila" texto="Quando uma categoria lotar, quem tentar se inscrever entra na fila e aparece aqui." />
      )}
    </>
  );
}
