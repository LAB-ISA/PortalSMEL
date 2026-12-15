/** Galeria de fotos do evento (página do evento, das fotos e dos resultados). */

/** No máximo tantas fotos por evento: a cobertura completa fica no álbum externo (`albumUrl`). */
export const LIMITE_FOTOS_EVENTO = 200;
export const LIMITE_LEGENDA_FOTO = 160;

export interface FotoGaleria {
  id: string;
  /** Foto grande (até 1920 px). */
  url: string;
  /** Miniatura da grade (640 px). */
  miniatura: string;
  legenda: string | null;
  /** Texto alternativo: a legenda ou "Foto de <modalidade>" / "Foto do <evento>". */
  alt: string;
  modalidadeSlug: string | null;
  modalidadeNome: string | null;
}

export interface FotoGaleriaAdmin extends FotoGaleria {
  modalidadeId: string | null;
  criadaEm: string;
}

export interface GaleriaEvento {
  albumUrl: string | null;
  fotos: FotoGaleria[];
}

export interface GaleriaEventoAdmin {
  albumUrl: string | null;
  fotos: FotoGaleriaAdmin[];
}
