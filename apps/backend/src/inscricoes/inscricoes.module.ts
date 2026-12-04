import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { UsersModule } from '../users/users.module';
import { AdminInscricoesController } from './admin-inscricoes.controller';
import { AdminInscricoesService } from './admin-inscricoes.service';
import { ExportacaoCategoriaService } from './exportacao-categoria.service';
import { FilaEsperaService } from './fila-espera.service';
import { InscricoesController } from './inscricoes.controller';
import { InscricoesService } from './inscricoes.service';

@Module({
  imports: [UsersModule, AdminAuthModule],
  controllers: [InscricoesController, AdminInscricoesController],
  providers: [
    InscricoesService,
    FilaEsperaService,
    AdminInscricoesService,
    ExportacaoCategoriaService,
  ],
  exports: [InscricoesService, FilaEsperaService],
})
export class InscricoesModule {}
