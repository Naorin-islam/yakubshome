import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuthUser, Roles, USER_COLUMNS } from '../common/auth';
import {
  assertLoginFree,
  emailField,
  nameField,
  phoneField,
  usernameField,
} from '../common/account';
import { idParam } from '../common/util';
import { ZodPipe } from '../common/zod.pipe';
import { DatabaseService } from '../database/database.service';

const userSchema = z.object({
  name: nameField,
  username: usernameField.default(''),
  email: emailField,
  phone: phoneField.default(''),
});

const passwordSchema = z.object({
  password: z.string().min(8, 'Password must contain at least 8 characters'),
});

const blockSchema = z.object({ blocked: z.boolean() });

/** Account management, admin only. */
@Roles('ADMIN')
@Controller('users')
export class UsersController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  async list() {
    return this.db.all<AuthUser>(
      `SELECT ${USER_COLUMNS} FROM users
       ORDER BY CASE role WHEN 'ADMIN' THEN 0 WHEN 'OWNER' THEN 1 ELSE 2 END, name`,
    );
  }

  private async find(id: number) {
    const user = await this.db.get<AuthUser>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`,
      id,
    );
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  @Patch(':id')
  async update(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(userSchema)) body: z.infer<typeof userSchema>,
  ) {
    await this.find(id);
    await assertLoginFree(this.db, id, body.email, body.username);
    await this.db.run(
      'UPDATE users SET name = ?, username = ?, email = ?, phone = ? WHERE id = ?',
      body.name,
      body.username || null,
      body.email,
      body.phone || null,
      id,
    );
    return this.find(id);
  }

  /** A blocked owner cannot log in or use the API. The admin cannot be blocked. */
  @Patch(':id/blocked')
  async setBlocked(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(blockSchema)) body: z.infer<typeof blockSchema>,
  ) {
    const user = await this.find(id);
    if (user.role !== 'OWNER') {
      throw new BadRequestException('Only an owner account can be blocked');
    }
    await this.db.run(
      'UPDATE users SET blocked = ? WHERE id = ?',
      body.blocked,
      id,
    );
    return this.find(id);
  }

  @Post(':id/reset-password')
  @HttpCode(200)
  async resetPassword(
    @Param('id', new ZodPipe(idParam)) id: number,
    @Body(new ZodPipe(passwordSchema)) body: z.infer<typeof passwordSchema>,
  ) {
    await this.find(id);
    await this.db.run(
      'UPDATE users SET passwordHash = ? WHERE id = ?',
      await bcrypt.hash(body.password, 10),
      id,
    );
    return { success: true };
  }
}
