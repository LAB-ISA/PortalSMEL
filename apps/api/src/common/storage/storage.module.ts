import { Global, Module } from '@nestjs/common';
import { ArquivosPublicosController } from './arquivos-publicos.controller';
import { ImagensPublicasService } from './imagens-publicas.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  controllers: [ArquivosPublicosController],
  providers: [StorageService, ImagensPublicasService],
  exports: [StorageService, ImagensPublicasService],
})
export class StorageModule {}
