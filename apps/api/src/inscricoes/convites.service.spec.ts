import {
  BadRequestException,
  ConflictException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { ConvitesService } from './convites.service';
import { hashToken } from './inscricoes.service';

const ANO = new Date().getUTCFullYear();
const nasc = (anos: number) => new Date(Date.UTC(ANO - anos, 0, 15));

function inscricao(over: Record<string, unknown> = {}) {
  return {
    id: 'insc-1',
    protocolo: 'FV27-ABC123',
    userId: 'user-resp',
    status: 'AGUARDANDO_EQUIPE',
    nomeEquipe: 'Remadoras',
    conviteToken: 'tok',
    user: { nomeCompleto: 'Marina Costa', email: 'marina@email.com' },
    categoria: {
      id: 'cat-1',
      nome: 'OC6 feminino',
      atletasMin: 3,
      atletasMax: 3,
      idadeMinima: 18,
      idadeMaxima: null,
      dataHoraInicio: null,
      modalidade: {
        nome: 'Canoa',
        dataResumo: '20 de janeiro',
        local: 'Lagoa',
        dataProva: null,
        evento: { dataInicio: new Date(Date.UTC(ANO, 11, 1)) },
        documentos: [{ tipo: { id: 't-rg', slug: 'identidade', nome: 'Identidade', reaproveitavel: true, ativo: true } }],
      },
    },
    integrantes: [
      { id: 'i1', ordem: 1, userId: 'user-resp', dependenteId: null, cpf: '52998224725', nomeCompleto: 'Marina Costa', situacao: 'CONFIRMADO' },
    ],
    ...over,
  };
}

const CONTA = { id: 'user-novo', nomeCompleto: 'Rafa Lima', cpf: '39053344705', dataNascimento: nasc(25) };

describe('ConvitesService', () => {
  let service: ConvitesService;
  let prisma: Record<string, any>;
  let estado: Record<string, jest.Mock>;
  let inscricoes: Record<string, jest.Mock>;
  let usuarios: Record<string, jest.Mock>;
  let documentos: Record<string, jest.Mock>;
  let mail: Record<string, jest.Mock>;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      user: { findUnique: jest.fn().mockResolvedValue(CONTA) },
      inscricao: { findUnique: jest.fn().mockResolvedValue({ id: 'insc-1' }) },
      integranteInscricao: {
        create: jest.fn(),
        update: jest.fn(),
        findUnique: jest.fn(),
      },
    };
    estado = {
      carregar: jest.fn().mockResolvedValue(inscricao()),
      travarInscricao: jest.fn(),
      travarCategoria: jest.fn(),
      registrar: jest.fn(),
      recalcular: jest.fn(),
      documentosPorDono: jest.fn().mockResolvedValue(new Map()),
    };
    inscricoes = { conferirCpfsNaCategoria: jest.fn(), recalcularDoDono: jest.fn() };
    usuarios = { criarConta: jest.fn().mockResolvedValue(CONTA) };
    documentos = { gravar: jest.fn() };
    mail = { avisar: jest.fn() };
    service = new ConvitesService(
      prisma as never,
      estado as never,
      inscricoes as never,
      usuarios as never,
      documentos as never,
      mail as never,
    );
  });

  describe('link da equipe', () => {
    it('resumo mostra quem já está e quantas vagas sobram', async () => {
      await expect(service.resumoConvite('tok')).resolves.toMatchObject({
        responsavel: 'Marina Costa',
        equipe: 'Remadoras',
        membros: ['Marina Costa'],
        vagasRestantes: 2,
      });
    });

    it('link que não existe (ou foi trocado): 404', async () => {
      prisma.inscricao.findUnique.mockResolvedValue(null);
      await expect(service.resumoConvite('antigo')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('inscrição cancelada: o link não vale mais (410)', async () => {
      estado.carregar.mockResolvedValue(inscricao({ status: 'CANCELADA' }));
      await expect(service.resumoConvite('tok')).rejects.toBeInstanceOf(GoneException);
    });

    it('prazo da inscrição vencido (ainda não cancelada pela tarefa): o link não vale mais (410)', async () => {
      estado.carregar.mockResolvedValue(inscricao({ prazoEm: new Date(Date.now() - 60_000), filaConfirmarAte: null }));
      await expect(service.entrar('user-novo', 'tok')).rejects.toBeInstanceOf(GoneException);
      estado.carregar.mockResolvedValue(inscricao({ status: 'EM_ANALISE', filaConfirmarAte: new Date(Date.now() - 60_000) }));
      await expect(service.resumoConvite('tok')).rejects.toBeInstanceOf(GoneException);
      expect(prisma.integranteInscricao.create).not.toHaveBeenCalled();
    });

    it('confere o link de novo depois de travar: cancelada no meio do caminho não recebe ninguém', async () => {
      estado.carregar.mockResolvedValueOnce(inscricao()).mockResolvedValueOnce(inscricao({ status: 'CANCELADA' }));
      await expect(service.entrar('user-novo', 'tok')).rejects.toBeInstanceOf(GoneException);
      expect(estado.travarCategoria).toHaveBeenCalledWith(prisma, 'cat-1');
      expect(prisma.integranteInscricao.create).not.toHaveBeenCalled();
    });

    it('quem tem conta entra confirmado, com os dados da conta, e o responsável é avisado', async () => {
      await expect(service.entrar('user-novo', 'tok', 'G')).resolves.toEqual({ inscricaoId: 'insc-1' });
      expect(prisma.integranteInscricao.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ inscricaoId: 'insc-1', ordem: 2, situacao: 'CONFIRMADO', userId: 'user-novo', cpf: CONTA.cpf, camiseta: 'G' }),
      });
      expect(estado.recalcular).toHaveBeenCalled();
      expect(mail.avisar).toHaveBeenCalledWith(expect.objectContaining({ para: 'marina@email.com' }));
    });

    it('recusa equipe cheia, quem já está e quem já está inscrito na categoria', async () => {
      const base = inscricao().integrantes[0];
      const cheia = inscricao({
        integrantes: [base, { ...base, id: 'i2', ordem: 2, userId: 'u2', cpf: '1' }, { ...base, id: 'i3', ordem: 3, userId: 'u3', cpf: '2' }],
      });
      estado.carregar.mockResolvedValue(cheia);
      await expect(service.entrar('user-novo', 'tok')).rejects.toThrow(/completa/);

      estado.carregar.mockResolvedValue(inscricao());
      prisma.user.findUnique.mockResolvedValueOnce({ ...CONTA, id: 'user-resp', cpf: '52998224725' });
      await expect(service.entrar('user-resp', 'tok')).rejects.toBeInstanceOf(ConflictException);

      inscricoes.conferirCpfsNaCategoria.mockRejectedValue(new ConflictException('Rafa Lima já está inscrito(a) nesta categoria.'));
      await expect(service.entrar('user-novo', 'tok')).rejects.toThrow(/já está inscrito/);
    });

    it('recusa idade fora da categoria', async () => {
      const c = { ...inscricao().categoria, idadeMaxima: 20 };
      estado.carregar.mockResolvedValue(inscricao({ categoria: c }));
      await expect(service.entrar('user-novo', 'tok')).rejects.toBeInstanceOf(BadRequestException);
    });

    it('cadastro pelo convite: confere antes de criar a conta e já entra na equipe', async () => {
      const dto = { nomeCompleto: 'Rafa Lima', cpf: '390.533.447-05', email: 'rafa@email.com', dataNascimento: `${ANO - 25}-01-15`, senha: 'segredo123' };
      const r = await service.cadastrarEEntrar('tok', dto as never, 'M');
      expect(usuarios.criarConta).toHaveBeenCalledWith(dto);
      expect(prisma.integranteInscricao.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: 'user-novo', camiseta: 'M' }) });
      expect(r.message).toMatch(/Você está na equipe/);
    });

    it('cadastro que não caberia na equipe não cria a conta', async () => {
      const c = { ...inscricao().categoria, idadeMaxima: 20 };
      estado.carregar.mockResolvedValue(inscricao({ categoria: c }));
      const dto = { nomeCompleto: 'Rafa Lima', cpf: '39053344705', email: 'rafa@email.com', dataNascimento: `${ANO - 25}-01-15`, senha: 'segredo123' };
      await expect(service.cadastrarEEntrar('tok', dto as never)).rejects.toBeInstanceOf(BadRequestException);
      expect(usuarios.criarConta).not.toHaveBeenCalled();
    });
  });

  describe('autorização do responsável legal', () => {
    const MENOR = {
      id: 'i-menor',
      inscricaoId: 'insc-1',
      userId: null,
      dependenteId: null,
      cpf: '11144477735',
      nomeCompleto: 'Júlia Pires',
      dataNascimento: nasc(15),
      situacao: 'AGUARDANDO_AUTORIZACAO',
      responsavelNome: 'Paula',
      autorizacaoTokenHash: hashToken('tok-aut'),
    };
    const dto = {
      nome: 'Paula Pires',
      cpf: '52998224725',
      parentesco: 'Mãe',
      aceiteParticipacao: true,
      aceiteRegulamento: true,
      aceiteCondicao: true,
      aceiteAtendimento: true,
    };

    beforeEach(() => {
      prisma.integranteInscricao.findUnique.mockResolvedValue(MENOR);
    });

    it('procura pelo hash do token, nunca pelo token', async () => {
      await service.resumoAutorizacao('tok-aut');
      expect(prisma.integranteInscricao.findUnique).toHaveBeenCalledWith({ where: { autorizacaoTokenHash: hashToken('tok-aut') } });
    });

    it('autoriza, grava os documentos do menor pelo CPF e apaga o token', async () => {
      const arquivo = { buffer: Buffer.from('x') };
      await service.autorizar('tok-aut', dto as never, { identidade: arquivo as never });
      expect(documentos.gravar).toHaveBeenCalledWith(
        expect.objectContaining({ donoChave: 'C:11144477735', cpfAvulso: '11144477735', escopo: 'PERFIL' }),
        arquivo,
      );
      expect(prisma.integranteInscricao.update).toHaveBeenCalledWith({
        where: { id: 'i-menor' },
        data: expect.objectContaining({ situacao: 'CONFIRMADO', autorizacaoTokenHash: null, responsavelCpf: '52998224725' }),
      });
      expect(inscricoes.recalcularDoDono).toHaveBeenCalled();
    });

    it('recusa documento que a modalidade não pede e CPF inválido', async () => {
      await expect(service.autorizar('tok-aut', dto as never, { outro: { buffer: Buffer.from('x') } as never })).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.autorizar('tok-aut', { ...dto, cpf: '123' } as never, {})).rejects.toThrow(/CPF/);
      expect(documentos.gravar).not.toHaveBeenCalled();
    });

    it('recusa o CPF do próprio menor como CPF do responsável', async () => {
      await expect(service.autorizar('tok-aut', { ...dto, cpf: MENOR.cpf } as never, {})).rejects.toThrow(/mesmo do menor/);
      expect(prisma.integranteInscricao.update).not.toHaveBeenCalled();
    });

    it('link usado ou inexistente: 404', async () => {
      prisma.integranteInscricao.findUnique.mockResolvedValue(null);
      await expect(service.resumoAutorizacao('qualquer')).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
