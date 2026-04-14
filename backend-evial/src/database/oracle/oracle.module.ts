import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { OracleService } from './oracle.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [OracleService],
  exports: [OracleService],
})
export class OracleModule {}