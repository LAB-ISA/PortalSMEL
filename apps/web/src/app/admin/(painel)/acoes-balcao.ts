"use server";

import type { InscricaoCriada, PessoaBalcao } from "@festival-de-verao/shared-types";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { validarPessoaBalcao } from "@/lib/balcao";
import { validarCpf } from "@/lib/conta";
import type { EstadoFormulario } from "@/lib/formulario";
import { CAMISETAS } from "@/lib/inscricao";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";

/**
 * Inscrição no balcão: a organização busca ou cria a conta da pessoa pelo CPF, inscreve e envia os documentos em nome
 * dela. A API confere quem pode inscrever em cada modalidade e aplica as mesmas regras do site.
 */

const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "").trim();
const digitos = (v: string) => v.replace(/\D/g, "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function token(): Promise<string> {
  const t = await lerToken("admin");
  if (!t) redirect(urlSessaoExpirada("admin", null));
  return t;
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroApi) {
    if (e.status === 401) redirect(urlSessaoExpirada("admin", null));
    if (e.status === 403 && e.codigo === "TROCAR_SENHA") redirect(CAMINHO_TROCAR_SENHA);
    return e.message;
  }
  throw e;
}

function pessoaEncontrada(p: PessoaBalcao, cpf: string): EstadoFormulario {
  return { ok: true, valores: { id: p.id, nomeCompleto: p.nomeCompleto, dataNascimento: p.dataNascimento, email: p.email ?? "", cpf } };
}

/** Passo 1: procura a conta pelo CPF. Sem conta, a tela abre o cadastro (`valores.novaConta`). */
export async function buscarPessoaBalcao(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const cpf = digitos(texto(form, "cpf"));
  if (!validarCpf(cpf)) return { erros: { cpf: "Informe um CPF válido." }, valores: { cpf } };
  try {
    return pessoaEncontrada(await api<PessoaBalcao>(`/admin/balcao/pessoa?cpf=${cpf}`, { token: await token() }), cpf);
  } catch (e) {
    if (e instanceof ErroApi && e.status === 404) return { valores: { cpf, novaConta: "sim" } };
    return { erro: mensagemDeErro(e), valores: { cpf } };
  }
}

/** Passo 1 (sem conta): cria a conta da pessoa, com e-mail opcional. */
export async function criarPessoaBalcao(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const valores = Object.fromEntries(["nomeCompleto", "cpf", "dataNascimento", "email", "telefone"].map((c) => [c, texto(form, c)]));
  const erros = validarPessoaBalcao({ nomeCompleto: valores.nomeCompleto, cpf: valores.cpf, dataNascimento: valores.dataNascimento, email: valores.email });
  if (Object.keys(erros).length) return { erros, valores: { ...valores, novaConta: "sim" } };
  const cpf = digitos(valores.cpf);
  const corpo = {
    nomeCompleto: valores.nomeCompleto,
    cpf,
    dataNascimento: valores.dataNascimento,
    ...(valores.email ? { email: valores.email } : {}),
    ...(valores.telefone ? { telefone: digitos(valores.telefone) } : {}),
  };
  try {
    return pessoaEncontrada(await api<PessoaBalcao>("/admin/balcao/pessoa", { metodo: "POST", token: await token(), corpo }), cpf);
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: { ...valores, novaConta: "sim" } };
  }
}

/** Passo 2: inscreve a pessoa na categoria e abre o passo dos documentos. */
export async function inscreverBalcao(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const evento = texto(form, "evento");
  const usuarioId = texto(form, "usuarioId");
  const categoriaId = texto(form, "categoriaId");
  const camiseta = texto(form, "camiseta");
  const emergenciaNome = texto(form, "emergenciaNome");
  const emergenciaTelefone = digitos(texto(form, "emergenciaTelefone"));
  const valores = { categoriaId, camiseta, emergenciaNome, emergenciaTelefone: texto(form, "emergenciaTelefone") };

  if (!SLUG.test(evento) || !UUID.test(usuarioId)) return { erro: "Pessoa ou evento inválido. Comece de novo.", valores };
  const erros: Record<string, string> = {};
  if (!UUID.test(categoriaId)) erros.categoriaId = "Escolha a categoria.";
  if (camiseta && !(CAMISETAS as readonly string[]).includes(camiseta)) erros.camiseta = "Tamanho inválido.";
  if (!form.get("aceiteRegulamento")) erros.aceiteRegulamento = "A pessoa precisa declarar que leu e aceita o regulamento.";
  if (!form.get("aceiteTermo")) erros.aceiteTermo = "A pessoa precisa aceitar o termo de responsabilidade.";
  if (Object.keys(erros).length) return { erros, valores };

  let criada: InscricaoCriada;
  try {
    criada = await api<InscricaoCriada>("/admin/balcao/inscricoes", {
      metodo: "POST",
      token: await token(),
      corpo: {
        usuarioId,
        categoriaId,
        ...(camiseta ? { camiseta } : {}),
        ...(emergenciaNome ? { emergenciaNome } : {}),
        ...(emergenciaTelefone ? { emergenciaTelefone } : {}),
        aceiteImagem: Boolean(form.get("aceiteImagem")),
        aceiteRegulamento: true,
        aceiteTermo: true,
      },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  redirect(`/admin/eventos/${evento}/balcao?inscricao=${criada.id}`);
}

/** Passo 3: envia um documento da inscrição em nome do dono. */
export async function enviarDocumentoBalcao(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  const integranteId = texto(form, "integranteId");
  const tipoSlug = texto(form, "tipoSlug");
  const arquivo = form.get("arquivo");
  if (!UUID.test(id) || !UUID.test(integranteId) || !SLUG.test(tipoSlug)) return { erro: "Documento inválido." };
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha um arquivo ou tire a foto." };

  const corpo = new FormData();
  corpo.set("arquivo", arquivo, arquivo.name);
  try {
    await api(`/admin/balcao/inscricoes/${id}/integrantes/${integranteId}/documentos/${tipoSlug}`, { metodo: "PUT", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  refresh();
  return { ok: true, mensagem: "Documento enviado para análise." };
}
