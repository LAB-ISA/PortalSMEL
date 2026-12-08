import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminEventosController } from './admin-eventos.controller';
import { EventosController } from './eventos.controller';
import { EventosService } from './eventos.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [EventosController, AdminEventosController],
  providers: [EventosService],
  exports: [EventosService],
})
export class EventosModule {}
