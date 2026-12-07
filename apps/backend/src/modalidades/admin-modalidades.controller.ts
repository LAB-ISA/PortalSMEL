import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CreateCategoriaDto } from './dtos/create-categoria.dto';
import { CreateModalidadeDto } from './dtos/create-modalidade.dto';
import { UpdateCategoriaDto } from './dtos/update-categoria.dto';
import { UpdateModalidadeDto } from './dtos/update-modalidade.dto';
import {
  AtualizarCategoriaResponse,
  CategoriaDisponibilidadeDto,
  ModalidadeAdminDto,
  ModalidadesService,
} from './modalidades.service';

@ApiTags('Modalidades & Categorias (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@Controller('admin')
export class AdminModalidadesController {
  constructor(private readonly modalidadesService: ModalidadesService) {}

  @Get('modalidades')
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({
    summary:
      'Lista modalidades e categorias do painel administrativo (filtradas por coordenador para GESTOR_MODALIDADE)',
  })
  listar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<ModalidadeAdminDto[]> {
    return this.modalidadesService.listarAdmin(admin);
  }

  @Post('modalidades')
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({
    summary: 'Cria uma nova modalidade (exclusivo ADMIN)',
  })
  criarModalidade(
    @Body() dto: CreateModalidadeDto,
  ): Promise<ModalidadeAdminDto> {
    return this.modalidadesService.criarModalidade(dto);
  }

  @Patch('modalidades/:id')
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({
    summary:
      'Atualiza dados, status ativo ou coordenador de uma modalidade (exclusivo ADMIN)',
  })
  atualizarModalidade(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: UpdateModalidadeDto,
  ): Promise<ModalidadeAdminDto> {
    return this.modalidadesService.atualizarModalidade(id, dto);
  }

  @Post('modalidades/:modalidadeId/categorias')
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({
    summary: 'Cria uma nova categoria em uma modalidade (exclusivo ADMIN)',
  })
  criarCategoria(
    @Param('modalidadeId', ParseUuidPtPipe) modalidadeId: string,
    @Body() dto: CreateCategoriaDto,
  ): Promise<CategoriaDisponibilidadeDto> {
    return this.modalidadesService.criarCategoria(modalidadeId, dto);
  }

  @Patch('categorias/:id')
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({
    summary:
      'Atualiza categoria, trava atletasMin/atletasMax com inscritos e confirma promoção de fila ao aumentar limiteVagas (exclusivo ADMIN)',
  })
  atualizarCategoria(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: UpdateCategoriaDto,
  ): Promise<AtualizarCategoriaResponse> {
    return this.modalidadesService.atualizarCategoria(id, dto);
  }
}
