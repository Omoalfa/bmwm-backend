import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { NodeHttpHandler } from '@smithy/node-http-handler';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';
import { Readable } from 'stream';
import { IStorageProvider } from '../interfaces/storage-provider.interface';

@Injectable()
export class R2StorageProvider implements IStorageProvider {
  private s3Client: S3Client;
  private bucketName: string;
  private publicUrl: string;

  constructor(private configService: ConfigService) {
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME')!;
    this.publicUrl = this.configService.get<string>('R2_PUBLIC_URL')!;

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: this.configService.get<string>('R2_ENDPOINT')!,
      forcePathStyle: false,
      credentials: {
        accessKeyId: this.configService.get<string>('R2_ACCESS_KEY_ID')!,
        secretAccessKey: this.configService.get<string>('R2_SECRET_ACCESS_KEY')!,
      },
      requestHandler: new NodeHttpHandler({
        connectionTimeout: 10000,
        socketTimeout: 10000,
      }),
      maxAttempts: 5,
    });
  }

  async uploadFile(file: Express.Multer.File, folder: string): Promise<string> {
    const fileName = `${folder}/${uuidv4()}${path.extname(file.originalname)}`;

    const upload = new Upload({
      client: this.s3Client,
      params: {
        Bucket: this.bucketName,
        Key: fileName,
        Body: Readable.from(file.buffer),
        ContentType: file.mimetype,
      },
      // Better chunking for R2
      queueSize: 4,
      partSize: 5 * 1024 * 1024, // 5MB
    });

    await upload.done();

    // Return the public URL if provided, otherwise fallback to a generic R2 URL structure
    // Note: Cloudflare R2 public URLs usually follow https://<bucket-name>.<account-id>.r2.cloudflarestorage.com/<file-name>
    // but users often use custom domains or the r2.dev subdomain.
    if (this.publicUrl) {
      return `${this.publicUrl}/${fileName}`;
    }

    // Fallback if no public URL is configured
    return fileName; 
  }

  async deleteFile(fileUrl: string): Promise<void> {
    let fileName = fileUrl;

    if (this.publicUrl && fileUrl.startsWith(this.publicUrl)) {
      fileName = fileUrl.replace(`${this.publicUrl}/`, '');
    }

    await this.s3Client.send(
      new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: fileName,
      }),
    );
  }
}
