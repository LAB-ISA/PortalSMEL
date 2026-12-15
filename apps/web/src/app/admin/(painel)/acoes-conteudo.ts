"use server";

import { CHAVES_FOTO_CAPA, hostDe, linkConfiavel, linksDoTexto, problemaDaSenha, TIPOS_MODALIDADE, type Resultado, type TipoModalidade } from "@festival-de-verao/shared-types";
import { corpoDoResultado } from "@/lib/resultado-envio";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { dataHoraLocalParaISO } from "@/lib/data-hora-brasilia";
import { api, ErroApi } from "@/lib/api/cliente";
import { lerToken } from "@/lib/api/sessao";
import { lerAparencia } from "@/lib/aparencia-modalidade";
import { nomesDaLista } from "@/lib/categorias-lote";
import type { EstadoFormulario } from "@/lib/formulario";
import { lerInstagram } from "@/lib/redes";
import { CAMINHO_TROCAR_SENHA, urlSessaoExpirada } from "@/lib/rota-protegida";

/**
 * Envios do painel para a API. Cada ação confere a sessão, manda os dados, devolve `{ erro }` com a mensagem da API
 * e, quando dá certo, expira as tags do cache do site que mostram aquele conteúdo e atualiza a tela do painel.
 * Quem pode o quê (admin, gestor da modalidade) é decidido pela API.
 */

const texto = (form: FormData, campo: string) => String(form.get(campo) ?? "").trim();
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

function concluir(tags: string[], mensagem: string, valores?: Record<string, string>): EstadoFormulario {
  for (const tag of tags) updateTag(tag);
  refresh();
  return { ok: true, mensagem, valores };
}

/** Número inteiro do formulário, ou null quando vazio. */
function inteiro(form: FormData, campo: string): number | null {
  const v = texto(form, campo);
  if (!v) return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : NaN;
}

function idValido(form: FormData, campo = "id"): string | null {
  const id = texto(form, campo);
  return UUID.test(id) ? id : null;
}

