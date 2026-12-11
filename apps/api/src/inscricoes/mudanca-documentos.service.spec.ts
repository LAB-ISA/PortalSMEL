import { MudancaDocumentosService } from './mudanca-documentos.service';

const AGORA = new Date('2027-01-10T12:00:00Z');
const SETE_DIAS = new Date('2027-01-17T12:00:00Z');

const RG = { id: 't-rg', slug: 'identidade', nome: 'RG', reaproveitavel: true, ativo: true };
const ATESTADO = { id: 't-at', slug: 'atestado-medico', nome: 'Atestado médico', reaproveitavel: true, ativo: true };

function inscricao(over: Record<string, unknown> = {}) {
  return {
    id: 'i1',
    protocolo: 'FV-1',
    status: 'PENDENTE_DOCUMENTOS',
    prazoEm: new Date('2027-01-11T12:00:00Z'),
    filaConfirmarAte: null,
    user: { email: 'resp@email.com', nomeCompleto: 'Rafa Lima' },
    integrantes: [{ userId: 'u1', dependenteId: null, cpf: '1', nome: 'Rafa Lima' }],
    categoria: {
      id: 'c1',
      nome: 'Open',
      modalidade: { nome: 'Surf', documentos: [{ tipo: RG }, { tipo: ATESTADO }] },
    },
    ...over,
  };
}

describe('MudancaDocumentosService', () => {
  let tx: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;
  let service: MudancaDocumentosService;

  beforeEach(() => {
    tx = {
      categoria: { findMany: jest.fn().mockResolvedValue([{ id: 'c2' }, { id: 'c1' }]) },
      inscricao: { findMany: jest.fn().mockResolvedValue([{ id: 'i1' }]), update: jest.fn() },
    };
    estado = {
      travarCategoria: jest.fn(),
      recalcular: jest.fn().mockResolvedValue({ anterior: 'CONFIRMADA', novo: 'PENDENTE_DOCUMENTOS' }),
      carregar: jest.fn().mockResolvedValue(inscricao()),
      // Já tem o RG aprovado; o atestado é novo.
      documentosPorDono: jest.fn().mockResolvedValue(
        new Map([['U:u1', [{ id: 'd1', tipoId: 't-rg', escopo: 'PERFIL', status: 'APROVADO', motivoRecusa: null }]]]),
      ),
      registrar: jest.fn(),
    };
    mail = { avisar: jest.fn() };
    service = new MudancaDocumentosService(estado as never, mail as never);
  });

  it('trava as categorias da modalidade em ordem e recalcula as inscrições que ocupam vaga', async () => {
    await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    expect(estado.travarCategoria.mock.calls.map((c) => c[1])).toEqual(['c1', 'c2']);
    expect(tx.inscricao.findMany).toHaveBeenCalledWith({
      where: {
        categoria: { modalidadeId: 'mod-1' },
        status: { in: ['AGUARDANDO_EQUIPE', 'AGUARDANDO_AUTORIZACAO', 'PENDENTE_DOCUMENTOS', 'EM_ANALISE', 'CONFIRMADA'] },
      },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    expect(estado.recalcular).toHaveBeenCalledWith(tx, 'i1', AGORA);
  });

  it('quem não tem o documento novo é afetado: vai para a linha do tempo e o prazo é de pelo menos 7 dias', async () => {
    const r = await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    expect(r).toEqual([
      {
        inscricaoId: 'i1',
        protocolo: 'FV-1',
        anterior: 'CONFIRMADA',
        novo: 'PENDENTE_DOCUMENTOS',
        para: 'resp@email.com',
        nome: 'Rafa Lima',
        prova: 'Surf · Open',
        faltando: ['Atestado médico'],
      },
    ]);
    expect(estado.registrar).toHaveBeenCalledWith(tx, 'i1', 'documento', 'A modalidade passou a pedir: Atestado médico');
    // O prazo antigo vencia amanhã: ganha 7 dias a partir de agora.
    expect(tx.inscricao.update).toHaveBeenCalledWith({
      where: { id: 'i1' },
      data: { prazoEm: SETE_DIAS, avisoPrazoEnviadoEm: null },
    });
  });

  it('prazo que já passa de 7 dias não encolhe', async () => {
    estado.carregar.mockResolvedValue(inscricao({ prazoEm: new Date('2027-01-20T12:00:00Z') }));
    await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    expect(tx.inscricao.update).not.toHaveBeenCalled();
  });

  it('esperando confirmar a vaga da fila: o prazo não muda (só começa depois de confirmar)', async () => {
    estado.carregar.mockResolvedValue(inscricao({ filaConfirmarAte: new Date('2027-01-11T12:00:00Z'), prazoEm: null }));
    const r = await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    expect(r).toHaveLength(1);
    expect(tx.inscricao.update).not.toHaveBeenCalled();
  });

  it('quem já tem o documento novo aprovado (do perfil) não é afetado', async () => {
    estado.documentosPorDono.mockResolvedValue(
      new Map([
        [
          'U:u1',
          [
            { id: 'd1', tipoId: 't-rg', escopo: 'PERFIL', status: 'APROVADO', motivoRecusa: null },
            { id: 'd2', tipoId: 't-at', escopo: 'PERFIL', status: 'APROVADO', motivoRecusa: null },
          ],
        ],
      ]),
    );
    const r = await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    expect(r).toEqual([]);
    expect(estado.registrar).not.toHaveBeenCalled();
  });

  it('sem documento novo (só tirou um), recalcula e ninguém é afetado', async () => {
    const r = await service.recalcularModalidade(tx as never, 'mod-1', [], AGORA);
    expect(estado.recalcular).toHaveBeenCalledTimes(1);
    expect(estado.carregar).not.toHaveBeenCalled();
    expect(r).toEqual([]);
  });

  it('avisa cada responsável por e-mail com o documento novo e o prazo', async () => {
    const [afetada] = await service.recalcularModalidade(tx as never, 'mod-1', ['t-at'], AGORA);
    await service.avisar([afetada]);
    expect(mail.avisar).toHaveBeenCalledWith({
      para: 'resp@email.com',
      nome: 'Rafa Lima',
      assunto: 'Um documento novo foi pedido na sua inscrição',
      paragrafos: [
        'A organização de Surf · Open passou a pedir: Atestado médico.',
        'Envie pela página da inscrição FV-1 em até 7 dias. Sem o documento, a inscrição é cancelada e a vaga vai para a lista de espera.',
      ],
      caminho: '/minha-conta/inscricoes/i1',
      rotuloLink: 'Enviar o documento',
    });
  });
});
