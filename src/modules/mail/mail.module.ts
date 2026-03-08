import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule } from '@nestjs/config';

import { MailService } from './mail.service';
import { MailProcessor } from './mail.processor';
import { MAIL_QUEUE } from './mail.queue';
import { MailTemplateService } from './mail-templates.service';

@Module({
  imports: [
    ConfigModule,
    BullModule.registerQueue({
      name: MAIL_QUEUE,
      // connection: {
      //   host: process.env.REDIS_HOST,
      //   port: Number(process.env.REDIS_PORT) || 6379,
      // },
    }),
  ],
  providers: [MailService, MailTemplateService, MailProcessor],
  exports: [BullModule],
})
export class MailModule {}
