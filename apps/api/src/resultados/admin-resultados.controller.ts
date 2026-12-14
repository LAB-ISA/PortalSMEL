import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { Resultado } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import type { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { SalvarResultadoDto } from './dtos/salvar-resultado.dto';
import { ResultadosService } from './resultados.service';

// O gestor só vê e lança resultado das modalidades que coordena (checado no serviço).
@ApiTags('Resultados (Admin)')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin')
export class AdminResultadosController {
  constructor(private readonly resultados: ResultadosService) {}

  @Get('resultados')
  @ApiQuery({ name: 'evento', required: true })
  @ApiOperation({ summary: 'Resultados do evento, inclusive rascunhos' })
  listar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query('evento') evento?: string,
  ): Promise<Resultado[]> {
    if (!evento) throw new BadRequestException('Informe o evento.');
    return this.resultados.listarAdmin(evento, admin);
  }

  @Get('resultados/inscritos')
  @ApiQuery({ name: 'evento', required: true })
  @ApiOperation({ summary: 'Inscritos confirmados por categoria (sugestões da classificação final)' })
  inscritos(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query('evento') evento?: string,
  ): Promise<Record<string, string[]>> {
    if (!evento) throw new BadRequestException('Informe o evento.');
    return this.resultados.inscritosDoEvento(evento, admin);
  }

  @Put('categorias/:id/resultado')
  @ApiOperation({ summary: 'Lança ou corrige o resultado de uma categoria' })
  salvar(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: SalvarResultadoDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<Resultado> {
    return this.resultados.salvar(id, dto, admin);
  }
}
