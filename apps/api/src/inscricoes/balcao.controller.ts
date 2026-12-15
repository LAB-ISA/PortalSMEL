import { Body, Controller, Get, Param, Post, Put, Query, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { DocumentoExigido, InscricaoCriada, InscricaoDetalhe, PessoaBalcao } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { MAX_UPLOAD_BYTES } from '../common/constants/upload.constants';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import type { ArquivoRecebido } from '../documentos-pessoa/documentos-pessoa.service';
import { BalcaoService } from './balcao.service';
import { BuscarPessoaBalcaoQueryDto, CriarPessoaBalcaoDto, InscreverBalcaoDto } from './dtos/balcao.dto';

@ApiTags('Painel Admin — Inscrição no balcão')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/balcao')
export class BalcaoController {
  constructor(private readonly service: BalcaoService) {}

  @Get('pessoa')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Busca a conta da pessoa pelo CPF (e-mail mascarado; a consulta fica no histórico)' })
  buscarPessoa(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: BuscarPessoaBalcaoQueryDto,
  ): Promise<PessoaBalcao> {
    return this.service.buscarPessoa(query.cpf, admin);
  }

  @Post('pessoa')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria a conta da pessoa no atendimento presencial (e-mail opcional)' })
  criarPessoa(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: CriarPessoaBalcaoDto): Promise<PessoaBalcao> {
    return this.service.criarPessoa(admin, dto);
  }

  @Post('inscricoes')
  @ApiOperation({ summary: 'Inscreve a pessoa (que compete) numa categoria, com as regras do site' })
  inscrever(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: InscreverBalcaoDto): Promise<InscricaoCriada> {
    return this.service.inscrever(admin, dto);
  }

  @Get('inscricoes/:id')
  @ApiOperation({ summary: 'Detalhe da inscrição feita no balcão (documentos pedidos e situação)' })
  detalhe(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUuidPtPipe) id: string): Promise<InscricaoDetalhe> {
    return this.service.detalhe(admin, id);
  }

  @Put('inscricoes/:id/integrantes/:integranteId/documentos/:tipoSlug')
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @UseInterceptors(FileInterceptor('arquivo', { storage: memoryStorage(), limits: { files: 1, fileSize: MAX_UPLOAD_BYTES } }))
  enviarDocumento(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('integranteId', ParseUuidPtPipe) integranteId: string,
    @Param('tipoSlug') tipoSlug: string,
    @UploadedFile() arquivo?: ArquivoRecebido,
  ): Promise<DocumentoExigido[]> {
    return this.service.enviarDocumento(admin, id, integranteId, tipoSlug, arquivo);
  }
}
