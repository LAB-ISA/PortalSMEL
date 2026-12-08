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
import type { DocumentoAnaliseAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { Response } from 'express';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { DocumentosPessoaService } from './documentos-pessoa.service';
import { AvaliarDocumentoPessoaDto } from './dtos/avaliar-documento-pessoa.dto';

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
  constructor(private readonly service: DocumentosPessoaService) {}

  @Get()
  @ApiOperation({
    summary: 'Lista documentos enviados (perfil, dependentes e inscrições) para análise',
  })
  listar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<DocumentoAnaliseAdmin[]> {
    return this.service.listarParaAdmin(admin);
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
    const arquivo = await this.service.obterArquivoParaAdmin(admin, id);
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
    summary: 'Aprova ou recusa um documento com motivo obrigatório na recusa',
  })
  avaliar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AvaliarDocumentoPessoaDto,
  ): Promise<DocumentoAnaliseAdmin> {
    return this.service.avaliarPorAdmin(admin, id, dto);
  }
}
