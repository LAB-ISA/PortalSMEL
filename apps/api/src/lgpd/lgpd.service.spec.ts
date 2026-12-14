import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { LgpdService } from './lgpd.service';

const SENHA = 'segredo123';

describe('LgpdService.excluirConta', () => {
  let prisma: Record<string, any>;
  let users: { conferirSenha: jest.Mock };
  let storage: { excluirArquivos: jest.Mock };
  let inscricoes: { cancelar: jest.Mock; removerIntegrante: jest.Mock };
  let matriculas: { cancelar: jest.Mock };
  let mail: { avisar: jest.Mock };
  let service: LgpdService;
  let ordem: string[];

  const usuario = {
    id: 'u1-aaaa-bbbb-cccc',
    nomeCompleto: 'Marina Costa',
    email: 'marina.costa@email.com',
    passwordHash: bcrypt.hashSync(SENHA, 4),
    ativo: true,
    tentativasLogin: 0,
    loginBloqueadoAte: null,
    dataNascimento: new Date('1990-05-17T00:00:00Z'),
  };

  beforeEach(() => {
    ordem = [];
    prisma = {
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      user: { findUnique: jest.fn().mockResolvedValue(usuario), update: jest.fn() },
      inscricao: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      matricula: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
      avaliacaoInscricao: { updateMany: jest.fn() },
      integranteInscricao: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
      dependente: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn() },
      documentoPessoa: { findMany: jest.fn().mockResolvedValue([]), deleteMany: jest.fn() },
      inscricaoHistorico: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
      matriculaHistorico: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() },
    };
    users = { conferirSenha: jest.fn().mockResolvedValue(undefined) };
    storage = { excluirArquivos: jest.fn(async () => void ordem.push('arquivos')) };
    inscricoes = {
      cancelar: jest.fn(async () => void ordem.push('cancelar-inscricao')),
      removerIntegrante: jest.fn(async () => void ordem.push('sair-da-equipe')),
    };
    matriculas = { cancelar: jest.fn(async () => void ordem.push('cancelar-matricula')) };
    mail = { avisar: jest.fn() };
    prisma.user.update.mockImplementation(async () => void ordem.push('anonimizar'));
    service = new LgpdService(prisma as never, users as never, storage as never, inscricoes as never, matriculas as never, mail as never);
  });

  it('senha errada: o bloqueio por tentativas responde e nada é apagado', async () => {
    users.conferirSenha.mockRejectedValueOnce(new UnauthorizedException('E-mail ou senha inválidos.'));
    await expect(service.excluirConta(usuario.id, 'errada')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(users.conferirSenha).toHaveBeenCalledWith(usuario, false);
    expect(inscricoes.cancelar).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(storage.excluirArquivos).not.toHaveBeenCalled();
  });

  it('cancela o que está ativo, sai das equipes dos outros, anonimiza e só depois apaga os arquivos e avisa', async () => {
    prisma.inscricao.findMany.mockResolvedValueOnce([{ id: 'i1' }, { id: 'i2' }]);
    prisma.matricula.findMany.mockResolvedValueOnce([{ id: 'm1' }]);
    prisma.integranteInscricao.findMany.mockResolvedValueOnce([
      { id: 'ig9', inscricao: { id: 'i9', userId: 'outro-responsavel' } },
    ]);

    await service.excluirConta(usuario.id, SENHA);

    expect(users.conferirSenha).toHaveBeenCalledWith(usuario, true);
    expect(inscricoes.cancelar).toHaveBeenCalledWith(usuario.id, 'i1', expect.stringContaining('excluiu a conta'));
    expect(inscricoes.cancelar).toHaveBeenCalledWith(usuario.id, 'i2', expect.any(String));
    expect(matriculas.cancelar).toHaveBeenCalledWith(usuario.id, 'm1', expect.stringContaining('excluiu a conta'));
    expect(inscricoes.removerIntegrante).toHaveBeenCalledWith('outro-responsavel', 'i9', 'ig9');
    expect(ordem).toEqual(['cancelar-inscricao', 'cancelar-inscricao', 'cancelar-matricula', 'sair-da-equipe', 'anonimizar', 'arquivos']);
    expect(mail.avisar).toHaveBeenCalledWith(
      expect.objectContaining({ para: 'marina.costa@email.com', assunto: 'Sua conta foi excluída' }),
    );
  });

  it('só procura inscrições ativas do titular e equipes de outros em que ele não é o responsável', async () => {
    await service.excluirConta(usuario.id, SENHA);
    expect(prisma.inscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: usuario.id, status: { notIn: ['CANCELADA', 'RECUSADA'] } } }),
    );
    expect(prisma.matricula.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: usuario.id, status: { not: 'CANCELADA' } } }),
    );
    expect(prisma.integranteInscricao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: usuario.id,
          ehResponsavel: false,
          inscricao: { userId: { not: usuario.id }, status: { notIn: ['CANCELADA', 'RECUSADA'] } },
        },
      }),
    );
  });

  it('anonimiza a conta, os integrantes dela, dos dependentes e dos menores sem conta, e as matrículas; não mexe em outros adultos', async () => {
    prisma.dependente.findMany.mockResolvedValue([{ id: 'd1', nomeCompleto: 'Theo Costa' }]);
    prisma.integranteInscricao.findMany
      .mockResolvedValueOnce([]) // equipes de outros
      .mockResolvedValueOnce([
        { id: 'ig1-aaaa-bbbb', inscricaoId: 'i1', cpf: '11111111111', nomeCompleto: 'Marina Costa', dataNascimento: new Date('1990-05-17T00:00:00Z'), userId: usuario.id, dependenteId: null },
        { id: 'ig2-aaaa-bbbb', inscricaoId: 'i1', cpf: '22222222222', nomeCompleto: 'Theo Costa', dataNascimento: new Date('2015-03-02T00:00:00Z'), userId: null, dependenteId: 'd1' },
        { id: 'ig3-aaaa-bbbb', inscricaoId: 'i1', cpf: '33333333333', nomeCompleto: 'Lucas Menor', dataNascimento: new Date('2012-08-30T00:00:00Z'), userId: null, dependenteId: null },
      ]);
    prisma.matricula.findMany
      .mockResolvedValueOnce([]) // ativas
      .mockResolvedValueOnce([{ id: 'mat1-aaaa-bbbb', alunoNome: 'Theo Costa', alunoNascimento: new Date('2015-03-02T00:00:00Z') }]);
    prisma.documentoPessoa.findMany.mockResolvedValue([
      { id: 'doc1', caminhoArquivo: 'a.pdf' },
      { id: 'doc2', caminhoArquivo: 'b.pdf' },
    ]);

    await service.excluirConta(usuario.id, SENHA);

    // Integrantes: só os da própria pessoa, dos dependentes e dos menores sem conta das inscrições dela.
    expect(prisma.integranteInscricao.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { userId: usuario.id },
            { dependenteId: { in: ['d1'] } },
            { inscricao: { userId: usuario.id }, userId: null, dependenteId: null },
          ],
        },
      }),
    );
    expect(prisma.integranteInscricao.update).toHaveBeenCalledTimes(3);
    expect(prisma.integranteInscricao.update).toHaveBeenCalledWith({
      where: { id: 'ig3-aaaa-bbbb' },
      data: {
        nomeCompleto: 'Participante removido',
        cpf: 'Xig3aaaabbb',
        dataNascimento: new Date('2012-01-01T00:00:00Z'),
        userId: null,
        dependenteId: null,
        responsavelEmail: null,
        responsavelNome: null,
        responsavelCpf: null,
        responsavelParentesco: null,
        autorizacaoTokenHash: null,
      },
    });
    // Documentos: do titular, dos dependentes e dos menores sem conta.
    expect(prisma.documentoPessoa.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ donoChave: `U:${usuario.id}` }, { donoChave: { in: ['D:d1'] } }, { donoChave: { in: ['C:33333333333'] } }] },
      }),
    );
    expect(prisma.documentoPessoa.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['doc1', 'doc2'] } } });
    expect(storage.excluirArquivos).toHaveBeenCalledWith(['a.pdf', 'b.pdf']);
    // Dados soltos das inscrições dela (contato de emergência, link da equipe).
    expect(prisma.inscricao.updateMany).toHaveBeenCalledWith({
      where: { userId: usuario.id },
      data: { emergenciaNome: null, emergenciaTelefone: null, conviteToken: null },
    });
    expect(prisma.matricula.update).toHaveBeenCalledWith({
      where: { id: 'mat1-aaaa-bbbb' },
      data: { alunoNome: 'Participante removido', alunoCpf: 'Xmat1aaaabb', alunoNascimento: new Date('2015-01-01T00:00:00Z'), dependenteId: null },
    });
    expect(prisma.dependente.deleteMany).toHaveBeenCalledWith({ where: { responsavelId: usuario.id } });
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: usuario.id },
      data: expect.objectContaining({
        nomeCompleto: 'Conta excluída',
        cpf: 'Xu1aaaabbbb',
        email: 'excluida-u1-aaaa-bbbb-cccc@excluida.invalid',
        dataNascimento: new Date('1990-01-01T00:00:00Z'),
        telefone: null,
        cidade: null,
        bairro: null,
        genero: null,
        ativo: false,
        resetPasswordTokenHash: null,
        emailConfirmacaoTokenHash: null,
        senhaAlteradaEm: expect.any(Date),
      }),
    });
    expect(prisma.user.update.mock.calls[0][0].data.passwordHash).not.toBe(usuario.passwordHash);
  });

  it('tira os nomes do texto da linha do tempo das inscrições e matrículas', async () => {
    prisma.integranteInscricao.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { id: 'ig1-aaaa-bbbb', inscricaoId: 'i1', cpf: '1', nomeCompleto: 'Lucas Menor', dataNascimento: new Date('2012-08-30T00:00:00Z'), userId: null, dependenteId: null },
    ]);
    prisma.matricula.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { id: 'mat1-aaaa-bbbb', alunoNome: 'Theo Costa', alunoNascimento: new Date('2015-03-02T00:00:00Z') },
    ]);
    prisma.dependente.findMany.mockResolvedValue([{ id: 'd1', nomeCompleto: 'Theo Costa' }]);
    prisma.inscricaoHistorico.findMany.mockResolvedValue([
      { id: 'h1', descricao: 'Lucas Menor entrou na equipe' },
      { id: 'h2', descricao: 'Inscrição criada' },
    ]);
    prisma.matriculaHistorico.findMany.mockResolvedValue([{ id: 'h3', descricao: 'Matrícula de Theo Costa criada por Marina Costa' }]);

    await service.excluirConta(usuario.id, SENHA);

    expect(prisma.inscricaoHistorico.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { inscricaoId: { in: ['i1'] } } }));
    expect(prisma.inscricaoHistorico.update).toHaveBeenCalledTimes(1);
    expect(prisma.inscricaoHistorico.update).toHaveBeenCalledWith({
      where: { id: 'h1' },
      data: { descricao: 'Participante removido entrou na equipe' },
    });
    expect(prisma.matriculaHistorico.update).toHaveBeenCalledWith({
      where: { id: 'h3' },
      data: { descricao: 'Matrícula de Participante removido criada por Participante removido' },
    });
  });

  it('apaga o comentário da pesquisa de satisfação das inscrições da pessoa (a nota fica, anônima)', async () => {
    await service.excluirConta(usuario.id, SENHA);
    expect(prisma.avaliacaoInscricao.updateMany).toHaveBeenCalledWith({
      where: { inscricao: { userId: usuario.id } },
      data: { comentario: null },
    });
  });

  it('pelo atendimento: exclui sem pedir a senha da pessoa e o e-mail diz que foi no atendimento', async () => {
    await service.excluirContaPeloAtendimento(usuario.id);
    expect(users.conferirSenha).not.toHaveBeenCalled();
    expect(ordem).toEqual(['anonimizar', 'arquivos']);
    const aviso = mail.avisar.mock.calls[0][0] as { para: string; paragrafos: string[] };
    expect(aviso.para).toBe(usuario.email);
    expect(aviso.paragrafos[0]).toContain('atendimento da Secretaria');
  });

  it('conta que não existe ou já foi excluída responde 404', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ ...usuario, ativo: false });
    await expect(service.excluirConta(usuario.id, SENHA)).rejects.toMatchObject({ status: 404 });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
