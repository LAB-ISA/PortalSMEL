import type { Jogo, Resultado } from "./conteudo";

/** Compara nomes sem diferenciar maiúscula nem espaço nas pontas. */
export function chaveNome(nome: string): string {
  return nome.trim().toLocaleLowerCase("pt-BR");
}
const chave = chaveNome;

/**
 * Nome com que a inscrição aparece na classificação final: o nome da equipe, ou, sem ele, os integrantes na ordem
 * ("Ana Souza e Bia Lima", como na chave; individual: o nome do atleta). O painel sugere este texto e o servidor compara com ele.
 */
export function nomeNaClassificacao(i: {
  nomeEquipe: string | null;
  integrantes: { nomeCompleto: string; ordem: number }[];
}): string {
  const equipe = i.nomeEquipe?.trim();
  if (equipe) return equipe;
  return [...i.integrantes]
    .sort((a, b) => a.ordem - b.ordem)
    .map((x) => x.nomeCompleto.trim())
    .join(" e ");
}

function repetidos(nomes: string[]): string[] {
  const vistos = new Set<string>();
  const repetidos: string[] = [];
  for (const n of nomes.filter((x) => x.trim())) {
    const k = chave(n);
    if (vistos.has(k) && !repetidos.some((r) => chave(r) === k)) repetidos.push(n.trim());
    vistos.add(k);
  }
  return repetidos;
}

function dataValida(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [ano, mes, dia] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return d.getUTCFullYear() === ano && d.getUTCMonth() === mes - 1 && d.getUTCDate() === dia;
}

const golValido = (g: number) => Number.isInteger(g) && g >= 0 && g <= 99;

function validarJogo(j: Jogo, rotulo: string, equipesDoGrupo?: string[]): string[] {
  const erros: string[] = [];
  if (!j.mandante.trim() || !j.visitante.trim()) erros.push(`${rotulo}: escolha o mandante e o visitante.`);
  else if (chave(j.mandante) === chave(j.visitante)) erros.push(`${rotulo}: o mandante e o visitante precisam ser equipes diferentes.`);
  if (equipesDoGrupo) {
    const doGrupo = new Set(equipesDoGrupo.map(chave));
    for (const e of [j.mandante, j.visitante]) if (e.trim() && !doGrupo.has(chave(e))) erros.push(`${rotulo}: “${e.trim()}” não está no grupo.`);
  }
  if (!Number.isInteger(j.rodada) || j.rodada < 1) erros.push(`${rotulo}: a rodada precisa ser um número inteiro a partir de 1.`);
  if (!dataValida(j.dataISO)) erros.push(`${rotulo}: informe uma data válida.`);
  if (!j.horario.trim()) erros.push(`${rotulo}: informe o horário.`);

  const temM = j.golsMandante != null;
  const temV = j.golsVisitante != null;
  if (temM !== temV) erros.push(`${rotulo}: preencha os gols dos dois lados ou deixe o placar vazio.`);
  else if (temM && temV && (!golValido(j.golsMandante!) || !golValido(j.golsVisitante!))) erros.push(`${rotulo}: os gols precisam ser números inteiros de 0 a 99.`);

  if (j.penaltis) {
    const empate = temM && temV && j.golsMandante === j.golsVisitante;
    if (!empate) erros.push(`${rotulo}: pênaltis só valem quando o jogo termina empatado.`);
    else if (!golValido(j.penaltis.mandante) || !golValido(j.penaltis.visitante)) erros.push(`${rotulo}: os pênaltis precisam ser números inteiros de 0 a 99.`);
    else if (j.penaltis.mandante === j.penaltis.visitante) erros.push(`${rotulo}: a disputa de pênaltis precisa ter um vencedor.`);
  }
  return erros;
}

/**
 * Confere o resultado de uma categoria antes de publicar. Devolve as mensagens de erro (vazio = tudo certo).
 * O front e o back usam esta mesma função.
 */
export function validarResultado(r: Resultado): string[] {
  const erros: string[] = [];

  r.classificacao.forEach((c, i) => {
    if (!c.nome.trim()) erros.push(`Classificação final, ${i + 1}º lugar: informe o nome.`);
  });
  for (const n of repetidos(r.classificacao.map((c) => c.nome))) erros.push(`Classificação final: “${n}” aparece mais de uma vez.`);

  (r.grupos ?? []).forEach((g, i) => {
    const rotulo = g.nome.trim() || `Grupo ${i + 1}`;
    if (!g.nome.trim()) erros.push(`${rotulo}: informe o nome do grupo.`);
    const equipes = g.equipes.filter((e) => e.trim());
    if (equipes.length < 2) erros.push(`${rotulo}: cadastre pelo menos 2 equipes.`);
    for (const n of repetidos(g.equipes)) erros.push(`${rotulo}: a equipe “${n}” aparece mais de uma vez.`);
    if (!Number.isInteger(g.classificados) || g.classificados < 1 || g.classificados > equipes.length) {
      erros.push(`${rotulo}: o número de classificados vai de 1 a ${equipes.length}.`);
    }
    g.jogos.forEach((j, k) => erros.push(...validarJogo(j, `${rotulo}, jogo ${k + 1}`, equipes)));
  });

  (r.mataMata ?? []).forEach((f, i) => {
    if (!f.nome.trim()) erros.push(`Mata-mata, fase ${i + 1}: informe o nome da fase.`);
    const rotulo = f.nome.trim() || `Mata-mata, fase ${i + 1}`;
    f.jogos.forEach((j, k) => erros.push(...validarJogo(j, `${rotulo}, jogo ${k + 1}`)));
  });

  return erros;
}
