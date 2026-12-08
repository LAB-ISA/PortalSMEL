import {
  Body,
  Controller,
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
  MatriculaCriada,
  MatriculaDetalhe,
  MatriculaResumo,
} from '@festival-de-verao/shared-types';
import { memoryStorage } from 'multer';
import { MAX_UPLOAD_BYTES } from '../common/constants/upload.constants';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import type { ArquivoRecebido } from '../documentos-pessoa/documentos-pessoa.service';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { CancelarMatriculaDto } from './dtos/cancelar-matricula.dto';
import { CriarMatriculaDto } from './dtos/criar-matricula.dto';
import { MatriculasService } from './matriculas.service';

@ApiTags('Matrículas')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('matriculas')
export class MatriculasController {
  constructor(private readonly service: MatriculasService) {}

  @Post()
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Matricula a própria pessoa ou um dependente numa turma (vaga ou lista de espera)' })
  criar(@CurrentUser() user: AuthenticatedUser, @Body() dto: CriarMatriculaDto): Promise<MatriculaCriada> {
    return this.service.criar(user.id, dto);
  }

  @Get('minhas')
  listarMinhas(@CurrentUser() user: AuthenticatedUser): Promise<MatriculaResumo[]> {
    return this.service.listarMinhas(user.id);
  }

  @Get('minhas/:id')
  buscarMinha(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<MatriculaDetalhe> {
    return this.service.buscarMinha(user.id, id);
  }

  @Put(':id/documentos/:tipoSlug')
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('arquivo', { storage: memoryStorage(), limits: { files: 1, fileSize: MAX_UPLOAD_BYTES } }),
  )
  enviarDocumento(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Param('tipoSlug') tipoSlug: string,
    @UploadedFile() arquivo?: ArquivoRecebido,
  ): Promise<DocumentoExigido[]> {
    return this.service.enviarDocumento(user.id, id, tipoSlug, arquivo);
  }

  @Post(':id/cancelar')
  @HttpCode(HttpStatus.OK)
  cancelar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: CancelarMatriculaDto,
  ): Promise<MatriculaDetalhe> {
    return this.service.cancelar(user.id, id, dto.motivo);
  }

  @Post(':id/confirmar-vaga')
  @HttpCode(HttpStatus.OK)
  confirmarVaga(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<MatriculaDetalhe> {
    return this.service.confirmarVaga(user.id, id);
  }
}
