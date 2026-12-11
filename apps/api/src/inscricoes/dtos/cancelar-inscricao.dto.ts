import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelarInscricaoDto {
  @ApiPropertyOptional({
    example: 'Um dos atletas sofreu lesão e não poderá competir.',
    description: 'Motivo opcional informado pelo representante ao desistir',
  })
  @IsOptional()
  @IsString({ message: 'Informe o motivo do cancelamento em formato de texto.' })
  @MaxLength(300, {
    message: 'O motivo do cancelamento deve ter no máximo 300 caracteres.',
  })
  motivo?: string;
}
