import { ApiProperty, OmitType } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString, MaxLength, MinLength } from 'class-validator';
import { CreateCategoriaDto } from './create-categoria.dto';

/** Várias categorias com os mesmos ajustes: só o nome muda. */
export class CreateCategoriasLoteDto extends OmitType(CreateCategoriaDto, ['nome'] as const) {
  @ApiProperty({ example: ['Masculino Sub 12', 'Feminino Sub 12'], maxItems: 30 })
  @IsArray({ message: 'Informe os nomes das categorias em lista.' })
  @ArrayMinSize(1, { message: 'Informe pelo menos um nome.' })
  @ArrayMaxSize(30, { message: 'Crie no máximo 30 categorias de uma vez.' })
  @IsString({ each: true, message: 'Cada nome deve ser um texto.' })
  @MinLength(2, { each: true, message: 'Cada nome deve ter pelo menos 2 caracteres.' })
  @MaxLength(150, { each: true, message: 'Cada nome deve ter no máximo 150 caracteres.' })
  nomes!: string[];
}
