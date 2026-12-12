"use server";

import {
  CODIGO_CADASTRO_RECUSADO,
  CODIGO_EMAIL_NAO_CONFIRMADO,
  type AuthUsuarioResposta,
  type MensagemApi,
  type RespostaLoginUnico,
} from "@festival-de-verao/shared-types";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { gravarDesafio, gravarSessao, lerAparelho, limparSessao } from "@/lib/api/sessao";
import { dataBrParaIso, validarCadastro } from "@/lib/conta";
import type { EstadoFormulario } from "@/lib/formulario";
import { destinoAposLogin } from "@/lib/rota-protegida";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();

function ehControleNext(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "digest" in e &&
    typeof (e as { digest?: unknown }).digest === "string" &&
    ((e as { digest: string }).digest.startsWith("NEXT_REDIRECT") || (e as { digest: string }).digest.startsWith("NEXT_NOT_FOUND"))
  );
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) return e.message;
  if (ehControleNext(e)) throw e;
  console.error("[acesso] Erro inesperado na ação de autenticação:", e instanceof Error ? e.message : "erro desconhecido");
  return "Não foi possível concluir agora. Tente novamente em instantes.";
}

export async function entrar(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = texto(dados, "email");
  const senha = String(dados.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha.", email };

  let resposta: RespostaLoginUnico;
  try {
    // O aparelho lembrado do painel vai junto: nele, a pessoa do painel entra sem o código por e-mail.
    const aparelho = await lerAparelho();
    resposta = await api<RespostaLoginUnico>("/auth/login", { metodo: "POST", corpo: { email, senha, ...(aparelho && { aparelho }) } });
  } catch (e) {
    if (e instanceof ErroApi && e.codigo === CODIGO_EMAIL_NAO_CONFIRMADO) {
      return { naoConfirmado: true, email, erro: e.message };
    }
    return { erro: mensagemDeErro(e), email };
  }

  const volta = texto(dados, "volta");
  if (resposta.tipo === "codigo") {
    // Painel sem aparelho lembrado: o código foi para o e-mail; o token só sai na tela do código.
    await gravarDesafio(resposta.desafio, resposta.emailMascarado);
    redirect(volta ? `/entrar/codigo?volta=${encodeURIComponent(volta)}` : "/entrar/codigo");
  }
  if (resposta.tipo === "admin") {
    await limparSessao("usuario");
    await gravarSessao("admin", resposta.accessToken);
    redirect(destinoAposLogin("admin", volta));
  }

  await limparSessao("admin");
  await gravarSessao("usuario", resposta.accessToken);
  redirect(destinoAposLogin("usuario", volta));
}

export async function criarConta(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const campos = {
    nome: texto(dados, "nome"),
    email: texto(dados, "email"),
    cpf: texto(dados, "cpf"),
    nascimento: texto(dados, "nascimento"),
    senha: String(dados.get("senha") ?? ""),
  };
  const erros: Record<string, string> = { ...validarCadastro(campos) };
  const termosAceitos = dados.get("termos") === "on";
  if (!termosAceitos) erros.termos = "Aceite os termos para continuar.";
  const valores = {
    nome: campos.nome,
    email: campos.email,
    cpf: campos.cpf,
    nascimento: campos.nascimento,
    termos: termosAceitos ? "on" : "",
  };
  if (Object.keys(erros).length > 0) return { erros, email: campos.email, valores };

  try {
    await api<MensagemApi>("/users/cadastro", {
      metodo: "POST",
      corpo: {
        nomeCompleto: campos.nome,
        email: campos.email,
        cpf: campos.cpf,
        dataNascimento: dataBrParaIso(campos.nascimento),
        senha: campos.senha,
        aceiteTermos: true,
      },
    });
  } catch (e) {
    const cadastroRecusado = e instanceof ErroApi && e.codigo === CODIGO_CADASTRO_RECUSADO;
    return { erro: mensagemDeErro(e), email: campos.email, valores, ...(cadastroRecusado && { cadastroRecusado }) };
  }
  return { ok: true, email: campos.email };
}

export async function reenviarConfirmacao(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = texto(dados, "email");
  try {
    const { message } = await api<MensagemApi>("/users/reenviar-confirmacao", { metodo: "POST", corpo: { email } });
    return { ok: true, mensagem: message, email };
  } catch (e) {
    return { erro: mensagemDeErro(e), email };
  }
}

export async function confirmarEmail(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  let resposta: AuthUsuarioResposta;
  try {
    resposta = await api<AuthUsuarioResposta>("/users/confirmar-email", {
      metodo: "POST",
      corpo: { token: texto(dados, "token") },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  await limparSessao("admin");
  await gravarSessao("usuario", resposta.accessToken);
  redirect("/minha-conta");
}

export async function esqueciSenha(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const email = texto(dados, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { erros: { email: "Informe um e-mail válido." }, email };
  try {
    const { message } = await api<MensagemApi>("/users/esqueci-senha", { metodo: "POST", corpo: { email } });
    return { ok: true, mensagem: message, email };
  } catch (e) {
    return { erro: mensagemDeErro(e), email };
  }
}

export async function redefinirSenha(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const senha = String(dados.get("senha") ?? "");
  const confirmacao = String(dados.get("confirmacao") ?? "");
  const erros: Record<string, string> = {};
  if (senha.length < 8 || !/[A-Za-z]/.test(senha) || !/\d/.test(senha)) {
    erros.senha = "A senha precisa ter 8 caracteres ou mais, com letras e números.";
  }
  if (senha !== confirmacao) erros.confirmacao = "As senhas não são iguais.";
  if (Object.keys(erros).length > 0) return { erros };

  try {
    await api<MensagemApi>("/users/redefinir-senha", {
      metodo: "POST",
      corpo: { token: texto(dados, "token"), novaSenha: senha },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  redirect("/entrar?senha=redefinida");
}
