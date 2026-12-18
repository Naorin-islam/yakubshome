import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { DatabaseService } from '../database/database.service';

type AuthRequest = Omit<Request, 'cookies'> & {
  user?: AuthUser;
  cookies?: Record<string, string | undefined>;
};

export type Role = 'ADMIN' | 'OWNER' | 'TENANT';

export class AuthUser {
  id: number;
  name: string;
  username: string | null;
  email: string;
  phone: string | null;
  role: Role;
  nidNumber: string | null;
  address: string | null;
  avatar: string | null;
  blocked: boolean;
  createdAt: string;
}

export const AUTH_COOKIE = 'hms_token';
const IS_PUBLIC = 'isPublic';
const ROLES = 'roles';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<AuthRequest>().user!,
);

export const USER_COLUMNS =
  'id, name, username, email, phone, role, nidNumber, address, avatar, blocked, createdAt';

export const BLOCKED_MESSAGE =
  'Your account has been blocked. Please contact the admin.';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthRequest>();
    const header = request.headers.authorization;
    const token =
      request.cookies?.[AUTH_COOKIE] ??
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);

    if (!token) throw new UnauthorizedException('Please log in to continue');

    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync<{ sub: number }>(token);
    } catch {
      throw new UnauthorizedException('Session expired, please log in again');
    }

    const user = await this.db.get<AuthUser>(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = ?`,
      payload.sub,
    );
    if (!user) throw new UnauthorizedException('Account no longer exists');
    // Checked on every request, so a block also ends sessions already open.
    if (user.blocked) throw new UnauthorizedException(BLOCKED_MESSAGE);
    request.user = user;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    // The admin can do everything the owner can.
    const allowed =
      !roles?.length ||
      roles.includes(user.role) ||
      (user.role === 'ADMIN' && roles.includes('OWNER'));
    if (!allowed) {
      throw new ForbiddenException('You do not have access to this resource');
    }
    return true;
  }
}
