import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { AvisosController } from './avisos.controller';
import { AvisosService } from './avisos.service';
import { LembreteProvaService } from './lembrete-prova.service';

@Module({
  imports: [MailModule],
  controllers: [AvisosController],
  providers: [AvisosService, LembreteProvaService],
})
export class AvisosModule {}
