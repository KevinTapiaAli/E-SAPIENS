import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller';
import { CatalogDatabase } from './catalog.database';
import { CatalogService } from './catalog.service';

@Module({
  controllers: [CatalogController],
  providers: [CatalogDatabase, CatalogService],
})
export class CatalogModule {}
