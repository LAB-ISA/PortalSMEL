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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Dependente } from '@festival-de-verao/shared-types';
import { ParseUuidPtPipe } from '../common/pipes/parse-uuid-pt.pipe';
import { CurrentUser } from '../users/decorators/current-user.decorator';
import { UserJwtGuard } from '../users/guards/user-jwt.guard';
import { AuthenticatedUser } from '../users/strategies/user-jwt.strategy';
import { DependentesService } from './dependentes.service';
import {
  AtualizarDependenteDto,
  CriarDependenteDto,
} from './dtos/salvar-dependente.dto';

@ApiTags('Dependentes (perfil do responsável)')
@ApiBearerAuth('user-jwt')
@UseGuards(UserJwtGuard)
@Controller('users/me/dependentes')
export class DependentesController {
  constructor(private readonly service: DependentesService) {}

  @Get()
  @ApiOperation({ summary: 'Lista os dependentes de quem está logado' })
  listar(@CurrentUser() user: AuthenticatedUser): Promise<Dependente[]> {
    return this.service.listar(user.id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Cadastra um dependente' })
  criar(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CriarDependenteDto,
  ): Promise<Dependente> {
    return this.service.criar(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualiza um dependente' })
  atualizar(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
    @Body() dto: AtualizarDependenteDto,
  ): Promise<Dependente> {
    return this.service.atualizar(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove um dependente e os documentos dele' })
  remover(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUuidPtPipe) id: string,
  ): Promise<void> {
    return this.service.remover(user.id, id);
  }
}
