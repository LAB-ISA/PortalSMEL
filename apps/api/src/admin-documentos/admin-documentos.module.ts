import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { StorageModule } from '../common/storage/storage.module';
import { InscricoesModule } from '../inscricoes/inscricoes.module';
import { MailModule } from '../mail/mail.module';
import { MatriculasModule } from '../matriculas/matriculas.module';
import { AdminDocumentosPessoaController } from './admin-documentos.controller';
import { AdminDocumentosService } from './admin-documentos.service';
import { AdminTiposDocumentoController } from './admin-tipos-documento.controller';
import { TiposDocumentoAdminService } from './tipos-documento-admin.service';

@Module({
  imports: [
    AdminAuthModule,
    StorageModule,
    InscricoesModule,
    MatriculasModule,
    MailModule,
  ],
  controllers: [AdminDocumentosPessoaController, AdminTiposDocumentoController],
  providers: [AdminDocumentosService, TiposDocumentoAdminService],
  exports: [AdminDocumentosService],
})
export class AdminDocumentosModule {}
