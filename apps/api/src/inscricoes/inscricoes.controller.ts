import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type {
  DocumentoExigido,
  InscricaoCriada,
  InscricaoDetalhe,
  InscricaoResumo,
} from '@festival-de-verao/shared-types';
import { memoryStorage } from 'multer';
import { MAX_UPLOAD_BYTES } from '../common/constants/upload.constants';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import type { ArquivoRecebido } from '../documentos-pessoa/documentos-pessoa.service';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { CancelarInscricaoDto } from './dtos/cancelar-inscricao.dto';
import { CriarInscricaoDto } from './dtos/criar-inscricao.dto';
import { IntegranteNovoDto } from './dtos/integrante.dto';
import { InscricoesService } from './inscricoes.service';

@ApiTags('Inscrições')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('inscricoes')
export class InscricoesController {
  constructor(private readonly service: InscricoesService) {}

  @Post()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Cria a inscrição (vaga ou lista de espera); dupla/equipe ganha o link de convite' })
  criar(@CurrentUser() user: AuthenticatedUser, @Body() dto: CriarInscricaoDto): Promise<InscricaoCriada> {
    return this.service.criar(user.id, dto);
  }

  @Get('minhas')
  listarMinhas(@CurrentUser() user: AuthenticatedUser): Promise<InscricaoResumo[]> {
    return this.service.listarMinhas(user.id);
  }

  @Get('minhas/:id')
  buscarMinha(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<InscricaoDetalhe> {
    return this.service.buscarMinha(user.id, id);
  }

  @Put(':id/integrantes/:integranteId/documentos/:tipoSlug')
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', { storage: memoryStorage(), limits: { files: 1, fileSize: MAX_UPLOAD_BYTES } }),
  )
  enviarDocumento(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('integranteId', ParseUuidPtPipe) integranteId: string,
    @Param('tipoSlug') tipoSlug: string,
    @UploadedFile() arquivo?: ArquivoRecebido,
  ): Promise<DocumentoExigido[]> {
    return this.service.enviarDocumento(user.id, id, integranteId, tipoSlug, arquivo);
  }

  @Post(':id/convite')
  @ApiOperation({ summary: 'Gera outro link de convite (o anterior para de valer)' })
  gerarConvite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<{ conviteToken: string }> {
    return this.service.gerarConvite(user.id, id);
  }

  @Post(':id/integrantes')
  @ApiOperation({ summary: 'Acrescenta um dependente ou um menor (autorizado pelo responsável legal)' })
  adicionarIntegrante(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: IntegranteNovoDto,
  ): Promise<InscricaoDetalhe> {
    return this.service.adicionarIntegrante(user.id, id, dto);
  }

  @Delete(':id/integrantes/:integranteId')
  removerIntegrante(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('integranteId', ParseUuidPtPipe) integranteId: string,
  ): Promise<InscricaoDetalhe> {
    return this.service.removerIntegrante(user.id, id, integranteId);
  }

  @Post(':id/integrantes/:integranteId/reenviar')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  reenviarAutorizacao(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('integranteId', ParseUuidPtPipe) integranteId: string,
  ): Promise<void> {
    return this.service.reenviarAutorizacao(user.id, id, integranteId);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: CancelarInscricaoDto,
  ): Promise<InscricaoDetalhe> {
    return this.service.cancelar(user.id, id, dto.motivo);
  }

  @Post(':id/sair')
  @HttpCode(HttpStatus.NO_CONTENT)
  sair(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUuidPtPipe) id: string): Promise<void> {
    return this.service.sairDaEquipe(user.id, id);
  }

  @Post(':id/confirmar-vaga')
  @HttpCode(HttpStatus.OK)
  confirmarVaga(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<InscricaoDetalhe> {
    return this.service.confirmarVaga(user.id, id);
  }
}
