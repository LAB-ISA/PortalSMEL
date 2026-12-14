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
  Put,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { TrocarImagemEventoDto } from '../eventos/dtos/trocar-imagem-evento.dto';
import { HistoricoService } from '../historico/historico.service';
import { CreateCategoriaDto } from './dtos/create-categoria.dto';
import { CreateCategoriasLoteDto } from './dtos/create-categorias-lote.dto';
import { CreateModalidadeDto } from './dtos/create-modalidade.dto';
import { ListarModalidadesAdminQuery } from './dtos/listar-modalidades-admin.query';
import { UpdateCategoriaDto } from './dtos/update-categoria.dto';
import { UpdateModalidadeDto } from './dtos/update-modalidade.dto';
import {
  AtualizarCategoriaResponse,
  CategoriaDisponibilidadeDto,
  ModalidadeAdminDto,
  ModalidadesService,
} from './modalidades.service';

/** Mesmo teto do ImagensPublicasService (5 MB); o multer corta antes de ler tudo. */
const LIMITE_FOTO_BYTES = 5 * 1024 * 1024;

@ApiTags('Modalidades & Categorias (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@Controller('admin')
export class AdminModalidadesController {
  constructor(
    private readonly modalidadesService: ModalidadesService,
    private readonly historico: HistoricoService,
  ) {}

  @Get('modalidades')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Lista modalidades e categorias do painel administrativo (filtradas por coordenador para GESTOR_MODALIDADE)',
  })
  @ApiQuery({ name: 'evento', required: false, description: 'Slug do evento' })
  listar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query() query: ListarModalidadesAdminQuery,
  ): Promise<ModalidadeAdminDto[]> {
    return this.modalidadesService.listarAdmin(admin, query.evento);
  }

  @Post('modalidades')
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({
    summary:
      'Cria uma modalidade num evento existente, com a aparência padrão (exclusivo ADMIN)',
  })
  criarModalidade(
    @Body() dto: CreateModalidadeDto,
  ): Promise<ModalidadeAdminDto> {
    return this.modalidadesService.criarModalidade(dto);
  }

  @Patch('modalidades/:id')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Atualiza dados de uma modalidade (ADMIN ou o gestor que a coordena; só ADMIN troca o coordenador)',
  })
  async atualizarModalidade(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: UpdateModalidadeDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ModalidadeAdminDto> {
    const antes = dto.documentos ? await this.historico.documentosDaModalidade(id) : null;
    const m = await this.modalidadesService.atualizarModalidade(id, dto, admin);
    // O formulário manda a lista toda a cada salvar: só registra quando ela mudou de verdade.
    if (antes && antes.join('|') !== m.documentos.join('|')) {
      const nomes = await this.historico.nomesDosTipos(m.documentos);
      await this.historico.registrar(admin, {
        tipo: 'documentos_alterados',
        alvo: 'modalidade',
        alvoId: m.id,
        descricao: `Documentos pedidos em ${m.nome}: ${nomes.length ? nomes.join(', ') : 'nenhum'}`,
      });
    }
    return m;
  }

  @Put('modalidades/:id/imagem')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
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
    summary:
      'Troca a foto de capa da modalidade (JPG, PNG ou WebP até 5 MB; ADMIN ou o gestor que a coordena) e apaga a antiga',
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
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @UploadedFile() arquivo?: { buffer: Buffer },
  ): Promise<{ imagem: string | null; imagemDescricao: string }> {
    return this.modalidadesService.trocarImagem(id, arquivo, dto.descricao, admin);
  }

  @Delete('modalidades/:id/imagem')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({ summary: 'Tira a foto de capa enviada pelo painel (o site volta para a padrão)' })
  removerImagem(
    @Param('id', ParseUuidPtPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<void> {
    return this.modalidadesService.removerImagem(id, admin);
  }

  @Post('modalidades/:modalidadeId/categorias')
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Cria uma categoria em uma modalidade (ADMIN ou o gestor que a coordena)',
  })
  criarCategoria(
    @Param('modalidadeId', ParseUuidPtPipe) modalidadeId: string,
    @Body() dto: CreateCategoriaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<CategoriaDisponibilidadeDto> {
    return this.modalidadesService.criarCategoria(modalidadeId, dto, admin);
  }

  @Post('modalidades/:modalidadeId/categorias/lote')
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({ summary: 'Cria várias categorias com os mesmos ajustes, numa transação (tudo ou nada)' })
  criarCategoriasEmLote(
    @Param('modalidadeId', ParseUuidPtPipe) modalidadeId: string,
    @Body() dto: CreateCategoriasLoteDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<CategoriaDisponibilidadeDto[]> {
    return this.modalidadesService.criarCategoriasEmLote(modalidadeId, dto, admin);
  }

  @Patch('categorias/:id')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Atualiza categoria, trava atletasMin/atletasMax com inscritos e confirma promoção de fila ao aumentar limiteVagas (ADMIN ou o gestor que coordena a modalidade)',
  })
  async atualizarCategoria(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: UpdateCategoriaDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<AtualizarCategoriaResponse> {
    const antes = dto.limiteVagas !== undefined ? await this.historico.vagasDaCategoria(id) : null;
    const c = await this.modalidadesService.atualizarCategoria(id, dto, admin);
    if (antes !== null && antes !== c.limiteVagas) {
      const promovidas = c.inscricoesPromovidas.length;
      await this.historico.registrar(admin, {
        tipo: 'vagas_alteradas',
        alvo: 'categoria',
        alvoId: c.id,
        descricao:
          `Vagas de ${c.nome}: de ${antes} para ${c.limiteVagas}` +
          (promovidas ? ` (${promovidas} da fila ganharam a vaga)` : ''),
      });
    }
    return c;
  }

  @Delete('categorias/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Remove uma categoria sem nenhuma inscrição (ADMIN ou o gestor que coordena a modalidade)',
  })
  removerCategoria(
    @Param('id', ParseUuidPtPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<void> {
    return this.modalidadesService.removerCategoria(id, admin);
  }
}
