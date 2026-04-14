import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { OracleModule } from './database/oracle/oracle.module';
import { HealthController } from './health.controller';
import { EventoEvialModule } from './modules/evento-evial/evento-evial.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    OracleModule,
    EventoEvialModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
