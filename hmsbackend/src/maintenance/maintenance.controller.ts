import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { idParam } from '../common/util';

const createSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(120),
  description: z
    .string()
    .trim()
    .min(5, 'Please describe the problem')
    .max(2000),
  category: z.enum([
    'ELECTRICAL',
    'PLUMBING',
    'FURNITURE',
    'APPLIANCE',
    'CLEANING',
    'OTHER',
  ]),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
});

const updateSchema = z.object({
  status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
  ownerResponse: z.string().trim().max(2000).default(''),
});

interface RequestRow {
  id: number;
  userId: number;
  status: string;
}

const SELECT = `
  SELECT m.*, u.name AS tenantName, u.phone AS tenantPhone, r.roomNumber
  FROM maintenance_requests m
  JOIN users u ON u.id = m.userId
  LEFT JOIN rooms r ON r.id = m.roomId`;

@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser, @Query('status') status?: string) {
    const where: string[] = [];
    const params: unknown[] = [];
    if (user.role === 'TENANT') {
      where.push('m.userId = ?');
      params.push(user.id);
    }
    if (status) {
      where.push('m.status = ?');
      params.push(status);
    }
    return this.db.all(
      `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY CASE m.status WHEN 'OPEN' THEN 0 WHEN 'IN_PROGRESS' THEN 1 ELSE 2 END,
         CASE m.priority WHEN 'URGENT' THEN 0 WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 ELSE 3 END,
         m.createdAt DESC`,
      ...params,
    );
  }

  private async find(id: number) {
    const row = await this.db.get<RequestRow>(`${SELECT} WHERE m.id = ?`, id);
    if (!row) throw new NotFoundException('Request not found');
    return row;
  }

  @Roles('TENANT')
  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createSchema)) body: z.infer<typeof createSchema>,
  ) {
    const tenancy = await this.db.get<{ roomId: number }>(
      "SELECT roomId FROM tenancies WHERE userId = ? AND status = 'ACTIVE'",
      user.id,
    );
    if (!tenancy) {
      throw new BadRequestException(
        'Only tenants with an active room can submit maintenance requests',
      );
    }
    const { id } = await this.db.run(
      'INSERT INTO maintenance_requests (userId, roomId, title, description, category, priority) VALUES (?, ?, ?, ?, ?, ?)',
      user.id,
      tenancy.roomId,
      body.title,
      body.description,
      body.category,
      body.priority,
    );
    return this.find(id);
  }

  @Roles('OWNER')
  @Patch(':id')
  async update(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(updateSchema)) body: z.infer<typeof updateSchema>,
  ) {
    await this.find(id);
    await this.db.run(
      'UPDATE maintenance_requests SET status = ?, ownerResponse = ?, updatedAt = now() WHERE id = ?',
      body.status,
      body.ownerResponse,
      id,
    );
    return this.find(id);
  }

  @Roles('TENANT')
  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    const row = await this.find(id);
    if (row.userId !== user.id) throw new ForbiddenException();
    if (row.status !== 'OPEN') {
      throw new BadRequestException('Only open requests can be withdrawn');
    }
    await this.db.run('DELETE FROM maintenance_requests WHERE id = ?', id);
    return { success: true };
  }
}
