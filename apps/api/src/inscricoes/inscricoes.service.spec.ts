import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { hashToken, InscricoesService } from './inscricoes.service';

const AGORA = new Date();
const ANO = AGORA.getUTCFullYear();
const nasc = (anos: number) => new Date(Date.UTC(ANO - anos, 0, 15));
const DIA = 24 * 60 * 60 * 1000;

const RESPONSAVEL = {
  id: 'user-resp',
  nomeCompleto: 'Marina Costa',
  cpf: '52998224725',
  dataNascimento: nasc(30),
};

function categoria(over: Record<string, unknown> = {}) {
  return {
    id: 'cat-1',
    nome: 'Dupla mista',
    atletasMin: 2,
    atletasMax: 2,
    limiteVagas: 10,
    idadeMinima: null,
    idadeMaxima: null,
    dataHoraInicio: null,
    inscricoesAbertas: true,
    inscricoesInicio: null,
    inscricoesFim: null,
    modalidade: {
      nome: 'Vôlei de praia',
      slug: 'volei',
      ativa: true,
      dataProva: new Date(Date.UTC(ANO, 11, 20)),
      dataResumo: '20 de dezembro',
      local: 'Itaúna',
      evento: { slug: 'festival', publicado: true, dataInicio: new Date(Date.UTC(ANO, 11, 1)) },
      documentos: [
        { tipo: { id: 't-rg', slug: 'identidade', nome: 'Identidade', reaproveitavel: true, ativo: true } },
        { tipo: { id: 't-termo', slug: 'termo', nome: 'Termo', reaproveitavel: false, ativo: true } },
      ],
    },
    ...over,
  };
}

function inscricao(over: Record<string, unknown> = {}) {
  return {
    id: 'insc-1',
    protocolo: 'FV27-ABC123',
    userId: RESPONSAVEL.id,
    categoriaId: 'cat-1',
    status: 'PENDENTE_DOCUMENTOS',
    filaConfirmarAte: null,
    prazoEm: new Date(AGORA.getTime() + 3 * DIA),
    conviteToken: 'tok',
    categoria: categoria(),
    user: { id: RESPONSAVEL.id, nomeCompleto: RESPONSAVEL.nomeCompleto, email: 'marina@email.com' },
    integrantes: [
      { id: 'i-resp', ordem: 1, ehResponsavel: true, userId: RESPONSAVEL.id, dependenteId: null, cpf: RESPONSAVEL.cpf, nomeCompleto: 'Marina Costa', situacao: 'CONFIRMADO' },
      { id: 'i-adulto', ordem: 2, ehResponsavel: false, userId: 'user-outro', dependenteId: null, cpf: '39053344705', nomeCompleto: 'Rafael Lima', situacao: 'CONFIRMADO' },
    ],
    historico: [],
    ...over,
  };
}

