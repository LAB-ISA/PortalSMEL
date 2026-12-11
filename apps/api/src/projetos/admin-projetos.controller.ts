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
import type { Projeto } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { EditarProjetoDto } from './dtos/editar-projeto.dto';
import { TrocarImagemProjetoDto } from './dtos/trocar-imagem-projeto.dto';
import { ProjetosService, ImagemRecebida } from './projetos.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;

// O painel só edita os textos e a foto. Criar/apagar projeto e turma, slug, ícone e
// publicação ficam no seed.
@ApiTags('Projetos (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/projetos')
export class AdminProjetosController {
  constructor(private readonly projetos: ProjetosService) {}

  @Get()
  @ApiOperation({ summary: 'Lista todos os projetos, inclusive os inativos' })
  listar(): Promise<Projeto[]> {
    return this.projetos.listarAdmin();
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita os textos do projeto (não muda o slug)' })
  editar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarProjetoDto,
  ): Promise<Projeto> {
    return this.projetos.editar(id, dto);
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
    summary: 'Troca a foto de capa do projeto (JPG, PNG ou WebP até 5 MB) e apaga a antiga',
  })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { files: 1, fileSize: LIMITE_FOTO_BYTES },
    }),
  )
  trocarImagem(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: TrocarImagemProjetoDto,
    @UploadedFile() arquivo?: ImagemRecebida,
  ): Promise<Projeto> {
    return this.projetos.trocarImagem(id, arquivo, dto.descricao);
  }
}
