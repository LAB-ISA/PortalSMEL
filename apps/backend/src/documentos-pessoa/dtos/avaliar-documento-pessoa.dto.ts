import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DocumentoPessoaStatus } from '@prisma/client';
import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

const STATUS_PERMITIDOS = [
  DocumentoPessoaStatus.APROVADO,
  DocumentoPessoaStatus.RECUSADO,
] as const;

export class AvaliarDocumentoPessoaDto {
  @ApiProperty({
    enum: STATUS_PERMITIDOS,
    example: DocumentoPessoaStatus.APROVADO,
  })
  @IsIn(STATUS_PERMITIDOS, {
    message: 'Informe APROVADO ou RECUSADO para avaliar o documento.',
  })
  status!: 'APROVADO' | 'RECUSADO';

  @ApiPropertyOptional({
    example: 'Arquivo ilegível. Envie uma foto nítida.',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString({ message: 'Informe o motivo da recusa em formato de texto.' })
  @MaxLength(300, {
    message: 'O motivo da recusa deve ter no máximo 300 caracteres.',
  })
  motivoRecusa?: string | null;
}
