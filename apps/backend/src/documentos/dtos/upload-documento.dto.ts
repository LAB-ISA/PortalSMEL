import { ApiProperty } from '@nestjs/swagger';
import { DocumentoTipo } from '@prisma/client';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UploadDocumentoDto {
  @ApiProperty({
    example: 'REPRESENTANTE',
    description:
      '"REPRESENTANTE" (quando o representante não está na equipe) ou UUID do integrante',
  })
  @IsString({ message: 'Informe o identificador do destinatário do documento.' })
  @IsNotEmpty({ message: 'alvoChave é obrigatório.' })
  @MaxLength(50, { message: 'alvoChave inválido.' })
  alvoChave!: string;

  @ApiProperty({
    enum: DocumentoTipo,
    example: DocumentoTipo.IDENTIDADE,
    description: 'Tipo do documento obrigatório',
  })
  @IsEnum(DocumentoTipo, { message: 'Tipo de documento inválido.' })
  tipo!: DocumentoTipo;
}
