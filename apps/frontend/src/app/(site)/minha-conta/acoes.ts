"use server";

import type { Dependente, Genero, PerfilUsuario } from "@festival-de-verao/shared-types";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken, limparSessao } from "@/lib/api/sessao";
import { dataBrParaIso, validarDadosPessoais, validarDependente } from "@/lib/conta";
import type { EstadoFormulario } from "@/lib/formulario";

const texto = (dados: FormData, campo: string) => String(dados.get(campo) ?? "").trim();

/** Token da sessão; sem ele, a pessoa volta ao login. */
async function token(): Promise<string> {
  const t = await lerToken("usuario");
  if (!t) redirect("/entrar");
  return t;
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect("/entrar");
    return e.message;
  }
  throw e;
}

export async function sair(): Promise<void> {
  await limparSessao("usuario");
  redirect("/");
}

export async function salvarDados(_estado: EstadoFormulario, dados: FormData): Promise<EstadoFormulario> {
  const campos = {
    nome: texto(dados, "nome"),
    telefone: texto(dados, "telefone"),
    cidade: texto(dados, "cidade"),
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
