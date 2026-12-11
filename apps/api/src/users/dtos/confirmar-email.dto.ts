import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ConfirmarEmailDto {
  @ApiProperty({
    example: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    description: 'Token de confirmação recebido por e-mail',
  })
  @IsString({ message: 'Link de confirmação inválido.' })
  @IsNotEmpty({ message: 'Link de confirmação inválido.' })
  @MinLength(32, { message: 'Link de confirmação inválido.' })
  @MaxLength(128, { message: 'Link de confirmação inválido.' })
  token!: string;
}
