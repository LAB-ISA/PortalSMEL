import {
  DocumentoStatus,
  DocumentoTipo,
  InscricaoStatus,
} from '@festival-de-verao/database';

export const ALVO_REPRESENTANTE = 'REPRESENTANTE';

export interface DocumentoRequisito {
  alvoChave: string;
  tipo: DocumentoTipo;
}

export interface MatrizDocumentosInput {
  representanteNaEquipe: boolean;
  exigeDeclaracaoCategoria: boolean;
  integrantes: Array<{
    id: string;
    isMenorIdade: boolean;
  }>;
}

export interface DocumentoAtualResumo {
  alvoChave: string;
  tipo: DocumentoTipo;
  status: DocumentoStatus;
}

/**
 * Gera a lista exata de pares (alvoChave, tipo) obrigatórios para uma inscrição.
 * Fonte única da verdade reutilizada por Inscrições, Documentos e Fila de Espera.
 */
export function listarDocumentosObrigatoriosInscricao(
  input: MatrizDocumentosInput,
): DocumentoRequisito[] {
  const requisitos: DocumentoRequisito[] = [];

  if (!input.representanteNaEquipe) {
    requisitos.push(
      { alvoChave: ALVO_REPRESENTANTE, tipo: DocumentoTipo.IDENTIDADE },
      {
        alvoChave: ALVO_REPRESENTANTE,
        tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
      },
    );
  }

  for (const integrante of input.integrantes) {
    requisitos.push(
      { alvoChave: integrante.id, tipo: DocumentoTipo.IDENTIDADE },
      { alvoChave: integrante.id, tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA },
    );

    if (integrante.isMenorIdade) {
      requisitos.push(
        { alvoChave: integrante.id, tipo: DocumentoTipo.TERMO_MENOR },
        { alvoChave: integrante.id, tipo: DocumentoTipo.DOC_RESPONSAVEL },
      );
    }

    if (input.exigeDeclaracaoCategoria) {
      requisitos.push({
        alvoChave: integrante.id,
        tipo: DocumentoTipo.DECLARACAO_CATEGORIA,
      });
    }
  }

  return requisitos;
}

/**
 * Determina o próximo status de uma inscrição que ocupa vaga (não-LISTA_DE_ESPERA)
 * com base apenas nos documentos obrigatórios definidos pela matriz.
 */
export function calcularProximoStatusInscricaoOcupandoVaga(
  requisitos: DocumentoRequisito[],
  documentosAtuais: DocumentoAtualResumo[],
): InscricaoStatus {
  const mapaStatus = new Map<string, DocumentoStatus>();

  for (const doc of documentosAtuais) {
    mapaStatus.set(`${doc.alvoChave}::${doc.tipo}`, doc.status);
  }

  let faltandoAlgum = false;
  let algumRecusado = false;
  let algumPendente = false;

  for (const req of requisitos) {
    const status = mapaStatus.get(`${req.alvoChave}::${req.tipo}`);

    if (!status) {
      faltandoAlgum = true;
    } else if (status === DocumentoStatus.RECUSADO) {
      algumRecusado = true;
    } else if (status === DocumentoStatus.PENDENTE) {
      algumPendente = true;
    }
  }

  if (algumRecusado) {
    return InscricaoStatus.PENDENTE_CORRECAO;
  }

  if (faltandoAlgum) {
    return InscricaoStatus.PENDENTE_DOCUMENTOS;
  }

  if (!algumPendente) {
    return InscricaoStatus.CONFIRMADA;
  }

  return InscricaoStatus.PENDENTE_ANALISE;
}
