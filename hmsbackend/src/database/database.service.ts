import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, PoolClient, types } from 'pg';
import * as bcrypt from 'bcryptjs';

// Return BIGINT (COUNT/SUM) and NUMERIC values as JS numbers.
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  passwordHash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN','OWNER','TENANT')),
  nidNumber TEXT,
  address TEXT,
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Upgrades for databases created before the admin role and usernames
ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('ADMIN','OWNER','TENANT'));
CREATE UNIQUE INDEX IF NOT EXISTS users_username_key ON users (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (lower(email));

CREATE TABLE IF NOT EXISTS rooms (
  id SERIAL PRIMARY KEY,
  roomNumber TEXT NOT NULL,
  roomType TEXT NOT NULL,
  floor TEXT NOT NULL,
  size TEXT NOT NULL,
  rent DOUBLE PRECISION NOT NULL,
  capacity INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','OCCUPIED','MAINTENANCE')),
  description TEXT NOT NULL DEFAULT '',
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS kitchens INTEGER NOT NULL DEFAULT 1;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS washrooms INTEGER NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS rooms_number_key ON rooms (lower(roomNumber));

CREATE TABLE IF NOT EXISTS room_media (
  id SERIAL PRIMARY KEY,
  roomId INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('IMAGE','VIDEO')),
  fileName TEXT NOT NULL UNIQUE,
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS room_media_room ON room_media (roomId);

CREATE TABLE IF NOT EXISTS applications (
  id SERIAL PRIMARY KEY,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roomId INTEGER NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  nidNumber TEXT NOT NULL,
  occupation TEXT NOT NULL,
  familyMembers INTEGER NOT NULL DEFAULT 1,
  moveInDate TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
  ownerNote TEXT NOT NULL DEFAULT '',
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewedAt TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS tenancies (
  id SERIAL PRIMARY KEY,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roomId INTEGER NOT NULL REFERENCES rooms(id),
  applicationId INTEGER REFERENCES applications(id) ON DELETE SET NULL,
  startDate TEXT NOT NULL,
  endDate TEXT,
  monthlyRent DOUBLE PRECISION NOT NULL,
  deposit DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','ENDED')),
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS bills (
  id SERIAL PRIMARY KEY,
  tenancyId INTEGER NOT NULL REFERENCES tenancies(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  rentAmount DOUBLE PRECISION NOT NULL,
  previousReading DOUBLE PRECISION NOT NULL DEFAULT 0,
  currentReading DOUBLE PRECISION NOT NULL DEFAULT 0,
  units DOUBLE PRECISION NOT NULL DEFAULT 0,
  unitRate DOUBLE PRECISION NOT NULL DEFAULT 0,
  electricityAmount DOUBLE PRECISION NOT NULL DEFAULT 0,
  otherCharges DOUBLE PRECISION NOT NULL DEFAULT 0,
  otherNote TEXT NOT NULL DEFAULT '',
  totalAmount DOUBLE PRECISION NOT NULL,
  paidAmount DOUBLE PRECISION NOT NULL DEFAULT 0,
  dueDate TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'UNPAID' CHECK (status IN ('UNPAID','PARTIAL','PAID')),
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenancyId, month)
);

CREATE TABLE IF NOT EXISTS payments (
  id SERIAL PRIMARY KEY,
  billId INTEGER NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount DOUBLE PRECISION NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('CASH','BKASH','NAGAD','ROCKET','BANK')),
  transactionId TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','CONFIRMED','REJECTED')),
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewedAt TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS maintenance_requests (
  id SERIAL PRIMARY KEY,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roomId INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW','MEDIUM','HIGH','URGENT')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
  ownerResponse TEXT NOT NULL DEFAULT '',
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now(),
  updatedAt TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  roomId INTEGER REFERENCES rooms(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','RESOLVED')),
  reply TEXT NOT NULL DEFAULT '',
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now(),
  updatedAt TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  complaintId INTEGER REFERENCES complaints(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL,
  isRead BOOLEAN NOT NULL DEFAULT false,
  createdAt TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications (userId, id DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

export const DEFAULT_SETTINGS: Record<string, string> = {
  propertyName: 'Yakubs Home',
  propertyAddress: 'Dhaka, Bangladesh',
  ownerPhone: '',
  electricityUnitRate: '9',
  billDueDay: '10',
  currency: 'BDT',
};

/** Fifteen starter rooms: number, type, floor, size, rent, capacity. */
const SAMPLE_ROOMS: [string, string, string, string, number, number][] = [
  ['101', 'Single Room', '1st Floor', '150 sq ft', 8000, 1],
  ['102', 'Double Room', '1st Floor', '220 sq ft', 12000, 2],
  ['103', 'Family Room', '1st Floor', '350 sq ft', 18000, 4],
  ['201', 'Single Room', '2nd Floor', '150 sq ft', 8000, 1],
  ['202', 'Double Room', '2nd Floor', '220 sq ft', 12000, 2],
  ['203', 'Family Room', '2nd Floor', '350 sq ft', 18000, 4],
  ['301', 'Single Room', '3rd Floor', '150 sq ft', 8000, 1],
  ['302', 'Double Room', '3rd Floor', '220 sq ft', 12000, 2],
  ['303', 'Family Room', '3rd Floor', '350 sq ft', 18000, 4],
  ['401', 'Single Room', '4th Floor', '150 sq ft', 8000, 1],
  ['402', 'Double Room', '4th Floor', '220 sq ft', 12000, 2],
  ['403', 'Family Room', '4th Floor', '350 sq ft', 18000, 4],
  ['501', 'Single Room', '5th Floor', '150 sq ft', 8000, 1],
  ['502', 'Double Room', '5th Floor', '220 sq ft', 12000, 2],
  ['503', 'Family Room', '5th Floor', '350 sq ft', 18000, 4],
];

/**
 * Lets the rest of the code write SQL with `?` placeholders and camelCase
 * column names. PostgreSQL folds unquoted identifiers to lower case, so every
 * camelCase identifier outside string literals is double-quoted, and `?`
 * placeholders become $1, $2, ...
 */
export function toPg(sql: string): string {
  let n = 0;
  return sql
    .split(/('(?:[^']|'')*')/)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/(?<!["\w])([a-z]+[A-Z][A-Za-z0-9]*)(?!["\w])/g, '"$1"')
            .replace(/\?/g, () => '$' + String(++n)),
    )
    .join('');
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private readonly tx = new AsyncLocalStorage<PoolClient>();
  private pool!: Pool;

  async onModuleInit() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not set. Copy .env.example to .env and fill it in.',
      );
    }
    await this.ensureDatabase(connectionString);
    this.pool = new Pool({ connectionString });
    await this.pool.query(toPg(SCHEMA));
    await this.seed();
    this.logger.log('PostgreSQL database ready');
  }

  /** Creates the database named in DATABASE_URL if it does not exist yet. */
  private async ensureDatabase(connectionString: string) {
    const probe = new Pool({ connectionString, max: 1 });
    try {
      await probe.query('SELECT 1');
      return;
    } catch (error) {
      if ((error as { code?: string }).code !== '3D000') throw error;
    } finally {
      await probe.end();
    }

    const url = new URL(connectionString);
    const name = decodeURIComponent(url.pathname.slice(1));
    url.pathname = '/postgres';
    const admin = new Pool({ connectionString: url.toString(), max: 1 });
    try {
      await admin.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
      this.logger.log(`Created database "${name}"`);
    } finally {
      await admin.end();
    }
  }

  async onModuleDestroy() {
    await this.pool?.end();
  }

  private async query(sql: string, params: unknown[]) {
    const runner = this.tx.getStore() ?? this.pool;
    return runner.query(
      toPg(sql),
      params.map((p) => (p === undefined ? null : p)),
    );
  }

  async all<T = Record<string, unknown>>(
    sql: string,
    ...params: unknown[]
  ): Promise<T[]> {
    return (await this.query(sql, params)).rows as T[];
  }

  async get<T = Record<string, unknown>>(
    sql: string,
    ...params: unknown[]
  ): Promise<T | undefined> {
    return (await this.query(sql, params)).rows[0] as T | undefined;
  }

  /** Runs INSERT/UPDATE/DELETE. INSERTs return the new row's id. */
  async run(sql: string, ...params: unknown[]) {
    const isInsert = /^\s*INSERT\b/i.test(sql) && !/\bRETURNING\b/i.test(sql);
    const result = await this.query(
      isInsert ? `${sql} RETURNING *` : sql,
      params,
    );
    return {
      id: Number((result.rows[0] as { id?: number } | undefined)?.id ?? 0),
      changes: result.rowCount ?? 0,
    };
  }

  /** Runs fn in a transaction; queries made inside it use the same client. */
  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    if (this.tx.getStore()) return fn();
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await this.tx.run(client, fn);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async seed() {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      await this.run(
        'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING',
        key,
        value,
      );
    }

    await this.seedStaff('OWNER');
    await this.seedStaff('ADMIN');

    const rooms = await this.get<{ c: number }>(
      'SELECT COUNT(*) AS c FROM rooms',
    );
    if (rooms?.c === 0 && process.env.SEED_ROOMS !== 'false') {
      for (const r of SAMPLE_ROOMS) {
        await this.run(
          'INSERT INTO rooms (roomNumber, roomType, floor, size, rent, capacity, kitchens, washrooms, description) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?)',
          ...r,
          'Includes 1 kitchen and 1 washroom.',
        );
      }
    }
  }

  /** Creates the owner/admin from OWNER_* / ADMIN_* in .env if none exists. */
  private async seedStaff(role: 'OWNER' | 'ADMIN') {
    if (await this.get('SELECT id FROM users WHERE role = ?', role)) return;
    const env = (key: string) => process.env[`${role}_${key}`];
    const email = env('EMAIL')?.toLowerCase();
    const password = env('PASSWORD');
    if (!email || !password) {
      this.logger.warn(
        `No ${role} account exists. Set ${role}_EMAIL and ${role}_PASSWORD in .env to create one.`,
      );
      return;
    }
    await this.run(
      'INSERT INTO users (name, username, email, phone, passwordHash, role) VALUES (?, ?, ?, ?, ?, ?)',
      env('NAME') ?? role,
      env('USERNAME')?.toLowerCase(),
      email,
      env('PHONE') || null,
      await bcrypt.hash(password, 10),
      role,
    );
    this.logger.log(`Seeded ${role} account: ${email}`);
  }
}
