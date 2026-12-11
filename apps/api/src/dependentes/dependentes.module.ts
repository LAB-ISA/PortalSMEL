import { Module } from '@nestjs/common';
import { StorageModule } from '../common/storage/storage.module';
import { UsersModule } from '../users/users.module';
import { DependentesController } from './dependentes.controller';
import { DependentesService } from './dependentes.service';

@Module({
  imports: [UsersModule, StorageModule],
  controllers: [DependentesController],
  providers: [DependentesService],
  exports: [DependentesService],
})
export class DependentesModule {}
