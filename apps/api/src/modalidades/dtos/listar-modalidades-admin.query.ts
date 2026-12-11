import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ListarModalidadesAdminQuery {
  /** Slug do evento. */
  @IsOptional()
  @IsString({ message: 'evento deve ser o slug do evento.' })
  @MaxLength(120, { message: 'evento deve ter no máximo 120 caracteres.' })
  evento?: string;
}
