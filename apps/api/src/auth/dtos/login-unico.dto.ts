import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class LoginUnicoDto {
  @ApiProperty({ example: 'pessoa@email.com' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email!: string;

  @ApiProperty({
    example: '',
    description: 'Senha da conta (cidadão ou organização)',
  })
  @IsString({ message: 'Informe uma senha em formato de texto.' })
  @IsNotEmpty({ message: 'Senha é obrigatória.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  senha!: string;

  @ApiPropertyOptional({ description: 'Token do aparelho lembrado do painel (cookie aparelho_painel)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  aparelho?: string;
}
