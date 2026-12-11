import type { DocumentoDaTurma, IconeConteudo, Projeto, Turma } from '@festival-de-verao/shared-types';

export interface TurmaRow {
  id: string;
  nome: string;
  diasSemana: unknown;
  horario: string;
  local: string;
  faixaEtaria: string;
  idadeMinima: number | null;
  idadeMaxima: number | null;
  vagas: number;
  matriculasAbertas: boolean;
  ordem: number;
  documentos?: { tipo: { slug: string; nome: string; reaproveitavel: boolean; ativo: boolean } }[];
}

/** Matrículas que ocupam vaga e as que estão na fila, por turma. */
export interface ContagemTurma {
  inscritos: number;
  listaEspera: number;
}

export interface ProjetoRow {
  id: string;
  slug: string;
  nome: string;
  resumo: string;
  descricao: string;
  publico: string;
  responsavel: string;
  contatoWhatsapp: string;
  icone: string;
  imagem: string | null;
  ativo: boolean;
  turmas: TurmaRow[];
}

function dias(valor: unknown): string[] {
  return Array.isArray(valor)
    ? valor.filter((d): d is string => typeof d === 'string')
    : [];
}

export function mapTurma(t: TurmaRow, contagem?: ContagemTurma): Turma {
  const documentos: DocumentoDaTurma[] = (t.documentos ?? [])
    .filter((d) => d.tipo.ativo)
    .map((d) => ({ slug: d.tipo.slug, nome: d.tipo.nome, reaproveitavel: d.tipo.reaproveitavel }));
  return {
    id: t.id,
    nome: t.nome,
    diasSemana: dias(t.diasSemana),
    horario: t.horario,
    local: t.local,
    faixaEtaria: t.faixaEtaria,
    idadeMinima: t.idadeMinima,
    idadeMaxima: t.idadeMaxima,
    vagas: t.vagas,
    inscritos: contagem?.inscritos ?? 0,
    listaEspera: contagem?.listaEspera ?? 0,
    matriculasAbertas: t.matriculasAbertas,
    documentos,
  };
}

export function mapProjeto(
  p: ProjetoRow,
  urlImagem: (nome: string | null) => string | null,
  contagens: Map<string, ContagemTurma> = new Map(),
): Projeto {
  return {
    id: p.id,
    slug: p.slug,
    nome: p.nome,
    resumo: p.resumo,
    descricao: p.descricao,
    publico: p.publico,
    responsavel: p.responsavel,
    contatoWhatsapp: p.contatoWhatsapp,
    icone: p.icone as IconeConteudo,
    ativo: p.ativo,
    imagem: urlImagem(p.imagem),
    turmas: [...p.turmas].sort((a, b) => a.ordem - b.ordem).map((t) => mapTurma(t, contagens.get(t.id))),
  };
}
