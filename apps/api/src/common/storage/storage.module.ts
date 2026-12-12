import { Global, Module } from '@nestjs/common';
import { ArquivosPublicosController } from './arquivos-publicos.controller';
import { ImagensPublicasService } from './imagens-publicas.service';
import { AntivirusService } from './antivirus.service';
import { StorageService } from './storage.service';

@Global()
@Module({
  controllers: [ArquivosPublicosController],
  providers: [StorageService, ImagensPublicasService, AntivirusService],
  exports: [StorageService, ImagensPublicasService],
})
export class StorageModule {}
