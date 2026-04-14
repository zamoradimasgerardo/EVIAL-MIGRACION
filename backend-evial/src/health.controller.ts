import { Controller, Get } from '@nestjs/common';
import { OracleService } from './database/oracle/oracle.service';

@Controller('health')
export class HealthController {
  constructor(private readonly oracleService: OracleService) {}

  @Get()
  async check() {
    const rows = await this.oracleService.query<{ FECHA: Date }>(
      'select sysdate as fecha from dual'
    );

    return {
      status: 'ok',
      database: 'oracle',
      serverTime: rows[0]?.FECHA || null,
    };
  }
}