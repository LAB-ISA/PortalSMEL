import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CancelarMatriculaDto {
  @ApiPropertyOptional({ example: 'Mudamos de bairro.' })
  @IsOptional()
  @IsString({ message: 'Informe o motivo do cancelamento em formato de texto.' })
  @MaxLength(300, { message: 'O motivo do cancelamento deve ter no máximo 300 caracteres.' })
  motivo?: string;
}
