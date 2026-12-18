import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { dateString, idParam, today } from '../common/util';

const SELECT = `
  SELECT t.*, u.name, u.email, u.phone, u.nidNumber, u.address, u.avatar,
    r.roomNumber, r.roomType, r.floor,
    COALESCE((SELECT SUM(b.totalAmount - b.paidAmount) FROM bills b WHERE b.tenancyId = t.id), 0) AS dueAmount
  FROM tenancies t
  JOIN users u ON u.id = t.userId
  JOIN rooms r ON r.id = t.roomId`;

const assignSchema = z.object({
  roomId: z.coerce.number().int().positive('Select a room'),
  name: z.string().trim().min(3),
  email: z.string().trim().toLowerCase().email(),
  phone: z
    .string()
    .trim()
    .regex(/^01[3-9]\d{8}$/, 'Enter a valid Bangladesh mobile number'),
  nidNumber: z
    .string()
    .trim()
    .regex(/^(\d{10}|\d{13}|\d{17})$/, 'NID must be 10, 13 or 17 digits'),
  password: z
    .string()
    .min(8, 'Temporary password must be at least 8 characters'),
  startDate: dateString,
  deposit: z.coerce.number().min(0).default(0),
  monthlyRent: z.coerce.number().positive().optional(),
});

const endSchema = z.object({ endDate: dateString.optional() });

@Controller('tenants')
export class TenantsController {
  constructor(private readonly db: DatabaseService) {}

  @Roles('OWNER')
  @Get()
  async list(@Query('status') status?: string) {
    if (status) {
      return await this.db.all(
        `${SELECT} WHERE t.status = ? ORDER BY r.roomNumber`,
        status,
      );
    }
    return await this.db.all(
      `${SELECT} ORDER BY CASE t.status WHEN 'ACTIVE' THEN 0 ELSE 1 END, r.roomNumber`,
    );
  }

  @Roles('TENANT')
  @Get('me')
  async mine(@CurrentUser() user: AuthUser) {
    return {
      tenancy:
        (await this.db.get(
          `${SELECT} WHERE t.userId = ? AND t.status = 'ACTIVE'`,
          user.id,
        )) ?? null,
    };
  }

  @Roles('OWNER')
  @Get(':id')
  async findOne(@Param('id', new ZodPipe(idParam)) id: number) {
    const tenancy = await this.db.get(`${SELECT} WHERE t.id = ?`, id);
    if (!tenancy) throw new NotFoundException('Tenant record not found');
    const bills = await this.db.all(
      'SELECT * FROM bills WHERE tenancyId = ? ORDER BY month DESC',
      id,
    );
    return { ...tenancy, bills };
  }

  @Roles('OWNER')
  @Post()
  async assign(
    @Body(new ZodPipe(assignSchema)) body: z.infer<typeof assignSchema>,
  ) {
    const room = await this.db.get<{ status: string; rent: number }>(
      'SELECT status, rent FROM rooms WHERE id = ?',
      body.roomId,
    );
    if (!room) throw new NotFoundException('Room not found');
    if (room.status !== 'AVAILABLE') {
      throw new BadRequestException('This room is not available');
    }

    const existing = await this.db.get<{ id: number; role: string }>(
      'SELECT id, role FROM users WHERE lower(email) = lower(?)',
      body.email,
    );
    if (existing && existing.role !== 'TENANT') {
      throw new BadRequestException(
        'This email belongs to an admin or owner account',
      );
    }
    if (
      existing &&
      (await this.db.get(
        "SELECT id FROM tenancies WHERE userId = ? AND status = 'ACTIVE'",
        existing.id,
      ))
    ) {
      throw new BadRequestException(
        'This tenant already has an active tenancy',
      );
    }

    const hash = bcrypt.hashSync(body.password, 10);
    const id = await this.db.transaction(async () => {
      let userId = existing?.id;
      if (userId) {
        await this.db.run(
          'UPDATE users SET name = ?, phone = ?, nidNumber = ? WHERE id = ?',
          body.name,
          body.phone,
          body.nidNumber,
          userId,
        );
      } else {
        userId = (
          await this.db.run(
            "INSERT INTO users (name, email, phone, nidNumber, passwordHash, role) VALUES (?, ?, ?, ?, ?, 'TENANT')",
            body.name,
            body.email,
            body.phone,
            body.nidNumber,
            hash,
          )
        ).id;
      }
      await this.db.run(
        "UPDATE applications SET status = 'CANCELLED' WHERE userId = ? AND status = 'PENDING'",
        userId,
      );
      await this.db.run(
        "UPDATE rooms SET status = 'OCCUPIED' WHERE id = ?",
        body.roomId,
      );
      return (
        await this.db.run(
          'INSERT INTO tenancies (userId, roomId, startDate, monthlyRent, deposit) VALUES (?, ?, ?, ?, ?)',
          userId,
          body.roomId,
          body.startDate,
          body.monthlyRent ?? room.rent,
          body.deposit,
        )
      ).id;
    });
    return await this.findOne(id);
  }

  @Roles('OWNER')
  @Patch(':id/end')
  async end(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(endSchema)) body: z.infer<typeof endSchema>,
  ) {
    const tenancy = await this.db.get<{ status: string; roomId: number }>(
      'SELECT status, roomId FROM tenancies WHERE id = ?',
      id,
    );
    if (!tenancy) throw new NotFoundException('Tenant record not found');
    if (tenancy.status !== 'ACTIVE') {
      throw new BadRequestException('This tenancy has already ended');
    }
    await this.db.transaction(async () => {
      await this.db.run(
        "UPDATE tenancies SET status = 'ENDED', endDate = ? WHERE id = ?",
        body.endDate ?? today(),
        id,
      );
      await this.db.run(
        "UPDATE rooms SET status = 'AVAILABLE' WHERE id = ?",
        tenancy.roomId,
      );
    });
    return await this.findOne(id);
  }
}
