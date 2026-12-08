import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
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
import type { FotoCapa, Redes } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { SalvarRedesDto } from './dtos/salvar-redes.dto';
import { TrocarFotoCapaDto } from './dtos/trocar-foto-capa.dto';
import { ImagemRecebida, SiteService } from './site.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;

@ApiTags('Site (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin')
export class AdminSiteController {
  constructor(private readonly site: SiteService) {}

  @Put('fotos/:chave')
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
  @ApiOperation({ summary: 'Troca a foto de capa de uma página e apaga a antiga' })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { files: 1, fileSize: LIMITE_FOTO_BYTES },
    }),
  )
  trocarFoto(
    @Param('chave') chave: string,
    @Body() dto: TrocarFotoCapaDto,
    @UploadedFile() arquivo?: ImagemRecebida,
  ): Promise<FotoCapa> {
    return this.site.trocarFoto(chave, arquivo, dto.descricao);
  }

  @Delete('fotos/:chave')
  @HttpCode(204)
  @ApiOperation({ summary: 'Volta a página para a foto padrão do site' })
  removerFoto(@Param('chave') chave: string): Promise<void> {
    return this.site.removerFoto(chave);
  }

  @Put('redes')
  @ApiOperation({ summary: 'Salva o Instagram da Secretaria (null ou vazio apaga)' })
  salvarRedes(@Body() dto: SalvarRedesDto): Promise<Redes> {
    return this.site.salvarRedes(dto);
  }
}
