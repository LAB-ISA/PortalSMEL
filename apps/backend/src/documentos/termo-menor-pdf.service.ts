import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';

@Injectable()
export class TermoMenorPdfService {
  async gerarModeloEmBranco(): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50,
        info: {
          Title: 'Termo de Autorização para Menor — Festival de Verão de Saquarema',
          Author: 'Secretaria Municipal de Esporte, Lazer e Turismo de Saquarema',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .text('PREFEITURA MUNICIPAL DE SAQUAREMA', { align: 'center' });
      doc
        .fontSize(11)
        .text('SECRETARIA MUNICIPAL DE ESPORTE, LAZER E TURISMO', {
          align: 'center',
        });
      doc.moveDown(0.6);
      doc
        .fontSize(14)
        .text('TERMO DE AUTORIZAÇÃO E RESPONSABILIDADE PARA MENOR DE 18 ANOS', {
          align: 'center',
        });
      doc
        .font('Helvetica')
        .fontSize(10)
        .text('Festival de Verão de Saquarema', { align: 'center' });

      doc.moveDown(1.5);

      doc.font('Helvetica-Bold').fontSize(11).text('1. DADOS DO RESPONSÁVEL LEGAL');
      doc.moveDown(0.4);
      doc
        .font('Helvetica')
        .fontSize(10)
        .text('Nome completo: ______________________________________________________________')
        .moveDown(0.5)
        .text('CPF: _________________________    RG: _________________________')
        .moveDown(0.5)
        .text('Telefone / WhatsApp: _________________________    Parentesco: __________________')
        .moveDown(0.5)
        .text('Endereço completo: __________________________________________________________');

      doc.moveDown(1.2);

      doc.font('Helvetica-Bold').fontSize(11).text('2. DADOS DO(A) ATLETA MENOR DE IDADE');
      doc.moveDown(0.4);
      doc
        .font('Helvetica')
        .fontSize(10)
        .text('Nome completo: ______________________________________________________________')
        .moveDown(0.5)
        .text('CPF: _________________________    Data de nascimento: ____/____/________')
        .moveDown(0.5)
        .text('Modalidade: ___________________________    Categoria: ________________________');

      doc.moveDown(1.2);

      doc.font('Helvetica-Bold').fontSize(11).text('3. DECLARAÇÃO E AUTORIZAÇÃO');
      doc.moveDown(0.4);
      doc
        .font('Helvetica')
        .fontSize(10)
        .text(
          'Declaro, na qualidade de responsável legal pelo(a) atleta acima identificado(a), que AUTORIZO sua participação no Festival de Verão de Saquarema, organizado pela Secretaria Municipal de Esporte, Lazer e Turismo.',
          { align: 'justify' },
        )
        .moveDown(0.6)
        .text(
          'Declaro ainda que o(a) menor encontra-se em plenas condições físicas e de saúde para a prática da modalidade escolhida, assumindo total responsabilidade por sua participação, bem como ciência do regulamento oficial do evento e da utilização dos dados pessoais exclusivamente para fins de inscrição, organização e prestação de contas (LGPD).',
          { align: 'justify' },
        )
        .moveDown(0.6)
        .text(
          'Anexo a este termo cópia legível do meu documento oficial com foto para conferência da assinatura pela organização.',
          { align: 'justify' },
        );

      doc.moveDown(2.2);

      doc
        .font('Helvetica')
        .fontSize(10)
        .text('Saquarema/RJ, ______ de ________________________ de ________.', {
          align: 'right',
        });

      doc.moveDown(3);

      doc
        .text('____________________________________________________________', {
          align: 'center',
        })
        .moveDown(0.3)
        .font('Helvetica-Bold')
        .text('Assinatura do Responsável Legal', { align: 'center' })
        .font('Helvetica')
        .fontSize(9)
        .text('(Conforme documento oficial com foto anexado)', {
          align: 'center',
        });

      doc.end();
    });
  }
}
