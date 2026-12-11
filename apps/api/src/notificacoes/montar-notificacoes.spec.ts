import { DadosDasNotificacoes, InscricaoParaNotificar, montarNotificacoes } from './montar-notificacoes';

// 10/01/2027, 09h em Saquarema.
const agora = new Date('2027-01-10T12:00:00Z');

const inscricao = (extra: Partial<InscricaoParaNotificar> = {}): InscricaoParaNotificar => ({
  id: 'i1',
  protocolo: 'FV27-0001',
  status: 'CONFIRMADA',
  createdAt: new Date('2027-01-02T12:00:00Z'),
  prazoEm: null,
  filaConfirmarAte: null,
  souResponsavel: true,
  categoria: {
    id: 'c1',
    nome: 'Feminino Open',
    dataHoraInicio: null,
    modalidade: { id: 'm1', nome: 'Surf', local: 'Praia de Itaúna', horarioResumo: 'A partir das 8h', dataProva: null },
  },
  historico: [],
  ...extra,
});

const dados = (extra: Partial<DadosDasNotificacoes>): DadosDasNotificacoes => ({
  inscricoes: [],
  documentos: [],
  avisos: [],
  lidasAte: null,
  ...extra,
});

const comProva = (data: string, hora?: string): Partial<InscricaoParaNotificar> => ({
  categoria: {
    ...inscricao().categoria,
    dataHoraInicio: hora ? new Date(hora) : null,
    modalidade: { ...inscricao().categoria.modalidade, dataProva: new Date(`${data}T00:00:00.000Z`) },
  },
});

