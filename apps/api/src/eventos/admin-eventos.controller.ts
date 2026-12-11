import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Put,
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
import type { Evento } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { EditarEventoDto } from './dtos/editar-evento.dto';
import { TrocarImagemEventoDto } from './dtos/trocar-imagem-evento.dto';
import { EventosService, ImagemRecebida } from './eventos.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;

// O painel só edita textos, datas e a foto. Criar/apagar evento, slug, aparência e
// publicação ficam no seed.
@ApiTags('Eventos (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/eventos')
export class AdminEventosController {
  constructor(private readonly eventos: EventosService) {}

  @Get()
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary: 'Lista os eventos, inclusive os despublicados (gestor de modalidade vê só os eventos das suas modalidades)',
  })
  listar(@CurrentAdmin() admin: AuthenticatedAdmin): Promise<Evento[]> {
    return this.eventos.listarAdmin(admin.role === AdminRole.GESTOR_MODALIDADE ? admin.id : undefined);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita textos e datas do evento (não muda o slug)' })
  editar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarEventoDto,
  ): Promise<Evento> {
    return this.eventos.editar(id, dto);
  }

  @Put(':id/imagem')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['arquivo', 'descricao'],
      properties: {
        arquivo: { type: 'string', format: 'binary' },
        descricao: { type: 'string', maxLength: 160 },
      },
    },
  })
  @ApiOperation({
    summary: 'Troca a foto de capa do evento (JPG, PNG ou WebP até 5 MB) e apaga a antiga',
  })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { files: 1, fileSize: LIMITE_FOTO_BYTES },
    }),
  )
  trocarImagem(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: TrocarImagemEventoDto,
    @UploadedFile() arquivo?: ImagemRecebida,
  ): Promise<Evento> {
    return this.eventos.trocarImagem(id, arquivo, dto.descricao);
  }
}
