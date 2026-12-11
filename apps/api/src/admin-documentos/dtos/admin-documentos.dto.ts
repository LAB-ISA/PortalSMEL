import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
export { AvaliarDocumentoPessoaDto } from '../../documentos-pessoa/dtos/avaliar-documento-pessoa.dto';

export class AdminListarDocumentosQueryDto {
  @ApiPropertyOptional({
    example: 'festival-de-verao-2027',
    description:
      'Filtra apenas documentos vinculados a inscrições ativas deste evento. Omitir para listar todos (ADMIN).',
  })
  @IsOptional()
  @IsString({ message: 'Informe o slug do evento em formato de texto.' })
  @MaxLength(120, { message: 'Slug do evento inválido.' })
  eventoSlug?: string;

  @ApiPropertyOptional({
    example: 'surf',
    description:
      'Com eventoSlug, filtra só a modalidade deste slug. Documentos de matrícula em turma ficam de fora.',
  })
  @IsOptional()
  @IsString({ message: 'Informe o slug da modalidade em formato de texto.' })
  @MaxLength(120, { message: 'Slug da modalidade inválido.' })
  modalidadeSlug?: string;
}
