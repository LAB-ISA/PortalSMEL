import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { MailModule } from '../mail/mail.module';
import { UserJwtGuard } from './guards/user-jwt.guard';
import { UserJwtStrategy } from './strategies/user-jwt.strategy';
import { resolveUserJwtSecret } from './user-jwt.config';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [
    PassportModule,
    MailModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const logger = new Logger(UsersModule.name);
        return {
          secret: resolveUserJwtSecret(configService, logger),
          signOptions: {
            expiresIn: (configService.get<string>('USER_JWT_EXPIRES_IN') ||
              '7d') as never,
          },
        };
      },
    }),
  ],
  controllers: [UsersController],
  providers: [UsersService, UserJwtStrategy, UserJwtGuard],
  exports: [UserJwtGuard, UsersService],
})
export class UsersModule {}
