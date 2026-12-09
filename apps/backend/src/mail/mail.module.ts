import { Module } from '@nestjs/common';
import { FilaEmailService } from './fila-email.service';
import { MailService } from './mail.service';

@Module({
  providers: [MailService, FilaEmailService],
  exports: [MailService, FilaEmailService],
})
export class MailModule {}
