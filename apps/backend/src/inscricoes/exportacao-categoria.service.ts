import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AdminRole, InscricaoStatus, PresencaStatus } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { FormatoExportacao } from './dtos/exportar-categoria.query.dto';

export interface ExportacaoCategoriaResult {
  buffer: Buffer;
  contentType: string;
  nomeArquivo: string;
}

interface LinhaExportacao {
  protocolo: string;
  status: InscricaoStatus;
  posicaoFila: number | null;
  presencaDia: PresencaStatus;
  nomeEquipe: string;
  ordem: number;
  nomeCompleto: string;
  cpf: string;
  dataNascimento: string;
  telefoneContato: string;
  emailContato: string;
  endereco: string;
  isMenorIdade: boolean;
  responsavelNome: string;
  responsavelCpf: string;
}

const REGEX_FORMULA_INJECTION = /^[\s]*[=+\-@]|^[\t\r]/;

/**
 * Neutraliza fórmulas maliciosas em planilhas (CSV Formula Injection) antes de aplicar aspas.
 */
export function sanitizarCelulaCsv(valor: unknown): string {
  const textoBruto = valor === null || valor === undefined ? '' : String(valor);
  const textoSeguro = REGEX_FORMULA_INJECTION.test(textoBruto)
    ? `'${textoBruto}`
    : textoBruto;
  const linhaUnica = textoSeguro.replace(/\r?\n/g, ' ');
  return `"${linhaUnica.replace(/"/g, '""')}"`;
}

function formatarDataPtBr(data: Date): string {
  const dia = String(data.getUTCDate()).padStart(2, '0');
  const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
  const ano = data.getUTCFullYear();
  return `${dia}/${mes}/${ano}`;
}

@Injectable()
export class ExportacaoCategoriaService {
  constructor(private readonly prisma: PrismaService) {}

  async exportarCategoria(
    admin: AuthenticatedAdmin,
    categoriaId: string,
    formato: FormatoExportacao,
  ): Promise<ExportacaoCategoriaResult> {
    const categoria = await this.prisma.categoria.findUnique({
      where: { id: categoriaId },
      select: {
        id: true,
        nome: true,
        slug: true,
        limiteVagas: true,
        atletasMin: true,
        atletasMax: true,
        modalidade: {
          select: {
            id: true,
            nome: true,
            slug: true,
            local: true,
            dataResumo: true,
            horarioResumo: true,
            coordenadorId: true,
          },
        },
        inscricoes: {
          where: {
            status: {
              in: [InscricaoStatus.CONFIRMADA, InscricaoStatus.LISTA_DE_ESPERA],
            },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            protocolo: true,
            status: true,
            presencaDia: true,
            nomeEquipe: true,
            integrantes: {
              orderBy: { ordem: 'asc' },
              select: {
                ordem: true,
                nomeCompleto: true,
                cpf: true,
                dataNascimento: true,
                telefoneContato: true,
                emailContato: true,
                endereco: true,
                isMenorIdade: true,
                responsavelNome: true,
                responsavelCpf: true,
              },
            },
          },
        },
      },
    });

    if (!categoria) {
      throw new NotFoundException('Categoria não encontrada.');
    }

    if (
      admin.role === AdminRole.GESTOR_MODALIDADE &&
      categoria.modalidade.coordenadorId !== admin.id
    ) {
      throw new ForbiddenException(
        'Você não tem permissão para exportar listas desta modalidade.',
      );
    }

    const confirmadas = categoria.inscricoes.filter(
      (i) => i.status === InscricaoStatus.CONFIRMADA,
    );
    const filaEspera = categoria.inscricoes.filter(
      (i) => i.status === InscricaoStatus.LISTA_DE_ESPERA,
    );

    const linhas: LinhaExportacao[] = [];
    const empilhar = (
      lista: typeof confirmadas,
      numerarFila: boolean,
    ): void => {
      lista.forEach((insc, idx) => {
        const posicaoFila = numerarFila ? idx + 1 : null;
        for (const intg of insc.integrantes) {
          linhas.push({
            protocolo: insc.protocolo,
            status: insc.status,
            posicaoFila,
            presencaDia: insc.presencaDia,
            nomeEquipe: insc.nomeEquipe || '',
            ordem: intg.ordem,
            nomeCompleto: intg.nomeCompleto,
            cpf: intg.cpf,
            dataNascimento: formatarDataPtBr(intg.dataNascimento),
            telefoneContato: intg.telefoneContato,
            emailContato: intg.emailContato,
            endereco: intg.endereco,
            isMenorIdade: intg.isMenorIdade,
            responsavelNome: intg.responsavelNome || '',
            responsavelCpf: intg.responsavelCpf || '',
          });
        }
      });
    };

    empilhar(confirmadas, false);
    empilhar(filaEspera, true);

    const slugSeguro = categoria.slug.replace(/[^a-z0-9_-]/gi, '');

    if (formato === 'pdf') {
      const pdfBuffer = await this.gerarPdf({
        modalidadeNome: categoria.modalidade.nome,
        categoriaNome: categoria.nome,
        local: categoria.modalidade.local,
        dataResumo: categoria.modalidade.dataResumo,
        horarioResumo: categoria.modalidade.horarioResumo,
        totalConfirmadas: confirmadas.length,
        totalFilaEspera: filaEspera.length,
        linhas,
      });

      return {
        buffer: pdfBuffer,
        contentType: 'application/pdf',
        nomeArquivo: `lista-${slugSeguro}.pdf`,
      };
    }

    const csvBuffer = this.gerarCsv(linhas);
    return {
      buffer: csvBuffer,
      contentType: 'text/csv; charset=utf-8',
      nomeArquivo: `lista-${slugSeguro}.csv`,
    };
  }

