import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class R2Service {
  private cached: S3Client | null = null;

  constructor(private readonly config: ConfigService) {}

  async presignPut(key: string, contentType: string) {
    const command = new PutObjectCommand({
      Bucket: this.bucket(),
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.client(), command, { expiresIn: 900 });
    return { uploadUrl, expiresIn: 900 };
  }

  async presignGet(key: string) {
    const command = new GetObjectCommand({ Bucket: this.bucket(), Key: key });
    const url = await getSignedUrl(this.client(), command, { expiresIn: 600 });
    const publicBase = this.config.get<string>('R2_PUBLIC_URL')?.replace(/\/$/, '');
    return {
      url,
      expiresIn: 600,
      publicUrl: publicBase ? `${publicBase}/${key}` : null,
    };
  }

  async deleteObject(key: string) {
    await this.client().send(new DeleteObjectCommand({ Bucket: this.bucket(), Key: key }));
  }

  objectKey(orgId: string, projectId: string, moduleName: string, filename: string) {
    const safe = filename.split(/[/\\]/).pop()?.replace(/[^a-zA-Z0-9._-]/g, '_') || 'file';
    return `orgs/${orgId}/projects/${projectId}/${moduleName}/${crypto.randomUUID()}-${safe.slice(0, 80)}`;
  }

  private bucket() {
    const bucket = this.config.get<string>('R2_BUCKET_NAME');
    if (!bucket) {
      throw new ServiceUnavailableException('Cloudflare R2 is not configured');
    }
    return bucket;
  }

  private client() {
    if (this.cached) {
      return this.cached;
    }
    const accountId = this.config.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = this.config.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.config.get<string>('R2_SECRET_ACCESS_KEY');
    if (!accountId || !accessKeyId || !secretAccessKey || !this.config.get<string>('R2_BUCKET_NAME')) {
      throw new ServiceUnavailableException('Cloudflare R2 is not configured');
    }
    this.cached = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    });
    return this.cached;
  }
}
