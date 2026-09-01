import { Injectable } from '@nestjs/common';
import { Storage } from '@google-cloud/storage';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { IStorageProvider } from '../interfaces/storage-provider.interface';

@Injectable()
export class GcsStorageProvider implements IStorageProvider {
  private storage: Storage;
  private bucketName: string;

  constructor(private configService: ConfigService) {
    const projectId = this.configService.get<string>('GCS_PROJECT_ID');
    const keyFilename = this.configService.get<string>('GCS_KEYFILE_PATH');
    this.bucketName = this.configService.get<string>('GCS_BUCKET_NAME')!;

    this.storage = new Storage({
      projectId: projectId!,
      keyFilename: keyFilename!,
    });
  }

  async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    const bucket = this.storage.bucket(this.bucketName);
    const fileName = `${folder}/${uuidv4()}${path.extname(file.originalname)}`;
    const blob = bucket.file(fileName);

    const blobStream = blob.createWriteStream({
      resumable: false,
      gzip: true,
      metadata: {
        contentType: file.mimetype,
      },
    });

    return new Promise((resolve, reject) => {
      blobStream.on('error', (err) => reject(err));
      blobStream.on('finish', () => {
        const publicUrl = `https://storage.googleapis.com/${this.bucketName}/${fileName}`;
        resolve(publicUrl);
      });

      blobStream.end(file.buffer);
    });
  }

  async deleteFile(fileUrl: string): Promise<void> {
    const bucket = this.storage.bucket(this.bucketName);
    // Extract filename from URL: https://storage.googleapis.com/bucket/path/to/file
    const prefix = `https://storage.googleapis.com/${this.bucketName}/`;
    if (!fileUrl.startsWith(prefix)) {
      throw new Error('Invalid GCS URL');
    }
    const fileName = fileUrl.replace(prefix, '');
    const file = bucket.file(fileName);
    await file.delete();
  }
}
