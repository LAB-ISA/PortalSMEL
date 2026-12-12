"use server";

import { CODIGO_PAINEL_VENCIDO, type RespostaCodigoPainel } from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { gravarAparelho, gravarSessao, lerDesafio, limparDesafio, limparSessao } from "@/lib/api/sessao";
import { normalizarCodigo } from "@/lib/codigo-painel";
import type { EstadoFormulario } from "@/lib/formulario";
import { destinoAposLogin } from "@/lib/rota-protegida";

const ERRO_INESPERADO = "Não foi possível concluir agora. Tente novamente em instantes.";

/** Desafio vencido ou com erros demais: apaga o cookie e volta para a senha, com o aviso. */
async function voltarParaSenha(): Promise<never> {
  await limparDesafio();
  redirect("/entrar?codigo=vencido");
}

/**
 * Segunda etapa do login do painel: confere o código do e-mail. Certo → grava a sessão do painel e o aparelho lembrado
 * (30 dias) e segue para o destino.
 */
export async function confirmarCodigo(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const desafio = await lerDesafio();
  if (!desafio) return voltarParaSenha();
  const codigo = normalizarCodigo(String(dados.get("codigo") ?? ""));
  if (!codigo) return { erros: { codigo: "Digite os 6 números do código." } };

  let resposta: RespostaCodigoPainel;
  try {
    resposta = await api<RespostaCodigoPainel>("/auth/login/codigo", {
      metodo: "POST",
      corpo: { desafio: desafio.desafio, codigo },
    });
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.codigo === CODIGO_PAINEL_VENCIDO) return voltarParaSenha();
      return { erro: e.message };
    }
    console.error("[acesso] Erro inesperado ao conferir o código do painel:", e instanceof Error ? e.message : "erro desconhecido");
    return { erro: ERRO_INESPERADO };
  }

  await limparDesafio();
  await limparSessao("usuario");
  await gravarSessao("admin", resposta.accessToken);
  await gravarAparelho(resposta.aparelho);
  redirect(destinoAposLogin("admin", String(dados.get("volta") ?? "")));
}

/** Manda um código novo para o mesmo desafio (a API limita: 1 por minuto, até 3). */
export async function reenviarCodigo(): Promise<EstadoFormulario> {
  const desafio = await lerDesafio();
  if (!desafio) return voltarParaSenha();
  try {
    await api<{ emailMascarado: string }>("/auth/login/codigo/reenviar", { metodo: "POST", corpo: { desafio: desafio.desafio } });
    return { ok: true, mensagem: "Enviamos um código novo." };
  } catch (e) {
    if (e instanceof ErroApi) {
      if (e.codigo === CODIGO_PAINEL_VENCIDO) return voltarParaSenha();
      return { erro: e.message };
    }
    return { erro: ERRO_INESPERADO };
  }
}

/** Desiste do código: apaga o desafio e volta para o login. */
export async function usarOutraConta(): Promise<void> {
  await limparDesafio();
  redirect("/entrar");
}
