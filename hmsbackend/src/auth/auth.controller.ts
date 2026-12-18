import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import * as bcrypt from 'bcryptjs';
import { z } from 'zod';
import { DatabaseService } from '../database/database.service';
import {
  AUTH_COOKIE,
  AuthUser,
  BLOCKED_MESSAGE,
  CurrentUser,
  Public,
  USER_COLUMNS,
} from '../common/auth';
import { ZodPipe } from '../common/zod.pipe';

const loginSchema = z.object({
  // Email address or username
  email: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().trim().min(3, 'Name must contain at least 3 characters'),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z
    .string()
    .trim()
    .regex(/^01[3-9]\d{8}$/, 'Enter a valid Bangladesh mobile number'),
  password: z.string().min(8, 'Password must contain at least 8 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwt: JwtService,
  ) {}

  private async issue(res: Response, user: AuthUser) {
    const token = await this.jwt.signAsync({ sub: user.id, role: user.role });
    res.cookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: MAX_AGE_MS,
      path: '/',
    });
  }

  private async findUser(id: number) {
    return (await this.db.get<AuthUser>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`,
      id,
    ))!;
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(loginSchema)) body: z.infer<typeof loginSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const row = await this.db.get<{ id: number; passwordHash: string }>(
      'SELECT id, passwordHash FROM users WHERE lower(email) = lower(?) OR lower(username) = lower(?)',
      body.email,
      body.email,
    );
    if (!row || !(await bcrypt.compare(body.password, row.passwordHash))) {
      throw new UnauthorizedException('Invalid email/username or password');
    }
    const user = await this.findUser(row.id);
    if (user.blocked) throw new ForbiddenException(BLOCKED_MESSAGE);
    await this.issue(res, user);
    return { user };
  }

  @Public()
  @Post('register')
  async register(
    @Body(new ZodPipe(registerSchema)) body: z.infer<typeof registerSchema>,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (
      await this.db.get(
        'SELECT id FROM users WHERE lower(email) = lower(?)',
        body.email,
      )
    ) {
      throw new ConflictException('An account with this email already exists');
    }
    const hash = await bcrypt.hash(body.password, 10);
    const { id } = await this.db.run(
      "INSERT INTO users (name, email, phone, passwordHash, role) VALUES (?, ?, ?, ?, 'TENANT')",
      body.name,
      body.email,
      body.phone,
      hash,
    );
    const user = await this.findUser(id);
    await this.issue(res, user);
    return { user };
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return { user };
  }

  @Public()
  @Post('logout')
  @HttpCode(200)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
    return { success: true };
  }

  @Post('change-password')
  @HttpCode(200)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(changePasswordSchema))
    body: z.infer<typeof changePasswordSchema>,
  ) {
    const row = (await this.db.get<{ passwordHash: string }>(
      'SELECT passwordHash FROM users WHERE id = ?',
      user.id,
    ))!;
    if (!(await bcrypt.compare(body.currentPassword, row.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.db.run(
      'UPDATE users SET passwordHash = ? WHERE id = ?',
      await bcrypt.hash(body.newPassword, 10),
      user.id,
    );
    return { success: true };
  }
}
