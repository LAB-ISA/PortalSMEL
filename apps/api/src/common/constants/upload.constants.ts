const PADRAO_MAX_UPLOAD_BYTES = 1_048_576;
const configurado = Number(process.env.MAX_UPLOAD_SIZE_BYTES);

/** Tamanho máximo de cada arquivo enviado (MAX_UPLOAD_SIZE_BYTES; 1 MB se não configurado). */
export const MAX_UPLOAD_BYTES =
  Number.isFinite(configurado) && configurado > 0 ? configurado : PADRAO_MAX_UPLOAD_BYTES;
