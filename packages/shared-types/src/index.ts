// Tipos compartilhados entre apps/backend e apps/frontend (contrato da API).
// O front ainda usa a proposta de contrato em apps/frontend/src/lib/tipos.ts; ao integrar com a API,
// mova para cá os tipos que os dois lados precisam enxergar iguais.

export interface ApiErrorBody {
  statusCode: number;
  message: string | string[];
  error?: string;
}