export async function salvarEvento(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  const valores = Object.fromEntries(
    ["nome", "edicao", "resumo", "periodo", "local", "dataInicio", "dataFim"].map((c) => [c, texto(form, c)]),
  );
  if (!id) return { erro: "Evento inválido.", valores };
  // Abertura e fechamento das inscrições do evento inteiro (campos datetime-local, horário de Brasília).
  const corpo: Record<string, string | null> = { ...valores };
  for (const [campo, nomeApi, rotulo] of [
    ["abreEm", "inscricoesInicio", "abertura"],
    ["fechaEm", "inscricoesFim", "fechamento"],
  ] as const) {
    if (!form.has(campo)) continue;
    const valor = texto(form, campo);
    valores[campo] = valor;
    const iso = dataHoraLocalParaISO(valor);
    if (iso === "invalida") return { erro: `Data e hora de ${rotulo} inválidas.`, valores };
    corpo[nomeApi] = iso;
  }
  try {
    await api(`/admin/eventos/${id}`, { metodo: "PATCH", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  // A galeria leva o nome do evento no texto das fotos.
  return concluir(["eventos", "galeria"], "Dados do evento salvos. O site já mostra a versão nova.", valores);
}

export async function salvarProjeto(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  const valores = Object.fromEntries(
    ["nome", "publico", "resumo", "descricao", "responsavel", "contatoWhatsapp"].map((c) => [c, texto(form, c)]),
  );
  if (!id) return { erro: "Projeto inválido.", valores };
  // WhatsApp vazio fica como está (a API só aceita dígitos).
  const { contatoWhatsapp, ...resto } = valores;
  const corpo = { ...resto, ...(contatoWhatsapp ? { contatoWhatsapp: contatoWhatsapp.replace(/\D/g, "") } : {}) };
  try {
    await api(`/admin/projetos/${id}`, { metodo: "PATCH", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  return concluir(["projetos"], "Dados do projeto salvos. O site já mostra a versão nova.", valores);
}

/** Cria a modalidade quando não vem `id`; depois de criar, abre as categorias dela. */
export async function salvarModalidade(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  const eventoSlug = texto(form, "eventoSlug");
  const valores = Object.fromEntries(
    ["nome", "descricao", "local", "data", "horario", "responsavel", "dataProva", "tipo", "cor", "icone", "pictograma"].map((c) => [c, texto(form, c)]),
  );
  const tipo = (valores.tipo || "competicao") as TipoModalidade;
  if (!TIPOS_MODALIDADE.includes(tipo)) return { erro: "Escolha se é competição ou aulão.", valores };
  // Aparência só na edição (a modalidade nova nasce com a cor do rodízio).
  const aparencia = id && form.has("cor") ? lerAparencia({ cor: valores.cor, icone: valores.icone, pictograma: valores.pictograma }) : undefined;
  if (aparencia === null) return { erro: "Escolha a cor e o ícone entre as opções do portal.", valores };
  const corpo = {
    nome: valores.nome,
    descricao: valores.descricao || null,
    local: valores.local,
    dataResumo: valores.data,
    horarioResumo: valores.horario,
    contatoNome: valores.responsavel || null,
    dataProva: valores.dataProva || null,
    tipo,
    ...(aparencia ?? {}),
    documentos: form.getAll("documentos").map(String),
    ...(form.get("confirmarDocumentos") === "sim" ? { confirmarDocumentos: true } : {}),
  };
  // A tela compara com a lista atual: se a pessoa mexer nos documentos depois do aviso, a pergunta some.
  valores.documentos = corpo.documentos.join(",");
  if (!SLUG.test(eventoSlug) || (id && !UUID.test(id))) return { erro: "Modalidade inválida.", valores };

  let slug: string;
  try {
    if (id) {
      ({ slug } = await api<{ slug: string }>(`/admin/modalidades/${id}`, { metodo: "PATCH", token: await token(), corpo }));
    } else {
      const eventoId = idValido(form, "eventoId");
      if (!eventoId) return { erro: "Evento inválido.", valores };
      ({ slug } = await api<{ slug: string }>("/admin/modalidades", { metodo: "POST", token: await token(), corpo: { ...corpo, eventoId } }));
    }
  } catch (e) {
    // Documento novo com gente já inscrita: a API não salvou e devolve a pergunta para a organização confirmar.
    if (e instanceof ErroApi && e.codigo === "CONFIRMAR_DOCUMENTOS") return { confirmar: e.message, valores };
    return { erro: mensagemDeErro(e), valores };
  }
  if (!id) {
    updateTag("eventos");
    redirect(`/admin/eventos/${eventoSlug}/modalidades/${slug}/categorias`);
  }
  const mensagem = corpo.confirmarDocumentos
    ? "Modalidade salva. Avisamos por e-mail quem precisa enviar o documento novo."
    : "Modalidade salva. O site já mostra a versão nova.";
  // A galeria leva o nome da modalidade no filtro e no texto das fotos.
  return concluir(["eventos", "galeria"], mensagem, valores);
}

/** Campos numéricos da categoria: nome no formulário → nome na API. */
const NUMEROS_CATEGORIA = { vagas: "limiteVagas", idadeMinima: "idadeMinima", idadeMaxima: "idadeMaxima", atletasMin: "atletasMin", atletasMax: "atletasMax" } as const;

/**
 * Cria a categoria quando não vem `id` (e então exige `modalidadeId`); com `id`, edita. Só vai para a API o que veio
 * no formulário (a tela de vagas manda só `vagas`). Aumentar as vagas promove quem está na lista de espera: a tela
 * avisa antes e manda `confirmarPromocaoFila`.
 */
export async function salvarCategoria(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  const valores = Object.fromEntries(
    ["nome", "nomes", "genero", ...Object.keys(NUMEROS_CATEGORIA)].filter((c) => form.has(c)).map((c) => [c, texto(form, c)]),
  );
  const corpo: Record<string, string | string[] | number | boolean | null> = {};
  if (form.has("nome")) corpo.nome = valores.nome;
  // Criação pela lista (um nome por linha): um nome usa a criação simples; vários, o lote (tudo ou nada).
  let lote: string[] | null = null;
  if (!id && form.has("nomes")) {
    const lista = nomesDaLista(String(form.get("nomes") ?? ""));
    if ("erro" in lista) return { erro: lista.erro, valores };
    if (lista.nomes.length === 1) corpo.nome = valores.nome = lista.nomes[0];
    else lote = lista.nomes;
  }
  if (form.has("genero")) corpo.genero = valores.genero;
  for (const [campo, nomeApi] of Object.entries(NUMEROS_CATEGORIA)) {
    if (!form.has(campo)) continue;
    const n = inteiro(form, campo);
    if (Number.isNaN(n)) return { erro: "Use números inteiros nas vagas, idades e atletas.", valores };
    corpo[nomeApi] = n;
  }
  if (form.get("confirmarPromocaoFila") === "sim") corpo.confirmarPromocaoFila = true;

  try {
    if (id) {
      if (!UUID.test(id)) return { erro: "Categoria inválida.", valores };
      await api(`/admin/categorias/${id}`, { metodo: "PATCH", token: await token(), corpo });
    } else {
      const modalidadeId = idValido(form, "modalidadeId");
      if (!modalidadeId) return { erro: "Modalidade inválida.", valores };
      if (lote) {
        await api(`/admin/modalidades/${modalidadeId}/categorias/lote`, { metodo: "POST", token: await token(), corpo: { nomes: lote, ...corpo } });
      } else {
        await api(`/admin/modalidades/${modalidadeId}/categorias`, { metodo: "POST", token: await token(), corpo });
      }
    }
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  if (lote) return concluir(["eventos"], `${lote.length} categorias criadas: ${lote.join(", ")}.`);
  return concluir(["eventos"], id ? "Categoria salva." : `Categoria ${valores.nome} criada.`, id ? valores : undefined);
}

export async function removerCategoria(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  if (!id) return { erro: "Categoria inválida." };
  try {
    await api(`/admin/categorias/${id}`, { metodo: "DELETE", token: await token() });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  return concluir(["eventos", "resultados"], "Categoria removida.");
}

const ALVOS_FOTO = {
  evento: { caminho: "/admin/eventos", tag: "eventos" },
  projeto: { caminho: "/admin/projetos", tag: "projetos" },
  noticia: { caminho: "/admin/noticias", tag: "noticias" },
  modalidade: { caminho: "/admin/modalidades", tag: "eventos" },
} as const;

/** Foto de capa de um evento, projeto, notícia (`alvo` + `id`) ou de uma página do site (`alvo=pagina`, `id` = chave). */
export async function salvarFoto(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const alvo = texto(form, "alvo");
  const id = texto(form, "id");
  const arquivo = form.get("arquivo");
  const descricao = texto(form, "descricao");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a foto." };

  let caminho: `/${string}`;
  let tag: string;
  if (alvo === "pagina") {
    if (!(CHAVES_FOTO_CAPA as readonly string[]).includes(id)) return { erro: "Página inválida." };
    caminho = `/admin/fotos/${id}`;
    tag = "fotos";
  } else if (alvo in ALVOS_FOTO && UUID.test(id)) {
    const a = ALVOS_FOTO[alvo as keyof typeof ALVOS_FOTO];
    caminho = `${a.caminho}/${id}/imagem`;
    tag = a.tag;
  } else {
    return { erro: "Foto inválida." };
  }

  const corpo = new FormData();
  corpo.set("arquivo", arquivo);
  corpo.set("descricao", descricao);
  try {
    await api(caminho, { metodo: "PUT", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  return concluir([tag], "Foto trocada. O site já mostra a nova.");
}

/** Volta a foto de uma página do site (ou de uma modalidade, com `alvo=modalidade`) para a padrão. */
export async function removerFotoCapa(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const chave = texto(form, "id");
  if (texto(form, "alvo") === "modalidade") {
    if (!UUID.test(chave)) return { erro: "Modalidade inválida." };
    try {
      await api(`/admin/modalidades/${chave}/imagem`, { metodo: "DELETE", token: await token() });
    } catch (e) {
      return { erro: mensagemDeErro(e) };
    }
    return concluir(["eventos"], "A modalidade voltou para a foto padrão.");
  }
  if (!(CHAVES_FOTO_CAPA as readonly string[]).includes(chave)) return { erro: "Página inválida." };
  try {
    await api(`/admin/fotos/${chave}`, { metodo: "DELETE", token: await token() });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  return concluir(["fotos"], "A página voltou para a foto padrão.");
}

export async function salvarRedes(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const entrada = texto(form, "instagram");
  const lido = lerInstagram(entrada);
  if ("erro" in lido) return { erro: lido.erro, valores: { instagram: entrada } };
  try {
    await api("/admin/redes", { metodo: "PUT", token: await token(), corpo: { instagram: lido.usuario ?? null } });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores: { instagram: entrada } };
  }
  return concluir(
    ["redes"],
    lido.usuario ? `Instagram @${lido.usuario} salvo. O site já mostra.` : "Instagram removido. O site não mostra mais Instagram.",
    { instagram: lido.usuario ? `@${lido.usuario}` : "" },
  );
}

/** Lança ou corrige o resultado de uma categoria. A validação é a mesma do back (`validarResultado`). */
export async function salvarResultado(categoriaId: string, resultado: Resultado, publicado: boolean): Promise<EstadoFormulario> {
  if (!UUID.test(categoriaId)) return { erro: "Categoria inválida." };
  try {
    await api(`/admin/categorias/${categoriaId}/resultado`, {
      metodo: "PUT",
      token: await token(),
      corpo: corpoDoResultado(resultado, publicado),
    });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  updateTag("resultados");
  return { ok: true, mensagem: publicado ? "Resultado publicado no site." : "Resultado salvo fora do site." };
}

/**
 * Cria a notícia quando não vem `id`; com `id`, edita (o slug não muda). Se vier uma foto, ela vai em seguida para a
 * notícia salva. Depois de criar, volta para a lista.
 */
export async function salvarNoticia(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = texto(form, "id");
  const valores = Object.fromEntries(["titulo", "data", "resumo", "corpo", "eventoId", "descricaoFoto"].map((c) => [c, texto(form, c)]));
  const publicada = form.get("publicada") === "sim";
  const arquivo = form.get("arquivo");
  const temFoto = arquivo instanceof File && arquivo.size > 0;
  if (id && !UUID.test(id)) return { erro: "Notícia inválida.", valores };
  if (valores.eventoId && !UUID.test(valores.eventoId)) return { erro: "Evento inválido.", valores };
  if (temFoto && !valores.descricaoFoto) return { erro: "Descreva a foto para quem usa leitor de tela.", valores };

  const corpo = {
    titulo: valores.titulo,
    data: valores.data,
    resumo: valores.resumo,
    corpo: valores.corpo,
    eventoId: valores.eventoId || null,
    publicada,
  };
  const t = await token();
  let salva: { id: string; slug: string };
  try {
    salva = id
      ? await api<{ id: string; slug: string }>(`/admin/noticias/${id}`, { metodo: "PATCH", token: t, corpo })
      : await api<{ id: string; slug: string }>("/admin/noticias", { metodo: "POST", token: t, corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  if (temFoto) {
    const foto = new FormData();
    foto.set("arquivo", arquivo);
    foto.set("descricao", valores.descricaoFoto);
    try {
      await api(`/admin/noticias/${salva.id}/imagem`, { metodo: "PUT", token: t, corpo: foto });
    } catch (e) {
      const motivo = mensagemDeErro(e);
      updateTag("noticias");
      // A notícia já existe: na criação, abre a edição dela para tentar a foto de novo.
      if (!id) redirect(`/admin/noticias/${salva.slug}?foto=falhou`);
      return { erro: `A notícia foi salva, mas a foto não: ${motivo}`, valores };
    }
  }
  if (!id) {
    updateTag("noticias");
    redirect("/admin/noticias");
  }
  return concluir(["noticias"], publicada ? "Notícia salva e publicada." : "Notícia salva como rascunho (fora do site).", valores);
}

export async function removerNoticia(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  if (!id) return { erro: "Notícia inválida." };
  try {
    await api(`/admin/noticias/${id}`, { metodo: "DELETE", token: await token() });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  updateTag("noticias");
  redirect("/admin/noticias");
}

/** Cria um tipo de documento (só a administração geral; a API confere). */
export async function criarTipoDocumento(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const valores = { nome: texto(form, "nome"), descricao: texto(form, "descricao"), reaproveitavel: texto(form, "reaproveitavel") };
  if (valores.nome.length < 3) return { erro: "Informe o nome do documento.", valores };
  if (valores.reaproveitavel !== "sim" && valores.reaproveitavel !== "nao") {
    return { erro: "Diga se o documento vale para todas as inscrições ou se é um por inscrição.", valores };
  }
  try {
    await api("/admin/tipos-documento", {
      metodo: "POST",
      token: await token(),
      corpo: { nome: valores.nome, descricao: valores.descricao || null, reaproveitavel: valores.reaproveitavel === "sim" },
    });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  return concluir([], `"${valores.nome}" cadastrado. Já dá para marcar nas modalidades.`);
}

/** Edita nome e descrição, ou ativa/desativa (`ativo` = "sim" | "nao"). Só vai para a API o que veio no formulário. */
export async function salvarTipoDocumento(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  if (!id) return { erro: "Tipo de documento inválido." };
  const corpo: Record<string, string | boolean | null> = {};
  if (form.has("nome")) corpo.nome = texto(form, "nome");
  if (form.has("descricao")) corpo.descricao = texto(form, "descricao") || null;
  if (form.has("ativo")) corpo.ativo = texto(form, "ativo") === "sim";
  try {
    await api(`/admin/tipos-documento/${id}`, { metodo: "PATCH", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  const mensagem = "ativo" in corpo ? (corpo.ativo ? "Documento ativado." : "Documento desativado.") : "Documento salvo.";
  return concluir(["eventos"], mensagem);
}

const pessoas = (n: number) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`;

/**
 * Aviso por e-mail aos inscritos de uma modalidade (ou categoria). Primeiro pergunta à API quantas pessoas recebem e
 * devolve a pergunta para a tela confirmar; com `confirmado=sim`, envia (a API põe na fila e começa a mandar).
 */
/** Links da mensagem para a confirmação, com alerta para os que saem do site, da Prefeitura e do gov.br. */
function avisoDosLinks(mensagem: string): string {
  const links = linksDoTexto(mensagem);
  if (!links.length) return "";
  const site = hostDe(process.env.SITE_URL);
  const fora = links.filter((l) => !linkConfiavel(l, site ? [site] : []));
  const alerta = fora.length
    ? ` Atenção: ${fora.join(", ")} ${fora.length > 1 ? "levam" : "leva"} para fora do site da Prefeitura. Confira se o endereço está certo.`
    : "";
  return ` Links na mensagem: ${links.join(", ")}.${alerta}`;
}

export async function enviarAviso(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const valores = {
    modalidadeId: texto(form, "modalidadeId"),
    categoriaId: texto(form, "categoriaId"),
    listaEspera: texto(form, "incluirListaEspera") === "sim" ? "sim" : "nao",
    assunto: texto(form, "assunto"),
    // O navegador manda as quebras de linha do textarea como \r\n; a tela compara com o que está digitado (\n).
    mensagem: String(form.get("mensagem") ?? "").replace(/\r\n?/g, "\n").trim(),
  };
  if (!UUID.test(valores.modalidadeId)) return { erro: "Escolha a modalidade.", valores };
  if (valores.categoriaId && !UUID.test(valores.categoriaId)) return { erro: "Categoria inválida.", valores };
  const erros: Record<string, string> = {};
  if (valores.assunto.length < 3) erros.assunto = "Escreva um assunto (pelo menos 3 letras).";
  if (valores.mensagem.length < 10) erros.mensagem = "Escreva a mensagem (pelo menos 10 caracteres).";
  if (Object.keys(erros).length) return { erros, valores };

  const corpo = {
    modalidadeId: valores.modalidadeId,
    ...(valores.categoriaId ? { categoriaId: valores.categoriaId } : {}),
    assunto: valores.assunto,
    mensagem: valores.mensagem,
    incluirListaEspera: valores.listaEspera === "sim",
  };
  const confirmado = form.get("confirmado") === "sim";
  try {
    const r = await api<{ destinatarios: number }>("/admin/avisos", {
      metodo: "POST",
      token: await token(),
      corpo: confirmado ? corpo : { ...corpo, previa: true },
    });
    if (!confirmado) {
      if (r.destinatarios === 0) return { erro: "Ninguém para avisar com essa escolha (nenhuma inscrição ativa).", valores };
      return { confirmar: `O aviso vai para ${pessoas(r.destinatarios)} por e-mail.${avisoDosLinks(valores.mensagem)} Confere o texto e confirma o envio?`, valores };
    }
    return concluir([], `Aviso enviado para ${pessoas(r.destinatarios)}. Os e-mails saem em alguns minutos; acompanhe abaixo.`);
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Cadastra um gestor de modalidade com uma senha provisória (só a administração geral; a API confere). No primeiro
 * acesso o gestor é obrigado a trocar a senha. A senha volta na mensagem para a administração repassar; não fica salva
 * no formulário.
 */
export async function criarGestor(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const valores = { nome: texto(form, "nome"), email: texto(form, "email").toLowerCase() };
  const senha = texto(form, "senha");
  const erros: Record<string, string> = {};
  if (valores.nome.length < 3) erros.nome = "Informe o nome (pelo menos 3 letras).";
  if (!EMAIL.test(valores.email)) erros.email = "Informe um e-mail válido.";
  const problemaSenha = problemaDaSenha(senha);
  if (problemaSenha) erros.senha = problemaSenha;
  if (Object.keys(erros).length) return { erros, valores };
  try {
    await api("/admin/gestores", { metodo: "POST", token: await token(), corpo: { ...valores, senha } });
  } catch (e) {
    return { erro: mensagemDeErro(e), valores };
  }
  return concluir([], `${valores.nome} cadastrado. Repasse o e-mail ${valores.email} e a senha provisória ${senha}: no primeiro acesso o painel pede uma senha nova.`);
}

/** Edita o nome, define uma senha provisória nova ou ativa/desativa o gestor. Só vai para a API o que veio no formulário. */
export async function salvarGestor(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  if (!id) return { erro: "Gestor inválido." };
  const corpo: Record<string, string | boolean> = {};
  if (form.has("nome")) {
    const nome = texto(form, "nome");
    if (nome.length < 3) return { erro: "Informe o nome (pelo menos 3 letras)." };
    corpo.nome = nome;
  }
  if (form.has("senha")) {
    const senha = texto(form, "senha");
    const problemaSenha = problemaDaSenha(senha);
    if (problemaSenha) return { erro: problemaSenha };
    corpo.senha = senha;
  }
  if (form.has("ativo")) corpo.ativo = texto(form, "ativo") === "sim";
  try {
    await api(`/admin/gestores/${id}`, { metodo: "PATCH", token: await token(), corpo });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  const mensagem =
    "senha" in corpo
      ? `Senha provisória nova: ${corpo.senha}. Repasse ao gestor; no próximo acesso o painel pede uma senha nova.`
      : "ativo" in corpo
        ? corpo.ativo
          ? "Gestor reativado."
          : "Gestor desativado. Ele não entra mais no painel."
        : "Gestor salvo.";
  return concluir([], mensagem);
}

/** Escolhe quem cuida da modalidade (`coordenadorId` vazio = ninguém). Só a administração geral; a API confere. */
export async function definirGestorModalidade(_estado: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const id = idValido(form);
  if (!id) return { erro: "Modalidade inválida." };
  const escolhido = texto(form, "coordenadorId");
  if (escolhido && !UUID.test(escolhido)) return { erro: "Gestor inválido." };
  try {
    await api(`/admin/modalidades/${id}`, { metodo: "PATCH", token: await token(), corpo: { coordenadorId: escolhido || null } });
  } catch (e) {
    return { erro: mensagemDeErro(e) };
  }
  return concluir(["eventos"], escolhido ? "Gestor da modalidade salvo." : "A modalidade ficou sem gestor.");
}
