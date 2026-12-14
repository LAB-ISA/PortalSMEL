import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength, ValidateIf } from 'class-validator';

export class EditarFotoDto {
  @ApiPropertyOptional({ nullable: true, maxLength: 160 })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsString({ message: 'Informe a legenda em formato de texto.' })
  @MaxLength(160, { message: 'Legenda deve ter no máximo 160 caracteres.' })
  legenda?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'null = foto geral do evento (só admin)' })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID('all', { message: 'Modalidade inválida.' })
  modalidadeId?: string | null;
}
