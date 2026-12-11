import { Module } from '@nestjs/common';
import { AdminAuthModule } from '../admin-auth/admin-auth.module';
import { AdminSiteController } from './admin-site.controller';
import { SiteController } from './site.controller';
import { SiteService } from './site.service';

@Module({
  imports: [AdminAuthModule],
  controllers: [SiteController, AdminSiteController],
  providers: [SiteService],
})
export class SiteModule {}
