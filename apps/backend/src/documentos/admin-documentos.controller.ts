import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import { Response } from 'express';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import {
  DocumentoOperacaoResponse,
  DocumentosService,
} from './documentos.service';
import { AvaliarDocumentoDto } from './dtos/avaliar-documento.dto';

@ApiTags('Documentos (Mesa Avaliadora Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/documentos')
export class AdminDocumentosController {
  constructor(private readonly documentosService: DocumentosService) {}

  @Get(':documentoId/arquivo')
  @ApiOperation({
    summary:
      'Faz streaming seguro do documento para conferência do ADMIN ou gestor coordenador da modalidade',
  })
  async baixarDocumentoAdmin(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('documentoId', ParseUuidPtPipe) documentoId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.documentosService.obterArquivoParaAdmin(
      admin,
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

  @Patch(':id/avaliar')
  @ApiOperation({
    summary:
      'Aprova ou recusa um documento, registrando auditoria e recalculando status da inscrição',
  })
  avaliarDocumento(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AvaliarDocumentoDto,
  ): Promise<DocumentoOperacaoResponse> {
    return this.documentosService.avaliarDocumento(admin, id, dto);
  }
}
