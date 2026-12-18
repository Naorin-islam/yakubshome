import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { join } from 'node:path';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import cookieParser from 'cookie-parser';
import { AppModule } from './../src/app.module';

// Needs a reachable PostgreSQL database (DATABASE_URL in .env).
const envFile = join(__dirname, '..', '.env');
// Jest gives tests their own process.env, so copy the values in directly.
if (existsSync(envFile)) {
  Object.assign(process.env, parseEnv(readFileSync(envFile, 'utf8')));
}

describe('Yakubs Home API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health is public', () => {
    return request(app.getHttpServer())
      .get('/api/health')
      .expect(200)
      .expect({ status: 'ok' });
  });

  it('rejects protected routes without a session', () => {
    return request(app.getHttpServer()).get('/api/rooms').expect(401);
  });

  it('shows visitors available rooms without tenant details', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/public/rooms')
      .expect(200);
    for (const room of res.body as Record<string, unknown>[]) {
      expect(room.status).toBe('AVAILABLE');
      expect(Array.isArray(room.media)).toBe(true);
      expect(room).not.toHaveProperty('tenantName');
    }
  });

  it('rejects uploads without a session', () => {
    return request(app.getHttpServer()).post('/api/rooms/1/media').expect(401);
  });

  it('rejects a wrong password', () => {
    return request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'nobody@example.test', password: 'wrong-password' })
      .expect(401);
  });
});
