import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

/** Campos do multipart que acompanham a foto (o arquivo vem em `arquivo`). */
export class EnviarFotoDto {
  @ApiPropertyOptional({ description: 'Modalidade da foto; vazio = foto geral do evento (só admin)' })
  @IsOptional()
  @IsUUID('all', { message: 'Modalidade inválida.' })
  modalidadeId?: string;

  @ApiPropertyOptional({ maxLength: 160 })
  @IsOptional()
  @IsString({ message: 'Informe a legenda em formato de texto.' })
  @MaxLength(160, { message: 'Legenda deve ter no máximo 160 caracteres.' })
  legenda?: string;
}
