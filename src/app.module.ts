import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { UsersModule } from './modules/users/users.module';
import { CoursesModule } from './modules/courses/courses.module';
import { LessonsModule } from './modules/lessons/lessons.module';
import { LessonContentsModule } from './modules/lesson-contents/lesson-contents.module';
import { QuestionsModule } from './modules/questions/questions.module';
import { EnrollmentModule } from './modules/enrollment/enrollment.module';
import { AuthModule } from './modules/auth/auth.module';
import { MailModule } from './modules/mail/mail.module';
import { BullModule } from '@nestjs/bullmq';
import { SeedModule } from './modules/seed/seed.module';
import { AssessmentsModule } from './modules/assessments/assessments.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST,
      port: +process.env.DB_PORT!,
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
      entities: [__dirname + '/**/*.entity{.ts,.js}'],
      synchronize: true, // Temporarily enabled for schema update
    }),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get('REDIS_HOST'),
          port: configService.get('REDIS_PORT'),
        },
      }),
      inject: [ConfigService],
    }),
    UsersModule,
    CoursesModule,
    AuthModule,
    LessonsModule,
    LessonContentsModule,
    QuestionsModule,
    EnrollmentModule,
    MailModule,
    SeedModule,
    AssessmentsModule,
    PaymentsModule,
    AnalyticsModule,
  ],
})

export class AppModule { }
