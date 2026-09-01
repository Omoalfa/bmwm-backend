import { Injectable, Logger } from '@nestjs/common';
import { google } from 'googleapis';
import { ConfigService } from '@nestjs/config';
import { Readable } from 'stream';

@Injectable()
export class YoutubeUploadService {
  private readonly logger = new Logger(YoutubeUploadService.name);
  private youtube;
  private youtubeReadOnly;

  constructor(private configService: ConfigService) {
    const clientId = this.configService.get<string>('YOUTUBE_CLIENT_ID');
    const clientSecret = this.configService.get<string>('YOUTUBE_CLIENT_SECRET');
    const refreshToken = this.configService.get<string>('YOUTUBE_REFRESH_TOKEN');
    const apiKey = this.configService.get<string>('YOUTUBE_API_KEY');

    // 1. Setup Read-Only instance (Using API Key - no login required)
    if (apiKey) {
      this.youtubeReadOnly = google.youtube({
        version: 'v3',
        auth: apiKey,
      });
    }

    // 2. Setup Upload instance (Using OAuth - requires login/refresh token)
    if (clientId && clientSecret && refreshToken) {
      const oauth2Client = new google.auth.OAuth2(
        clientId,
        clientSecret,
        'http://localhost:3000/oauth2callback',
      );

      oauth2Client.setCredentials({ refresh_token: refreshToken });

      this.youtube = google.youtube({
        version: 'v3',
        auth: oauth2Client,
      });
    }
  }

  async uploadVideo(
    file: Express.Multer.File,
    title: string,
    description: string,
  ): Promise<string> {
    if (!this.youtube) {
      throw new Error(
        'YouTube Upload is not configured. Please provide YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REFRESH_TOKEN.',
      );
    }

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

  async getPlaylistMetadata(playlistId: string) {
    if (!this.youtubeReadOnly) {
      throw new Error(
        'YouTube API Key is not configured. Please provide YOUTUBE_API_KEY.',
      );
    }

    const response = await this.youtubeReadOnly.playlists.list({
      part: ['snippet'],
      id: [playlistId],
    });

    if (!response.data.items || response.data.items.length === 0) {
      throw new Error('Playlist not found');
    }

    return response.data.items[0].snippet;
  }

  async getPlaylistItems(playlistId: string) {
    if (!this.youtubeReadOnly) {
      throw new Error(
        'YouTube API Key is not configured. Please provide YOUTUBE_API_KEY.',
      );
    }

    let allItems: any[] = [];
    let nextPageToken: string | undefined = undefined;

    do {
      const response = await this.youtubeReadOnly.playlistItems.list({
        part: ['snippet', 'contentDetails'],
        playlistId: playlistId,
        maxResults: 50,
        pageToken: nextPageToken,
      });

      if (response.data.items) {
        allItems = [...allItems, ...response.data.items];
      }
      nextPageToken = response.data.nextPageToken || undefined;
    } while (nextPageToken);

    return allItems.map((item) => ({
      title: item.snippet.title,
      description: item.snippet.description,
      videoId: item.contentDetails.videoId,
      videoUrl: `https://www.youtube.com/watch?v=${item.contentDetails.videoId}`,
      thumbnail:
        item.snippet.thumbnails?.high?.url ||
        item.snippet.thumbnails?.default?.url,
    }));
  }

  extractPlaylistId(url: string): string {
    const regex = /[&?]list=([^&]+)/;
    const match = url.match(regex);
    if (match && match[1]) {
      return match[1];
    }
    if (url.startsWith('PL') && !url.includes(' ')) {
      return url;
    }
    throw new Error('Invalid YouTube playlist URL');
  }
}
