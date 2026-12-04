import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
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
  AdminInscricoesService,
  AtualizarPresencaResponse,
  CancelarAdminResponse,
  DashboardResumoResponse,
  InscricaoAdminItemResponse,
} from './admin-inscricoes.service';
import { AdminCancelarInscricaoDto } from './dtos/admin-cancelar-inscricao.dto';
import { AdminListarInscricoesQueryDto } from './dtos/admin-listar-inscricoes.query.dto';
import { AtualizarPresencaDto } from './dtos/atualizar-presenca.dto';
import { ExportarCategoriaQueryDto } from './dtos/exportar-categoria.query.dto';
import { ExportacaoCategoriaService } from './exportacao-categoria.service';

@ApiTags('Painel Admin — Dashboard, Inscrições & Exportação')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin')
export class AdminInscricoesController {
  constructor(
    private readonly adminInscricoesService: AdminInscricoesService,
    private readonly exportacaoCategoriaService: ExportacaoCategoriaService,
  ) {}

  @Get('dashboard/resumo')
  @ApiOperation({
    summary:
      'Retorna contadores agregados de vagas, status e pendências (+3 dias), filtrados por coordenador para gestores',
  })
  resumoDashboard(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<DashboardResumoResponse> {
    return this.adminInscricoesService.obterResumoDashboard(admin);
  }

  @Get('inscricoes')
  @ApiOperation({
    summary:
      'Lista inscrições do painel com filtros e busca (oculta CANCELADA por padrão e calcula diasPendente)',
  })
  listarInscricoes(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: AdminListarInscricoesQueryDto,
  ): Promise<InscricaoAdminItemResponse[]> {
    return this.adminInscricoesService.listarInscricoesAdmin(admin, query);
  }

  @Post('inscricoes/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Cancela inscrição com motivo obrigatório, limpa documentos e promove 1º da fila quando houver vaga real',
  })
  cancelarInscricao(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AdminCancelarInscricaoDto,
  ): Promise<CancelarAdminResponse> {
    return this.adminInscricoesService.cancelarPorAdmin(admin, id, dto);
  }

  @Patch('inscricoes/:id/presenca')
  @ApiOperation({
    summary:
      'Atualiza o status de presença no dia do evento (PENDENTE, PRESENTE ou FALTOU) sem alterar a fila',
  })
  atualizarPresenca(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AtualizarPresencaDto,
  ): Promise<AtualizarPresencaResponse> {
    return this.adminInscricoesService.atualizarPresenca(admin, id, dto);
  }

  @Get('categorias/:categoriaId/exportar')
  @ApiOperation({
    summary:
      'Exporta confirmadas + lista de espera da categoria em CSV (sanitizado contra formula injection) ou PDF',
  })
  async exportarCategoria(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('categoriaId', ParseUuidPtPipe) categoriaId: string,
    @Query() query: ExportarCategoriaQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const formato = query.formato ?? 'csv';
    const resultado = await this.exportacaoCategoriaService.exportarCategoria(
      admin,
      categoriaId,
      formato,
    );

    res.setHeader('Content-Type', resultado.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${resultado.nomeArquivo}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');

    return new StreamableFile(resultado.buffer);
  }
}
