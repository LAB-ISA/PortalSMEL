import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { MensagemApi } from '@festival-de-verao/shared-types';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { SELECT_BLOQUEIO_LOGIN } from '../common/utils/bloqueio-login.util';
import { StorageService } from '../common/storage/storage.service';
import { InscricoesService } from '../inscricoes/inscricoes.service';
import { MailService } from '../mail/mail.service';
import { MatriculasService } from '../matriculas/matriculas.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';

const REMOVIDO = 'Participante removido';
const MOTIVO = 'A pessoa excluiu a conta no portal';
const ENCERRADAS = ['CANCELADA', 'RECUSADA'] as const;
const BCRYPT_ROUNDS = 12;

/** CPF no lugar do real: 11 caracteres, únicos e que não são CPF (começam com X). */
const cpfAnonimo = (id: string) => `X${id.replace(/-/g, '').slice(0, 10)}`;

/** Só o ano de nascimento fica (para a faixa etária da prestação de contas). */
const soOAno = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), 0, 1));

/** Troca cada nome (do maior para o menor) por "Participante removido". */
function semNomes(texto: string, nomes: string[]): string {
  return nomes.reduce((t, nome) => t.split(nome).join(REMOVIDO), texto);
}

/**
 * Exclusão da conta pelo titular (LGPD). A linha do usuário não pode ser apagada (inscrições e matrículas apontam para
 * ela e a prestação de contas precisa dos números), então a conta é anonimizada e os documentos são apagados.
 */
@Injectable()
export class LgpdService {
  private readonly logger = new Logger(LgpdService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly storage: StorageService,
    private readonly inscricoes: InscricoesService,
    private readonly matriculas: MatriculasService,
    private readonly mail: MailService,
  ) {}

