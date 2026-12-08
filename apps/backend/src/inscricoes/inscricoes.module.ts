import { Module } from '@nestjs/common';
import { DocumentosPessoaModule } from '../documentos-pessoa/documentos-pessoa.module';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { ConvitesController } from './convites.controller';
import { ConvitesService } from './convites.service';
import { FilaEsperaService } from './fila-espera.service';
import { InscricaoEstadoService } from './inscricao-estado.service';
import { InscricoesController } from './inscricoes.controller';
import { InscricoesService } from './inscricoes.service';
import { PrazosService } from './prazos.service';

@Module({
  imports: [UsersModule, DocumentosPessoaModule, MailModule],
  controllers: [InscricoesController, ConvitesController],
  providers: [InscricaoEstadoService, InscricoesService, FilaEsperaService, ConvitesService, PrazosService],
  exports: [InscricoesService, FilaEsperaService, PrazosService],
})
export class InscricoesModule {}
