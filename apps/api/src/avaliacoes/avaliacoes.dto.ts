import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  COMENTARIO_AVALIACAO_MAX,
  NOTA_AVALIACAO_MAX,
  NOTA_AVALIACAO_MIN,
} from '@festival-de-verao/shared-types';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class AvaliarInscricaoDto {
  @ApiProperty({ minimum: NOTA_AVALIACAO_MIN, maximum: NOTA_AVALIACAO_MAX, example: 5 })
  @IsInt({ message: 'Escolha uma nota de 1 a 5.' })
  @Min(NOTA_AVALIACAO_MIN, { message: 'Escolha uma nota de 1 a 5.' })
  @Max(NOTA_AVALIACAO_MAX, { message: 'Escolha uma nota de 1 a 5.' })
  nota!: number;

  @ApiPropertyOptional({ maxLength: COMENTARIO_AVALIACAO_MAX })
  @IsOptional()
  @IsString({ message: 'Escreva o comentário em texto.' })
  @MaxLength(COMENTARIO_AVALIACAO_MAX, { message: `O comentário pode ter até ${COMENTARIO_AVALIACAO_MAX} caracteres.` })
  comentario?: string;
}

export class ResumoAvaliacoesQuery {
  @ApiProperty({ example: 'festival-de-verao-2027' })
  @IsString({ message: 'Informe o evento.' })
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Evento inválido.' })
  @MaxLength(120, { message: 'Evento inválido.' })
  evento!: string;
}
