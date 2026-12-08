import type { IconeConteudo, Projeto, Turma } from '@festival-de-verao/shared-types';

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

// Matrículas só entram na etapa 4: até lá, ninguém ocupa vaga nem espera.
export function mapTurma(t: TurmaRow): Turma {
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
    inscritos: 0,
    listaEspera: 0,
    matriculasAbertas: t.matriculasAbertas,
  };
}

export function mapProjeto(
  p: ProjetoRow,
  urlImagem: (nome: string | null) => string | null,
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
    turmas: [...p.turmas].sort((a, b) => a.ordem - b.ordem).map(mapTurma),
  };
}
