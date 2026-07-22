import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LessonContentsService } from './lesson-contents.service';
import { LessonContent } from './entities/lesson-content.entity';
import { YoutubeUploadService } from './services/youtube-upload.service';
import { UploadService } from './services/upload.service';
import { GcsStorageProvider } from './providers/gcs-storage.provider';
import { R2StorageProvider } from './providers/r2-storage.provider';

@Module({
  imports: [TypeOrmModule.forFeature([LessonContent])],
  providers: [
    LessonContentsService,
    UploadService,
    YoutubeUploadService,
    GcsStorageProvider,
    R2StorageProvider,
  ],
  exports: [LessonContentsService, UploadService, YoutubeUploadService],
})
export class LessonContentsModule {}
