import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { LIMITE_CONTROLE } from '../common/constants/limite-controle';
import { AdminRole } from '@prisma/client';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import {
  AdminAuthService,
  AuthAdminResponse,
  GestorResumoResponse,
} from './admin-auth.service';
import { AdminRoles } from './decorators/admin-roles.decorator';
import { CurrentAdmin } from './decorators/current-admin.decorator';
import { CreateGestorDto } from './dtos/create-gestor.dto';
import { UpdateGestorDto } from './dtos/update-gestor.dto';
import { LiberadoSemTrocarSenha } from './decorators/liberado-sem-trocar-senha.decorator';
import { TrocarSenhaAdminDto } from './dtos/trocar-senha-admin.dto';
import { AdminJwtGuard } from './guards/admin-jwt.guard';
import { AdminRolesGuard } from './guards/admin-roles.guard';
import { AuthenticatedAdmin } from './strategies/admin-jwt.strategy';

@ApiTags('Autenticação & Gestores (Admin)')
@Controller('admin')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Get('auth/me')
  @Throttle(LIMITE_CONTROLE)
  @UseGuards(AdminJwtGuard)
  @LiberadoSemTrocarSenha()
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary: 'Retorna o perfil do usuário administrativo autenticado',
  })
  perfil(
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ): Promise<AuthenticatedAdmin> {
    return this.adminAuthService.buscarPerfil(admin.id);
  }

  @Post('auth/sair')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AdminJwtGuard)
  @LiberadoSemTrocarSenha()
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({ summary: 'Encerra esta sessão do painel na API (o token deixa de valer antes de vencer)' })
  sair(@Headers('authorization') autorizacao: string): Promise<void> {
    return this.adminAuthService.sair(autorizacao);
  }

  @Post('auth/sair-de-todos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AdminJwtGuard)
  @LiberadoSemTrocarSenha()
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary: 'Encerra todas as sessões do painel desta pessoa (todos os aparelhos, inclusive este)',
  })
  sairDeTodos(@CurrentAdmin() admin: AuthenticatedAdmin): Promise<void> {
    return this.adminAuthService.sairDeTodos(admin.id);
  }

  @Patch('auth/senha')
  @UseGuards(AdminJwtGuard)
  @LiberadoSemTrocarSenha()
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary: 'Troca a própria senha (obrigatório depois de senha provisória); devolve token novo',
  })
  trocarSenha(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: TrocarSenhaAdminDto,
  ): Promise<AuthAdminResponse> {
    return this.adminAuthService.trocarSenha(admin.id, dto);
  }

  @Post('gestores')
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(AdminJwtGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary: 'Cria um gestor de modalidade (exclusivo ADMIN)',
  })
  criarGestor(@Body() dto: CreateGestorDto): Promise<GestorResumoResponse> {
    return this.adminAuthService.criarGestor(dto);
  }

  @Get('gestores')
  @UseGuards(AdminJwtGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary: 'Lista os gestores de modalidade cadastrados (exclusivo ADMIN)',
  })
  listarGestores(): Promise<GestorResumoResponse[]> {
    return this.adminAuthService.listarGestores();
  }

  @Patch('gestores/:id')
  @UseGuards(AdminJwtGuard, AdminRolesGuard)
  @AdminRoles(AdminRole.ADMIN)
  @ApiBearerAuth('admin-jwt')
  @ApiOperation({
    summary:
      'Atualiza nome, senha ou status ativo de um gestor (exclusivo ADMIN)',
  })
  atualizarGestor(
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: UpdateGestorDto,
  ): Promise<GestorResumoResponse> {
    return this.adminAuthService.atualizarGestor(id, dto);
  }
}
