import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RespostaCodigoPainel, RespostaLoginUnico } from '@festival-de-verao/shared-types';
import { AuthService } from './auth.service';
import { ConfirmarCodigoPainelDto, ReenviarCodigoPainelDto } from './dtos/codigo-painel.dto';
import { LoginUnicoDto } from './dtos/login-unico.dto';

@ApiTags('Autenticação Única')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({
    summary:
      'Autentica cidadão ou membro da organização pelo mesmo ponto de entrada',
  })
  login(@Body() dto: LoginUnicoDto, @Ip() ip: string): Promise<RespostaLoginUnico> {
    return this.authService.login(dto, ip);
  }

  @Post('login/codigo')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({ summary: 'Painel: confere o código enviado por e-mail e devolve o token e o aparelho lembrado' })
  confirmarCodigo(@Body() dto: ConfirmarCodigoPainelDto): Promise<RespostaCodigoPainel> {
    return this.authService.confirmarCodigo(dto);
  }

  @Post('login/codigo/reenviar')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 900_000 } })
  @ApiOperation({ summary: 'Painel: manda um código novo para o mesmo desafio (1 por minuto, até 3)' })
  reenviarCodigo(@Body() dto: ReenviarCodigoPainelDto): Promise<{ emailMascarado: string }> {
    return this.authService.reenviarCodigo(dto);
  }
}
