import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { StorageModule } from '../common/storage/storage.module';
import { UsersModule } from '../users/users.module';
import { AdminDocumentosController } from './admin-documentos.controller';
import { DocumentosController } from './documentos.controller';
import { DocumentosService } from './documentos.service';
import { TermoMenorPdfService } from './termo-menor-pdf.service';

@Module({
  imports: [AdminAuthModule, UsersModule, StorageModule],
  controllers: [DocumentosController, AdminDocumentosController],
  providers: [DocumentosService, TermoMenorPdfService],
  exports: [DocumentosService],
})
export class DocumentosModule {}
