import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GcsStorageProvider } from '../providers/gcs-storage.provider';
import { R2StorageProvider } from '../providers/r2-storage.provider';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    private gcsProvider: GcsStorageProvider,
    private r2Provider: R2StorageProvider,
    private configService: ConfigService,
  ) {}

  async uploadFile(
    file: Express.Multer.File,
    folder: string,
    provider?: 'gcs' | 'r2',
  ): Promise<string> {
    const selectedProvider =
      provider ||
      this.configService.get<'gcs' | 'r2'>('DEFAULT_STORAGE_PROVIDER') ||
      'gcs';

    this.logger.log(`Uploading file to ${selectedProvider}...`);

    if (selectedProvider === 'r2') {
      return this.r2Provider.uploadFile(file, folder);
    }

    return this.gcsProvider.uploadFile(file, folder);
  }

  async deleteFile(fileUrl: string): Promise<void> {
    if (!fileUrl) return;

    this.logger.log(`Deleting file: ${fileUrl}`);

    // Determine provider based on URL structure
    if (fileUrl.includes('storage.googleapis.com')) {
      return this.gcsProvider.deleteFile(fileUrl);
    }

    // Default to R2 for now if it's not GCS, or check for publicUrl
    const r2PublicUrl = this.configService.get<string>('R2_PUBLIC_URL');
    if (r2PublicUrl && fileUrl.startsWith(r2PublicUrl)) {
      return this.r2Provider.deleteFile(fileUrl);
    }

    // If we can't determine, try both or log error
    try {
      if (this.configService.get('DEFAULT_STORAGE_PROVIDER') === 'r2') {
        await this.r2Provider.deleteFile(fileUrl);
      } else {
        await this.gcsProvider.deleteFile(fileUrl);
      }
    } catch (error) {
      this.logger.error(`Failed to delete file ${fileUrl}: ${error.message}`);
    }
  }
}
