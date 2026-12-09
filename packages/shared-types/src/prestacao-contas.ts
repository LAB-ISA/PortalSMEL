/** Relatório de prestação de contas de um evento: quem participou, de onde veio e se compareceu. */

/** Uma linha de quebra (por modalidade, faixa etária, gênero, bairro ou cidade). Contagens de atletas. */
export interface LinhaPrestacao {
  rotulo: string;
  /** Atletas em inscrições confirmadas. */
  inscritos: number;
  /** Desses, quantos tiveram presença marcada no check-in. */
  presentes: number;
  faltas: number;
}

/** Números gerais de uma edição (a atual e as outras do mesmo evento, para comparar). */
export interface ResumoEdicao {
  slug: string;
  nome: string;
  edicao: string;
  periodo: string;
  atual: boolean;
  modalidades: number;
  /** Inscrições confirmadas. */
  inscricoes: number;
  /** Atletas nessas inscrições (dupla conta 2). */
  inscritos: number;
  presentes: number;
  faltas: number;
  /** Check-in não marcado (nem presente nem falta). */
  semRegistro: number;
  feminino: number;
  masculino: number;
  menores: number;
  moradoresSaquarema: number;
}

export interface PrestacaoContasEvento {
  /** ISO */
  geradoEm: string;
  resumo: ResumoEdicao;
  porModalidade: LinhaPrestacao[];
  porFaixaEtaria: LinhaPrestacao[];
  porGenero: LinhaPrestacao[];
  /** Os bairros com mais atletas; o resto soma em "Outros bairros". */
  porBairro: LinhaPrestacao[];
  porCidade: LinhaPrestacao[];
  /** Quantos atletas têm bairro no cadastro (o campo é novo e opcional). */
  comBairro: number;
  /** Edições do mesmo evento (mesmo nome), da mais antiga para a mais nova. */
  edicoes: ResumoEdicao[];
}
