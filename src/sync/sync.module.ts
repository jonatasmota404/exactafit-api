import { Module } from '@nestjs/common';
import { MealLogsModule } from '../meal-logs/meal-logs.module';
import { SessionsModule } from '../sessions/sessions.module';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Module({
  imports: [SessionsModule, MealLogsModule],
  controllers: [SyncController],
  providers: [SyncService],
})
export class SyncModule {}
