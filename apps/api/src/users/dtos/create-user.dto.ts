import { ApiProperty } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  Matches,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({
    example: 'Samuel',
    description: 'Nome completo do representante maior de 18 anos',
  })
  @IsString({ message: 'Informe o nome completo em formato de texto.' })
  @IsNotEmpty({ message: 'Nome completo é obrigatório.' })
  @MinLength(3, { message: 'Nome completo deve ter pelo menos 3 caracteres.' })
  @MaxLength(150, {
    message: 'Nome completo deve ter no máximo 150 caracteres.',
  })
  nomeCompleto!: string;

  @ApiProperty({
    example: '12345678909',
    description: 'CPF válido do representante (com ou sem máscara)',
  })
  @IsString({ message: 'Informe o CPF em formato de texto.' })
  @IsNotEmpty({ message: 'CPF é obrigatório.' })
  @MaxLength(14, { message: 'CPF deve ter no máximo 14 caracteres.' })
  cpf!: string;

  @ApiProperty({
    example: 'samuel@email.com',
    description: 'E-mail único usado para login do representante',
  })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(180, { message: 'E-mail deve ter no máximo 180 caracteres.' })
  email!: string;

  @ApiProperty({
    example: '2005-01-28',
    description:
      'Data de nascimento no formato YYYY-MM-DD (obrigatório >= 18 anos)',
  })
  @IsDateString(
    {},
    { message: 'Informe uma data de nascimento válida (YYYY-MM-DD).' },
  )
  dataNascimento!: string;

  @ApiProperty({
    example: 'senha123',
    minLength: 8,
    maxLength: 100,
    description: 'Senha de acesso com no mínimo 8 caracteres',
  })
  @IsString({ message: 'Informe uma senha em formato de texto.' })
  @MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' })
  @MaxLength(100, { message: 'A senha deve ter no máximo 100 caracteres.' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'A senha precisa ter letras e números.',
  })
  senha!: string;

  @ApiProperty({
    example: true,
    description:
      'Confirmação explícita do aceite dos termos de uso e política de privacidade',
  })
  @IsBoolean({
    message: 'Informe o aceite dos termos de uso e da política de privacidade.',
  })
  @Equals(true, {
    message: 'Você precisa aceitar os termos de uso e a política de privacidade.',
  })
  aceiteTermos!: boolean;
}
