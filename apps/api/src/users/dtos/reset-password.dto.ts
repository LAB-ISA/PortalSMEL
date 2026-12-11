import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class ResetPasswordDto {
  @ApiProperty({
    example: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    description: 'Token de recuperação recebido por e-mail',
  })
  @IsString({ message: 'Token de recuperação inválido.' })
  @IsNotEmpty({ message: 'Token de recuperação é obrigatório.' })
  @MinLength(32, { message: 'Token de recuperação inválido.' })
  @MaxLength(128, { message: 'Token de recuperação inválido.' })
  token!: string;

  @ApiProperty({
    example: 'senha123',
    minLength: 8,
    maxLength: 100,
  })
  @IsString({ message: 'Informe a nova senha em formato de texto.' })
  @MinLength(8, { message: 'A nova senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(100, { message: 'A nova senha deve ter no máximo 100 caracteres.' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'A senha precisa ter letras e números.',
  })
  novaSenha!: string;
}
