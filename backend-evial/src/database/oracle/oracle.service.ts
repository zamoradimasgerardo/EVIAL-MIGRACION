import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as oracledb from 'oracledb';

@Injectable()
export class OracleService implements OnModuleInit, OnModuleDestroy {
  private pool: oracledb.Pool;

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit() {
    const libDir = this.configService.get<string>('ORACLE_LIB_DIR');

    if (libDir) {
      oracledb.initOracleClient({ libDir });
    }

    this.pool = await oracledb.createPool({
      user: this.configService.get<string>('DB_USER'),
      password: this.configService.get<string>('DB_PASSWORD'),
      connectString: this.configService.get<string>('DB_CONNECT_STRING'),
      poolMin: Number(this.configService.get('DB_POOL_MIN') || 5),
      poolMax: Number(this.configService.get('DB_POOL_MAX') || 20),
      poolIncrement: Number(this.configService.get('DB_POOL_INCREMENT') || 5),
      poolTimeout: Number(this.configService.get('DB_POOL_TIMEOUT') || 60),
    });

    console.log('Pool Oracle creado correctamente');
  }

  async query<T = any>(
    sql: string,
    binds: Record<string, any> = {},
    options: oracledb.ExecuteOptions = {},
  ): Promise<T[]> {
    const connection = await this.pool.getConnection();

    try {
      const result = await connection.execute(sql, binds, {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
        ...options,
      });

      return (result.rows || []) as T[];
    } finally {
      await connection.close();
    }
  }

  async onModuleDestroy() {
    if (this.pool) {
      await this.pool.close(10);
      console.log('Pool Oracle cerrado');
    }
  }
}