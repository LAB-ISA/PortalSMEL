import 'dotenv/config';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AlertaErroService } from './common/alertas/alerta-erro.service';
import { conferirVariaveisDeProducao } from './common/utils/ambiente-producao.util';
import { HttpExceptionPtFilter } from './common/filters/http-exception-pt.filter';
import { criarExcecaoValidacaoPt } from './common/pipes/validation-exception.factory';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  conferirVariaveisDeProducao(process.env);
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

  // Só em desenvolvimento e testes, com NODE_ENV dito explicitamente: sem NODE_ENV (servidor mal configurado) fica fechado.
  const swaggerEnabled = ['development', 'test'].includes(process.env.NODE_ENV ?? '');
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
  // Só a própria máquina alcança a API (o nginx repassa /api/). Se o firewall for esquecido, a porta 3333 não fica
  // exposta à internet, onde alguém poderia forjar o X-Forwarded-For e fugir do limite de tentativas por IP.
  const host = process.env.HOST?.trim() || '127.0.0.1';
  await app.listen(port, host);

  logger.log(`API Backend rodando em: http://${host}:${port}/api`);
  if (swaggerEnabled) {
    logger.log(`Swagger Docs disponível em: http://${host}:${port}/api/docs`);
  }
}

void bootstrap();
