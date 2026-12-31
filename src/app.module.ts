import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { JwtAuthGuard } from './auth/jwt/jwt-auth.guard';
import { RolesGuard } from './auth/role/role.guard';
import { TreeModule } from './tree/tree.module';
import { ProjectModule } from './project/project.module';
import { UserModule } from './user/user.module';
import { UnitWorkModule } from './unitwork/unitwork.module';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { UtilsModule } from './utils/utils.module';
import { LocationModule } from './location/location.module';
import { DatabaseExceptionFilter } from './utils/database-exception.filter';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    TreeModule,
    ProjectModule,
    UserModule,
    AuthModule,
    UnitWorkModule,
    UtilsModule,
    LocationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: DatabaseExceptionFilter },
  ],
})
export class AppModule {}
