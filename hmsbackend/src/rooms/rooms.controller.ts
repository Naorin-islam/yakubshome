import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import { Public, Roles } from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';
import { idParam } from '../common/util';
import { deleteUploads } from '../common/uploads';

const roomSchema = z.object({
  roomNumber: z.string().trim().min(1, 'Room number is required').max(20),
  roomType: z.string().trim().min(1),
  floor: z.string().trim().min(1, 'Floor is required'),
  size: z.string().trim().min(1, 'Size is required'),
  rent: z.coerce.number().positive('Rent must be greater than zero'),
  capacity: z.coerce.number().int().positive('Capacity must be at least 1'),
  kitchens: z.coerce.number().int().min(0).max(20).default(1),
  washrooms: z.coerce.number().int().min(0).max(20).default(1),
  status: z.enum(['AVAILABLE', 'OCCUPIED', 'MAINTENANCE']).default('AVAILABLE'),
  description: z.string().trim().max(1000).default(''),
});

const MEDIA = `(
    SELECT COALESCE(json_agg(json_build_object('id', m.id, 'type', m.type, 'fileName', m.fileName) ORDER BY m.id), '[]')
    FROM room_media m WHERE m.roomId = r.id
  ) AS media`;

const ROOM_SELECT = `
  SELECT r.*, ${MEDIA},
    t.id AS tenancyId, u.id AS tenantId, u.name AS tenantName, u.phone AS tenantPhone
  FROM rooms r
  LEFT JOIN tenancies t ON t.roomId = r.id AND t.status = 'ACTIVE'
  LEFT JOIN users u ON u.id = t.userId`;

@Controller()
export class RoomsController {
  constructor(private readonly db: DatabaseService) {}

  /** Rooms open for rent, for visitors. Holds no tenant information. */
  @Public()
  @Get('public/rooms')
  async available() {
    return await this.db.all(
      `SELECT r.*, ${MEDIA} FROM rooms r WHERE r.status = 'AVAILABLE' ORDER BY r.roomNumber`,
    );
  }

  @Roles('OWNER')
  @Get('rooms')
  async list(@Query('status') status?: string) {
    if (status) {
      return await this.db.all(
        `${ROOM_SELECT} WHERE r.status = ? ORDER BY r.roomNumber`,
        status,
      );
    }
    return await this.db.all(`${ROOM_SELECT} ORDER BY r.roomNumber`);
  }

  @Roles('OWNER')
  @Get('rooms/:id')
  async findOne(@Param('id', new ZodPipe(idParam)) id: number) {
    const room = await this.db.get(`${ROOM_SELECT} WHERE r.id = ?`, id);
    if (!room) throw new NotFoundException('Room not found');
    return room;
  }

  private async assertUnique(roomNumber: string, exceptId = 0) {
    if (
      await this.db.get(
        'SELECT id FROM rooms WHERE lower(roomNumber) = lower(?) AND id != ?',
        roomNumber,
        exceptId,
      )
    ) {
      throw new ConflictException('This room number already exists');
    }
  }

  @Roles('OWNER')
  @Post('rooms')
  async create(
    @Body(new ZodPipe(roomSchema)) body: z.infer<typeof roomSchema>,
  ) {
    await this.assertUnique(body.roomNumber);
    if (body.status === 'OCCUPIED') {
      throw new BadRequestException(
        'A room becomes occupied when an application is approved or a tenant is assigned',
      );
    }
    const { id } = await this.db.run(
      'INSERT INTO rooms (roomNumber, roomType, floor, size, rent, capacity, kitchens, washrooms, status, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      body.roomNumber,
      body.roomType,
      body.floor,
      body.size,
      body.rent,
      body.capacity,
      body.kitchens,
      body.washrooms,
      body.status,
      body.description,
    );
    return await this.findOne(id);
  }

  @Roles('OWNER')
  @Patch('rooms/:id')
  async update(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(roomSchema)) body: z.infer<typeof roomSchema>,
  ) {
    const room = (await this.findOne(id)) as { tenancyId: number | null };
    await this.assertUnique(body.roomNumber, id);
    if (room.tenancyId && body.status !== 'OCCUPIED') {
      throw new BadRequestException(
        'This room has an active tenant. End the tenancy before changing its status.',
      );
    }
    if (!room.tenancyId && body.status === 'OCCUPIED') {
      throw new BadRequestException(
        'Assign a tenant to mark this room as occupied',
      );
    }
    await this.db.run(
      'UPDATE rooms SET roomNumber = ?, roomType = ?, floor = ?, size = ?, rent = ?, capacity = ?, kitchens = ?, washrooms = ?, status = ?, description = ? WHERE id = ?',
      body.roomNumber,
      body.roomType,
      body.floor,
      body.size,
      body.rent,
      body.capacity,
      body.kitchens,
      body.washrooms,
      body.status,
      body.description,
      id,
    );
    return await this.findOne(id);
  }

  @Roles('OWNER')
  @Delete('rooms/:id')
  async remove(@Param('id', new ZodPipe(idParam)) id: number) {
    await this.findOne(id);
    if (await this.db.get('SELECT id FROM tenancies WHERE roomId = ?', id)) {
      throw new BadRequestException(
        'This room has tenancy history and cannot be deleted. Mark it as under maintenance instead.',
      );
    }
    const media = await this.db.all<{ fileName: string }>(
      'SELECT fileName FROM room_media WHERE roomId = ?',
      id,
    );
    await this.db.run('DELETE FROM rooms WHERE id = ?', id);
    await deleteUploads(media.map((m) => m.fileName));
    return { success: true };
  }
}
