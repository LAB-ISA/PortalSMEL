import { AdminRole } from '@prisma/client';
import { AdminMatriculasController } from './admin-matriculas.controller';

describe('AdminMatriculasController (histórico)', () => {
  const admin = { id: 'a-1', nome: 'Ana', email: 'a@x', role: AdminRole.ADMIN };
  const matriculas = { cancelarPelaOrganizacao: jest.fn() };
  const turmas = { criar: jest.fn(), editar: jest.fn() };
  const historico = { registrar: jest.fn() };
  const controller = new AdminMatriculasController(matriculas as never, turmas as never, historico as never);

  beforeEach(() => jest.clearAllMocks());

  it('cancelar registra quem cancelou, o protocolo e o motivo', async () => {
    matriculas.cancelarPelaOrganizacao.mockResolvedValue({ protocolo: 'MT27-AAAAAA', promovidas: 1 });
    await controller.cancelar(admin, 'surf', 'mat-1', { motivo: ' Mudou de cidade ' });
    expect(historico.registrar).toHaveBeenCalledWith(admin, {
      tipo: 'matricula_cancelada',
      alvo: 'matricula',
      alvoId: 'mat-1',
      descricao: 'Cancelou a matrícula MT27-AAAAAA: Mudou de cidade (1 da fila ganharam a vaga)',
    });
  });

  it('editar turma: vagas e documentos têm linha própria; outra mudança vira "turma editada"', async () => {
    turmas.editar.mockResolvedValueOnce({
      id: 't-1',
      nome: 'Sub-12',
      promovidas: 0,
      vagas: { antes: 20, depois: 25 },
      documentos: ['RG'],
    });
    await expect(controller.editarTurma(admin, 'surf', 't-1', { vagas: 25 })).resolves.toEqual({ id: 't-1', promovidas: 0 });
    expect(historico.registrar.mock.calls.map((c) => c[1].tipo)).toEqual(['vagas_alteradas', 'documentos_alterados']);

    historico.registrar.mockClear();
    turmas.editar.mockResolvedValueOnce({ id: 't-1', nome: 'Sub-12', promovidas: 0 });
    await controller.editarTurma(admin, 'surf', 't-1', { local: 'Praia' });
    expect(historico.registrar).toHaveBeenCalledWith(admin, expect.objectContaining({ tipo: 'turma_editada' }));
  });
});
