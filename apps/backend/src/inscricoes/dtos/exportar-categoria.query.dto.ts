import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export type FormatoExportacao = 'csv' | 'pdf';

export class ExportarCategoriaQueryDto {
  @ApiPropertyOptional({
    enum: ['csv', 'pdf'],
    default: 'csv',
    example: 'csv',
  })
  @IsOptional()
  @IsIn(['csv', 'pdf'], {
    message: 'Formato inválido. Utilize "csv" ou "pdf".',
  })
  formato?: FormatoExportacao;
}
