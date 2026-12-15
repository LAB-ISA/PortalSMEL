import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BUSCA_ATENDIMENTO_MIN, type MensagemApi, type PessoaAtendimento } from '@festival-de-verao/shared-types';
import { Prisma } from '@prisma/client';
import { bloqueioPorOrigem, DESBLOQUEAR_LOGIN } from '../common/utils/bloqueio-login.util';
import { HistoricoService } from '../historico/historico.service';
import { LgpdService } from '../lgpd/lgpd.service';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { mascararCpf } from '../common/utils/cpf.util';

const POR_BUSCA = 20;
const SEM_EMAIL = '.invalid';

const SELECT_PESSOA = {
  id: true,
  nomeCompleto: true,
  email: true,
  cpf: true,
  dataNascimento: true,
  telefone: true,
  emailConfirmadoEm: true,
  loginBloqueadoAte: true,
  ativo: true,
  createdAt: true,
  _count: { select: { dependentes: true } },
  inscricoes: { where: { status: { notIn: ['CANCELADA', 'RECUSADA'] } }, select: { id: true } },
  matriculas: { where: { status: { not: 'CANCELADA' } }, select: { id: true } },
} satisfies Prisma.UserSelect;

type LinhaPessoa = Prisma.UserGetPayload<{ select: typeof SELECT_PESSOA }>;
type Admin = { id: string; nome: string };

/** ***.456.789-** : o bastante para conferir com a pessoa no telefone, sem expor o CPF inteiro. */

/**
 * Atendimento no painel (só admin geral): achar a conta de quem procura a Secretaria e resolver o que a pessoa não
 * consegue sozinha (link de confirmação que não chegou, login bloqueado, pedido de exclusão da conta).
 */
@Injectable()
export class AtendimentoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly lgpd: LgpdService,
    private readonly historico: HistoricoService,
  ) {}

  async buscar(busca: string): Promise<PessoaAtendimento[]> {
    const termo = busca.trim();
    if (termo.length < BUSCA_ATENDIMENTO_MIN) {
      throw new BadRequestException(`Digite pelo menos ${BUSCA_ATENDIMENTO_MIN} letras ou números.`);
    }
    const digitos = termo.replace(/[.\-\s/]/g, '');
    const filtro: Prisma.UserWhereInput = /^\d+$/.test(digitos)
      ? { cpf: { contains: digitos } }
      : termo.includes('@')
        ? { email: { contains: termo.toLowerCase() } }
        : { nomeCompleto: { contains: termo } };

    const linhas = await this.prisma.user.findMany({
      where: { ativo: true, ...filtro },
      select: SELECT_PESSOA,
      orderBy: { nomeCompleto: 'asc' },
      take: POR_BUSCA,
    });
    return linhas.map((l) => this.paraPessoa(l));
  }

  async reenviarConfirmacao(id: string, admin: Admin): Promise<MensagemApi> {
    const pessoa = await this.achar(id);
    if (pessoa.email.endsWith(SEM_EMAIL)) {
      throw new ConflictException('Conta feita no balcão sem e-mail: não há para onde mandar o link.');
    }
    if (pessoa.emailConfirmadoEm) throw new ConflictException('O e-mail desta conta já está confirmado.');

    await this.users.reenviarConfirmacaoPeloAtendimento(id);
    await this.historico.registrar(admin, {
      tipo: 'confirmacao_reenviada',
      alvo: 'pessoa',
      alvoId: id,
      descricao: 'Link de confirmação de e-mail reenviado pelo atendimento.',
    });
    return { message: `Enviamos um novo link de confirmação para ${pessoa.email}.` };
  }

  async desbloquear(id: string, admin: Admin): Promise<MensagemApi> {
    await this.achar(id);
    await this.prisma.user.update({ where: { id }, data: DESBLOQUEAR_LOGIN });
    bloqueioPorOrigem.limparConta(`user:${id}`);
    await this.historico.registrar(admin, {
      tipo: 'conta_desbloqueada',
      alvo: 'pessoa',
      alvoId: id,
      descricao: 'Login desbloqueado pelo atendimento (tentativas zeradas).',
    });
    return { message: 'Login desbloqueado. A pessoa já pode entrar.' };
  }

  async excluir(id: string, admin: Admin): Promise<MensagemApi> {
    await this.achar(id);
    await this.lgpd.excluirContaPeloAtendimento(id);
    // Sem o nome: a conta acabou de ser anonimizada e o histórico não pode guardar o que a exclusão apagou.
    await this.historico.registrar(admin, {
      tipo: 'conta_excluida',
      alvo: 'pessoa',
      alvoId: id,
      descricao: 'Conta excluída a pedido da pessoa (LGPD), pelo atendimento.',
    });
    return { message: 'Conta excluída. Inscrições e matrículas ativas foram canceladas e os documentos apagados.' };
  }

  private async achar(id: string): Promise<LinhaPessoa> {
    const pessoa = await this.prisma.user.findUnique({ where: { id }, select: SELECT_PESSOA });
    if (!pessoa || !pessoa.ativo) throw new NotFoundException('Conta não encontrada.');
    return pessoa;
  }

  private paraPessoa(l: LinhaPessoa): PessoaAtendimento {
    const bloqueada = l.loginBloqueadoAte && l.loginBloqueadoAte.getTime() > Date.now() ? l.loginBloqueadoAte : null;
    return {
      id: l.id,
      nomeCompleto: l.nomeCompleto,
      email: l.email,
      cpfMascarado: mascararCpf(l.cpf),
      dataNascimento: l.dataNascimento.toISOString().slice(0, 10),
      telefone: l.telefone,
      emailConfirmado: Boolean(l.emailConfirmadoEm),
      semEmail: l.email.endsWith(SEM_EMAIL),
      bloqueadaAte: bloqueada ? bloqueada.toISOString() : null,
      criadaEm: l.createdAt.toISOString(),
      inscricoesAtivas: l.inscricoes.length,
      matriculasAtivas: l.matriculas.length,
      dependentes: l._count.dependentes,
    };
  }
}
