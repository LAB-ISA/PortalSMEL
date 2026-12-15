import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TAMANHO_MAX_FOTO_GALERIA, type FotoGaleriaAdmin, type GaleriaEventoAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { EditarFotoDto } from './dtos/editar-foto.dto';
import { EnviarFotoDto } from './dtos/enviar-foto.dto';
import { GaleriaService } from './galeria.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = TAMANHO_MAX_FOTO_GALERIA;

@ApiTags('Galeria de fotos (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin')
export class AdminGaleriaController {
  constructor(private readonly galeria: GaleriaService) {}

  @Get('eventos/:id/fotos')
  @ApiOperation({ summary: 'Fotos do evento no painel (o gestor vê só as das modalidades dele)' })
  listar(
    @Param('id', ParseUuidPtPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<GaleriaEventoAdmin> {
    return this.galeria.listarAdmin(id, admin);
  }

  @Post('eventos/:id/fotos')
  @HttpCode(HttpStatus.CREATED)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo'],
      properties: {
        arquivo: { type: 'string', format: 'binary' },
        modalidadeId: { type: 'string' },
        legenda: { type: 'string', maxLength: 160 },
      },
    },
  })
  @ApiOperation({ summary: 'Envia uma foto à galeria (JPG, PNG ou WebP até 5 MB; até 200 por evento)' })
  @UseInterceptors(FileInterceptor('arquivo', { storage: memoryStorage(), limits: { files: 1, fileSize: LIMITE_FOTO_BYTES } }))
  enviar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EnviarFotoDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @UploadedFile() arquivo?: { buffer: Buffer },
  ): Promise<FotoGaleriaAdmin> {
    return this.galeria.enviar(id, arquivo, dto, admin);
  }

  @Patch('fotos-galeria/:id')
  @ApiOperation({ summary: 'Muda a legenda ou a modalidade da foto' })
  editar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarFotoDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<FotoGaleriaAdmin> {
    return this.galeria.editar(id, dto, admin);
  }

  @Delete('fotos-galeria/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a foto da galeria e apaga os arquivos' })
  remover(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<void> {
    return this.galeria.remover(id, admin);
  }
}
