import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Headers,
  HttpStatus,
  Ip,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  AuthUsuarioResposta,
  MensagemApi,
  PerfilUsuario,
} from '@festival-de-verao/shared-types';
import { CurrentUser } from './decorators/current-user.decorator';
import { AtualizarPerfilDto } from './dtos/atualizar-perfil.dto';
import { ConfirmarEmailDto } from './dtos/confirmar-email.dto';
import { CreateUserDto } from './dtos/create-user.dto';
import { ForgotPasswordDto } from './dtos/forgot-password.dto';
import { LoginUserDto } from './dtos/login-user.dto';
import { ReenviarConfirmacaoDto } from './dtos/reenviar-confirmacao.dto';
import { ResetPasswordDto } from './dtos/reset-password.dto';
import { UserJwtGuard } from './guards/user-jwt.guard';
import { AuthenticatedUser } from './strategies/user-jwt.strategy';
import { UsersService } from './users.service';

@ApiTags('Usuários (Representante 18+)')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('cadastro')
  @HttpCode(HttpStatus.CREATED)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({
    summary:
      'Cadastra uma conta (obrigatório >= 18 anos) e envia o link de confirmação de e-mail',
  })
  cadastrar(@Body() dto: CreateUserDto): Promise<MensagemApi> {
    return this.usersService.cadastrar(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({
    summary: 'Autentica o representante e retorna o JWT de acesso',
  })
  login(@Body() dto: LoginUserDto, @Ip() ip: string): Promise<AuthUsuarioResposta> {
    return this.usersService.login(dto, ip);
  }

  @Post('confirmar-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({
    summary: 'Confirma o e-mail com o token recebido e já devolve o JWT',
  })
  confirmarEmail(@Body() dto: ConfirmarEmailDto): Promise<AuthUsuarioResposta> {
    return this.usersService.confirmarEmail(dto);
  }

  @Post('reenviar-confirmacao')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({
    summary: 'Reenvia o link de confirmação (resposta igual exista ou não a conta)',
  })
  reenviarConfirmacao(
    @Body() dto: ReenviarConfirmacaoDto,
  ): Promise<MensagemApi> {
    return this.usersService.reenviarConfirmacao(dto);
  }

  @Get('me')
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiOperation({
    summary: 'Retorna os dados do representante autenticado',
  })
  perfil(@CurrentUser() user: AuthenticatedUser): Promise<PerfilUsuario> {
    return this.usersService.buscarPerfil(user.id);
  }

  @Post('me/sair')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiOperation({ summary: 'Encerra esta sessão na API (o token deixa de valer antes de vencer)' })
  sair(@Headers('authorization') autorizacao: string): Promise<void> {
    return this.usersService.sair(autorizacao);
  }

  @Post('me/sair-de-todos')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiOperation({
    summary: 'Encerra todas as sessões da conta (todos os aparelhos, inclusive este)',
  })
  sairDeTodos(@CurrentUser() user: AuthenticatedUser): Promise<void> {
    return this.usersService.sairDeTodos(user.id);
  }

  @Patch('me')
  @UseGuards(UserJwtGuard)
  @ApiBearerAuth('user-jwt')
  @ApiOperation({
    summary: 'Atualiza nome, telefone, cidade, bairro e gênero de quem está logado',
  })
  atualizarPerfil(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AtualizarPerfilDto,
  ): Promise<PerfilUsuario> {
    return this.usersService.atualizarPerfil(user.id, dto);
  }

  @Post('esqueci-senha')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 900_000 } })
  @ApiOperation({
    summary: 'Solicita envio de link para redefinição de senha por e-mail',
  })
  esqueciSenha(@Body() dto: ForgotPasswordDto): Promise<{ message: string }> {
    return this.usersService.solicitarRecuperacaoSenha(dto);
  }

  @Post('redefinir-senha')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({
    summary: 'Redefine a senha utilizando o token recebido por e-mail',
  })
  redefinirSenha(@Body() dto: ResetPasswordDto): Promise<{ message: string }> {
    return this.usersService.redefinirSenha(dto);
  }
}
