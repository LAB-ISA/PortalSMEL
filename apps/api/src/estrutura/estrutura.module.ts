import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { EstruturaController } from './estrutura.controller';
import { EstruturaService } from './estrutura.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [EstruturaController],
  providers: [EstruturaService],
})
export class EstruturaModule {}
