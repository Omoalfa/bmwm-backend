import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';

@Injectable()
export class LessonContentValidationPipe implements PipeTransform {
  transform(files: any) {
    // We allow files to be empty now because the user might provide a videoUrl instead.
    // Validation is handled in the LessonsService.create method.
    return files || {};
  }
}
