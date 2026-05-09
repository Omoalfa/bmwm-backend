import { IsNotEmpty, IsUrl, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ImportYoutubePlaylistDto {
  @ApiProperty({
    description: 'The URL of the YouTube playlist',
    example: 'https://www.youtube.com/playlist?list=PLB036224750B6D974',
  })
  @IsNotEmpty()
  @IsUrl()
  playlistUrl: string;

  @ApiPropertyOptional({
    description: 'The ID of an existing course to import into',
  })
  @IsOptional()
  courseId?: string;
}
