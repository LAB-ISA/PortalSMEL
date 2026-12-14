/** Uma participação no histórico do atleta (Minha conta › Meu histórico; `GET /users/me/historico`). */
export interface ParticipacaoHistorico {
  inscricaoId: string;
  pessoa: { tipo: 'eu' | 'dependente'; id: string; nome: string };
  evento: { slug: string; nome: string; ano: number };
  modalidade: string;
  categoria: string;
  nomeEquipe: string | null;
  presenca: 'PENDENTE' | 'PRESENTE' | 'FALTOU';
  /** Só de resultado publicado e ligado a esta inscrição. */
  colocacao: number | null;
  /** Teve presença no check-in: o certificado está disponível. */
  certificado: boolean;
  /** AAAA-MM-DD (início do evento). */
  dataProva: string;
}
