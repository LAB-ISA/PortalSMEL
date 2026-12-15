import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { linkConfiavel, linksDoTexto } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { STATUS_ATIVOS, STATUS_QUE_OCUPAM_VAGA } from '../common/constants/inscricao-vagas.constants';
import { FilaEmailService } from '../mail/fila-email.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { AvisosService } from './avisos.service';

describe('AvisosService', () => {
  let service: AvisosService;
  const admin = { id: 'admin-1', nome: 'Carla', email: 'carla@x.com', role: AdminRole.ADMIN };
  const gestor = { id: 'gestor-1', nome: 'João', email: 'joao@x.com', role: AdminRole.GESTOR_MODALIDADE };
  const MOD = '11111111-1111-4111-8111-111111111111';
  const CAT = '22222222-2222-4222-8222-222222222222';

  const mockPrisma = {
    modalidade: { findUnique: jest.fn() },
    inscricao: { findMany: jest.fn() },
    avisoInscritos: { create: jest.fn(), findMany: jest.fn() },
    emailPendente: { groupBy: jest.fn() },
  };
  const mockFila = { enfileirarVarios: jest.fn(), processar: jest.fn().mockResolvedValue({ enviados: 0, falhas: 0 }) };
  const mockMail = {
    montarAviso: jest.fn((a: { para: string; assunto: string }) => ({ to: a.para, subject: a.assunto, text: 't', html: 'h' })),
  };

  const modalidade = (coordenadorId: string | null = null) => ({
    id: MOD,
    nome: 'Surf',
    coordenadorId,
    evento: { slug: 'festival-de-verao-2027' },
    categorias: [{ id: CAT, nome: 'Open' }],
  });

  const inscricoes = [
    {
      id: 'i-1',
      user: { email: 'marina@x.com', nomeCompleto: 'Marina Costa' },
      categoria: { nome: 'Open' },
      // Marina também é atleta da inscrição: não recebe duas vezes.
      integrantes: [{ user: { email: 'marina@x.com', nomeCompleto: 'Marina Costa' } }, { user: { email: 'pedro@x.com', nomeCompleto: 'Pedro' } }, { user: null }],
    },
    { id: 'i-2', user: { email: 'PEDRO@x.com', nomeCompleto: 'Pedro' }, categoria: { nome: 'Open' }, integrantes: [] },
  ];

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        AvisosService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: FilaEmailService, useValue: mockFila },
        { provide: MailService, useValue: mockMail },
        { provide: ConfigService, useValue: { get: (k: string) => (k === 'FRONTEND_URL' ? 'https://portal.exemplo.com.br' : undefined) } },
      ],
    }).compile();
    service = module.get(AvisosService);
  });

  const dto = (over: Record<string, unknown> = {}) => ({ modalidadeId: MOD, assunto: 'Prova adiada', mensagem: 'Por causa da chuva.\n\nNova data: domingo.', ...over });

  it('prévia conta as pessoas sem repetir e-mail (responsável e atletas com conta) e não envia nada', async () => {
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(modalidade());
    mockPrisma.inscricao.findMany.mockResolvedValueOnce(inscricoes);
    const r = await service.enviar(admin, dto({ previa: true }));
    expect(r).toEqual({ destinatarios: 2 });
    expect(mockPrisma.avisoInscritos.create).not.toHaveBeenCalled();
    expect(mockFila.enfileirarVarios).not.toHaveBeenCalled();
  });

  it('sem lista de espera manda só para quem ocupa vaga; com ela, inclui a fila; categoria filtra', async () => {
    mockPrisma.modalidade.findUnique.mockResolvedValue(modalidade());
    mockPrisma.inscricao.findMany.mockResolvedValue([]);
    await service.enviar(admin, dto({ previa: true }));
    expect(mockPrisma.inscricao.findMany.mock.calls[0][0].where).toEqual({ status: { in: STATUS_QUE_OCUPAM_VAGA }, categoria: { modalidadeId: MOD } });
    await service.enviar(admin, dto({ previa: true, incluirListaEspera: true, categoriaId: CAT }));
    expect(mockPrisma.inscricao.findMany.mock.calls[1][0].where).toEqual({ status: { in: STATUS_ATIVOS }, categoriaId: CAT });
  });

  it('envia: registra o aviso, põe um e-mail por pessoa na fila e começa a enviar', async () => {
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(modalidade());
    mockPrisma.inscricao.findMany.mockResolvedValueOnce(inscricoes);
    mockPrisma.avisoInscritos.create.mockResolvedValueOnce({ id: 'aviso-1' });
    const r = await service.enviar(admin, dto({ categoriaId: CAT }));
    expect(mockPrisma.avisoInscritos.create).toHaveBeenCalledWith({
      data: { adminId: 'admin-1', modalidadeId: MOD, categoriaId: CAT, assunto: 'Prova adiada', mensagem: 'Por causa da chuva.\n\nNova data: domingo.', incluiuListaEspera: false, destinatarios: 2 },
      select: { id: true },
    });
    expect(mockMail.montarAviso).toHaveBeenCalledWith(
      expect.objectContaining({
        para: 'marina@x.com',
        nome: 'Marina Costa',
        assunto: 'Prova adiada',
        paragrafos: ['Aviso da organização sobre Surf · Open.', 'Por causa da chuva.', 'Nova data: domingo.'],
        caminho: '/minha-conta/inscricoes',
      }),
    );
    expect(mockFila.enfileirarVarios.mock.calls[0][0]).toHaveLength(2);
    expect(mockFila.enfileirarVarios.mock.calls[0][1]).toBe('aviso-1');
    expect(mockFila.processar).toHaveBeenCalled();
    expect(r).toEqual({ id: 'aviso-1', destinatarios: 2 });
  });

  it('ninguém para avisar: 400 sem registrar', async () => {
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(modalidade());
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([]);
    await expect(service.enviar(admin, dto())).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.avisoInscritos.create).not.toHaveBeenCalled();
  });

  it('gestor só avisa a modalidade dele; categoria de outra modalidade e modalidade inexistente são recusadas', async () => {
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(modalidade('outro'));
    await expect(service.enviar(gestor, dto())).rejects.toBeInstanceOf(ForbiddenException);
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(modalidade());
    await expect(service.enviar(admin, dto({ categoriaId: '33333333-3333-4333-8333-333333333333' }))).rejects.toBeInstanceOf(BadRequestException);
    mockPrisma.modalidade.findUnique.mockResolvedValueOnce(null);
    await expect(service.enviar(admin, dto())).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('links na mensagem', () => {
    const comLink = (link: string) => dto({ previa: true, mensagem: `Confira a nova tabela em ${link}. Até domingo!` });

    it('acha os links do texto (sem a pontuação do fim) e diz quais são do site, da Prefeitura ou do gov.br', () => {
      expect(linksDoTexto('Veja https://a.gov.br/x, e https://b.com/y). Fim https://a.gov.br/x')).toEqual([
        'https://a.gov.br/x',
        'https://b.com/y',
      ]);
      const site = ['portal.exemplo.com.br'];
      expect(linkConfiavel('https://www.saquarema.rj.gov.br/noticia', site)).toBe(true);
      expect(linkConfiavel('https://www.gov.br/esporte', site)).toBe(true);
      expect(linkConfiavel('https://portal.exemplo.com.br/eventos', site)).toBe(true);
      expect(linkConfiavel('https://gov.br.golpe.com/login', site)).toBe(false);
      expect(linkConfiavel('https://falsogov.br/login', site)).toBe(false);
      expect(linkConfiavel('http://www.saquarema.rj.gov.br/', site)).toBe(false);
      // Truques de endereço: usuário antes do @, porta e maiúsculas.
      expect(linkConfiavel('https://www.gov.br@golpe.com/login', site)).toBe(false);
      expect(linkConfiavel('https://golpe.com/?u=https://gov.br', site)).toBe(false);
      expect(linkConfiavel('https://WWW.GOV.BR:443/servicos', site)).toBe(true);
    });

    it('gestor não manda link de fora do site, da Prefeitura ou do gov.br (já na prévia)', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(modalidade('gestor-1'));
      mockPrisma.inscricao.findMany.mockResolvedValue(inscricoes);
      await expect(service.enviar(gestor, comLink('https://bit.ly/pix-inscricao'))).rejects.toThrow(/bit\.ly/);
      await expect(service.enviar(gestor, comLink('https://portal.exemplo.com.br/eventos'))).resolves.toEqual({ destinatarios: 2 });
      await expect(service.enviar(gestor, comLink('https://www.saquarema.rj.gov.br/esporte'))).resolves.toEqual({ destinatarios: 2 });
    });

    it('a administração geral pode mandar qualquer link', async () => {
      mockPrisma.modalidade.findUnique.mockResolvedValue(modalidade());
      mockPrisma.inscricao.findMany.mockResolvedValue(inscricoes);
      await expect(service.enviar(admin, comLink('https://forms.gle/abc123'))).resolves.toEqual({ destinatarios: 2 });
    });
  });

  it('histórico do evento com quem mandou e quantos saíram, estão na fila ou falharam (gestor vê só os dele)', async () => {
    mockPrisma.avisoInscritos.findMany.mockResolvedValueOnce([
      {
        id: 'aviso-1',
        assunto: 'Prova adiada',
        mensagem: 'Chuva',
        incluiuListaEspera: false,
        destinatarios: 3,
        createdAt: new Date('2027-01-10T12:00:00Z'),
        admin: { nome: 'Carla' },
        modalidade: { nome: 'Surf' },
        categoria: null,
      },
    ]);
    mockPrisma.emailPendente.groupBy.mockResolvedValueOnce([
      { avisoId: 'aviso-1', enviadoEm: new Date(), falhouEm: null, _count: { _all: 2 } },
      { avisoId: 'aviso-1', enviadoEm: null, falhouEm: new Date(), _count: { _all: 1 } },
    ]);
    const lista = await service.listar(gestor, 'festival-de-verao-2027');
    expect(mockPrisma.avisoInscritos.findMany.mock.calls[0][0].where).toEqual({
      modalidade: { evento: { slug: 'festival-de-verao-2027' }, coordenadorId: 'gestor-1' },
    });
    expect(lista).toEqual([
      {
        id: 'aviso-1',
        assunto: 'Prova adiada',
        mensagem: 'Chuva',
        enviadoPor: 'Carla',
        modalidade: 'Surf',
        categoria: null,
        incluiuListaEspera: false,
        destinatarios: 3,
        enviados: 2,
        pendentes: 0,
        falhas: 1,
        criadoEm: '2027-01-10T12:00:00.000Z',
      },
    ]);
  });
});
