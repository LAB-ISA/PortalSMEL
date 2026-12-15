import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AdminRole } from '@prisma/client';
import { HistoricoService } from '../historico/historico.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { BalcaoService } from './balcao.service';
import { InscricaoEstadoService } from './inscricao-estado.service';
import { InscricoesService } from './inscricoes.service';

describe('BalcaoService', () => {
  let service: BalcaoService;
  const admin = { id: 'admin-1', nome: 'Carla Menezes', email: 'carla@x.com', role: AdminRole.ADMIN };
  const gestor = { id: 'gestor-1', nome: 'João', email: 'joao@x.com', role: AdminRole.GESTOR_MODALIDADE };
  const CPF = '52998224725';
  const USER = '11111111-1111-4111-8111-111111111111';
  const CAT = '22222222-2222-4222-8222-222222222222';
  const INSC = '33333333-3333-4333-8333-333333333333';

  const mockPrisma = {
    user: { findUnique: jest.fn(), findFirst: jest.fn(), create: jest.fn() },
    adminUser: { findUnique: jest.fn() },
    categoria: { findUnique: jest.fn() },
    inscricao: { findUnique: jest.fn() },
  };
  const mockInscricoes = { criar: jest.fn(), enviarDocumento: jest.fn(), buscarMinha: jest.fn() };
  const mockEstado = { registrar: jest.fn() };
  const mockMail = { avisar: jest.fn() };
  const mockHistorico = { registrar: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        BalcaoService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: InscricoesService, useValue: mockInscricoes },
        { provide: InscricaoEstadoService, useValue: mockEstado },
        { provide: MailService, useValue: mockMail },
        { provide: HistoricoService, useValue: mockHistorico },
      ],
    }).compile();
    service = module.get(BalcaoService);
  });

  describe('pessoa', () => {
    it('acha pelo CPF (com ou sem pontuação) e mascara o e-mail; conta sem e-mail aparece como sem e-mail', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: USER,
        nomeCompleto: 'Maria Souza',
        email: 'maria.souza@gmail.com',
        dataNascimento: new Date('1990-05-10T00:00:00Z'),
        ativo: true,
      });
      expect(await service.buscarPessoa('529.982.247-25', admin)).toEqual({
        id: USER,
        nomeCompleto: 'Maria Souza',
        dataNascimento: '1990-05-10',
        email: 'ma***@gmail.com',
      });
      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { cpf: CPF } }));

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: USER,
        nomeCompleto: 'Maria Souza',
        email: `${CPF}@sem-email.invalid`,
        dataNascimento: new Date('1990-05-10T00:00:00Z'),
        ativo: true,
      });
      expect((await service.buscarPessoa(CPF, admin)).email).toBeNull();
    });

    it('cada consulta achada fica no histórico com quem buscou, sem o CPF e sem o nome', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: USER,
        nomeCompleto: 'Maria Souza',
        email: 'maria.souza@gmail.com',
        dataNascimento: new Date('1990-05-10T00:00:00Z'),
        ativo: true,
      });
      await service.buscarPessoa(CPF, gestor);
      expect(mockHistorico.registrar).toHaveBeenCalledWith(gestor, {
        tipo: 'pessoa_consultada',
        alvo: 'pessoa',
        alvoId: USER,
        descricao: 'Conta consultada pelo CPF no balcão.',
      });
      const texto = JSON.stringify(mockHistorico.registrar.mock.calls);
      expect(texto).not.toContain(CPF);
      expect(texto).not.toContain('Maria');
    });

    it('CPF inválido é 400; não achou é 404', async () => {
      await expect(service.buscarPessoa('123', admin)).rejects.toBeInstanceOf(BadRequestException);
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.buscarPessoa(CPF, admin)).rejects.toBeInstanceOf(NotFoundException);
      expect(mockHistorico.registrar).not.toHaveBeenCalled();
    });

    it('cria a conta já confirmada, com aceite registrado; sem e-mail usa o endereço técnico e não avisa', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockImplementationOnce(({ data }) =>
        Promise.resolve({ id: USER, nomeCompleto: data.nomeCompleto, email: data.email, dataNascimento: data.dataNascimento }),
      );
      const r = await service.criarPessoa(admin, { nomeCompleto: '  João  da Silva ', cpf: '529.982.247-25', dataNascimento: '1980-01-02' });
      const { data } = mockPrisma.user.create.mock.calls[0][0];
      expect(data).toMatchObject({ nomeCompleto: 'João da Silva', cpf: CPF, email: `${CPF}@sem-email.invalid` });
      expect(data.emailConfirmadoEm).toBeInstanceOf(Date);
      expect(data.aceiteTermosEm).toBeInstanceOf(Date);
      expect(typeof data.passwordHash).toBe('string');
      expect(r).toEqual({ id: USER, nomeCompleto: 'João da Silva', dataNascimento: '1980-01-02', email: null });
      expect(mockMail.avisar).not.toHaveBeenCalled();
    });

    it('com e-mail, avisa a pessoa para criar a senha pelo site', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.adminUser.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockImplementationOnce(({ data }) =>
        Promise.resolve({ id: USER, nomeCompleto: data.nomeCompleto, email: data.email, dataNascimento: data.dataNascimento }),
      );
      await service.criarPessoa(admin, { nomeCompleto: 'João da Silva', cpf: CPF, dataNascimento: '1980-01-02', email: ' Joao@Email.com ' });
      expect(mockPrisma.user.create.mock.calls[0][0].data.email).toBe('joao@email.com');
      expect(mockMail.avisar).toHaveBeenCalledWith(expect.objectContaining({ para: 'joao@email.com', caminho: '/esqueci-senha' }));
    });

    it('recusa CPF ou e-mail já cadastrados (409), menor de idade e nome sem sobrenome (400)', async () => {
      mockPrisma.user.findFirst.mockResolvedValueOnce({ id: 'outro' });
      await expect(service.criarPessoa(admin, { nomeCompleto: 'João da Silva', cpf: CPF, dataNascimento: '1980-01-02' })).rejects.toBeInstanceOf(
        ConflictException,
      );
      await expect(service.criarPessoa(admin, { nomeCompleto: 'João da Silva', cpf: CPF, dataNascimento: '2015-01-02' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(service.criarPessoa(admin, { nomeCompleto: 'João', cpf: CPF, dataNascimento: '1980-01-02' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('inscrição', () => {
    const dto = { usuarioId: USER, categoriaId: CAT, camiseta: 'M' as const, aceiteImagem: false, aceiteRegulamento: true as const, aceiteTermo: true as const };

    it('inscreve com as regras do site (a pessoa compete) e registra quem fez no balcão', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({ modalidade: { coordenadorId: null } });
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: USER, ativo: true });
      mockInscricoes.criar.mockResolvedValueOnce({ id: INSC, protocolo: 'FV27-ABC123', status: 'pendente_documentos' });
      const r = await service.inscrever(admin, dto);
      expect(mockInscricoes.criar).toHaveBeenCalledWith(USER, {
        categoriaId: CAT,
        responsavelCompete: true,
        camiseta: 'M',
        emergenciaNome: undefined,
        emergenciaTelefone: undefined,
        aceiteRegulamento: true,
        aceiteTermo: true,
        aceiteImagem: false,
        integrantes: [],
      });
      expect(mockEstado.registrar).toHaveBeenCalledWith(mockPrisma, INSC, 'balcao', 'Feita no balcão por Carla Menezes');
      expect(r.protocolo).toBe('FV27-ABC123');
    });

    it('gestor só inscreve nas modalidades dele; categoria ou pessoa inexistentes são 404', async () => {
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({ modalidade: { coordenadorId: 'outro' } });
      await expect(service.inscrever(gestor, dto)).rejects.toBeInstanceOf(ForbiddenException);
      mockPrisma.categoria.findUnique.mockResolvedValueOnce(null);
      await expect(service.inscrever(admin, dto)).rejects.toBeInstanceOf(NotFoundException);
      mockPrisma.categoria.findUnique.mockResolvedValueOnce({ modalidade: { coordenadorId: null } });
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.inscrever(admin, dto)).rejects.toBeInstanceOf(NotFoundException);
      expect(mockInscricoes.criar).not.toHaveBeenCalled();
    });

    it('documento e detalhe saem em nome do dono da inscrição, com a checagem do gestor', async () => {
      const arquivo = { buffer: Buffer.from('%PDF-1.4'), originalname: 'rg.pdf', mimetype: 'application/pdf', size: 8 };
      mockPrisma.inscricao.findUnique.mockResolvedValue({ userId: USER, categoria: { modalidade: { coordenadorId: 'gestor-1' } } });
      mockInscricoes.enviarDocumento.mockResolvedValueOnce([]);
      await service.enviarDocumento(gestor, INSC, 'int-1', 'identidade', arquivo);
      expect(mockInscricoes.enviarDocumento).toHaveBeenCalledWith(USER, INSC, 'int-1', 'identidade', arquivo);
      await service.detalhe(gestor, INSC);
      expect(mockInscricoes.buscarMinha).toHaveBeenCalledWith(USER, INSC);

      mockPrisma.inscricao.findUnique.mockResolvedValueOnce({ userId: USER, categoria: { modalidade: { coordenadorId: 'outro' } } });
      await expect(service.detalhe(gestor, INSC)).rejects.toBeInstanceOf(ForbiddenException);
      mockPrisma.inscricao.findUnique.mockResolvedValueOnce(null);
      await expect(service.detalhe(admin, INSC)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
