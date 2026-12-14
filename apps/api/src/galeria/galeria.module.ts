import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminGaleriaController } from './admin-galeria.controller';
import { GaleriaController } from './galeria.controller';
import { GaleriaService } from './galeria.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [GaleriaController, AdminGaleriaController],
  providers: [GaleriaService],
})
export class GaleriaModule {}
