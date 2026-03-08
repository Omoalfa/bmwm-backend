import { Injectable } from '@nestjs/common';
import { google } from 'googleapis';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';

@Injectable()
export class YoutubeUploadService {
  private youtube;

  constructor(private configService: ConfigService) {
    const clientId = this.configService.get<string>('YOUTUBE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('YOUTUBE_CLIENT_SECRET');
    const refreshToken = this.configService.get<string>('YOUTUBE_REFRESH_TOKEN');

    const oauth2Client = new google.auth.OAuth2(
      clientId,
      clientSecret,
      'http://localhost:3000/oauth2callback' // This might need to be dynamic
    );

    oauth2Client.setCredentials({ refresh_token: refreshToken });

    this.youtube = google.youtube({
      version: 'v3',
      auth: oauth2Client,
    });
  }

  async uploadVideo(file: Express.Multer.File, title: string, description: string): Promise<string> {
    const stream = new Readable();
    stream.push(file.buffer);
    stream.push(null);

    const response = await this.youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title,
          description,
        },
        status: {
          privacyStatus: 'unlisted',
        },
      },
      media: {
        body: stream,
      },
    });

    return `https://www.youtube.com/watch?v=${response.data.id}`;
  }
}