describe('montarNotificacoes', () => {
  it('no dia da prova avisa "Sua prova é hoje", com horário e local, em primeiro lugar', () => {
    const r = montarNotificacoes(
      dados({
        inscricoes: [
          inscricao({
            ...comProva('2027-01-10', '2027-01-10T11:30:00Z'),
            historico: [{ id: 'h1', tipo: 'status', descricao: 'Inscrição confirmada', createdAt: new Date('2027-01-09T15:00:00Z') }],
          }),
        ],
      }),
      agora,
    );
    expect(r.itens[0]).toMatchObject({
      tipo: 'prova',
      titulo: 'Sua prova é hoje',
      detalhe: 'Surf · Feminino Open · às 08:30 · Praia de Itaúna',
      href: '/minha-conta/inscricoes/i1',
      urgente: true,
      lida: false,
    });
    expect(r.itens.map((n) => n.titulo)).toEqual(['Sua prova é hoje', 'Inscrição confirmada']);
    expect(r.naoLidas).toBe(2);
  });

  it('na véspera avisa "Sua prova é amanhã" com o horário da modalidade; lista de espera e cancelada não', () => {
    const r = montarNotificacoes(
      dados({
        inscricoes: [
          inscricao(comProva('2027-01-11')),
          inscricao({ id: 'i2', status: 'LISTA_ESPERA', ...comProva('2027-01-11') }),
          inscricao({ id: 'i3', status: 'CANCELADA', ...comProva('2027-01-10') }),
        ],
      }),
      agora,
    );
    expect(r.itens.filter((n) => n.tipo === 'prova')).toEqual([
      expect.objectContaining({ titulo: 'Sua prova é amanhã', detalhe: 'Surf · Feminino Open · A partir das 8h · Praia de Itaúna', urgente: false }),
    ]);
  });

  it('documentos pendentes viram uma notificação por inscrição e voltam como nova perto do prazo', () => {
    const folgado = montarNotificacoes(
      dados({ inscricoes: [inscricao({ status: 'PENDENTE_DOCUMENTOS', prazoEm: new Date('2027-01-15T12:00:00Z') })], lidasAte: new Date('2027-01-09T00:00:00Z') }),
      agora,
    );
    expect(folgado.itens).toEqual([
      expect.objectContaining({
        tipo: 'documentos',
        titulo: 'Faltam documentos na inscrição',
        detalhe: 'Surf · Feminino Open. Envie até 15/01 às 09:00.',
        href: '/minha-conta/inscricoes/i1#titulo-equipe',
        acao: 'Enviar documentos',
        lida: true,
      }),
    ]);

    const vencendo = montarNotificacoes(
      dados({ inscricoes: [inscricao({ status: 'PENDENTE_DOCUMENTOS', prazoEm: new Date('2027-01-11T12:00:00Z') })], lidasAte: new Date('2027-01-09T00:00:00Z') }),
      agora,
    );
    expect(vencendo.itens[0]).toMatchObject({ titulo: 'O prazo dos documentos está acabando', urgente: true, lida: false });
  });

  it('vaga aberta na fila só para o responsável, com o prazo para confirmar', () => {
    const fila = {
      status: 'LISTA_ESPERA',
      filaConfirmarAte: new Date('2027-01-11T12:00:00Z'),
      historico: [{ id: 'h9', tipo: 'vaga', descricao: 'Vaga liberada: confirme em até 48 horas', createdAt: new Date('2027-01-09T12:00:00Z') }],
    };
    const r = montarNotificacoes(dados({ inscricoes: [inscricao(fila), inscricao({ id: 'i2', souResponsavel: false, ...fila })] }), agora);
    expect(r.itens).toEqual([
      expect.objectContaining({ chave: 'vaga:i1:2027-01-11T12:00:00.000Z', titulo: 'Abriu uma vaga para você', detalhe: 'Surf · Feminino Open. Confirme até 11/01 às 09:00.', acao: 'Confirmar vaga' }),
    ]);
  });

  it('documento avaliado, aviso da Secretaria e o que fica de fora', () => {
    const r = montarNotificacoes(
      dados({
        inscricoes: [
          inscricao({
            historico: [
              { id: 'h1', tipo: 'criada', descricao: 'Inscrição enviada', createdAt: new Date('2027-01-02T12:00:00Z') },
              { id: 'h2', tipo: 'cancelada', descricao: 'Inscrição cancelada: Mudança de data', createdAt: new Date('2026-10-01T12:00:00Z') },
            ],
          }),
        ],
        documentos: [
          { id: 'd1', tipo: 'Atestado médico', dependente: 'Theo Costa', status: 'RECUSADO', motivoRecusa: 'Arquivo ilegível', avaliadoEm: new Date('2027-01-08T12:00:00Z'), escopo: 'PERFIL' },
          { id: 'd2', tipo: 'RG', dependente: null, status: 'APROVADO', motivoRecusa: null, avaliadoEm: new Date('2027-01-07T12:00:00Z'), escopo: 'i1' },
          { id: 'd3', tipo: 'CNH', dependente: null, status: 'EM_ANALISE', motivoRecusa: null, avaliadoEm: null, escopo: 'PERFIL' },
        ],
        avisos: [
          { id: 'a1', assunto: 'Mudança de horário', mensagem: 'A bateria começa às 7h.', createdAt: new Date('2027-01-09T18:00:00Z'), modalidadeId: 'm1', categoriaId: null, incluiuListaEspera: false },
          { id: 'a2', assunto: 'Outra categoria', mensagem: 'x', createdAt: new Date('2027-01-09T18:00:00Z'), modalidadeId: 'm1', categoriaId: 'c9', incluiuListaEspera: false },
          { id: 'a3', assunto: 'Antes de se inscrever', mensagem: 'x', createdAt: new Date('2027-01-01T18:00:00Z'), modalidadeId: 'm1', categoriaId: null, incluiuListaEspera: false },
        ],
        lidasAte: new Date('2027-01-08T00:00:00Z'),
      }),
      agora,
    );
    expect(r.itens.map((n) => [n.titulo, n.detalhe, n.href, n.lida])).toEqual([
      ['Aviso: Mudança de horário', 'A bateria começa às 7h.', '/minha-conta/inscricoes/i1', false],
      ['Documento recusado', 'Atestado médico de Theo. Motivo: Arquivo ilegível', '/minha-conta/documentos', false],
      ['Documento aprovado', 'RG', '/minha-conta/inscricoes/i1#titulo-equipe', true],
    ]);
    expect(r.naoLidas).toBe(2);
  });
});
