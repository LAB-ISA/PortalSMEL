import type { Metadata } from "next";
import Link from "next/link";
import { marcarNotificacoesLidas } from "@/app/(site)/minha-conta/acoes-notificacoes";
import { ItemNotificacao } from "@/components/site/conta/ItemNotificacao";
import { Icone } from "@/components/ui/Icone";
import { exigirUsuario } from "@/lib/api/conta";
import { buscarNotificacoes } from "@/lib/api/notificacoes";
import { botao, cx } from "@/lib/estilos";
import { paraTela, type NotificacaoNaTela } from "@/lib/notificacoes";

export const metadata: Metadata = { title: "Notificações" };

function Grupo({ id, titulo, itens }: { id: string; titulo: string; itens: NotificacaoNaTela[] }) {
  if (itens.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2 id={id} className="text-sm font-bold uppercase tracking-wide text-tinta-3">
        {titulo}
      </h2>
      <ul className="flex flex-col gap-1 rounded-xl border border-linha bg-white p-1.5">
        {itens.map((n) => (
          <li key={n.chave}>
            <ItemNotificacao n={n} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function PaginaNotificacoes() {
  const { token } = await exigirUsuario();
  const { itens, naoLidas } = await buscarNotificacoes(token);
  const lista = paraTela(itens);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-4xl font-bold text-marinho">Notificações</h1>
          <p className="text-tinta-2">O dia da prova, documentos, vagas e avisos da Secretaria, tudo num lugar só.</p>
        </div>
        {naoLidas > 0 && (
          <form action={marcarNotificacoesLidas}>
            <button type="submit" className={cx(botao("secundario", "sm"))}>
              <Icone nome="check" tamanho={16} /> Marcar todas como lidas
            </button>
          </form>
        )}
      </div>

      {lista.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-linha bg-white px-6 py-12 text-center">
          <span aria-hidden className="flex h-14 w-14 items-center justify-center rounded-full bg-azul-claro text-azul-escuro">
            <Icone nome="sino" tamanho={26} />
          </span>
          <p className="text-lg font-bold text-marinho">Nenhuma notificação por enquanto</p>
          <p className="max-w-md text-sm text-tinta-2">
            Quando sua inscrição andar, um documento for avaliado ou chegar o dia da prova, o aviso aparece aqui e no sino do topo do site.
          </p>
          <Link href="/eventos" className={botao("principal", "sm")}>
            Ver eventos abertos
          </Link>
        </div>
      ) : (
        <>
          <Grupo id="notificacoes-novas" titulo={`Novas (${naoLidas})`} itens={lista.filter((n) => !n.lida)} />
          <Grupo id="notificacoes-lidas" titulo="Anteriores" itens={lista.filter((n) => n.lida)} />
          <p className="text-xs text-tinta-3">Mostramos o que aconteceu nos últimos 60 dias.</p>
        </>
      )}
    </div>
  );
}
