import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SenhaForte } from '../../common/validators/senha-forte';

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
    example: 'Praia2027',
    minLength: 8,
    maxLength: 100,
  })
  @IsString({ message: 'Informe a nova senha em formato de texto.' })
  @SenhaForte()
  novaSenha!: string;
}
