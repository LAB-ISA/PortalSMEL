import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { ChecklistEstrutura, ItemEstrutura, TarefaEstrutura } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import {
  CriarItemEstruturaDto,
  CriarTarefaEstruturaDto,
  EditarItemEstruturaDto,
  EditarTarefaEstruturaDto,
} from './estrutura.dto';
import { EstruturaService } from './estrutura.service';

@ApiTags('Estrutura do evento (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin')
export class EstruturaController {
  constructor(private readonly estrutura: EstruturaService) {}

  @Get('eventos/:slug/estrutura')
  @ApiOperation({ summary: 'Checklist de estrutura do evento (material, tarefas e camisas por tamanho)' })
  obter(@Param('slug') slug: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ChecklistEstrutura> {
    return this.estrutura.obter(slug.slice(0, 120), admin);
  }

  @Post('eventos/:slug/estrutura/itens')
  @ApiOperation({ summary: 'Adiciona um item de material' })
  criarItem(@Param('slug') slug: string, @Body() dto: CriarItemEstruturaDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ItemEstrutura> {
    return this.estrutura.criarItem(slug.slice(0, 120), dto, admin);
  }

  @Patch('estrutura/itens/:id')
  @ApiOperation({ summary: 'Edita um item (quantidade, situação, fornecedor...)' })
  editarItem(@Param('id', ParseUuidPtPipe) id: string, @Body() dto: EditarItemEstruturaDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<ItemEstrutura> {
    return this.estrutura.editarItem(id, dto, admin);
  }

  @Delete('estrutura/itens/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Apaga um item' })
  removerItem(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<void> {
    return this.estrutura.removerItem(id, admin);
  }

  @Post('eventos/:slug/estrutura/tarefas')
  @ApiOperation({ summary: 'Adiciona uma tarefa' })
  criarTarefa(@Param('slug') slug: string, @Body() dto: CriarTarefaEstruturaDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<TarefaEstrutura> {
    return this.estrutura.criarTarefa(slug.slice(0, 120), dto, admin);
  }

  @Patch('estrutura/tarefas/:id')
  @ApiOperation({ summary: 'Edita uma tarefa ou marca como feita' })
  editarTarefa(@Param('id', ParseUuidPtPipe) id: string, @Body() dto: EditarTarefaEstruturaDto, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<TarefaEstrutura> {
    return this.estrutura.editarTarefa(id, dto, admin);
  }

  @Delete('estrutura/tarefas/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Apaga uma tarefa' })
  removerTarefa(@Param('id', ParseUuidPtPipe) id: string, @CurrentAdmin() admin: AuthenticatedAdmin): Promise<void> {
    return this.estrutura.removerTarefa(id, admin);
  }
}
