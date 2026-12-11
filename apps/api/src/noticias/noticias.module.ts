import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminNoticiasController } from './admin-noticias.controller';
import { NoticiasController } from './noticias.controller';
import { NoticiasService } from './noticias.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [NoticiasController, AdminNoticiasController],
  providers: [NoticiasService],
})
export class NoticiasModule {}
