import { Module } from '@nestjs/common';
import { StorageModule } from '../common/storage/storage.module';
import { DependentesModule } from '../dependentes/dependentes.module';
import { UsersModule } from '../users/users.module';
import { DocumentosPessoaController } from './documentos-pessoa.controller';
import { DocumentosPessoaService } from './documentos-pessoa.service';
import { TiposDocumentoController } from './tipos-documento.controller';

@Module({
  imports: [UsersModule, StorageModule, DependentesModule],
  controllers: [DocumentosPessoaController, TiposDocumentoController],
  providers: [DocumentosPessoaService],
  exports: [DocumentosPessoaService],
})
export class DocumentosPessoaModule {}
