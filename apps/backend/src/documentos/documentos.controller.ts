import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DocumentoTipo } from '@prisma/client';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import {
  DocumentoOperacaoResponse,
  DocumentosService,
} from './documentos.service';
import { UploadDocumentoDto } from './dtos/upload-documento.dto';
import { TermoMenorPdfService } from './termo-menor-pdf.service';

interface ArquivoMultipartMemoria {
  buffer: Buffer;
  originalname?: string;
  mimetype?: string;
  size?: number;
}

const DEFAULT_MAX_UPLOAD_BYTES = 1_048_576;
const configuredMaxUploadBytes = Number(process.env.MAX_UPLOAD_SIZE_BYTES);
const MAX_UPLOAD_BYTES =
  Number.isFinite(configuredMaxUploadBytes) && configuredMaxUploadBytes > 0
    ? configuredMaxUploadBytes
    : DEFAULT_MAX_UPLOAD_BYTES;

@ApiTags('Documentos (Modelos & Upload do Representante)')
@Controller()
export class DocumentosController {
  constructor(
    private readonly documentosService: DocumentosService,
    private readonly termoMenorPdfService: TermoMenorPdfService,
  ) {}

  @Get('documentos/modelos/termo-menor')
  @ApiOperation({
    summary:
      'Gera em memória o PDF oficial em branco do Termo de Autorização de Menor (rota pública)',
  })
  async baixarModeloTermoMenor(
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const pdfBuffer = await this.termoMenorPdfService.gerarModeloEmBranco();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'inline; filename="termo-autorizacao-menor.pdf"',
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(pdfBuffer);
  }

  @Put('inscricoes/:id/documentos')
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['alvoChave', 'tipo', 'arquivo'],
      properties: {
        alvoChave: {
          type: 'string',
          example: 'REPRESENTANTE',
          description: '"REPRESENTANTE" ou UUID do integrante',
        },
        tipo: {
          type: 'string',
          enum: Object.values(DocumentoTipo),
          example: DocumentoTipo.IDENTIDADE,
        },
        arquivo: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiOperation({
    summary:
      'Envia ou substitui 1 documento obrigatório da inscrição (valida magic bytes e MAX_UPLOAD_SIZE_BYTES)',
  })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      // Mantém o limite multipart alinhado ao mesmo limite aplicado pelo StorageService.
      limits: { files: 1, fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  enviarDocumento(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) inscricaoId: string,
    @Body() dto: UploadDocumentoDto,
    @UploadedFile() arquivo?: ArquivoMultipartMemoria,
  ): Promise<DocumentoOperacaoResponse> {
    return this.documentosService.enviarDocumento(
      user.id,
      inscricaoId,
      dto,
      arquivo?.buffer,
    );
  }

  @Get('inscricoes/:inscricaoId/documentos/:documentoId/arquivo')
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiOperation({
    summary: 'Faz streaming autenticado de um documento da própria inscrição',
  })
  async baixarMeuDocumento(
    @CurrentUser() user: AuthenticatedUser,
    @Param('inscricaoId', ParseUuidPtPipe) inscricaoId: string,
    @Param('documentoId', ParseUuidPtPipe) documentoId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.documentosService.obterArquivoParaRepresentante(
      user.id,
      inscricaoId,
      documentoId,
    );

    res.setHeader('Content-Type', arquivo.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${arquivo.nomeDownload}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return new StreamableFile(arquivo.stream);
  }
}
