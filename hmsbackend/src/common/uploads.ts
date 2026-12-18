import { NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { mkdirSync } from 'node:fs';
import { open, rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export const MB = 1024 * 1024;

export const UPLOAD_DIR = resolve(process.env.UPLOAD_DIR ?? 'uploads');
mkdirSync(UPLOAD_DIR, { recursive: true });

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  mp4: 'video/mp4',
  webm: 'video/webm',
};

/** A file multer has written to UPLOAD_DIR under a random name. */
export interface StoredFile {
  path: string;
  filename: string;
  size: number;
}

/** Identifies a file by its first bytes; the name and MIME type can lie. */
function detectExtension(head: Buffer): string | null {
  const text = (from: number, to: number) => head.toString('latin1', from, to);
  if (head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') return 'png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'webp';
  if (head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
    return 'webm';
  }
  // MP4 family, including phone .mov files, but not HEIC/AVIF pictures.
  if (text(4, 8) === 'ftyp' && !/^(hei|hev|mif|msf|avi)/.test(text(8, 12))) {
    return 'mp4';
  }
  return null;
}

/** The real type of a stored file, or null if it is not a photo or video. */
export async function identify(file: StoredFile) {
  const handle = await open(file.path);
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(16), 0, 16);
    const extension = detectExtension(buffer.subarray(0, bytesRead));
    if (!extension) return null;
    const isImage = CONTENT_TYPES[extension].startsWith('image/');
    return { extension, isImage };
  } finally {
    await handle.close();
  }
}

/** Gives a checked file its final name and returns that name. */
export async function keepUpload(file: StoredFile, extension: string) {
  const fileName = `${file.filename}.${extension}`;
  await rename(file.path, join(UPLOAD_DIR, fileName));
  file.path = join(UPLOAD_DIR, fileName);
  return fileName;
}

export async function deleteUploads(fileNames: string[]) {
  await Promise.all(
    fileNames.map((name) => rm(join(UPLOAD_DIR, name), { force: true })),
  );
}

/** Pass only names read from the database, so they cannot leave UPLOAD_DIR. */
export function sendUpload(res: Response, fileName?: string) {
  if (!fileName) throw new NotFoundException('File not found');
  const extension = fileName.split('.').pop() ?? '';
  return new Promise<void>((done, fail) => {
    res.sendFile(
      fileName,
      {
        root: UPLOAD_DIR,
        headers: {
          'Content-Type': CONTENT_TYPES[extension],
          'Cache-Control': 'private, no-cache',
          'X-Content-Type-Options': 'nosniff',
        },
      },
      (error) => {
        // A closed connection (video seek, page left) is not a failure.
        if (!error || res.headersSent) done();
        else fail(new NotFoundException('File not found'));
      },
    );
  });
}
