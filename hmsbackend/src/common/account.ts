import { ConflictException } from '@nestjs/common';
import { z } from 'zod';
import type { DatabaseService } from '../database/database.service';

export const nameField = z
  .string()
  .trim()
  .min(3, 'Name must contain at least 3 characters');

/** Empty means no username. */
export const usernameField = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^([a-z0-9._-]{3,30})?$/,
    'Use 3-30 letters, numbers, dots, dashes or underscores',
  );

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email');

/** Empty means no phone. */
export const phoneField = z
  .string()
  .trim()
  .regex(/^(01[3-9]\d{8})?$/, 'Enter a valid Bangladesh mobile number');

/** Both are used to log in, so no two accounts may share one. */
export async function assertLoginFree(
  db: DatabaseService,
  userId: number,
  email: string,
  username: string,
) {
  const taken = await db.get(
    'SELECT id FROM users WHERE id != ? AND (lower(email) = ? OR lower(username) = ?)',
    userId,
    email,
    username || null,
  );
  if (taken) {
    throw new ConflictException('This email or username is already in use');
  }
}
