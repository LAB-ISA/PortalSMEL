import { ApiProperty } from '@nestjs/swagger';
import { PresencaStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class AtualizarPresencaDto {
  @ApiProperty({
    enum: PresencaStatus,
    example: PresencaStatus.PRESENTE,
  })
  @IsEnum(PresencaStatus, {
    message: 'Status de presença inválido (use PENDENTE, PRESENTE ou FALTOU).',
  })
  presencaDia!: PresencaStatus;
}
