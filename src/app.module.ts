import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { ExercisesModule } from './exercises/exercises.module';
import { AuthModule } from './auth/auth.module';
import { WorkoutsModule } from './workouts/workouts.module';
import { SessionsModule } from './sessions/sessions.module';
import { ProgramsModule } from './programs/programs.module';
import { MeModule } from './me/me.module';
import { FoodsModule } from './foods/foods.module';
import { FoodYieldsModule } from './food-yields/food-yields.module';
import { DietPlansModule } from './diet-plans/diet-plans.module';
import { MealTemplatesModule } from './meal-templates/meal-templates.module';
import { MealLogsModule } from './meal-logs/meal-logs.module';
import { TodayModule } from './today/today.module';
import { SyncModule } from './sync/sync.module';
import { DayLogsModule } from './day-logs/day-logs.module';

@Module({
  imports: [
    PrismaModule,
    ExercisesModule,
    AuthModule,
    WorkoutsModule,
    SessionsModule,
    ProgramsModule,
    MeModule,
    FoodsModule,
    FoodYieldsModule,
    DietPlansModule,
    MealTemplatesModule,
    MealLogsModule,
    TodayModule,
    SyncModule,
    DayLogsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
