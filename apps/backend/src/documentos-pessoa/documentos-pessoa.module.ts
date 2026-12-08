import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { StorageModule } from '../common/storage/storage.module';
import { DependentesModule } from '../dependentes/dependentes.module';
import { UsersModule } from '../users/users.module';
import { AdminDocumentosPessoaController } from './admin-documentos-pessoa.controller';
import { DocumentosPessoaController } from './documentos-pessoa.controller';
import { DocumentosPessoaService } from './documentos-pessoa.service';
import { TiposDocumentoController } from './tipos-documento.controller';

@Module({
  imports: [UsersModule, AdminAuthModule, StorageModule, DependentesModule],
  controllers: [
    DocumentosPessoaController,
    AdminDocumentosPessoaController,
    TiposDocumentoController,
  ],
  providers: [DocumentosPessoaService],
  exports: [DocumentosPessoaService],
})
export class DocumentosPessoaModule {}
