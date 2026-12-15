"use server";

import type { Dependente, DocumentoPessoaResumo, Genero, PerfilUsuario } from "@festival-de-verao/shared-types";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken, limparSessao } from "@/lib/api/sessao";
import { dataBrParaIso, validarDadosPessoais, validarDependente } from "@/lib/conta";
import { formatarMb } from "@/lib/documentos";
import type { EstadoFormulario } from "@/lib/formulario";
import { urlSessaoExpirada } from "@/lib/rota-protegida";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();

/** Token da sessão; sem ele, a pessoa volta ao login. */
async function token(): Promise<string> {
  const t = await lerToken("usuario");
  if (!t) redirect(urlSessaoExpirada("usuario", "/minha-conta"));
  return t;
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect(urlSessaoExpirada("usuario", "/minha-conta"));
    return e.message;
  }
  throw e;
}

/** Encerra esta sessão na API (o token deixa de valer mesmo se alguém copiou o cookie) e apaga o cookie. */
export async function sair(): Promise<void> {
  const t = await lerToken("usuario");
  if (t) {
    try {
      await api<void>("/users/me/sair", { metodo: "POST", token: t });
    } catch {
      // Sessão vencida ou API fora do ar: a pessoa sai do mesmo jeito.
    }
  }
  await limparSessao("usuario");
  redirect("/");
}

/**
 * Encerra a conta em todos os aparelhos (celular esquecido logado, computador público): a API invalida todos os tokens
 * emitidos até agora, inclusive este. Sessão já vencida (401) dá no mesmo: a pessoa sai.
 */
export async function sairDeTodos(): Promise<void> {
  const t = await lerToken("usuario");
  if (t) {
    try {
      await api<void>("/users/me/sair-de-todos", { metodo: "POST", token: t });
    } catch (e) {
      if (!(e instanceof ErroApi && e.status === 401)) throw e;
    }
  }
  await limparSessao("usuario");
  redirect("/entrar");
}

/**
 * Excluir a própria conta (LGPD): a API pede a senha, cancela o que está ativo, apaga os documentos e anonimiza a conta.
 * Dá certo → a sessão é encerrada aqui e a pessoa vai para a página de despedida.
 */
export async function excluirConta(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const senha = String(dados.get("senha") ?? "");
  const erros: Record<string, string> = {};
  if (!senha) erros.senha = "Informe sua senha para confirmar.";
  if (dados.get("confirmo") !== "sim") erros.confirmo = "Marque a caixa para confirmar que entendeu.";
  if (Object.keys(erros).length > 0) return { erros };

  try {
    await api<{ message: string }>("/users/me/excluir", { metodo: "POST", token: await token(), corpo: { senha } });
  } catch (e) {
    // 401 com "senha" na mensagem é a senha errada; qualquer outro 401 é sessão vencida (mensagemDeErro manda para o login).
    if (e instanceof ErroApi && e.status === 401 && /senha/i.test(e.message)) return { erros: { senha: "Senha incorreta." } };
    return { erro: mensagemDeErro(e) };
  }
  await limparSessao("usuario");
  redirect("/conta-excluida");
}

export async function salvarDados(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const campos = {
    nome: texto(dados, "nome"),
    telefone: texto(dados, "telefone"),
    cidade: texto(dados, "cidade"),
    bairro: texto(dados, "bairro"),
    genero: texto(dados, "genero") as Genero | "",
  };
  const erros = validarDadosPessoais(campos);
  if (Object.keys(erros).length > 0) return { erros, valores: campos };

  try {
    await api<PerfilUsuario>("/users/me", {
      metodo: "PATCH",
      token: await token(),
      corpo: {
        nomeCompleto: campos.nome,
        telefone: campos.telefone,
        cidade: campos.cidade,
        bairro: campos.bairro || null,
        ...(campos.genero ? { genero: campos.genero } : {}),
      },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: campos };
  }
  revalidatePath("/minha-conta", "layout");
  return { ok: true, mensagem: "Dados atualizados.", valores: campos };
}

export async function salvarDependente(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const id = texto(dados, "id");
  const campos = {
    nome: texto(dados, "nome"),
    cpf: texto(dados, "cpf"),
    nascimento: texto(dados, "nascimento"),
    genero: texto(dados, "genero") as Genero | "",
  };
  const erros = validarDependente(campos);
  if (Object.keys(erros).length > 0) return { erros, valores: { ...campos, id } };

  const corpo = {
    nomeCompleto: campos.nome,
    cpf: campos.cpf,
    dataNascimento: dataBrParaIso(campos.nascimento),
    ...(campos.genero ? { genero: campos.genero } : {}),
  };
  try {
    if (id) {
      await api<Dependente>(`/users/me/dependentes/${encodeURIComponent(id)}`, { metodo: "PATCH", token: await token(), corpo });
    } else {
      await api<Dependente>("/users/me/dependentes", { metodo: "POST", token: await token(), corpo });
    }
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: { ...campos, id } };
  }
  revalidatePath("/minha-conta", "layout");
  return { ok: true, mensagem: id ? "Dependente atualizado." : "Dependente cadastrado." };
}

export async function removerDependente(id: string): Promise<EstadoFormulario> {
  try {
    await api<void>(`/users/me/dependentes/${encodeURIComponent(id)}`, { metodo: "DELETE", token: await token() });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  revalidatePath("/minha-conta", "layout");
  return { ok: true, mensagem: "Dependente removido." };
}

/**
 * Envia (ou substitui) um documento do perfil. O tamanho é conferido aqui contra o limite que a página recebeu da API,
 * só para dar a mensagem certa sem subir o arquivo; a API sempre confere de novo tamanho e conteúdo.
 */
export async function enviarDocumento(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const tipoSlug = texto(dados, "tipoSlug");
  const dependenteId = texto(dados, "dependenteId");
  const limite = Number(dados.get("limiteBytes"));
  const arquivo = dados.get("arquivo");
  if (!/^[a-z0-9-]+$/.test(tipoSlug)) return { erro: "Tipo de documento inválido." };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo para enviar." };
  if (Number.isFinite(limite) && limite > 0 && arquivo.size > limite) {
    return { erro: `O arquivo passa do limite de ${formatarMb(limite)}. Envie um arquivo menor.` };
  }

  const corpo = new FormData();
  if (dependenteId) corpo.set("dependenteId", dependenteId);
  corpo.set("arquivo", arquivo, arquivo.name);
  try {
    await api<DocumentoPessoaResumo>(`/users/me/documentos/${encodeURIComponent(tipoSlug)}`, { metodo: "PUT", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  revalidatePath("/minha-conta", "layout");
  return { ok: true, mensagem: "Documento enviado. A análise leva até 2 dias úteis e você recebe o resultado por e-mail." };
}
