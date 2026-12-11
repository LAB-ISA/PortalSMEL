import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RespostaLoginUnico } from '@festival-de-verao/shared-types';
import { AuthService } from './auth.service';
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
  login(@Body() dto: LoginUnicoDto): Promise<RespostaLoginUnico> {
    return this.authService.login(dto);
  }
}
