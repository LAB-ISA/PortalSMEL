import { Module } from '@nestjs/common';
import { MailModule } from '../../mail/mail.module';
import { AlertaErroService } from './alerta-erro.service';

@Module({
  imports: [MailModule],
  providers: [AlertaErroService],
  exports: [AlertaErroService],
})
export class AlertasModule {}
