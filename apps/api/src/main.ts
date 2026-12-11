import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AlertaErroService } from './common/alertas/alerta-erro.service';
import { HttpExceptionPtFilter } from './common/filters/http-exception-pt.filter';
import { criarExcecaoValidacaoPt } from './common/pipes/validation-exception.factory';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const trustProxyAtivo =
    process.env.TRUST_PROXY === 'true' ||
    process.env.NODE_ENV === 'production';
  if (trustProxyAtivo) {
    // Confia em 1 hop (Nginx local) para preservar o IP real no rate limit sem aceitar X-Forwarded-For arbitrário do cliente
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.setGlobalPrefix('api');
  const alertas = app.get(AlertaErroService);
  app.useGlobalFilters(new HttpExceptionPtFilter((erro) => void alertas.registrar(erro)));

  // Rejeita campos não declarados nos DTOs (zero-trust contra mass assignment)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: criarExcecaoValidacaoPt,
    }),
  );

  const origensPermitidas = (
    process.env.FRONTEND_URL || 'http://localhost:3000'
  )
    .split(',')
    .map((origem) => origem.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.enableCors({
    origin:
      origensPermitidas.length > 0
        ? origensPermitidas
        : ['http://localhost:3000'],
    credentials: true,
  });

  const swaggerEnabled = process.env.NODE_ENV !== 'production';
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Festival de Verão de Saquarema — API')
      .setDescription(
        'API de inscrições, controle automático de vagas, lista de espera e validação documental.',
      )
      .setVersion('1.0.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'user-jwt',
      )
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'admin-jwt',
      )
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = Number(process.env.PORT) || 3333;
  await app.listen(port);

  logger.log(`API Backend rodando em: http://localhost:${port}/api`);
  if (swaggerEnabled) {
    logger.log(`Swagger Docs disponível em: http://localhost:${port}/api/docs`);
  }
}

void bootstrap();