describe('InscricoesService', () => {
  let service: InscricoesService;
  let prisma: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let fila: Record<string, jest.Mock>;
  let documentos: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;

  beforeEach(() => {
    prisma = {
      $queryRaw: jest.fn(),
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      user: { findUnique: jest.fn().mockResolvedValue(RESPONSAVEL) },
      categoria: {
        findUnique: jest.fn().mockResolvedValue({ id: 'cat-1' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(categoria()),
      },
      dependente: { findFirst: jest.fn().mockResolvedValue(null) },
      integranteInscricao: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        delete: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      inscricao: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 'insc-1' }),
        findFirst: jest.fn().mockResolvedValue({ id: 'insc-1', userId: RESPONSAVEL.id }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue({ id: 'insc-1' }),
        findUniqueOrThrow: jest.fn().mockImplementation(() =>
          Promise.resolve({ id: 'insc-1', protocolo: 'FV27-ABC123', status: prisma.inscricao.create.mock.calls[0]?.[0].data.status ?? 'AGUARDANDO_EQUIPE', categoriaId: 'cat-1', createdAt: AGORA }),
        ),
        update: jest.fn(),
      },
    };
    estado = {
      travarCategoria: jest.fn(),
      travarInscricao: jest.fn(),
      carregar: jest.fn().mockResolvedValue(inscricao()),
      registrar: jest.fn(),
      recalcular: jest.fn().mockResolvedValue({ anterior: 'AGUARDANDO_EQUIPE', novo: 'AGUARDANDO_EQUIPE' }),
      posicaoNaFila: jest.fn().mockResolvedValue(3),
      documentosPorDono: jest.fn().mockResolvedValue(new Map()),
      detalhe: jest.fn().mockResolvedValue({}),
      resumo: jest.fn(),
      filtroParticipante: jest.fn((id: string) => ({ OR: [{ userId: id }] })),
    };
    fila = { preencherVagas: jest.fn().mockResolvedValue([]), avisarPromovidos: jest.fn() };
    documentos = { gravar: jest.fn() };
    mail = { avisar: jest.fn() };
    service = new InscricoesService(prisma as never, estado as never, fila as never, documentos as never, mail as never);
  });

  const dto = (over: Record<string, unknown> = {}) =>
    ({
      categoriaId: 'cat-1',
      responsavelCompete: true,
      aceiteRegulamento: true,
      aceiteTermo: true,
      aceiteImagem: false,
      integrantes: [],
      ...over,
    }) as never;

  describe('criar', () => {
    it('recusa responsável menor de 18', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...RESPONSAVEL, dataNascimento: nasc(17) });
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('dupla: grava o responsável, gera o link de convite e começa os 7 dias', async () => {
      const r = await service.criar(RESPONSAVEL.id, dto({ camiseta: 'M' }));
      const dados = prisma.inscricao.create.mock.calls[0][0].data;
      expect(dados.status).toBe('AGUARDANDO_EQUIPE');
      expect(dados.prazoEm.getTime() - Date.now()).toBeGreaterThan(7 * DIA - 60_000);
      expect(dados.conviteToken).toEqual(expect.any(String));
      expect(dados.integrantes.create).toEqual([
        expect.objectContaining({ ordem: 1, ehResponsavel: true, userId: RESPONSAVEL.id, cpf: RESPONSAVEL.cpf, camiseta: 'M', situacao: 'CONFIRMADO' }),
      ]);
      expect(r.conviteToken).toBe(dados.conviteToken);
      expect(estado.registrar).toHaveBeenCalledWith(prisma, 'insc-1', 'criada', 'Inscrição enviada');
      expect(estado.recalcular).toHaveBeenCalled();
    });

    it('individual não tem link de convite', async () => {
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(categoria({ atletasMin: 1, atletasMax: 1 }));
      const r = await service.criar(RESPONSAVEL.id, dto());
      expect(prisma.inscricao.create.mock.calls[0][0].data.conviteToken).toBeNull();
      expect(r.conviteToken).toBeUndefined();
    });

    it('recusa individual sem atleta, acima do máximo e equipe sem nome', async () => {
      prisma.categoria.findUniqueOrThrow.mockResolvedValueOnce(categoria({ atletasMin: 1, atletasMax: 1 }));
      await expect(service.criar(RESPONSAVEL.id, dto({ responsavelCompete: false }))).rejects.toThrow(/pelo menos um atleta/);
      prisma.dependente.findFirst.mockResolvedValue({ id: 'dep-1', nomeCompleto: 'Theo', cpf: '11144477735', dataNascimento: nasc(10) });
      const tres = dto({ integrantes: [{ tipo: 'dependente', dependenteId: 'dep-1' }, { tipo: 'dependente', dependenteId: 'dep-1' }] });
      await expect(service.criar(RESPONSAVEL.id, tres)).rejects.toThrow(/no máximo 2/);
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(categoria({ atletasMin: 4, atletasMax: 6 }));
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toThrow(/nome para a equipe/);
    });

    it('técnico/responsável sem competir pode abrir dupla ou equipe adulta para chamar todos pelo link', async () => {
      prisma.categoria.findUniqueOrThrow.mockResolvedValueOnce(categoria({ atletasMin: 4, atletasMax: 6 }));
      prisma.inscricao.findFirst.mockResolvedValueOnce(null);

      const r = await service.criar(
        RESPONSAVEL.id,
        dto({ responsavelCompete: false, nomeEquipe: 'Vila Adulto', integrantes: [] }),
      );

      const dados = prisma.inscricao.create.mock.calls[0][0].data;
      expect(dados.representanteNaEquipe).toBe(false);
      expect(dados.nomeEquipe).toBe('Vila Adulto');
      expect(dados.status).toBe('AGUARDANDO_EQUIPE');
      expect(dados.conviteToken).toEqual(expect.any(String));
      expect(dados.integrantes.create).toEqual([]);
      expect(r.conviteToken).toBe(dados.conviteToken);
      expect(prisma.integranteInscricao.findFirst).not.toHaveBeenCalled();
    });

    it('bloqueia segunda inscrição vazia ativa do mesmo responsável na mesma categoria (409)', async () => {
      prisma.inscricao.findFirst.mockResolvedValueOnce({ id: 'insc-vazia' });

      await expect(
        service.criar(RESPONSAVEL.id, dto({ responsavelCompete: false, integrantes: [] })),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.inscricao.create).not.toHaveBeenCalled();
    });

    it('recusa idade fora da categoria com o nome de quem não cabe', async () => {
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(categoria({ idadeMaxima: 17 }));
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toThrow(/Marina Costa passa da idade máxima/);
    });

    it('dependente de outra conta: 404', async () => {
      const d = dto({ responsavelCompete: false, integrantes: [{ tipo: 'dependente', dependenteId: 'dep-de-outro' }] });
      await expect(service.criar(RESPONSAVEL.id, d)).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.dependente.findFirst).toHaveBeenCalledWith({ where: { id: 'dep-de-outro', responsavelId: RESPONSAVEL.id } });
    });

    it('dependente entra confirmado, com a autorização dada pelo próprio responsável', async () => {
      prisma.dependente.findFirst.mockResolvedValue({ id: 'dep-1', nomeCompleto: 'Theo Costa', cpf: '11144477735', dataNascimento: nasc(12) });
      await service.criar(RESPONSAVEL.id, dto({ integrantes: [{ tipo: 'dependente', dependenteId: 'dep-1' }] }));
      const theo = prisma.inscricao.create.mock.calls[0][0].data.integrantes.create[1];
      expect(theo).toMatchObject({ dependenteId: 'dep-1', situacao: 'CONFIRMADO', autorizadoEm: expect.any(Date) });
    });

    it('menor sem conta: guarda só o hash e manda o link de autorização ao responsável legal', async () => {
      const menor = { tipo: 'menor', nome: 'Júlia Pires', nascimento: `${ANO - 15}-03-02`, cpf: '111.444.777-35', responsavelEmail: 'Paula@Email.com', responsavelNome: 'Paula' };
      await service.criar(RESPONSAVEL.id, dto({ integrantes: [menor] }));
      const julia = prisma.inscricao.create.mock.calls[0][0].data.integrantes.create[1];
      expect(julia).toMatchObject({ situacao: 'AGUARDANDO_AUTORIZACAO', cpf: '11144477735', responsavelEmail: 'paula@email.com' });
      expect(julia).not.toHaveProperty('tokenAutorizacao');
      const aviso = mail.avisar.mock.calls[0][0];
      expect(aviso.para).toBe('paula@email.com');
      const cru = decodeURIComponent(aviso.caminho.replace('/autorizacao?token=', ''));
      expect(hashToken(cru)).toBe(julia.autorizacaoTokenHash);
    });

    it('maior de idade não entra como menor: vai pelo link', async () => {
      const adulto = { tipo: 'menor', nome: 'Rafa', nascimento: `${ANO - 25}-03-02`, cpf: '11144477735', responsavelEmail: 'x@y.com' };
      await expect(service.criar(RESPONSAVEL.id, dto({ integrantes: [adulto] }))).rejects.toThrow(/link de convite/);
    });

    it('recusa quem já está inscrito na categoria (CPF)', async () => {
      prisma.integranteInscricao.findFirst.mockResolvedValue({ nomeCompleto: 'Marina Costa' });
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toBeInstanceOf(ConflictException);
    });

    it('a conferência de CPF olha só a categoria escolhida: outra categoria da mesma modalidade continua liberada', async () => {
      await service.criar(RESPONSAVEL.id, dto());
      expect(prisma.integranteInscricao.findFirst).toHaveBeenCalledWith({
        where: { cpf: { in: [RESPONSAVEL.cpf] }, inscricao: { categoriaId: 'cat-1', status: { in: expect.any(Array) } } },
        select: { nomeCompleto: true },
      });
      const ativos = prisma.integranteInscricao.findFirst.mock.calls[0][0].where.inscricao.status.in;
      expect(ativos).toEqual(expect.arrayContaining(['LISTA_ESPERA', 'CONFIRMADA']));
      expect(ativos).not.toContain('CANCELADA');
      expect(prisma.inscricao.create).toHaveBeenCalled();
    });

    it('recusa antes da abertura das inscrições do evento, mesmo com a categoria sem datas', async () => {
      const c = categoria();
      Object.assign(c.modalidade.evento, { inscricoesInicio: new Date(Date.now() + 3_600_000), inscricoesFim: null });
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(c);
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toThrow('As inscrições desta categoria não estão abertas.');
    });

    it('recusa com inscrições fechadas e evento não publicado', async () => {
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(categoria({ inscricoesAbertas: false }));
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toThrow(/não estão abertas/);
      const c = categoria();
      c.modalidade.evento.publicado = false;
      prisma.categoria.findUniqueOrThrow.mockResolvedValue(c);
      await expect(service.criar(RESPONSAVEL.id, dto())).rejects.toBeInstanceOf(NotFoundException);
    });

    it('categoria lotada: entra na lista de espera, sem prazo, com a posição', async () => {
      prisma.inscricao.count.mockResolvedValue(10);
      const r = await service.criar(RESPONSAVEL.id, dto());
      const dados = prisma.inscricao.create.mock.calls[0][0].data;
      expect(dados.status).toBe('LISTA_ESPERA');
      expect(dados.prazoEm).toBeNull();
      expect(r).toMatchObject({ status: 'lista_espera', posicaoEspera: 3 });
    });
  });

  describe('dono da inscrição (IDOR)', () => {
    it('quem não participa recebe 404', async () => {
      prisma.inscricao.findFirst.mockResolvedValue(null);
      await expect(service.buscarMinha('intrusa', 'insc-1')).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.cancelar('intrusa', 'insc-1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('integrante que não é o responsável não altera (403)', async () => {
      prisma.inscricao.findFirst.mockResolvedValue({ id: 'insc-1', userId: RESPONSAVEL.id });
      await expect(service.gerarConvite('user-outro', 'insc-1')).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.removerIntegrante('user-outro', 'insc-1', 'i-resp')).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('adulto com conta envia só os próprios documentos', async () => {
      const arquivo = { buffer: Buffer.from('x'), originalname: 'rg.pdf', mimetype: 'application/pdf', size: 1 };
      await expect(
        service.enviarDocumento(RESPONSAVEL.id, 'insc-1', 'i-adulto', 'identidade', arquivo as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await service.enviarDocumento('user-outro', 'insc-1', 'i-adulto', 'identidade', arquivo as never);
      expect(documentos.gravar).toHaveBeenCalledWith(
        expect.objectContaining({ donoChave: 'U:user-outro', tipoId: 't-rg', escopo: 'PERFIL' }),
        arquivo,
      );
    });

    it('documento que só vale na inscrição grava com o escopo dela', async () => {
      const arquivo = { buffer: Buffer.from('x') };
      await service.enviarDocumento(RESPONSAVEL.id, 'insc-1', 'i-resp', 'termo', arquivo as never);
      expect(documentos.gravar).toHaveBeenCalledWith(expect.objectContaining({ escopo: 'insc-1', donoChave: 'U:user-resp' }), arquivo);
    });
  });

  describe('recalcularDoDono', () => {
    it('escopo que é de uma matrícula (não de inscrição) não vira 404: só recalcula as inscrições da pessoa', async () => {
      prisma.inscricao.findMany.mockResolvedValueOnce([{ id: 'insc-1' }]);
      prisma.inscricao.findUnique.mockResolvedValueOnce(null);
      await service.recalcularDoDono(prisma as never, 'U:user-1', 'mat-1', AGORA);
      expect(estado.recalcular).toHaveBeenCalledTimes(1);
      expect(estado.recalcular).toHaveBeenCalledWith(prisma, 'insc-1', AGORA);
    });
  });

  describe('ações do responsável', () => {
    describe('incluir atleta depois de criada', () => {
      const theo = { id: 'dep-1', nomeCompleto: 'Theo Costa', cpf: '11144477735', dataNascimento: nasc(12) };
      beforeEach(() => {
        prisma.inscricao.findUnique.mockResolvedValue({ categoriaId: 'cat-1' });
        estado.carregar.mockResolvedValue(inscricao({ categoria: categoria({ atletasMax: 3 }) }));
        prisma.dependente.findFirst.mockResolvedValue(theo);
      });

      it('trava a categoria antes da inscrição (mesma ordem de criar e do convite) e confere o CPF na categoria toda', async () => {
        const travas: string[] = [];
        estado.travarCategoria.mockImplementation(async (_tx: unknown, id: string) => travas.push(`categoria ${id}`));
        estado.travarInscricao.mockImplementation(async (_tx: unknown, id: string) => travas.push(`inscricao ${id}`));
        prisma.integranteInscricao.findFirst.mockImplementation(async () => {
          travas.push('confere CPF');
          return null;
        });
        await service.adicionarIntegrante(RESPONSAVEL.id, 'insc-1', { tipo: 'dependente', dependenteId: 'dep-1' } as never);
        expect(travas).toEqual(['categoria cat-1', 'inscricao insc-1', 'confere CPF']);
        expect(prisma.integranteInscricao.findFirst.mock.calls[0][0].where).toMatchObject({
          cpf: { in: [theo.cpf] },
          inscricao: { categoriaId: 'cat-1', id: { not: 'insc-1' } },
        });
        expect(prisma.integranteInscricao.create).toHaveBeenCalled();
      });

      it('recusa incluir quem já está em outra inscrição da mesma categoria', async () => {
        prisma.integranteInscricao.findFirst.mockResolvedValue({ nomeCompleto: 'Theo Costa' });
        await expect(
          service.adicionarIntegrante(RESPONSAVEL.id, 'insc-1', { tipo: 'dependente', dependenteId: 'dep-1' } as never),
        ).rejects.toThrow(new ConflictException('Theo Costa já está inscrito(a) nesta categoria.'));
        expect(prisma.integranteInscricao.create).not.toHaveBeenCalled();
      });

      it('inscrição que não existe dá 404 sem travar nada', async () => {
        prisma.inscricao.findUnique.mockResolvedValue(null);
        await expect(
          service.adicionarIntegrante(RESPONSAVEL.id, 'insc-x', { tipo: 'dependente', dependenteId: 'dep-1' } as never),
        ).rejects.toBeInstanceOf(NotFoundException);
        expect(estado.travarCategoria).not.toHaveBeenCalled();
      });
    });

    it('não se remove da própria inscrição', async () => {
      await expect(service.removerIntegrante(RESPONSAVEL.id, 'insc-1', 'i-resp')).rejects.toThrow(/cancele a inscrição/);
    });

    it('integrante convidado sai, recalcula a inscrição e avisa o responsável', async () => {
      await service.sairDaEquipe('user-outro', 'insc-1');

      expect(prisma.integranteInscricao.delete).toHaveBeenCalledWith({ where: { id: 'i-adulto' } });
      expect(estado.registrar).toHaveBeenCalledWith(prisma, 'insc-1', 'saiu', 'Rafael Lima saiu da equipe');
      expect(estado.recalcular).toHaveBeenCalledWith(prisma, 'insc-1', expect.any(Date));
      expect(mail.avisar).toHaveBeenCalledWith(
        expect.objectContaining({
          para: 'marina@email.com',
          assunto: 'Rafael Lima saiu da sua equipe',
          caminho: '/minha-conta/inscricoes/insc-1',
          paragrafos: expect.arrayContaining([
            'Rafael Lima saiu da equipe na inscrição FV27-ABC123.',
            'A inscrição voltou a aguardar atletas porque a equipe ficou abaixo do mínimo.',
          ]),
        }),
      );
    });

    it('responsável não pode sair pela rota de integrante', async () => {
      await expect(service.sairDaEquipe(RESPONSAVEL.id, 'insc-1')).rejects.toThrow(/cancele a inscrição/);
      expect(prisma.integranteInscricao.delete).not.toHaveBeenCalled();
      expect(mail.avisar).not.toHaveBeenCalled();
    });

    it('não permite sair de inscrição encerrada', async () => {
      estado.carregar.mockResolvedValue(inscricao({ status: 'CANCELADA' }));

      await expect(service.sairDaEquipe('user-outro', 'insc-1')).rejects.toThrow(/já foi encerrada/);
      expect(prisma.integranteInscricao.delete).not.toHaveBeenCalled();
      expect(mail.avisar).not.toHaveBeenCalled();
    });

    it('usuário que não é integrante recebe 404', async () => {
      await expect(service.sairDaEquipe('intruso', 'insc-1')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.integranteInscricao.delete).not.toHaveBeenCalled();
      expect(mail.avisar).not.toHaveBeenCalled();
    });

    it('gerar link novo troca o código', async () => {
      const { conviteToken } = await service.gerarConvite(RESPONSAVEL.id, 'insc-1');
      expect(prisma.inscricao.update).toHaveBeenCalledWith({ where: { id: 'insc-1' }, data: { conviteToken } });
      expect(conviteToken).not.toBe('tok');
    });

    it('cancelar libera a vaga para a fila; cancelar quem estava na fila não', async () => {
      await service.cancelar(RESPONSAVEL.id, 'insc-1', 'Lesão');
      expect(prisma.inscricao.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'CANCELADA', motivoCancelamento: 'Lesão', conviteToken: null }) }),
      );
      expect(fila.preencherVagas).toHaveBeenCalledWith(prisma, 'cat-1', expect.any(Date));
      fila.preencherVagas.mockClear();
      estado.carregar.mockResolvedValue(inscricao({ status: 'LISTA_ESPERA' }));
      await service.cancelar(RESPONSAVEL.id, 'insc-1');
      expect(fila.preencherVagas).not.toHaveBeenCalled();
    });

    it('confirmar vaga da fila: só dentro das 48 h', async () => {
      estado.carregar.mockResolvedValue(inscricao({ filaConfirmarAte: new Date(Date.now() - 1000) }));
      await expect(service.confirmarVaga(RESPONSAVEL.id, 'insc-1')).rejects.toThrow(/acabou/);
      estado.carregar.mockResolvedValue(inscricao({ filaConfirmarAte: new Date(Date.now() + DIA) }));
      await service.confirmarVaga(RESPONSAVEL.id, 'insc-1');
      expect(prisma.inscricao.update).toHaveBeenCalledWith({ where: { id: 'insc-1' }, data: { filaConfirmarAte: null, prazoEm: null } });
      expect(estado.recalcular).toHaveBeenCalled();
    });
  });
});
