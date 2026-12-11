import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { InscricoesModule } from '../inscricoes/inscricoes.module';
import { AdminModalidadesController } from './admin-modalidades.controller';
import { ModalidadesService } from './modalidades.service';

@Module({
  imports: [AdminAuthModule, InscricoesModule],
  controllers: [AdminModalidadesController],
  providers: [ModalidadesService],
  exports: [ModalidadesService],
})
export class ModalidadesModule {}
