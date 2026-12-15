import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { TIPOS_ACAO_ADMIN, type AlvoAcaoAdmin, type TipoAcaoAdmin } from '@festival-de-verao/shared-types';

const ALVOS: AlvoAcaoAdmin[] = ['documento', 'inscricao', 'categoria', 'modalidade', 'turma', 'matricula', 'pessoa', 'foto'];

export class ListarHistoricoQuery {
  @ApiPropertyOptional({ enum: TIPOS_ACAO_ADMIN })
  @IsOptional()
  @IsIn(TIPOS_ACAO_ADMIN, { message: 'Tipo de ação inválido.' })
  tipo?: TipoAcaoAdmin;

  @ApiPropertyOptional({ description: 'Quem fez' })
  @IsOptional()
  @IsUUID('all', { message: 'Pessoa inválida.' })
  adminId?: string;

  @ApiPropertyOptional({ enum: ALVOS })
  @IsOptional()
  @IsIn(ALVOS, { message: 'Alvo inválido.' })
  alvo?: AlvoAcaoAdmin;

  @ApiPropertyOptional({ description: 'Id do que foi mexido (com alvo)' })
  @IsOptional()
  @IsUUID('all', { message: 'Id inválido.' })
  alvoId?: string;

  @ApiPropertyOptional({ description: 'Procura na descrição (protocolo, nome, motivo)' })
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'Busca longa demais.' })
  busca?: string;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Página inválida.' })
  @Min(1, { message: 'Página inválida.' })
  @Max(10000, { message: 'Página inválida.' })
  pagina?: number;
}
