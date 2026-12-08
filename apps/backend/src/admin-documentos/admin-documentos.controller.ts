import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { DocumentoAnaliseAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { Response } from 'express';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { AdminDocumentosService } from './admin-documentos.service';
import {
  AdminListarDocumentosQueryDto,
  AvaliarDocumentoPessoaDto,
} from './dtos/admin-documentos.dto';

function contentDisposition(nome: string): string {
  const ascii = nome.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(nome)}`;
}

@ApiTags('Documentos (Mesa Avaliadora Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/documentos-pessoa')
export class AdminDocumentosPessoaController {
  constructor(private readonly service: AdminDocumentosService) {}

  @Get()
  @ApiOperation({
    summary:
      'Lista documentos enviados (perfil, dependentes, menores autorizados, inscrições e matrículas) para análise',
  })
  listar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: AdminListarDocumentosQueryDto = {},
  ): Promise<DocumentoAnaliseAdmin[]> {
    return this.service.listar(admin, query);
  }

  @Get(':id/arquivo')
  @ApiOperation({
    summary: 'Faz streaming seguro do documento para conferência no painel',
  })
  async baixar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.service.obterArquivo(admin, id);
    res.setHeader('Content-Type', arquivo.mimeType);
    res.setHeader(
      'Content-Disposition',
      contentDisposition(arquivo.nomeArquivo),
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(arquivo.stream);
  }

  @Patch(':id/avaliar')
  @ApiOperation({
    summary:
      'Aprova ou recusa um documento, recalculando inscrições e matrículas afetadas e enviando e-mail',
  })
  avaliar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AvaliarDocumentoPessoaDto,
  ): Promise<DocumentoAnaliseAdmin> {
    return this.service.avaliar(admin, id, dto);
  }
}
