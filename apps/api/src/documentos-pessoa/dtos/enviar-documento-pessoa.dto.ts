import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class EnviarDocumentoPessoaDto {
  @ApiPropertyOptional({
    description: 'Id do dependente; vazio = documento de quem está logado',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Dependente inválido.' })
  dependenteId?: string;
}
