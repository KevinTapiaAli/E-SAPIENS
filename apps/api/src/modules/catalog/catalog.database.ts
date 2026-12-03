import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, type EntityManager } from 'typeorm';
import {
  CatalogCategoryEntity,
  CatalogCourseEntity,
  CatalogLessonEntity,
  CatalogModuleEntity,
} from './catalog.entities';

@Injectable()
export class CatalogDatabase implements OnApplicationShutdown {
  private connection?: Promise<DataSource>;
  private readonly logger = new Logger(CatalogDatabase.name);

  constructor(private readonly config: ConfigService) {}

  async manager(): Promise<EntityManager> {
    this.connection ??= this.connect().catch((error: unknown) => {
      this.connection = undefined;
      throw error;
    });
    return (await this.connection).manager;
  }

  async onApplicationShutdown() {
    const source = await this.connection?.catch(() => undefined);
    if (source?.isInitialized) await source.destroy();
  }

  private async connect(): Promise<DataSource> {
    const poolSize = Number(this.config.get('CATALOG_DB_POOL_MAX') ?? 1);
    if (!Number.isInteger(poolSize) || poolSize < 1 || poolSize > 100) {
      throw new Error('CATALOG_DB_POOL_MAX debe ser un entero entre 1 y 100');
    }
    return new DataSource({
      type: 'postgres',
      url: this.config.getOrThrow<string>('DATABASE_URL'),
      applicationName: 'esapiens-catalog-orm',
      entities: [
        CatalogCategoryEntity,
        CatalogCourseEntity,
        CatalogModuleEntity,
        CatalogLessonEntity,
      ],
      synchronize: false,
      migrationsRun: false,
      dropSchema: false,
      installExtensions: false,
      uuidExtension: 'pgcrypto',
      poolSize,
      connectTimeoutMS: 3000,
      extra: {
        idleTimeoutMillis: 30000,
        statement_timeout: 5000,
        query_timeout: 6000,
        idle_in_transaction_session_timeout: 10000,
      },
      poolErrorHandler: () =>
        this.logger.error('Se descartó una conexión inactiva del catálogo.'),
    }).initialize();
  }
}
