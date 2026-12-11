import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ESPERAS_MINUTOS, FilaEmailService } from './fila-email.service';
import { MailService } from './mail.service';

describe('FilaEmailService', () => {
  let fila: FilaEmailService;
  const agora = new Date('2027-01-10T12:00:00Z');
  const mockPrisma = {
    emailPendente: { findMany: jest.fn(), updateMany: jest.fn(), update: jest.fn(), createMany: jest.fn() },
  };
  const mockMail = { enviarMensagem: jest.fn() };
  const pendente = (over: Record<string, unknown> = {}) => ({
    id: 'e-1',
    para: 'a@b.com',
    assunto: 'Aviso',
    texto: 'Oi',
    html: '<p>Oi</p>',
    tentativas: 0,
    ...over,
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    mockPrisma.emailPendente.updateMany.mockResolvedValue({ count: 1 });
    const module = await Test.createTestingModule({
      providers: [
        FilaEmailService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: MailService, useValue: mockMail },
      ],
    }).compile();
    fila = module.get(FilaEmailService);
  });

  it('pega só o que está na hora, ainda não enviado nem desistido', async () => {
    mockPrisma.emailPendente.findMany.mockResolvedValueOnce([]);
    await fila.processar(agora);
    expect(mockPrisma.emailPendente.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { enviadoEm: null, falhouEm: null, proximaTentativaEm: { lte: agora } } }),
    );
  });

  it('reserva antes de enviar; enviado marca a data e apaga o corpo', async () => {
    mockPrisma.emailPendente.findMany.mockResolvedValueOnce([pendente()]);
    mockMail.enviarMensagem.mockResolvedValueOnce(undefined);
    const r = await fila.processar(agora);
    expect(mockPrisma.emailPendente.updateMany).toHaveBeenCalledWith({
      where: { id: 'e-1', enviadoEm: null, falhouEm: null, proximaTentativaEm: { lte: agora } },
      data: { proximaTentativaEm: new Date(agora.getTime() + 10 * 60_000) },
    });
    expect(mockMail.enviarMensagem).toHaveBeenCalledWith({ to: 'a@b.com', subject: 'Aviso', text: 'Oi', html: '<p>Oi</p>' });
    expect(mockPrisma.emailPendente.update).toHaveBeenCalledWith({
      where: { id: 'e-1' },
      data: { enviadoEm: agora, texto: '', html: '', ultimoErro: null, tentativas: 1 },
    });
    expect(r).toEqual({ enviados: 1, falhas: 0 });
  });

  it('outro processo já reservou: pula sem enviar', async () => {
    mockPrisma.emailPendente.findMany.mockResolvedValueOnce([pendente()]);
    mockPrisma.emailPendente.updateMany.mockResolvedValueOnce({ count: 0 });
    await fila.processar(agora);
    expect(mockMail.enviarMensagem).not.toHaveBeenCalled();
  });

  it('falha espera cada vez mais e desiste depois da última tentativa', async () => {
    mockPrisma.emailPendente.findMany.mockResolvedValueOnce([pendente({ tentativas: 1 })]);
    mockMail.enviarMensagem.mockRejectedValueOnce(new Error('550 recusado'));
    await fila.processar(agora);
    expect(mockPrisma.emailPendente.update).toHaveBeenLastCalledWith({
      where: { id: 'e-1' },
      data: { tentativas: 2, ultimoErro: '550 recusado', proximaTentativaEm: new Date(agora.getTime() + ESPERAS_MINUTOS[1] * 60_000) },
    });

    mockPrisma.emailPendente.findMany.mockResolvedValueOnce([pendente({ tentativas: ESPERAS_MINUTOS.length })]);
    mockMail.enviarMensagem.mockRejectedValueOnce(new Error('550 recusado'));
    const r = await fila.processar(agora);
    expect(mockPrisma.emailPendente.update).toHaveBeenLastCalledWith({
      where: { id: 'e-1' },
      data: { tentativas: ESPERAS_MINUTOS.length + 1, ultimoErro: '550 recusado', falhouEm: agora },
    });
    expect(r).toEqual({ enviados: 0, falhas: 1 });
  });

  it('enfileirarVarios grava para enviar já', async () => {
    await fila.enfileirarVarios([{ to: 'a@b.com', subject: 'S', text: 't', html: 'h' }], 'aviso-1', agora);
    expect(mockPrisma.emailPendente.createMany).toHaveBeenCalledWith({
      data: [{ para: 'a@b.com', assunto: 'S', texto: 't', html: 'h', proximaTentativaEm: agora, avisoId: 'aviso-1' }],
    });
  });
});
