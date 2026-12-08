import Link from "next/link";
import { Icone } from "@/components/ui/Icone";
import { StatusSelo } from "@/components/ui/Selos";
import { usuarioAtual } from "@/lib/api/conta";
import { listarMinhasInscricoes } from "@/lib/api/inscricoes";
import { lerToken } from "@/lib/api/sessao";

const ENCERRADAS = new Set(["confirmada", "recusada", "cancelada"]);

/** Faixa "Olá, fulano" com as inscrições da pessoa neste evento. Só aparece para quem está logado e tem inscrição aqui. */
export async function MinhasInscricoesNoEvento({ eventoSlug }: { eventoSlug: string }) {
  const token = await lerToken("usuario");
  if (!token) return null;
  const [perfil, todas] = await Promise.all([usuarioAtual(), listarMinhasInscricoes(token).catch(() => [])]);
  const inscricoes = todas.filter((i) => i.eventoSlug === eventoSlug && i.status !== "cancelada");
  if (!perfil || inscricoes.length === 0) return null;
  const emAndamento = inscricoes.filter((i) => !ENCERRADAS.has(i.status)).length;

  return (
    <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
      <div className="flex flex-col gap-4 rounded-3xl bg-roxo p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span className="titulo flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amarelo text-xl text-tinta" aria-hidden>
            {perfil.nomeCompleto[0]}
          </span>
          <div className="flex flex-col gap-1">
            <span className="titulo text-2xl">Olá, {perfil.nomeCompleto.split(" ")[0]}!</span>
            <span className="text-sm">
              Você tem {inscricoes.length} {inscricoes.length === 1 ? "inscrição" : "inscrições"} aqui
              {emAndamento > 0 ? `, ${emAndamento} em andamento` : ""}.
            </span>
            <span className="mt-1 flex flex-wrap gap-1.5">
              {inscricoes.slice(0, 3).map((i) => (
                <StatusSelo key={i.id} status={i.status} />
              ))}
            </span>
          </div>
        </div>
        <Link href="/minha-conta/inscricoes" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white px-5 font-bold text-roxo">
          Acompanhar inscrições <Icone nome="seta" tamanho={18} />
        </Link>
      </div>
    </section>
  );
}
