import { ScheduleModule } from '@nestjs/schedule';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminAuthModule } from './admin-auth/admin-auth.module';
import { AdminDocumentosModule } from './admin-documentos/admin-documentos.module';
import { AlertasModule } from './common/alertas/alertas.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { AvisosModule } from './avisos/avisos.module';
import { StorageModule } from './common/storage/storage.module';
import {
  extrairIpRequisicao,
  rastrearPorIpEConta,
} from './common/utils/throttle-tracker.util';
import { DependentesModule } from './dependentes/dependentes.module';
import { DocumentosPessoaModule } from './documentos-pessoa/documentos-pessoa.module';
import { EstruturaModule } from './estrutura/estrutura.module';
import { EventosModule } from './eventos/eventos.module';
import { InscricoesModule } from './inscricoes/inscricoes.module';
import { MailModule } from './mail/mail.module';
import { LgpdModule } from './lgpd/lgpd.module';
import { NotificacoesModule } from './notificacoes/notificacoes.module';
import { MatriculasModule } from './matriculas/matriculas.module';
import { ModalidadesModule } from './modalidades/modalidades.module';
import { PrismaModule } from './prisma/prisma.module';
import { BuscaModule } from './busca/busca.module';
import { ChaveamentosModule } from './chaveamentos/chaveamentos.module';
import { HistoricoModule } from './historico/historico.module';
import { AtendimentoModule } from './atendimento/atendimento.module';
import { AvaliacoesModule } from './avaliacoes/avaliacoes.module';
import { HistoricoAtletaModule } from './historico-atleta/historico-atleta.module';
import { GaleriaModule } from './galeria/galeria.module';
import { PrestacaoContasModule } from './prestacao-contas/prestacao-contas.module';
import { ProjetosModule } from './projetos/projetos.module';
import { NoticiasModule } from './noticias/noticias.module';
import { ResultadosModule } from './resultados/resultados.module';
import { SiteModule } from './site/site.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot({
      errorMessage:
        'Muitas tentativas seguidas. Aguarde um instante e tente novamente.',
      throttlers: [
        {
          name: 'default',
          ttl: 60_000,
          // Pedidos por minuto. Os testes de tela sobem (scripts/e2e-api.mjs).
          limit: Number(process.env.THROTTLE_LIMIT) || 60,
          getTracker: rastrearPorIpEConta,
        },
        {
          name: 'ip',
          ttl: 60_000,
          limit: Number(process.env.THROTTLE_LIMIT) || 60,
          getTracker: extrairIpRequisicao,
        },
      ],
    }),
    PrismaModule,
    AdminAuthModule,
    AuthModule,
    StorageModule,
    MailModule,
    UsersModule,
    ModalidadesModule,
    InscricoesModule,
    AvisosModule,
    MatriculasModule,
    AlertasModule,
    LgpdModule,
    NotificacoesModule,
    DependentesModule,
    DocumentosPessoaModule,
    AdminDocumentosModule,
    EventosModule,
    ProjetosModule,
    NoticiasModule,
    ResultadosModule,
    ChaveamentosModule,
    EstruturaModule,
    SiteModule,
    BuscaModule,
    HistoricoModule,
    AtendimentoModule,
    AvaliacoesModule,
    HistoricoAtletaModule,
    GaleriaModule,
    PrestacaoContasModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
