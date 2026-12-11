import { Global, Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { HistoricoController } from './historico.controller';
import { HistoricoService } from './historico.service';

// Global: qualquer controller do painel registra ações sem importar o módulo.
@Global()
@Module({
  imports: [AdminAuthModule],
  controllers: [HistoricoController],
  providers: [HistoricoService],
  exports: [HistoricoService],
})
export class HistoricoModule {}
