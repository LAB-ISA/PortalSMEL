import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SenhaForte } from '../../common/validators/senha-forte';

export class CreateGestorDto {
  @ApiProperty({ example: 'Coordenador Modalidade' })
  @IsString({ message: 'Informe o nome em formato de texto.' })
  @IsNotEmpty({ message: 'Nome é obrigatório.' })
  @MinLength(3, { message: 'Nome deve ter pelo menos 3 caracteres.' })
  @MaxLength(150, { message: 'Nome deve ter no máximo 150 caracteres.' })
  nome!: string;

  @ApiProperty({ example: 'gestor@email.com' })
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(180, { message: 'E-mail deve ter no máximo 180 caracteres.' })
  email!: string;

  @ApiProperty({ example: 'Praia2027', minLength: 8, maxLength: 100 })
  @IsString({ message: 'Informe uma senha em formato de texto.' })
  @SenhaForte()
  senha!: string;
}
