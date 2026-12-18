import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../common/auth';
import { idParam } from '../common/util';
import { ZodPipe } from '../common/zod.pipe';
import { DatabaseService } from '../database/database.service';

/** Each person sees and changes only their own notifications. */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const unread = await this.db.get<{ c: number }>(
      'SELECT COUNT(*) AS c FROM notifications WHERE userId = ? AND NOT isRead',
      user.id,
    );
    return {
      unread: unread?.c ?? 0,
      items: await this.db.all(
        'SELECT id, title, body, link, isRead, createdAt FROM notifications WHERE userId = ? ORDER BY id DESC LIMIT 20',
        user.id,
      ),
    };
  }

  @Post('read')
  @HttpCode(200)
  async readAll(@CurrentUser() user: AuthUser) {
    await this.db.run(
      'UPDATE notifications SET isRead = true WHERE userId = ?',
      user.id,
    );
    return { success: true };
  }

  @Post(':id/read')
  @HttpCode(200)
  async read(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    await this.db.run(
      'UPDATE notifications SET isRead = true WHERE id = ? AND userId = ?',
      id,
      user.id,
    );
    return { success: true };
  }
}
