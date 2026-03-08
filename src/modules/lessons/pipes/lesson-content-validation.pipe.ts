import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class LessonContentValidationPipe implements PipeTransform {
  transform(files: any) {
    if (!files || (!files.videoFile && !files.audioFile && !files.documentFile)) {
      throw new BadRequestException('At least one content file (video, audio, or document) is required');
    }
    return files;
  }
}
