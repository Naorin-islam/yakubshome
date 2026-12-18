import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { rm } from 'node:fs/promises';
import { DatabaseService } from '../database/database.service';
import { Public, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { idParam } from '../common/util';
import {
  deleteUploads,
  identify,
  keepUpload,
  MB,
  sendUpload,
  type StoredFile,
  UPLOAD_DIR,
} from '../common/uploads';

const MAX_IMAGE = 10 * MB;
const MAX_VIDEO = 100 * MB;
const MAX_PER_ROOM = 20;

interface MediaRow {
  id: number;
  roomId: number;
  type: 'IMAGE' | 'VIDEO';
  fileName: string;
}

@Controller()
export class MediaController {
  constructor(private readonly db: DatabaseService) {}

  @Roles('OWNER')
  @Post('rooms/:id/media')
  @UseInterceptors(
    FileInterceptor('file', {
      dest: UPLOAD_DIR,
      limits: { fileSize: MAX_VIDEO, files: 1 },
    }),
  )
  async upload(
    @Param('id', new ZodPipe(idParam)) roomId: number,
    @UploadedFile() file?: StoredFile,
  ) {
    if (!file) throw new BadRequestException('Choose a photo or video');
    try {
      if (!(await this.db.get('SELECT id FROM rooms WHERE id = ?', roomId))) {
        throw new NotFoundException('Room not found');
      }
      const count = await this.db.get<{ c: number }>(
        'SELECT COUNT(*) AS c FROM room_media WHERE roomId = ?',
        roomId,
      );
      if ((count?.c ?? 0) >= MAX_PER_ROOM) {
        throw new BadRequestException(
          `A room can have at most ${MAX_PER_ROOM} photos and videos`,
        );
      }

      const kind = await identify(file);
      if (!kind) {
        throw new BadRequestException(
          'Use a JPG, PNG or WebP photo, or an MP4, MOV or WebM video',
        );
      }
      if (kind.isImage && file.size > MAX_IMAGE) {
        throw new BadRequestException('A photo can be at most 10 MB');
      }

      const fileName = await keepUpload(file, kind.extension);
      const type = kind.isImage ? 'IMAGE' : 'VIDEO';
      const { id } = await this.db.run(
        'INSERT INTO room_media (roomId, type, fileName) VALUES (?, ?, ?)',
        roomId,
        type,
        fileName,
      );
      return { id, type, fileName };
    } catch (error) {
      await rm(file.path, { force: true });
      throw error;
    }
  }

  @Roles('OWNER')
  @Delete('media/:id')
  async remove(@Param('id', new ZodPipe(idParam)) id: number) {
    const media = await this.db.get<MediaRow>(
      'SELECT * FROM room_media WHERE id = ?',
      id,
    );
    if (!media) throw new NotFoundException('File not found');
    await this.db.run('DELETE FROM room_media WHERE id = ?', id);
    await deleteUploads([media.fileName]);
    return { success: true };
  }

  /** Visitors can open files only while the room is available. */
  @Public()
  @Get('public/media/:fileName')
  async publicFile(@Param('fileName') fileName: string, @Res() res: Response) {
    const media = await this.db.get<MediaRow>(
      "SELECT m.* FROM room_media m JOIN rooms r ON r.id = m.roomId WHERE m.fileName = ? AND r.status = 'AVAILABLE'",
      fileName,
    );
    await sendUpload(res, media?.fileName);
  }

  @Roles('OWNER')
  @Get('media/:fileName')
  async file(@Param('fileName') fileName: string, @Res() res: Response) {
    const media = await this.db.get<MediaRow>(
      'SELECT * FROM room_media WHERE fileName = ?',
      fileName,
    );
    await sendUpload(res, media?.fileName);
  }
}
