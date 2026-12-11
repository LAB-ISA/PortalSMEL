import type { LinhaPrestacao, ResumoEdicao } from '@festival-de-verao/shared-types';
import { calcularIdadeExataEmData } from '../common/utils/idade.util';

/**
 * Contas do relatório de prestação de contas, sem banco (recebe as inscrições já lidas). A unidade é o atleta: uma
 * dupla confirmada conta 2 inscritos. Presença é marcada por inscrição no check-in e vale para todos os atletas dela.
 */

export type Presenca = 'PENDENTE' | 'PRESENTE' | 'FALTOU';
export type GeneroPessoa = 'FEMININO' | 'MASCULINO' | 'OUTRO' | 'NAO_INFORMADO' | null;

/** Um atleta de uma inscrição confirmada, com o que o relatório precisa. */
export interface AtletaParaRelatorio {
  inscricaoId: string;
  modalidade: string;
  presenca: Presenca;
  nascimento: Date;
  genero: GeneroPessoa;
  cidade: string | null;
  bairro: string | null;
}

export const FAIXAS_ETARIAS = ['Até 11 anos', '12 a 17', '18 a 29', '30 a 39', '40 a 49', '50 a 59', '60 ou mais'] as const;
export const BAIRROS_NO_RELATORIO = 15;
const SEM_BAIRRO = 'Não informado';
const OUTROS_BAIRROS = 'Outros bairros';

export function faixaEtaria(idade: number): (typeof FAIXAS_ETARIAS)[number] {
  if (idade <= 11) return 'Até 11 anos';
  if (idade <= 17) return '12 a 17';
  if (idade <= 29) return '18 a 29';
  if (idade <= 39) return '30 a 39';
  if (idade <= 49) return '40 a 49';
  if (idade <= 59) return '50 a 59';
  return '60 ou mais';
}

export function rotuloGenero(g: GeneroPessoa): string {
  if (g === 'FEMININO') return 'Feminino';
  if (g === 'MASCULINO') return 'Masculino';
  if (g === 'OUTRO') return 'Outro';
  return 'Não informado';
}

/** "  saquarema " e "Saquarema" são a mesma cidade; a primeira grafia vista vira o rótulo. */
function chave(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function ehSaquarema(cidade: string | null): boolean {
  return Boolean(cidade) && chave(cidade!) === 'saquarema';
}

/** Soma inscritos, presentes e faltas por rótulo. `ordem` fixa a sequência (faixas); sem ela, do maior para o menor. */
export function agrupar(
  atletas: AtletaParaRelatorio[],
  rotulo: (a: AtletaParaRelatorio) => string,
  ordem?: readonly string[],
): LinhaPrestacao[] {
  const mapa = new Map<string, LinhaPrestacao>();
  for (const a of atletas) {
    const r = rotulo(a);
    const k = chave(r);
    const linha = mapa.get(k) ?? { rotulo: r.trim().replace(/\s+/g, ' '), inscritos: 0, presentes: 0, faltas: 0 };
    linha.inscritos += 1;
    if (a.presenca === 'PRESENTE') linha.presentes += 1;
    if (a.presenca === 'FALTOU') linha.faltas += 1;
    mapa.set(k, linha);
  }
  const linhas = [...mapa.values()];
  if (ordem) {
    return ordem.map((o) => linhas.find((l) => l.rotulo === o) ?? { rotulo: o, inscritos: 0, presentes: 0, faltas: 0 });
  }
  return linhas.sort((a, b) => b.inscritos - a.inscritos || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}

/** Os N bairros com mais atletas; os demais somam numa linha só. "Não informado" fica sempre por último. */
export function topBairros(linhas: LinhaPrestacao[], n = BAIRROS_NO_RELATORIO): LinhaPrestacao[] {
  const sem = linhas.find((l) => l.rotulo === SEM_BAIRRO);
  const com = linhas.filter((l) => l.rotulo !== SEM_BAIRRO);
  const topo = com.slice(0, n);
  const resto = com.slice(n);
  const outros = resto.reduce<LinhaPrestacao>(
    (acc, l) => ({
      ...acc,
      inscritos: acc.inscritos + l.inscritos,
      presentes: acc.presentes + l.presentes,
      faltas: acc.faltas + l.faltas,
    }),
    { rotulo: OUTROS_BAIRROS, inscritos: 0, presentes: 0, faltas: 0 },
  );
  return [...topo, ...(resto.length ? [outros] : []), ...(sem ? [sem] : [])];
}

export function rotuloBairro(a: AtletaParaRelatorio): string {
  return a.bairro?.trim() || SEM_BAIRRO;
}

/** Idade no primeiro dia do evento (não "hoje": o relatório de uma edição antiga não muda com o tempo). */
export function idadeNoEvento(a: AtletaParaRelatorio, inicioEvento: Date): number {
  return calcularIdadeExataEmData(a.nascimento, inicioEvento);
}

export function resumir(
  evento: { slug: string; nome: string; edicao: string; periodo: string; dataInicio: Date },
  atletas: AtletaParaRelatorio[],
  modalidades: number,
  atual: boolean,
): ResumoEdicao {
  const contar = (f: (a: AtletaParaRelatorio) => boolean) => atletas.filter(f).length;
  return {
    slug: evento.slug,
    nome: evento.nome,
    edicao: evento.edicao,
    periodo: evento.periodo,
    atual,
    modalidades,
    inscricoes: new Set(atletas.map((a) => a.inscricaoId)).size,
    inscritos: atletas.length,
    presentes: contar((a) => a.presenca === 'PRESENTE'),
    faltas: contar((a) => a.presenca === 'FALTOU'),
    semRegistro: contar((a) => a.presenca === 'PENDENTE'),
    feminino: contar((a) => a.genero === 'FEMININO'),
    masculino: contar((a) => a.genero === 'MASCULINO'),
    menores: contar((a) => idadeNoEvento(a, evento.dataInicio) < 18),
    moradoresSaquarema: contar((a) => ehSaquarema(a.cidade)),
  };
}
