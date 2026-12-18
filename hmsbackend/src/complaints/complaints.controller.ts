import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { idParam } from '../common/util';
import { ZodPipe } from '../common/zod.pipe';
import { DatabaseService } from '../database/database.service';

const createSchema = z.object({
  subject: z
    .string()
    .trim()
    .min(3, 'Subject must be at least 3 characters')
    .max(120),
  details: z.string().trim().min(5, 'Please describe the complaint').max(2000),
});

const updateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']),
  reply: z.string().trim().max(2000).default(''),
});

interface ComplaintRow {
  id: number;
  userId: number;
  subject: string;
  status: string;
  reply: string;
}

const SELECT = `
  SELECT c.*, u.name AS tenantName, u.phone AS tenantPhone, u.avatar AS tenantAvatar, r.roomNumber
  FROM complaints c
  JOIN users u ON u.id = c.userId
  LEFT JOIN rooms r ON r.id = c.roomId`;

/** Private between the tenant who wrote it, the owner and the admin. */
@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const own = user.role === 'TENANT';
    return this.db.all(
      `${SELECT} ${own ? 'WHERE c.userId = ?' : ''}
       ORDER BY CASE c.status WHEN 'OPEN' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END, c.createdAt DESC`,
      ...(own ? [user.id] : []),
    );
  }

  private async find(id: number) {
    const row = await this.db.get<ComplaintRow>(`${SELECT} WHERE c.id = ?`, id);
    if (!row) throw new NotFoundException('Complaint not found');
    return row;
  }

  @Roles('TENANT')
  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>,
  ) {
    // Former tenants may complain too, for example about a deposit.
    const tenancy = await this.db.get<{ roomId: number; roomNumber: string }>(
      'SELECT t.roomId, r.roomNumber FROM tenancies t JOIN rooms r ON r.id = t.roomId WHERE t.userId = ? ORDER BY t.id DESC LIMIT 1',
      user.id,
    );
    if (!tenancy) {
      throw new BadRequestException('You can complain once you have a room');
    }
    return this.db.transaction(async () => {
      const { id } = await this.db.run(
        'INSERT INTO complaints (userId, roomId, subject, details) VALUES (?, ?, ?, ?)',
        user.id,
        tenancy.roomId,
        body.subject,
        body.details,
      );
      await this.db.run(
        `INSERT INTO notifications (userId, complaintId, title, body, link)
         SELECT id, ?::int, ?::text, ?::text, '/complaints' FROM users WHERE role IN ('OWNER', 'ADMIN')`,
        id,
        `New complaint from ${user.name} (Room ${tenancy.roomNumber})`,
        body.subject,
      );
      return this.find(id);
    });
  }

  @Roles('OWNER')
  @Patch(':id')
  async update(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(updateSchema)) body: z.infer<typeof updateSchema>,
  ) {
    const before = await this.find(id);
    if (before.status === body.status && before.reply === body.reply) {
      return before;
    }
    return this.db.transaction(async () => {
      await this.db.run(
        'UPDATE complaints SET status = ?, reply = ?, updatedAt = now() WHERE id = ?',
        body.status,
        body.reply,
        id,
      );
      await this.db.run(
        "INSERT INTO notifications (userId, complaintId, title, body, link) VALUES (?, ?, ?, ?, '/tenant/complaints')",
        before.userId,
        id,
        before.reply === body.reply
          ? 'Your complaint was updated'
          : 'You have a reply to your complaint',
        before.subject,
      );
      return this.find(id);
    });
  }

  @Roles('TENANT')
  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    const row = await this.find(id);
    // Same answer as a missing one, so tenants learn nothing about others.
    if (row.userId !== user.id) {
      throw new NotFoundException('Complaint not found');
    }
    if (row.status !== 'OPEN') {
      throw new BadRequestException('Only open complaints can be withdrawn');
    }
    await this.db.run('DELETE FROM complaints WHERE id = ?', id);
    return { success: true };
  }
}
