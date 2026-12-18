import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { rm } from 'node:fs/promises';
import { z } from 'zod';
import { AuthUser, CurrentUser, USER_COLUMNS } from '../common/auth';
import {
  assertLoginFree,
  emailField,
  nameField,
  phoneField,
  usernameField,
} from '../common/account';
import {
  deleteUploads,
  identify,
  keepUpload,
  MB,
  sendUpload,
  type StoredFile,
  UPLOAD_DIR,
} from '../common/uploads';
import { ZodPipe } from '../common/zod.pipe';
import { DatabaseService } from '../database/database.service';

const profileSchema = z.object({
  name: nameField,
  phone: phoneField,
  address: z.string().trim().max(300).default(''),
  // Owner and admin only
  username: usernameField.optional(),
  email: emailField.optional(),
});

/** The signed-in person's own account. */
@Controller()
export class ProfileController {
  constructor(private readonly db: DatabaseService) {}

  private async find(id: number) {
    return {
      user: await this.db.get<AuthUser>(
        `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`,
        id,
      ),
    };
  }

  @Patch('profile')
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(profileSchema)) body: z.infer<typeof profileSchema>,
  ) {
    if (user.role === 'TENANT') {
      if (body.email !== undefined || body.username !== undefined) {
        throw new ForbiddenException('Ask the admin to change your login');
      }
      if (!body.phone) {
        throw new BadRequestException('Enter a valid Bangladesh mobile number');
      }
    }
    const email = body.email ?? user.email;
    const username = body.username ?? user.username ?? '';
    await assertLoginFree(this.db, user.id, email.toLowerCase(), username);
    await this.db.run(
      'UPDATE users SET name = ?, phone = ?, address = ?, email = ?, username = ? WHERE id = ?',
      body.name,
      body.phone || null,
      body.address,
      email,
      username || null,
      user.id,
    );
    return this.find(user.id);
  }

  @Post('profile/picture')
  @UseInterceptors(
    FileInterceptor('file', {
      dest: UPLOAD_DIR,
      limits: { fileSize: 5 * MB, files: 1 },
    }),
  )
  async upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file?: StoredFile,
  ) {
    if (!file) throw new BadRequestException('Choose a photo');
    try {
      const kind = await identify(file);
      if (!kind?.isImage) {
        throw new BadRequestException('Use a JPG, PNG or WebP photo');
      }
      const fileName = await keepUpload(file, kind.extension);
      await this.db.run(
        'UPDATE users SET avatar = ? WHERE id = ?',
        fileName,
        user.id,
      );
    } catch (error) {
      await rm(file.path, { force: true });
      throw error;
    }
    if (user.avatar) await deleteUploads([user.avatar]);
    return this.find(user.id);
  }

  @Delete('profile/picture')
  async remove(@CurrentUser() user: AuthUser) {
    await this.db.run('UPDATE users SET avatar = NULL WHERE id = ?', user.id);
    if (user.avatar) await deleteUploads([user.avatar]);
    return this.find(user.id);
  }

  /** Tenants can open only their own picture; owner and admin can open all. */
  @Get('pictures/:fileName')
  async picture(
    @CurrentUser() user: AuthUser,
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ) {
    const row = await this.db.get<{ id: number; avatar: string }>(
      'SELECT id, avatar FROM users WHERE avatar = ?',
      fileName,
    );
    const allowed = row && (user.role !== 'TENANT' || row.id === user.id);
    await sendUpload(res, allowed ? row.avatar : undefined);
  }
}
