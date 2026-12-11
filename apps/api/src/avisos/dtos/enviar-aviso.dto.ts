import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class EnviarAvisoDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Modalidade inválida.' })
  modalidadeId!: string;

  @ApiPropertyOptional({ description: 'Vazio = todas as categorias da modalidade.' })
  @IsOptional()
  @IsUUID('4', { message: 'Categoria inválida.' })
  categoriaId?: string;

  @ApiProperty({ example: 'Prova adiada por causa da chuva' })
  @Transform(aparar)
  @IsString({ message: 'Informe o assunto em texto.' })
  @IsNotEmpty({ message: 'Informe o assunto.' })
  @MinLength(3, { message: 'O assunto precisa de pelo menos 3 caracteres.' })
  @MaxLength(150, { message: 'O assunto pode ter no máximo 150 caracteres.' })
  assunto!: string;

  @ApiProperty()
  @Transform(aparar)
  @IsString({ message: 'Escreva a mensagem em texto.' })
  @MinLength(10, { message: 'A mensagem precisa de pelo menos 10 caracteres.' })
  @MaxLength(5000, { message: 'A mensagem pode ter no máximo 5000 caracteres.' })
  mensagem!: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean({ message: 'incluirListaEspera deve ser verdadeiro ou falso.' })
  incluirListaEspera?: boolean;

  @ApiPropertyOptional({ default: false, description: 'Só conta quantas pessoas recebem, sem enviar.' })
  @IsOptional()
  @IsBoolean({ message: 'previa deve ser verdadeiro ou falso.' })
  previa?: boolean;
}

export class ListarAvisosQueryDto {
  @ApiProperty({ example: 'festival-de-verao-2027' })
  @IsString({ message: 'Informe o evento.' })
  @IsNotEmpty({ message: 'Informe o evento.' })
  @MaxLength(120)
  evento!: string;
}
