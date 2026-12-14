import { Module } from '@nestjs/common';
import { StorageModule } from '../common/storage/storage.module';
import { InscricoesModule } from '../inscricoes/inscricoes.module';
import { MailModule } from '../mail/mail.module';
import { MatriculasModule } from '../matriculas/matriculas.module';
import { UsersModule } from '../users/users.module';
import { LgpdController } from './lgpd.controller';
import { LgpdService } from './lgpd.service';
import { PrivacidadeController } from './privacidade.controller';
import { RetencaoDocumentosService } from './retencao-documentos.service';

@Module({
  imports: [UsersModule, InscricoesModule, MatriculasModule, MailModule, StorageModule],
  controllers: [LgpdController, PrivacidadeController],
  providers: [LgpdService, RetencaoDocumentosService],
  exports: [LgpdService],
})
export class LgpdModule {}
