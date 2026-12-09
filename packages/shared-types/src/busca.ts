/** Busca do site: um campo só, procurando em eventos, modalidades, projetos e notícias publicados. */

export type TipoResultadoBusca = 'evento' | 'modalidade' | 'projeto' | 'noticia';

export interface ResultadoBusca {
  tipo: TipoResultadoBusca;
  titulo: string;
  /** Uma linha de contexto (resumo, evento da modalidade, data da notícia). */
  resumo: string;
  /** Caminho da página no site, ex.: /eventos/festival-de-verao/surf */
  caminho: string;
}

export interface RespostaBusca {
  termo: string;
  total: number;
  eventos: ResultadoBusca[];
  modalidades: ResultadoBusca[];
  projetos: ResultadoBusca[];
  noticias: ResultadoBusca[];
}

/** Menor termo aceito (uma letra traria quase tudo). */
export const BUSCA_MINIMO = 2;
/** Maior termo aceito. */
export const BUSCA_MAXIMO = 80;
