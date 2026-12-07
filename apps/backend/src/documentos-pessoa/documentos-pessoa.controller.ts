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
import {
  DocumentoPessoaResumo,
  DocumentosDoPerfil,
} from '@festival-de-verao/shared-types';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import {
  ArquivoRecebido,
  DocumentosPessoaService,
} from './documentos-pessoa.service';
import { EnviarDocumentoPessoaDto } from './dtos/enviar-documento-pessoa.dto';

const DEFAULT_MAX_UPLOAD_BYTES = 1_048_576;
const configuredMaxUploadBytes = Number(process.env.MAX_UPLOAD_SIZE_BYTES);
const MAX_UPLOAD_BYTES =
  Number.isFinite(configuredMaxUploadBytes) && configuredMaxUploadBytes > 0
    ? configuredMaxUploadBytes
    : DEFAULT_MAX_UPLOAD_BYTES;

/** filename ASCII de reserva + filename* em UTF-8 (nomes com acento). */
function contentDisposition(nome: string): string {
  const ascii = nome.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`;
}

@ApiTags('Documentos do perfil')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('users/me/documentos')
export class DocumentosPessoaController {
  constructor(private readonly service: DocumentosPessoaService) {}

  @Get()
  @ApiOperation({
    summary: 'Documentos do perfil de quem está logado e dos dependentes',
  })
  listar(@CurrentUser() user: AuthenticatedUser): Promise<DocumentosDoPerfil> {
    return this.service.listar(user.id);
  }

  @Put(':tipoSlug')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo'],
      properties: {
        dependenteId: { type: 'string', format: 'uuid' },
        arquivo: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({
    summary:
      'Envia ou substitui um documento reaproveitável (valida o conteúdo e MAX_UPLOAD_SIZE_BYTES)',
  })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { files: 1, fileSize: MAX_UPLOAD_BYTES },
    }),
  )
  enviar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('tipoSlug') tipoSlug: string,
    @Body() dto: EnviarDocumentoPessoaDto,
    @UploadedFile() arquivo?: ArquivoRecebido,
  ): Promise<DocumentoPessoaResumo> {
    return this.service.enviar(user.id, tipoSlug, dto.dependenteId, arquivo);
  }

  @Get(':id/arquivo')
  @ApiOperation({ summary: 'Abre o arquivo de um documento do próprio perfil' })
  async baixar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.service.abrirArquivo(user.id, id);
    res.setHeader('Content-Type', arquivo.mimeType);
    res.setHeader('Content-Disposition', contentDisposition(arquivo.nomeArquivo));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(arquivo.stream);
  }
}
