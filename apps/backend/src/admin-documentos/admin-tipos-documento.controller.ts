import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { TipoDocumentoAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CreateTipoDocumentoDto, UpdateTipoDocumentoDto } from './dtos/tipo-documento.dto';
import { TiposDocumentoAdminService } from './tipos-documento-admin.service';

@ApiTags('Tipos de documento (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@Controller('admin/tipos-documento')
export class AdminTiposDocumentoController {
  constructor(private readonly service: TiposDocumentoAdminService) {}

  @Get()
  @AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
  @ApiOperation({ summary: 'Lista os tipos de documento, inclusive os desativados, e onde cada um é pedido' })
  listar(): Promise<TipoDocumentoAdmin[]> {
    return this.service.listar();
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Cria um tipo de documento (só a administração geral)' })
  criar(@Body() dto: CreateTipoDocumentoDto): Promise<TipoDocumentoAdmin> {
    return this.service.criar(dto);
  }

  @Patch(':id')
  @AdminRoles(AdminRole.ADMIN)
  @ApiOperation({ summary: 'Edita nome e descrição, ativa ou desativa (não desativa um tipo em uso)' })
  atualizar(@Param('id', ParseUuidPtPipe) id: string, @Body() dto: UpdateTipoDocumentoDto): Promise<TipoDocumentoAdmin> {
    return this.service.atualizar(id, dto);
  }
}
