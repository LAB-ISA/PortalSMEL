import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { DocumentosPessoaModule } from '../documentos-pessoa/documentos-pessoa.module';
import { InscricoesModule } from '../inscricoes/inscricoes.module';
import { MailModule } from '../mail/mail.module';
import { UsersModule } from '../users/users.module';
import { AdminMatriculasController } from './admin-matriculas.controller';
import { MatriculasController } from './matriculas.controller';
import { MatriculasService } from './matriculas.service';
import { PrazosMatriculaService } from './prazos-matricula.service';
import { TurmasAdminService } from './turmas-admin.service';

@Module({
  imports: [UsersModule, AdminAuthModule, DocumentosPessoaModule, InscricoesModule, MailModule],
  controllers: [MatriculasController, AdminMatriculasController],
  providers: [MatriculasService, PrazosMatriculaService, TurmasAdminService],
  exports: [MatriculasService],
})
export class MatriculasModule {}
