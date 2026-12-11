import path from 'path';
import { BadRequestError } from './errors';

export type MediaCategory = 'image' | 'video' | 'audio' | 'document';

const UPLOAD_POLICIES: Record<
  MediaCategory,
  { maxBytes: number; mimeTypes: Set<string>; extensions: Set<string> }
> = {
  image: {
    maxBytes: 10 * 1024 * 1024, // 10 MB
    mimeTypes: new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
    extensions: new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']),
  },
  video: {
    maxBytes: 25 * 1024 * 1024, // 25 MB
    mimeTypes: new Set(['video/mp4', 'video/webm', 'video/quicktime']),
    extensions: new Set(['.mp4', '.webm', '.mov']),
  },
  audio: {
    maxBytes: 15 * 1024 * 1024, // 15 MB
    mimeTypes: new Set(['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/webm']),
    extensions: new Set(['.mp3', '.ogg', '.wav', '.webm']),
  },
  document: {
    maxBytes: 15 * 1024 * 1024, // 15 MB
    mimeTypes: new Set(['application/pdf', 'text/plain']),
    extensions: new Set(['.pdf', '.txt']),
  },
};

export function validateUploadMetadata(input: {
  category: MediaCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { safeFileName: string; category: MediaCategory } {
  const policy = UPLOAD_POLICIES[input.category];
  if (!policy) {
    throw new BadRequestError('Unsupported media category');
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    throw new BadRequestError('File cannot be empty');
  }

  if (input.sizeBytes > policy.maxBytes) {
    const maxMb = Math.round(policy.maxBytes / (1024 * 1024));
    throw new BadRequestError(`File exceeds maximum allowed size of ${maxMb}MB`);
  }

  const normalizedMime = input.mimeType.toLowerCase().trim();
  if (!policy.mimeTypes.has(normalizedMime)) {
    throw new BadRequestError(`Unsupported MIME type: ${normalizedMime}`);
  }

  const ext = path.extname(input.fileName).toLowerCase();
  if (!policy.extensions.has(ext)) {
    throw new BadRequestError(`Unsupported file extension: ${ext || 'none'}`);
  }

  const base = path
    .basename(input.fileName, ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);

  return {
    safeFileName: `${base || 'upload'}${ext}`,
    category: input.category,
  };
}