  async excluirConta(userId: string, senha: string): Promise<MensagemApi> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        nomeCompleto: true,
        email: true,
        passwordHash: true,
        ativo: true,
        dataNascimento: true,
        ...SELECT_BLOQUEIO_LOGIN,
      },
    });
    if (!user || !user.ativo) throw new NotFoundException('Conta não encontrada.');
    // Mesmo bloqueio por tentativas do login: quem erra a senha demais é barrado.
    await this.users.conferirSenha(user, await bcrypt.compare(senha, user.passwordHash));

    await this.excluirConfirmada(user, 'Sua conta no portal da Secretaria de Esporte e Lazer de Saquarema foi excluída, como você pediu.');
    return { message: 'Conta excluída. Seus documentos foram apagados.' };
  }

  /**
   * Exclusão pedida à Secretaria (telefone ou balcão): o admin geral confirma no painel, sem a senha da pessoa.
   * Faz o mesmo que a exclusão pelo portal.
   */
  async excluirContaPeloAtendimento(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, nomeCompleto: true, email: true, ativo: true, dataNascimento: true },
    });
    if (!user || !user.ativo) throw new NotFoundException('Conta não encontrada.');
    await this.excluirConfirmada(
      user,
      'Sua conta no portal da Secretaria de Esporte e Lazer de Saquarema foi excluída pelo atendimento da Secretaria, como você pediu.',
    );
  }

  private async excluirConfirmada(
    user: { id: string; nomeCompleto: string; email: string; dataNascimento: Date },
    primeiroParagrafo: string,
  ): Promise<void> {
    await this.encerrarParticipacoes(user.id);
    // Hash de uma senha que ninguém conhece: a conta não entra mais. Calculado fora da transação (é lento).
    const passwordHash = await bcrypt.hash(randomBytes(24).toString('hex'), BCRYPT_ROUNDS);
    const arquivos = await this.prisma.$transaction((tx) => this.anonimizar(tx, user, passwordHash));
    await this.storage.excluirArquivos(arquivos);

    await this.mail.avisar({
      para: user.email,
      nome: user.nomeCompleto,
      assunto: 'Sua conta foi excluída',
      paragrafos: [
        primeiroParagrafo,
        'Suas inscrições e matrículas ativas foram canceladas e seus documentos foram apagados. Só ficaram números anônimos, sem nome nem CPF, para a prestação de contas.',
        'Se não foi você, procure a Secretaria. Você pode criar uma conta nova quando quiser.',
      ],
    });
    this.logger.log(`Conta ${user.id} excluída (anonimizada).`);
  }

  /** Cancela o que está ativo (a vaga volta para a fila) e tira a pessoa das equipes de outros responsáveis. */
  private async encerrarParticipacoes(userId: string): Promise<void> {
    const proprias = await this.prisma.inscricao.findMany({
      where: { userId, status: { notIn: [...ENCERRADAS] } },
      select: { id: true },
    });
    for (const i of proprias) await this.inscricoes.cancelar(userId, i.id, MOTIVO);

    const matriculas = await this.prisma.matricula.findMany({
      where: { userId, status: { not: 'CANCELADA' } },
      select: { id: true },
    });
    for (const m of matriculas) await this.matriculas.cancelar(userId, m.id, MOTIVO);

    const equipes = await this.prisma.integranteInscricao.findMany({
      where: {
        userId,
        ehResponsavel: false,
        inscricao: { userId: { not: userId }, status: { notIn: [...ENCERRADAS] } },
      },
      select: { id: true, inscricao: { select: { id: true, userId: true } } },
    });
    for (const e of equipes) await this.inscricoes.removerIntegrante(e.inscricao.userId, e.inscricao.id, e.id);
  }

  /** Anonimiza tudo numa transação só e devolve os arquivos para apagar depois dela. */
  private async anonimizar(
    tx: Prisma.TransactionClient,
    user: { id: string; nomeCompleto: string; dataNascimento: Date },
    passwordHash: string,
  ): Promise<string[]> {
    const { id } = user;
    const dependentes = await tx.dependente.findMany({ where: { responsavelId: id }, select: { id: true, nomeCompleto: true } });
    const depIds = dependentes.map((d) => d.id);

    // Só a própria pessoa, os dependentes e os menores sem conta das inscrições dela: adultos com conta que entraram
    // na equipe pelo link são donos dos próprios dados.
    const integrantes = await tx.integranteInscricao.findMany({
      where: {
        OR: [
          { userId: id },
          { dependenteId: { in: depIds } },
          { inscricao: { userId: id }, userId: null, dependenteId: null },
        ],
      },
      select: { id: true, inscricaoId: true, cpf: true, nomeCompleto: true, dataNascimento: true, userId: true, dependenteId: true },
    });
    const matriculas = await tx.matricula.findMany({
      where: { userId: id },
      select: { id: true, alunoNome: true, alunoNascimento: true },
    });
    const proprias = await tx.inscricao.findMany({ where: { userId: id }, select: { id: true } });

    // Documentos: do titular, dos dependentes e dos menores sem conta das inscrições dele.
    const cpfsMenores = integrantes.filter((i) => !i.userId && !i.dependenteId).map((i) => `C:${i.cpf}`);
    const documentos = await tx.documentoPessoa.findMany({
      where: {
        OR: [
          { donoChave: `U:${id}` },
          ...(depIds.length ? [{ donoChave: { in: depIds.map((d) => `D:${d}`) } }] : []),
          ...(cpfsMenores.length ? [{ donoChave: { in: cpfsMenores } }] : []),
        ],
      },
      select: { id: true, caminhoArquivo: true },
    });
    if (documentos.length) await tx.documentoPessoa.deleteMany({ where: { id: { in: documentos.map((d) => d.id) } } });

    // O nome some também do texto da linha do tempo.
    const nomes = [
      ...new Set([
        user.nomeCompleto,
        ...dependentes.map((d) => d.nomeCompleto),
        ...integrantes.map((i) => i.nomeCompleto),
        ...matriculas.map((m) => m.alunoNome),
      ]),
    ]
      .filter((n) => n.length >= 3)
      .sort((a, b) => b.length - a.length);
    const inscricaoIds = [...new Set([...integrantes.map((i) => i.inscricaoId), ...proprias.map((i) => i.id)])];
    await this.limparLinhaDoTempo(
      tx,
      inscricaoIds,
      matriculas.map((m) => m.id),
      nomes,
    );

    for (const i of integrantes) {
      await tx.integranteInscricao.update({
        where: { id: i.id },
        data: {
          nomeCompleto: REMOVIDO,
          cpf: cpfAnonimo(i.id),
          dataNascimento: soOAno(i.dataNascimento),
          userId: null,
          dependenteId: null,
          responsavelEmail: null,
          responsavelNome: null,
          responsavelCpf: null,
          responsavelParentesco: null,
          autorizacaoTokenHash: null,
        },
      });
    }
    await tx.inscricao.updateMany({
      where: { userId: id },
      data: { emergenciaNome: null, emergenciaTelefone: null, conviteToken: null },
    });
    // O comentário da pesquisa de satisfação pode ter dado pessoal; a nota fica para o resumo do evento.
    await tx.avaliacaoInscricao.updateMany({ where: { inscricao: { userId: id } }, data: { comentario: null } });
    for (const m of matriculas) {
      await tx.matricula.update({
        where: { id: m.id },
        data: { alunoNome: REMOVIDO, alunoCpf: cpfAnonimo(m.id), alunoNascimento: soOAno(m.alunoNascimento), dependenteId: null },
      });
    }
    await tx.dependente.deleteMany({ where: { responsavelId: id } });

    await tx.user.update({
      where: { id },
      data: {
        nomeCompleto: 'Conta excluída',
        cpf: cpfAnonimo(id),
        email: `excluida-${id}@excluida.invalid`,
        passwordHash,
        dataNascimento: soOAno(user.dataNascimento),
        telefone: null,
        cidade: null,
        bairro: null,
        genero: null,
        ativo: false,
        resetPasswordTokenHash: null,
        resetPasswordExpiresAt: null,
        emailConfirmacaoTokenHash: null,
        emailConfirmacaoExpiraEm: null,
        senhaAlteradaEm: new Date(),
      },
    });
    return documentos.map((d) => d.caminhoArquivo);
  }

  private async limparLinhaDoTempo(
    tx: Prisma.TransactionClient,
    inscricaoIds: string[],
    matriculaIds: string[],
    nomes: string[],
  ): Promise<void> {
    if (!nomes.length) return;
    if (inscricaoIds.length) {
      const linhas = await tx.inscricaoHistorico.findMany({
        where: { inscricaoId: { in: inscricaoIds } },
        select: { id: true, descricao: true },
      });
      for (const l of linhas) {
        const nova = semNomes(l.descricao, nomes);
        if (nova !== l.descricao) await tx.inscricaoHistorico.update({ where: { id: l.id }, data: { descricao: nova } });
      }
    }
    if (matriculaIds.length) {
      const linhas = await tx.matriculaHistorico.findMany({
        where: { matriculaId: { in: matriculaIds } },
        select: { id: true, descricao: true },
      });
      for (const l of linhas) {
        const nova = semNomes(l.descricao, nomes);
        if (nova !== l.descricao) await tx.matriculaHistorico.update({ where: { id: l.id }, data: { descricao: nova } });
      }
    }
  }
}
