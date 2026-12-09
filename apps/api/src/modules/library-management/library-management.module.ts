import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module';
import { RedisModule } from '../../infrastructure/redis/redis.module';
import { AcademicWriteLimiter } from '../academic/academic-write-limiter';
import { IdentityAccessModule } from '../identity/identity-access.module';
import { LibraryManagementController } from './library-management.controller';
import { LibraryManagementService } from './library-management.service';

/** Administración de la biblioteca dentro del servicio académico. */
@Module({
  imports: [IdentityAccessModule, DatabaseModule, RedisModule],
  providers: [LibraryManagementService, AcademicWriteLimiter],
  controllers: [LibraryManagementController],
})
export class LibraryManagementModule {}
