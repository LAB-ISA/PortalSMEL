import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentoStatus } from '@prisma/client';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const STATUS_AVALIACAO_PERMITIDOS = [
  DocumentoStatus.APROVADO,
  DocumentoStatus.RECUSADO,
] as const;

export class AvaliarDocumentoDto {
  @ApiProperty({
    enum: STATUS_AVALIACAO_PERMITIDOS,
    example: DocumentoStatus.APROVADO,
  })
  @IsIn(STATUS_AVALIACAO_PERMITIDOS, {
    message: 'Informe APROVADO ou RECUSADO para avaliar o documento.',
  })
  status!: 'APROVADO' | 'RECUSADO';

  @ApiPropertyOptional({
    example: 'Documento ilegível. Envie uma foto nítida frente e verso.',
    nullable: true,
    description: 'Obrigatório quando status for RECUSADO (mínimo 5 caracteres)',
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o motivo da recusa em formato de texto.' })
  @MaxLength(300, {
    message: 'O motivo da recusa deve ter no máximo 300 caracteres.',
  })
  motivoRecusa?: string | null;
}
