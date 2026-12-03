import {
  DocumentoStatus,
  DocumentoTipo,
  InscricaoStatus,
} from '@festival-de-verao/database';
import {
  ALVO_REPRESENTANTE,
  calcularProximoStatusInscricaoOcupandoVaga,
  listarDocumentosObrigatoriosInscricao,
} from './documentos-obrigatorios.util';

describe('documentos-obrigatorios.util', () => {
  describe('listarDocumentosObrigatoriosInscricao', () => {
    it('não deve duplicar documentos do representante quando representanteNaEquipe=true', () => {
      const reqs = listarDocumentosObrigatoriosInscricao({
        representanteNaEquipe: true,
        exigeDeclaracaoCategoria: false,
        integrantes: [{ id: 'int-1', isMenorIdade: false }],
      });

      expect(reqs).toEqual([
        { alvoChave: 'int-1', tipo: DocumentoTipo.IDENTIDADE },
        { alvoChave: 'int-1', tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA },
      ]);
    });

    it('deve incluir documentos do representante externo, documentos de menor e declaração de categoria quando aplicáveis', () => {
      const reqs = listarDocumentosObrigatoriosInscricao({
        representanteNaEquipe: false,
        exigeDeclaracaoCategoria: true,
        integrantes: [
          { id: 'int-adulto', isMenorIdade: false },
          { id: 'int-menor', isMenorIdade: true },
        ],
      });

      expect(reqs).toEqual([
        { alvoChave: ALVO_REPRESENTANTE, tipo: DocumentoTipo.IDENTIDADE },
        {
          alvoChave: ALVO_REPRESENTANTE,
          tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
        },
        { alvoChave: 'int-adulto', tipo: DocumentoTipo.IDENTIDADE },
        { alvoChave: 'int-adulto', tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA },
        { alvoChave: 'int-adulto', tipo: DocumentoTipo.DECLARACAO_CATEGORIA },
        { alvoChave: 'int-menor', tipo: DocumentoTipo.IDENTIDADE },
        { alvoChave: 'int-menor', tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA },
        { alvoChave: 'int-menor', tipo: DocumentoTipo.TERMO_MENOR },
        { alvoChave: 'int-menor', tipo: DocumentoTipo.DOC_RESPONSAVEL },
        { alvoChave: 'int-menor', tipo: DocumentoTipo.DECLARACAO_CATEGORIA },
      ]);
    });
  });

  describe('calcularProximoStatusInscricaoOcupandoVaga', () => {
    const requisitos = listarDocumentosObrigatoriosInscricao({
      representanteNaEquipe: true,
      exigeDeclaracaoCategoria: false,
      integrantes: [{ id: 'int-1', isMenorIdade: false }],
    });

    it('deve retornar PENDENTE_DOCUMENTOS quando faltar qualquer documento obrigatório', () => {
      const status = calcularProximoStatusInscricaoOcupandoVaga(requisitos, [
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.IDENTIDADE,
          status: DocumentoStatus.APROVADO,
        },
      ]);

      expect(status).toBe(InscricaoStatus.PENDENTE_DOCUMENTOS);
    });

    it('deve retornar PENDENTE_CORRECAO com prioridade quando algum documento obrigatório estiver RECUSADO, mesmo faltando outro', () => {
      const status = calcularProximoStatusInscricaoOcupandoVaga(requisitos, [
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.IDENTIDADE,
          status: DocumentoStatus.RECUSADO,
        },
      ]);

      expect(status).toBe(InscricaoStatus.PENDENTE_CORRECAO);
    });

    it('deve retornar PENDENTE_ANALISE quando todos os obrigatórios estiverem enviados e houver PENDENTE', () => {
      const status = calcularProximoStatusInscricaoOcupandoVaga(requisitos, [
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.IDENTIDADE,
          status: DocumentoStatus.APROVADO,
        },
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
          status: DocumentoStatus.PENDENTE,
        },
      ]);

      expect(status).toBe(InscricaoStatus.PENDENTE_ANALISE);
    });

    it('deve retornar CONFIRMADA quando todos os obrigatórios estiverem APROVADO, ignorando extras opcionais', () => {
      const status = calcularProximoStatusInscricaoOcupandoVaga(requisitos, [
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.IDENTIDADE,
          status: DocumentoStatus.APROVADO,
        },
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.COMPROVANTE_RESIDENCIA,
          status: DocumentoStatus.APROVADO,
        },
        {
          alvoChave: 'int-1',
          tipo: DocumentoTipo.DECLARACAO_CATEGORIA,
          status: DocumentoStatus.RECUSADO,
        },
      ]);

      expect(status).toBe(InscricaoStatus.CONFIRMADA);
    });
  });
});
