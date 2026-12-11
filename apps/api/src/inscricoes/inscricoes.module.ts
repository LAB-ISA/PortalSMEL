import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { DocumentosPessoaModule } from '../documentos-pessoa/documentos-pessoa.module';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { AdminPainelController } from './admin-painel.controller';
import { AdminPainelService } from './admin-painel.service';
import { BalcaoController } from './balcao.controller';
import { BalcaoService } from './balcao.service';
import { ConvitesController } from './convites.controller';
import { ConvitesService } from './convites.service';
import { FilaEsperaService } from './fila-espera.service';
import { InscricaoEstadoService } from './inscricao-estado.service';
import { InscricoesController } from './inscricoes.controller';
import { InscricoesService } from './inscricoes.service';
import { MudancaDocumentosService } from './mudanca-documentos.service';
import { PrazosService } from './prazos.service';

@Module({
  imports: [UsersModule, AdminAuthModule, DocumentosPessoaModule, MailModule],
  controllers: [InscricoesController, ConvitesController, AdminPainelController, BalcaoController],
  providers: [
    InscricaoEstadoService,
    InscricoesService,
    FilaEsperaService,
    ConvitesService,
    PrazosService,
    AdminPainelService,
    MudancaDocumentosService,
    BalcaoService,
  ],
  exports: [InscricoesService, FilaEsperaService, PrazosService, InscricaoEstadoService, MudancaDocumentosService],
})
export class InscricoesModule {}
