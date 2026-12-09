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
import type {
  DashboardEventoResumo,
  InscricaoPainelItem,
  PromocaoFilaManualResposta,
  RelatorioEventoAdmin,
  ResumoPendenciasEvento,
} from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { Response } from 'express';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { AdminPainelService } from './admin-painel.service';
import {
  AdminAtualizarPresencaDto,
  AdminCancelarInscricaoDto,
  AdminListarInscricoesQueryDto,
  AdminRelatorioEventoQueryDto,
  AdminResumoDashboardQueryDto,
} from './dtos/admin-painel.dto';

@ApiTags('Painel Admin — Inscrições, Fila e Relatórios')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin')
export class AdminPainelController {
  constructor(private readonly service: AdminPainelService) {}

  @Get('dashboard/pendencias-eventos')
  @ApiOperation({
    summary: 'Contadores reais de documentos pendentes e fila de espera por evento',
  })
  pendenciasEventos(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ResumoPendenciasEvento[]> {
    return this.service.obterPendenciasPorEvento(admin);
  }

  @Get('dashboard/resumo')
  @ApiOperation({
    summary: 'Resumo agregado de vagas e status do evento',
  })
  resumoDashboard(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: AdminResumoDashboardQueryDto = {},
  ): Promise<DashboardEventoResumo> {
    return this.service.obterResumoDashboard(admin, query.eventoSlug);
  }

  @Get('inscricoes')
  @ApiOperation({
    summary: 'Lista inscrições reais do evento para o painel administrativo',
  })
  listarInscricoes(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: AdminListarInscricoesQueryDto = {},
  ): Promise<InscricaoPainelItem[]> {
    return this.service.listarInscricoesAdmin(admin, query);
  }

  @Post('inscricoes/:id/cancelar')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancela inscrição com motivo obrigatório e promove próximo da fila',
  })
  cancelarInscricao(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AdminCancelarInscricaoDto,
  ) {
    return this.service.cancelarPorAdmin(admin, id, dto);
  }

  @Patch('inscricoes/:id/presenca')
  @ApiOperation({
    summary: 'Registra presença no dia da prova (PENDENTE, PRESENTE ou FALTOU)',
  })
  atualizarPresenca(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AdminAtualizarPresencaDto,
  ) {
    return this.service.atualizarPresenca(admin, id, dto);
  }

  @Post('inscricoes/:id/promover-fila')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Convoca manualmente inscrição da lista de espera quando houver vaga livre',
  })
  promoverDaFila(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<PromocaoFilaManualResposta> {
    return this.service.promoverDaFilaManual(admin, id);
  }

  @Get('eventos/:slug/relatorios')
  @ApiOperation({
    summary: 'Agregações reais de inscrições por dia, gênero, faixa etária e cidades',
  })
  relatorioEvento(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('slug') slug: string,
    @Query() query: AdminRelatorioEventoQueryDto = {},
  ): Promise<RelatorioEventoAdmin> {
    return this.service.obterRelatorioEvento(admin, slug, query);
  }

  @Get('eventos/:slug/exportar')
  @ApiOperation({ summary: 'Planilha (CSV) com todas as inscrições do evento, uma linha por atleta' })
  async exportarEvento(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('slug') slug: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.service.exportarEventoCsv(admin, slug);
    res.setHeader('Content-Type', arquivo.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${arquivo.nomeArquivo}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(arquivo.buffer);
  }

  @Get('categorias/:categoriaId/exportar')
  @ApiOperation({
    summary: 'Exporta lista real de inscritos e fila de espera da categoria em CSV',
  })
  async exportarCategoria(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('categoriaId', ParseUuidPtPipe) categoriaId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const arquivo = await this.service.exportarCategoriaCsv(admin, categoriaId);
    res.setHeader('Content-Type', arquivo.contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${arquivo.nomeArquivo}"`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    return new StreamableFile(arquivo.buffer);
  }
}
