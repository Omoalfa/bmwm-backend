import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LessonContentsService } from './lesson-contents.service';
import { LessonContent } from './entities/lesson-content.entity';
import { GcsUploadService } from './services/gcs-upload.service';
import { YoutubeUploadService } from './services/youtube-upload.service';

@Module({
  imports: [TypeOrmModule.forFeature([LessonContent])],
  providers: [LessonContentsService, GcsUploadService, YoutubeUploadService],
  exports: [LessonContentsService, GcsUploadService, YoutubeUploadService],
})
export class LessonContentsModule { }
