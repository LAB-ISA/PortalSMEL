import Link from "next/link";
import type { NotificacoesDaConta } from "@festival-de-verao/shared-types";
import { MenuConta } from "@/components/site/conta/MenuConta";
import { SinoNotificacoes } from "@/components/site/conta/SinoNotificacoes";
import { Icone } from "@/components/ui/Icone";
import { adminAtual } from "@/lib/api/admin";
import { usuarioAtual } from "@/lib/api/conta";
import { buscarNotificacoes } from "@/lib/api/notificacoes";
import { lerToken } from "@/lib/api/sessao";
import { paraTela } from "@/lib/notificacoes";

/** Link "Entrar" do cabeçalho (também é o que aparece enquanto a sessão carrega). */
export function LinkEntrar() {
  return (
    <Link
      href="/entrar"
      className="flex h-11 items-center gap-2 rounded-full px-3 text-sm font-semibold text-marinho transition-colors duration-200 hover:bg-nevoa group-data-[sobre-foto=true]/cab:text-white group-data-[sobre-foto=true]/cab:hover:bg-white/15"
    >
      <Icone nome="sair" tamanho={18} className="rotate-180" />
      {/* Em tela de 320 px o texto não cabe ao lado da marca e do menu: fica só o ícone (o nome continua para leitor de tela). */}
      <span className="max-[359px]:sr-only">Entrar</span>
    </Link>
  );
}

/** Notificações de quem está logado; se a API falhar, o sino aparece vazio em vez de derrubar a página. */
async function notificacoesDoCabecalho(): Promise<NotificacoesDaConta> {
  try {
    const token = await lerToken("usuario");
    if (token) return await buscarNotificacoes(token);
  } catch {
    // Sem notificações desta vez.
  }
  return { itens: [], naoLidas: 0 };
}

/**
 * Menu da conta para cidadão ou organização logados (o cidadão também ganha o sino das notificações); "Entrar" para
 * quem não está (ou se a API não responder).
 */
export async function ContaNoCabecalho() {
  let usuario: Awaited<ReturnType<typeof usuarioAtual>> = null;
  let admin: Awaited<ReturnType<typeof adminAtual>> = null;
  try {
    usuario = await usuarioAtual();
    if (!usuario) admin = await adminAtual();
  } catch {
    // API fora do ar: o cabeçalho não pode derrubar a página inteira.
  }
  if (usuario) {
    const { itens, naoLidas } = await notificacoesDoCabecalho();
    return (
      <>
        <SinoNotificacoes itens={paraTela(itens)} naoLidas={naoLidas} />
        <MenuConta nome={usuario.nomeCompleto} email={usuario.email} tipo="usuario" />
      </>
    );
  }
  if (admin) return <MenuConta nome={admin.nome} email={admin.email} tipo="admin" />;
  return <LinkEntrar />;
}
