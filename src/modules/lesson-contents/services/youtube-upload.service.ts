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

  async getPlaylistMetadata(playlistId: string) {
    const response = await this.youtube.playlists.list({
      part: ['snippet'],
      id: [playlistId],
    });

    if (!response.data.items || response.data.items.length === 0) {
      throw new Error('Playlist not found');
    }

    return response.data.items[0].snippet;
  }

  async getPlaylistItems(playlistId: string) {
    let allItems: any[] = [];
    let nextPageToken: string | undefined = undefined;

    do {
      const response = await this.youtube.playlistItems.list({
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

    return allItems.map(item => ({
      title: item.snippet.title,
      description: item.snippet.description,
      videoId: item.contentDetails.videoId,
      videoUrl: `https://www.youtube.com/watch?v=${item.contentDetails.videoId}`,
      thumbnail: item.snippet.thumbnails?.high?.url || item.snippet.thumbnails?.default?.url,
    }));
  }

  extractPlaylistId(url: string): string {
    const regex = /[&?]list=([^&]+)/;
    const match = url.match(regex);
    if (match && match[1]) {
      return match[1];
    }
    // Handle cases where the ID is directly provided or in other formats if needed
    if (url.startsWith('PL') && !url.includes(' ')) {
      return url;
    }
    throw new Error('Invalid YouTube playlist URL');
  }
}
