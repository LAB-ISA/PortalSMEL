import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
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
import type { Noticia } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { memoryStorage } from 'multer';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { EditarNoticiaDto, SalvarNoticiaDto } from './dtos/salvar-noticia.dto';
import { TrocarImagemNoticiaDto } from './dtos/trocar-imagem-noticia.dto';
import { ImagemRecebida, NoticiasService } from './noticias.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;

@ApiTags('Notícias (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN)
@Controller('admin/noticias')
export class AdminNoticiasController {
  constructor(private readonly noticias: NoticiasService) {}

  @Get()
  @ApiOperation({ summary: 'Lista todas as notícias, inclusive os rascunhos' })
  listar(): Promise<Noticia[]> {
    return this.noticias.listarAdmin();
  }

  @Post()
  @ApiOperation({ summary: 'Cria uma notícia (slug gerado do título)' })
  criar(@Body() dto: SalvarNoticiaDto): Promise<Noticia> {
    return this.noticias.criar(dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edita a notícia (o slug não muda)' })
  editar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: EditarNoticiaDto,
  ): Promise<Noticia> {
    return this.noticias.editar(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Apaga a notícia e a foto dela' })
  remover(@Param('id', ParseUuidPtPipe) id: string): Promise<void> {
    return this.noticias.remover(id);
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
    summary: 'Troca a foto da notícia (JPG, PNG ou WebP até 5 MB) e apaga a antiga',
  })
  @UseInterceptors(
    FileInterceptor('arquivo', {
      storage: memoryStorage(),
      limits: { files: 1, fileSize: LIMITE_FOTO_BYTES },
    }),
  )
  trocarImagem(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: TrocarImagemNoticiaDto,
    @UploadedFile() arquivo?: ImagemRecebida,
  ): Promise<Noticia> {
    return this.noticias.trocarImagem(id, arquivo, dto.descricao);
  }
}
