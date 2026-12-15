import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { DocumentoExigido, InscricaoCriada, InscricaoDetalhe, PessoaBalcao } from '@festival-de-verao/shared-types';
import { AdminRole, Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { limparCpf, validarCpf } from '../common/utils/cpf.util';
import { calcularIdadeExataEmData, parseDataNascimentoUtc } from '../common/utils/idade.util';
import type { ArquivoRecebido } from '../documentos-pessoa/documentos-pessoa.service';
import { HistoricoService } from '../historico/historico.service';
import { DOMINIO_SEM_EMAIL, MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CriarPessoaBalcaoDto, InscreverBalcaoDto } from './dtos/balcao.dto';
import { InscricaoEstadoService } from './inscricao-estado.service';
import { InscricoesService } from './inscricoes.service';

const SELECT_PESSOA = { id: true, nomeCompleto: true, email: true, dataNascimento: true } as const;

/** E-mail para mostrar no balcão: só o começo e o domínio. Conta sem e-mail (endereço técnico) vira null. */
function mascararEmail(email: string): string | null {
  if (email.endsWith(`@${DOMINIO_SEM_EMAIL}`)) return null;
  const [usuario, dominio] = email.split('@');
  return `${usuario.slice(0, 2)}***@${dominio}`;
}

function pessoa(u: { id: string; nomeCompleto: string; email: string; dataNascimento: Date }): PessoaBalcao {
  return { id: u.id, nomeCompleto: u.nomeCompleto, dataNascimento: u.dataNascimento.toISOString().slice(0, 10), email: mascararEmail(u.email) };
}

/**
 * Inscrição no balcão: a organização encontra ou cria a conta da pessoa (pelo CPF) e faz a inscrição e o envio dos
 * documentos em nome dela, com as mesmas regras do site. O gestor só atua nas modalidades dele.
 */
@Injectable()
export class BalcaoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inscricoes: InscricoesService,
    private readonly estado: InscricaoEstadoService,
    private readonly mail: MailService,
    private readonly historico: HistoricoService,
  ) {}

  /** Acha a conta pelo CPF. Cada consulta achada vai para o histórico (quem buscou e quando), sem o CPF e sem o nome. */
  async buscarPessoa(cpfInformado: string, admin: { id: string; nome: string }): Promise<PessoaBalcao> {
    const cpf = limparCpf(cpfInformado);
    if (!validarCpf(cpf)) throw new BadRequestException('Informe um CPF válido.');
    const u = await this.prisma.user.findUnique({ where: { cpf }, select: { ...SELECT_PESSOA, ativo: true } });
    if (!u || !u.ativo) throw new NotFoundException('Nenhuma conta com este CPF. Cadastre a pessoa.');
    await this.historico.registrar(admin, {
      tipo: 'pessoa_consultada',
      alvo: 'pessoa',
      alvoId: u.id,
      descricao: 'Conta consultada pelo CPF no balcão.',
    });
    return pessoa(u);
  }

  async criarPessoa(_admin: AuthenticatedAdmin, dto: CriarPessoaBalcaoDto): Promise<PessoaBalcao> {
    const nomeCompleto = dto.nomeCompleto.trim().replace(/\s+/g, ' ');
    if (nomeCompleto.split(' ').length < 2) throw new BadRequestException('Informe nome e sobrenome.');
    const cpf = limparCpf(dto.cpf);
    if (!validarCpf(cpf)) throw new BadRequestException('Informe um CPF válido.');
    const dataNascimento = parseDataNascimentoUtc(dto.dataNascimento);
    if (calcularIdadeExataEmData(dataNascimento, new Date()) < 18) {
      throw new BadRequestException('No balcão, a conta é de um adulto (18 anos ou mais). Menores entram pela conta do responsável.');
    }
    const emailReal = dto.email?.trim().toLowerCase() || null;
    const email = emailReal ?? `${cpf}@${DOMINIO_SEM_EMAIL}`;

    const [existente, admin] = await Promise.all([
      this.prisma.user.findFirst({ where: { OR: [{ cpf }, { email }] }, select: { id: true } }),
      emailReal ? this.prisma.adminUser.findUnique({ where: { email: emailReal }, select: { id: true } }) : null,
    ]);
    if (existente || admin) throw new ConflictException('Já existe uma conta com este CPF ou e-mail. Busque pelo CPF.');

    const agora = new Date();
    // Senha aleatória que ninguém conhece: com e-mail, a pessoa cria a dela em "Esqueci a senha".
    const passwordHash = await bcrypt.hash(crypto.randomBytes(24).toString('base64url'), 12);
    let criado: { id: string; nomeCompleto: string; email: string; dataNascimento: Date };
    try {
      criado = await this.prisma.user.create({
        data: {
          nomeCompleto,
          cpf,
          email,
          passwordHash,
          dataNascimento,
          telefone: dto.telefone?.replace(/\D/g, '') || null,
          // Documento conferido pessoalmente no balcão; o aceite dos termos foi declarado ali.
          emailConfirmadoEm: agora,
          aceiteTermosEm: agora,
        },
        select: SELECT_PESSOA,
      });
    } catch (erro) {
      if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2002') {
        throw new ConflictException('Já existe uma conta com este CPF ou e-mail. Busque pelo CPF.');
      }
      throw erro;
    }
    if (emailReal) {
      await this.mail.avisar({
        para: emailReal,
        nome: nomeCompleto.split(' ')[0],
        assunto: 'Sua conta foi criada na Secretaria',
        paragrafos: [
          'A equipe da Secretaria de Esporte e Lazer criou a sua conta no portal, no atendimento presencial.',
          'Para acompanhar as suas inscrições pelo site, crie a sua senha em "Esqueci a senha", com este e-mail.',
        ],
        caminho: '/esqueci-senha',
        rotuloLink: 'Criar a minha senha',
      });
    }
    return pessoa(criado);
  }

  async inscrever(admin: AuthenticatedAdmin, dto: InscreverBalcaoDto): Promise<InscricaoCriada> {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id: dto.categoriaId },
      select: { modalidade: { select: { coordenadorId: true } } },
    });
    if (!categoria) throw new NotFoundException('Categoria não encontrada.');
    this.garantirPermissao(admin, categoria.modalidade.coordenadorId);
    const conta = await this.prisma.user.findUnique({ where: { id: dto.usuarioId }, select: { id: true, ativo: true } });
    if (!conta || !conta.ativo) throw new NotFoundException('Pessoa não encontrada.');

    const criada = await this.inscricoes.criar(conta.id, {
      categoriaId: dto.categoriaId,
      responsavelCompete: true,
      camiseta: dto.camiseta,
      emergenciaNome: dto.emergenciaNome,
      emergenciaTelefone: dto.emergenciaTelefone,
      aceiteRegulamento: true,
      aceiteTermo: true,
      aceiteImagem: dto.aceiteImagem,
      integrantes: [],
    });
    await this.estado.registrar(this.prisma, criada.id, 'balcao', `Feita no balcão por ${admin.nome}`);
    return criada;
  }

  async detalhe(admin: AuthenticatedAdmin, inscricaoId: string): Promise<InscricaoDetalhe> {
    const dono = await this.donoDaInscricao(admin, inscricaoId);
    return this.inscricoes.buscarMinha(dono, inscricaoId);
  }

  async enviarDocumento(
    admin: AuthenticatedAdmin,
    inscricaoId: string,
    integranteId: string,
    tipoSlug: string,
    arquivo: ArquivoRecebido | undefined,
  ): Promise<DocumentoExigido[]> {
    const dono = await this.donoDaInscricao(admin, inscricaoId);
    return this.inscricoes.enviarDocumento(dono, inscricaoId, integranteId, tipoSlug, arquivo);
  }

  private async donoDaInscricao(admin: AuthenticatedAdmin, inscricaoId: string): Promise<string> {
    const i = await this.prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: { userId: true, categoria: { select: { modalidade: { select: { coordenadorId: true } } } } },
    });
    if (!i) throw new NotFoundException('Inscrição não encontrada.');
    this.garantirPermissao(admin, i.categoria.modalidade.coordenadorId);
    return i.userId;
  }

  private garantirPermissao(admin: AuthenticatedAdmin, coordenadorId: string | null) {
    if (admin.role !== AdminRole.ADMIN && coordenadorId !== admin.id) {
      throw new ForbiddenException('Você só pode inscrever nas modalidades que coordena.');
    }
  }
}
