import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ADMIN_ROLES_KEY } from '../admin-auth/decorators/admin-roles.decorator';
import { AtendimentoController } from './atendimento.controller';
import { AtendimentoService } from './atendimento.service';
import { bloqueioPorOrigem, MAX_TENTATIVAS_ORIGEM } from '../common/utils/bloqueio-login.util';

const admin = { id: 'admin-1', nome: 'Carla' };

function linha(extra: Record<string, unknown> = {}) {
  return {
    id: 'u1',
    nomeCompleto: 'Marina Costa',
    email: 'marina.costa@email.com',
    cpf: '12345678909',
    dataNascimento: new Date('1990-05-17T00:00:00Z'),
    telefone: '22999990000',
    emailConfirmadoEm: new Date('2026-12-01T10:00:00Z'),
    loginBloqueadoAte: null,
    tentativasLogin: 0,
    ativo: true,
    createdAt: new Date('2026-11-30T10:00:00Z'),
    _count: { dependentes: 1 },
    inscricoes: [{ id: 'i1' }],
    matriculas: [],
    ...extra,
  };
}

describe('AtendimentoService', () => {
  let prisma: { user: { findMany: jest.Mock; findUnique: jest.Mock; update: jest.Mock } };
  let users: { reenviarConfirmacaoPeloAtendimento: jest.Mock };
  let lgpd: { excluirContaPeloAtendimento: jest.Mock };
  let historico: { registrar: jest.Mock };
  let service: AtendimentoService;

  beforeEach(() => {
    prisma = { user: { findMany: jest.fn().mockResolvedValue([]), findUnique: jest.fn(), update: jest.fn() } };
    users = { reenviarConfirmacaoPeloAtendimento: jest.fn() };
    lgpd = { excluirContaPeloAtendimento: jest.fn() };
    historico = { registrar: jest.fn() };
    service = new AtendimentoService(prisma as never, users as never, lgpd as never, historico as never);
  });

  describe('buscar', () => {
    it('busca curta é recusada sem ir ao banco', async () => {
      await expect(service.buscar('ab')).rejects.toThrow(BadRequestException);
      expect(prisma.user.findMany).not.toHaveBeenCalled();
    });

    it('só números procura pelo CPF; com @, pelo e-mail; o resto, pelo nome; sempre só contas ativas', async () => {
      await service.buscar('123.456');
      expect(prisma.user.findMany.mock.calls[0][0].where).toEqual({ ativo: true, cpf: { contains: '123456' } });
      await service.buscar(' Marina.Costa@ ');
      expect(prisma.user.findMany.mock.calls[1][0].where).toEqual({ ativo: true, email: { contains: 'marina.costa@' } });
      await service.buscar('Marina');
      expect(prisma.user.findMany.mock.calls[2][0].where).toEqual({ ativo: true, nomeCompleto: { contains: 'Marina' } });
      expect(prisma.user.findMany.mock.calls[2][0].take).toBe(20);
    });

    it('devolve o CPF mascarado, a situação do e-mail e do login e os números da pessoa', async () => {
      prisma.user.findMany.mockResolvedValue([
        linha({ emailConfirmadoEm: null, loginBloqueadoAte: new Date(Date.now() + 60_000), email: '12345678909@sem-email.invalid' }),
      ]);
      const [p] = await service.buscar('Marina');
      expect(p).toMatchObject({
        id: 'u1',
        nomeCompleto: 'Marina Costa',
        cpfMascarado: '***.456.789-**',
        dataNascimento: '1990-05-17',
        emailConfirmado: false,
        semEmail: true,
        inscricoesAtivas: 1,
        matriculasAtivas: 0,
        dependentes: 1,
      });
      expect(p.bloqueadaAte).toEqual(expect.any(String));
      expect(p).not.toHaveProperty('cpf');
    });

    it('bloqueio que já venceu não aparece como bloqueado', async () => {
      prisma.user.findMany.mockResolvedValue([linha({ loginBloqueadoAte: new Date(Date.now() - 60_000) })]);
      const [p] = await service.buscar('Marina');
      expect(p.bloqueadaAte).toBeNull();
    });
  });

  describe('reenviar a confirmação', () => {
    it('manda o link novo e registra no histórico', async () => {
      prisma.user.findUnique.mockResolvedValue(linha({ emailConfirmadoEm: null }));
      await expect(service.reenviarConfirmacao('u1', admin)).resolves.toEqual({
        message: 'Enviamos um novo link de confirmação para marina.costa@email.com.',
      });
      expect(users.reenviarConfirmacaoPeloAtendimento).toHaveBeenCalledWith('u1');
      expect(historico.registrar).toHaveBeenCalledWith(admin, expect.objectContaining({ tipo: 'confirmacao_reenviada', alvo: 'pessoa', alvoId: 'u1' }));
    });

    it('e-mail já confirmado ou conta do balcão sem e-mail dá 409; conta inexistente, 404', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(linha());
      await expect(service.reenviarConfirmacao('u1', admin)).rejects.toThrow(ConflictException);
      prisma.user.findUnique.mockResolvedValueOnce(linha({ emailConfirmadoEm: null, email: '1@sem-email.invalid' }));
      await expect(service.reenviarConfirmacao('u1', admin)).rejects.toThrow(ConflictException);
      prisma.user.findUnique.mockResolvedValueOnce(null);
      await expect(service.reenviarConfirmacao('u1', admin)).rejects.toThrow(NotFoundException);
      prisma.user.findUnique.mockResolvedValueOnce(linha({ ativo: false }));
      await expect(service.reenviarConfirmacao('u1', admin)).rejects.toThrow(NotFoundException);
      expect(users.reenviarConfirmacaoPeloAtendimento).not.toHaveBeenCalled();
    });
  });

  it('desbloquear zera as tentativas, tira o bloqueio e registra', async () => {
    prisma.user.findUnique.mockResolvedValue(linha({ tentativasLogin: 5, loginBloqueadoAte: new Date() }));
    await service.desbloquear('u1', admin);
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { tentativasLogin: 0, loginBloqueadoAte: null } });
    expect(historico.registrar).toHaveBeenCalledWith(admin, expect.objectContaining({ tipo: 'conta_desbloqueada', alvoId: 'u1' }));
  });

  it('desbloquear também libera os IPs bloqueados por senha errada (inclusive o da própria pessoa)', async () => {
    for (let i = 0; i < MAX_TENTATIVAS_ORIGEM; i += 1) bloqueioPorOrigem.registrarErro('user:u1', '203.0.113.77');
    prisma.user.findUnique.mockResolvedValue(linha());
    await service.desbloquear('u1', admin);
    expect(() => bloqueioPorOrigem.exigirLiberado('user:u1', '203.0.113.77')).not.toThrow();
  });

  it('excluir chama a exclusão LGPD e registra sem o nome da pessoa', async () => {
    prisma.user.findUnique.mockResolvedValue(linha());
    await service.excluir('u1', admin);
    expect(lgpd.excluirContaPeloAtendimento).toHaveBeenCalledWith('u1');
    const acao = historico.registrar.mock.calls[0][1] as { tipo: string; descricao: string };
    expect(acao.tipo).toBe('conta_excluida');
    expect(acao.descricao).not.toContain('Marina');
  });
});

describe('AtendimentoController', () => {
  it('é só do admin geral (gestor de modalidade não entra)', () => {
    expect(Reflect.getMetadata(ADMIN_ROLES_KEY, AtendimentoController)).toEqual(['ADMIN']);
  });
});
