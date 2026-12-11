import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class LoginUserDto {
  @ApiProperty({ example: 'samuel@email.com' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email!: string;

  @ApiProperty({ example: 'senha123' })
  @IsString({ message: 'Informe uma senha em formato de texto.' })
  @IsNotEmpty({ message: 'Senha é obrigatória.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  senha!: string;
}
