import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminCancelarInscricaoDto {
  @ApiProperty({
    example: 'Documentação não enviada dentro do prazo após aviso da organização.',
    description: 'Motivo obrigatório para cancelamento administrativo',
  })
  @IsString({ message: 'Informe o motivo do cancelamento em formato de texto.' })
  @IsNotEmpty({ message: 'Motivo do cancelamento é obrigatório.' })
  @MinLength(5, {
    message: 'O motivo do cancelamento deve ter pelo menos 5 caracteres.',
  })
  @MaxLength(300, {
    message: 'O motivo do cancelamento deve ter no máximo 300 caracteres.',
  })
  motivo!: string;
}
