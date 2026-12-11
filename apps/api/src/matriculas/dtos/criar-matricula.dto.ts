import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class CriarMatriculaDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Turma inválida.' })
  turmaId!: string;

  @ApiPropertyOptional({ description: 'Dependente que vai fazer as aulas; sem ele, a matrícula é de quem está logado' })
  @IsOptional()
  @IsUUID('4', { message: 'Dependente inválido.' })
  dependenteId?: string;
}