  private gerarCsv(linhas: LinhaExportacao[]): Buffer {
    const cabecalho = [
      'Protocolo',
      'Status',
      'Posição Fila',
      'Presença',
      'Equipe',
      'Ordem',
      'Atleta',
      'CPF',
      'Data Nascimento',
      'Telefone',
      'E-mail',
      'Endereço',
      'Menor de Idade',
      'Responsável Nome',
      'Responsável CPF',
    ];

    const registros = [
      cabecalho.map(sanitizarCelulaCsv).join(';'),
      ...linhas.map((l) =>
        [
          l.protocolo,
          l.status,
          l.posicaoFila ?? '',
          l.presencaDia,
          l.nomeEquipe,
          l.ordem,
          l.nomeCompleto,
          l.cpf,
          l.dataNascimento,
          l.telefoneContato,
          l.emailContato,
          l.endereco,
          l.isMenorIdade ? 'Sim' : 'Não',
          l.responsavelNome,
          l.responsavelCpf,
        ]
          .map(sanitizarCelulaCsv)
          .join(';'),
      ),
    ];

    // BOM UTF-8 para abertura correta com acentos no Excel em PT-BR
    return Buffer.from(`\uFEFF${registros.join('\r\n')}`, 'utf8');
  }

  private gerarPdf(dados: {
    modalidadeNome: string;
    categoriaNome: string;
    local: string;
    dataResumo: string;
    horarioResumo: string;
    totalConfirmadas: number;
    totalFilaEspera: number;
    linhas: LinhaExportacao[];
  }): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 40,
        info: {
          Title: `Lista de Inscritos — ${dados.modalidadeNome} (${dados.categoriaNome})`,
          Author: 'Festival de Verão de Saquarema',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .text('FESTIVAL DE VERÃO DE SAQUAREMA — LISTA OFICIAL', {
          align: 'center',
        });
      doc.moveDown(0.5);

      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .text(`${dados.modalidadeNome} — ${dados.categoriaNome}`);
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .text(`Local: ${dados.local}`)
        .text(`Data/Horário: ${dados.dataResumo} | ${dados.horarioResumo}`)
        .text(
          `Confirmadas: ${dados.totalConfirmadas} | Lista de espera: ${dados.totalFilaEspera}`,
        );

      doc.moveDown(1);

      const renderSecao = (titulo: string, itens: LinhaExportacao[]) => {
        doc.font('Helvetica-Bold').fontSize(11).text(titulo);
        doc.moveDown(0.3);

        if (itens.length === 0) {
          doc
            .font('Helvetica')
            .fontSize(9)
            .text('Nenhum registro nesta seção.');
          doc.moveDown(0.8);
          return;
        }

        for (const item of itens) {
          const prefixoFila = item.posicaoFila
            ? `[Fila #${item.posicaoFila}] `
            : '';
          const equipeTexto = item.nomeEquipe ? ` | Equipe: ${item.nomeEquipe}` : '';
          doc
            .font('Helvetica-Bold')
            .fontSize(9.5)
            .text(
              `${prefixoFila}${item.protocolo}${equipeTexto} — Presença: ${item.presencaDia} [  ]`,
            );
          doc
            .font('Helvetica')
            .fontSize(9)
            .text(
              `  Atleta #${item.ordem}: ${item.nomeCompleto} | CPF: ${item.cpf} | Nasc: ${item.dataNascimento} | Tel: ${item.telefoneContato}`,
            )
            .text(`  Endereço: ${item.endereco}`);
          if (item.isMenorIdade) {
            doc.text(
              `  Responsável Legal: ${item.responsavelNome} (CPF: ${item.responsavelCpf})`,
            );
          }
          doc.moveDown(0.4);
        }

        doc.moveDown(0.5);
      };

      renderSecao(
        '1. INSCRIÇÕES CONFIRMADAS',
        dados.linhas.filter((l) => l.status === InscricaoStatus.CONFIRMADA),
      );
      renderSecao(
        '2. LISTA DE ESPERA',
        dados.linhas.filter(
          (l) => l.status === InscricaoStatus.LISTA_DE_ESPERA,
        ),
      );

      doc.end();
    });
  }
}
