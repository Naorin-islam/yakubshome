import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { AuthUser, CurrentUser, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { dateString, idParam, today } from '../common/util';

const applySchema = z.object({
  roomId: z.coerce.number().int().positive('Select a room'),
  nidNumber: z
    .string()
    .trim()
    .regex(/^(\d{10}|\d{13}|\d{17})$/, 'NID must be 10, 13 or 17 digits'),
  occupation: z.string().trim().min(2, 'Occupation is required'),
  familyMembers: z.coerce.number().int().min(1).max(20),
  moveInDate: dateString,
  message: z.string().trim().max(1000).default(''),
});

const reviewSchema = z.object({
  ownerNote: z.string().trim().max(1000).default(''),
  deposit: z.coerce.number().min(0).default(0),
  startDate: dateString.optional(),
});

interface ApplicationRow {
  id: number;
  userId: number;
  roomId: number;
  status: string;
  moveInDate: string;
  roomStatus: string;
  rent: number;
}

const SELECT = `
  SELECT a.*, u.name AS applicantName, u.email AS applicantEmail, u.phone AS applicantPhone, u.avatar AS applicantAvatar,
    r.roomNumber, r.roomType, r.rent, r.status AS roomStatus
  FROM applications a
  JOIN users u ON u.id = a.userId
  JOIN rooms r ON r.id = a.roomId`;

@Controller('applications')
export class ApplicationsController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list(@CurrentUser() user: AuthUser) {
    if (user.role !== 'TENANT') {
      return await this.db.all(
        `${SELECT} ORDER BY CASE a.status WHEN 'PENDING' THEN 0 ELSE 1 END, a.createdAt DESC`,
      );
    }
    return await this.db.all(
      `${SELECT} WHERE a.userId = ? ORDER BY a.createdAt DESC`,
      user.id,
    );
  }

  private async find(id: number) {
    const app = await this.db.get<ApplicationRow>(
      `${SELECT} WHERE a.id = ?`,
      id,
    );
    if (!app) throw new NotFoundException('Application not found');
    return app;
  }

  @Roles('TENANT')
  @Post()
  async apply(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(applySchema)) body: z.infer<typeof applySchema>,
  ) {
    const room = await this.db.get<{ status: string; capacity: number }>(
      'SELECT status, capacity FROM rooms WHERE id = ?',
      body.roomId,
    );
    if (!room) throw new NotFoundException('Room not found');
    if (room.status !== 'AVAILABLE') {
      throw new BadRequestException('This room is not available for rent');
    }
    if (body.familyMembers > room.capacity) {
      throw new BadRequestException(
        `This room allows at most ${room.capacity} person(s)`,
      );
    }
    if (
      await this.db.get(
        "SELECT id FROM tenancies WHERE userId = ? AND status = 'ACTIVE'",
        user.id,
      )
    ) {
      throw new BadRequestException('You already have an active tenancy');
    }
    if (
      await this.db.get(
        "SELECT id FROM applications WHERE userId = ? AND roomId = ? AND status = 'PENDING'",
        user.id,
        body.roomId,
      )
    ) {
      throw new BadRequestException(
        'You already have a pending application for this room',
      );
    }

    const { id } = await this.db.transaction(async () => {
      await this.db.run(
        'UPDATE users SET nidNumber = ? WHERE id = ?',
        body.nidNumber,
        user.id,
      );
      return await this.db.run(
        'INSERT INTO applications (userId, roomId, nidNumber, occupation, familyMembers, moveInDate, message) VALUES (?, ?, ?, ?, ?, ?, ?)',
        user.id,
        body.roomId,
        body.nidNumber,
        body.occupation,
        body.familyMembers,
        body.moveInDate,
        body.message,
      );
    });
    return await this.find(id);
  }

  @Roles('TENANT')
  @Patch(':id/cancel')
  async cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', new ZodPipe(idParam)) id: number,
  ) {
    const app = await this.find(id);
    if (app.userId !== user.id) throw new ForbiddenException();
    if (app.status !== 'PENDING') {
      throw new BadRequestException(
        'Only pending applications can be cancelled',
      );
    }
    await this.db.run(
      "UPDATE applications SET status = 'CANCELLED' WHERE id = ?",
      id,
    );
    return await this.find(id);
  }

  @Roles('OWNER')
  @Patch(':id/approve')
  async approve(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    const app = await this.find(id);
    if (app.status !== 'PENDING') {
      throw new BadRequestException('This application was already reviewed');
    }
    if (app.roomStatus !== 'AVAILABLE') {
      throw new BadRequestException('This room is no longer available');
    }
    if (
      await this.db.get(
        "SELECT id FROM tenancies WHERE userId = ? AND status = 'ACTIVE'",
        app.userId,
      )
    ) {
      throw new BadRequestException(
        'This applicant already has an active tenancy',
      );
    }

    await this.db.transaction(async () => {
      await this.db.run(
        "UPDATE applications SET status = 'APPROVED', ownerNote = ?, reviewedAt = now() WHERE id = ?",
        body.ownerNote,
        id,
      );
      await this.db.run(
        "UPDATE applications SET status = 'REJECTED', ownerNote = 'Room has been rented to another applicant', reviewedAt = now() WHERE roomId = ? AND status = 'PENDING' AND id != ?",
        app.roomId,
        id,
      );
      await this.db.run(
        "UPDATE applications SET status = 'CANCELLED' WHERE userId = ? AND status = 'PENDING' AND id != ?",
        app.userId,
        id,
      );
      await this.db.run(
        'INSERT INTO tenancies (userId, roomId, applicationId, startDate, monthlyRent, deposit) VALUES (?, ?, ?, ?, ?, ?)',
        app.userId,
        app.roomId,
        id,
        body.startDate ?? (app.moveInDate || today()),
        app.rent,
        body.deposit,
      );
      await this.db.run(
        "UPDATE rooms SET status = 'OCCUPIED' WHERE id = ?",
        app.roomId,
      );
    });
    return await this.find(id);
  }

  @Roles('OWNER')
  @Patch(':id/reject')
  async reject(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(reviewSchema)) body: z.infer<typeof reviewSchema>,
  ) {
    const app = await this.find(id);
    if (app.status !== 'PENDING') {
      throw new BadRequestException('This application was already reviewed');
    }
    await this.db.run(
      "UPDATE applications SET status = 'REJECTED', ownerNote = ?, reviewedAt = now() WHERE id = ?",
      body.ownerNote,
      id,
    );
    return await this.find(id);
  }
}
