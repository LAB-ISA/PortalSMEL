import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AvisoInscritosAdmin } from '@festival-de-verao/shared-types';
import { AdminRole } from '@prisma/client';
import { Throttle } from '@nestjs/throttler';
import { AdminRoles } from '../admin-auth/decorators/admin-roles.decorator';
import { CurrentAdmin } from '../admin-auth/decorators/current-admin.decorator';
import { AdminJwtGuard } from '../admin-auth/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admin-auth/guards/admin-roles.guard';
import { AuthenticatedAdmin } from '../admin-auth/strategies/admin-jwt.strategy';
import { AvisosService } from './avisos.service';
import { EnviarAvisoDto, ListarAvisosQueryDto } from './dtos/enviar-aviso.dto';

@ApiTags('Painel Admin — Avisos aos inscritos')
@ApiBearerAuth('admin-jwt')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
@AdminRoles(AdminRole.ADMIN, AdminRole.GESTOR_MODALIDADE)
@Controller('admin/avisos')
export class AvisosController {
  constructor(private readonly service: AvisosService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Manda um aviso por e-mail aos inscritos de uma modalidade ou categoria (ou só conta, com previa)' })
  enviar(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: EnviarAvisoDto) {
    return this.service.enviar(admin, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Histórico dos avisos do evento, com quem mandou e a situação dos envios' })
  listar(@CurrentAdmin() admin: AuthenticatedAdmin, @Query() query: ListarAvisosQueryDto): Promise<AvisoInscritosAdmin[]> {
    return this.service.listar(admin, query.evento);
  }
}
