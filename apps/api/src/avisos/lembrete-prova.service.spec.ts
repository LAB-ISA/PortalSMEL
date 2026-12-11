import { Test } from '@nestjs/testing';
import { InscricaoStatus } from '@prisma/client';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { amanhaEmSaquarema, LembreteProvaService } from './lembrete-prova.service';

describe('LembreteProvaService', () => {
  let service: LembreteProvaService;
  const mockPrisma = { inscricao: { findMany: jest.fn(), updateMany: jest.fn() } };
  const mockMail = { avisar: jest.fn() };

  const inscricao = {
    id: 'i-1',
    protocolo: 'FV27-ABC123',
    user: { email: 'marina@x.com', nomeCompleto: 'Marina Costa' },
    integrantes: [{ user: { email: 'marina@x.com', nomeCompleto: 'Marina Costa' } }, { user: { email: 'pedro@x.com', nomeCompleto: 'Pedro Lima' } }],
    categoria: { nome: 'Open', modalidade: { nome: 'Surf', local: 'Praia de Itaúna', dataResumo: '18 de janeiro (domingo)', horarioResumo: '8h às 16h' } },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockPrisma.inscricao.updateMany.mockResolvedValue({ count: 1 });
    const module = await Test.createTestingModule({
      providers: [LembreteProvaService, { provide: PrismaService, useValue: mockPrisma }, { provide: MailService, useValue: mockMail }],
    }).compile();
    service = module.get(LembreteProvaService);
  });

  it('amanhã é calculado no horário de Saquarema (UTC−3), inclusive perto da meia-noite', () => {
    expect(amanhaEmSaquarema(new Date('2027-01-17T12:00:00Z'))).toBe('2027-01-18');
    // 01:30 UTC do dia 18 ainda é 22:30 do dia 17 em Saquarema.
    expect(amanhaEmSaquarema(new Date('2027-01-18T01:30:00Z'))).toBe('2027-01-18');
    expect(amanhaEmSaquarema(new Date('2027-01-31T15:00:00Z'))).toBe('2027-02-01');
  });

  it('busca só confirmadas, sem lembrete, com a prova amanhã', async () => {
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([]);
    await service.enviarLembretes(new Date('2027-01-17T12:00:00Z'));
    expect(mockPrisma.inscricao.findMany.mock.calls[0][0].where).toEqual({
      status: InscricaoStatus.CONFIRMADA,
      lembreteEnviadoEm: null,
      categoria: { modalidade: { dataProva: new Date('2027-01-18T00:00:00.000Z') } },
    });
  });

  it('marca antes de enviar e manda um e-mail por pessoa, com horário, local e link do mapa', async () => {
    const agora = new Date('2027-01-17T12:00:00Z');
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([inscricao]);
    const n = await service.enviarLembretes(agora);
    expect(mockPrisma.inscricao.updateMany).toHaveBeenCalledWith({ where: { id: 'i-1', lembreteEnviadoEm: null }, data: { lembreteEnviadoEm: agora } });
    expect(mockMail.avisar).toHaveBeenCalledTimes(2);
    const aviso = mockMail.avisar.mock.calls[0][0];
    expect(aviso).toMatchObject({ para: 'marina@x.com', nome: 'Marina Costa', assunto: 'Amanhã tem prova: Surf · Open', caminho: '/minha-conta/inscricoes/i-1' });
    const texto = aviso.paragrafos.join('\n');
    expect(texto).toContain('18 de janeiro (domingo), 8h às 16h');
    expect(texto).toContain('https://www.google.com/maps/search/?api=1&query=Praia%20de%20Ita%C3%BAna%2C%20Saquarema%20-%20RJ');
    expect(texto).toContain('FV27-ABC123');
    expect(n).toBe(1);
  });

  it('outro processo já mandou: não repete', async () => {
    mockPrisma.inscricao.findMany.mockResolvedValueOnce([inscricao]);
    mockPrisma.inscricao.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(await service.enviarLembretes(new Date('2027-01-17T12:00:00Z'))).toBe(0);
    expect(mockMail.avisar).not.toHaveBeenCalled();
  });
});
