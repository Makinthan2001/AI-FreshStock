import { Test, TestingModule } from '@nestjs/testing';
import {
  Controller,
  Get,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import request from 'supertest';
import cookieParser from 'cookie-parser';
import { json, urlencoded } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import dotenv from 'dotenv';
import { Role } from '@prisma/client';
import argon2 from 'argon2';
import { AppModule } from '../../src/app.module.js';
import { AllExceptionsFilter } from '../../src/common/filters/all-exceptions.filter.js';
import { PrismaService } from '../../src/lib/prisma/prisma.service.js';
import { SESSION_COOKIE_NAME } from '../../src/common/guards/auth.guard.js';

dotenv.config();

// Temporary test controller without @Roles to prove deny-by-default behavior
@Controller('unprotected-test')
class UnprotectedTestController {
  @Get('no-roles')
  getNoRoles() {
    return { status: 'should_never_reach_here' };
  }
}

describe('Authentication & RBAC (Phase 3 e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

  let adminUser: { id: string; username: string; passwordRaw: string };
  let weigherUser: { id: string; username: string; passwordRaw: string };
  let cashierUser: { id: string; username: string; passwordRaw: string };

  let adminCookie: string;
  let weigherCookie: string;
  let cashierCookie: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [UnprotectedTestController],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('v1');
    app.use(cookieParser());
    app.use(json({ limit: '100kb' }));
    app.use(urlencoded({ extended: true, limit: '100kb' }));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();

    prisma = app.get(PrismaService);

    // Create unique test users
    const ts = Date.now().toString().slice(-6);
    adminUser = {
      id: '',
      username: `admin_test_${ts}`,
      passwordRaw: 'AdminStrongPassword123!',
    };
    weigherUser = {
      id: '',
      username: `weigher_test_${ts}`,
      passwordRaw: 'WeigherStrongPassword123!',
    };
    cashierUser = {
      id: '',
      username: `cashier_test_${ts}`,
      passwordRaw: 'CashierStrongPassword123!',
    };

    const adminHash = await argon2.hash(adminUser.passwordRaw, { type: argon2.argon2id });
    const weigherHash = await argon2.hash(weigherUser.passwordRaw, { type: argon2.argon2id });
    const cashierHash = await argon2.hash(cashierUser.passwordRaw, { type: argon2.argon2id });

    const aRecord = await prisma.user.create({
      data: {
        username: adminUser.username,
        passwordHash: adminHash,
        role: Role.ADMIN,
        fullName: 'Test Admin User',
      },
    });
    adminUser.id = aRecord.id;

    const wRecord = await prisma.user.create({
      data: {
        username: weigherUser.username,
        passwordHash: weigherHash,
        role: Role.WEIGHER,
        fullName: 'Test Weigher User',
      },
    });
    weigherUser.id = wRecord.id;

    const cRecord = await prisma.user.create({
      data: {
        username: cashierUser.username,
        passwordHash: cashierHash,
        role: Role.CASHIER,
        fullName: 'Test Cashier User',
      },
    });
    cashierUser.id = cRecord.id;

    // Login users with distinct client IPs to prevent test-runner throttling
    const loginResA = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('X-Forwarded-For', '10.0.0.1')
      .set(CSRF_HEADER)
      .send({ username: adminUser.username, password: adminUser.passwordRaw });
    adminCookie = loginResA.headers['set-cookie'][0];

    const loginResW = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('X-Forwarded-For', '10.0.0.2')
      .set(CSRF_HEADER)
      .send({ username: weigherUser.username, password: weigherUser.passwordRaw });
    weigherCookie = loginResW.headers['set-cookie'][0];

    const loginResC = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .set('X-Forwarded-For', '10.0.0.3')
      .set(CSRF_HEADER)
      .send({ username: cashierUser.username, password: cashierUser.passwordRaw });
    cashierCookie = loginResC.headers['set-cookie'][0];
  });

  afterAll(async () => {
    if (prisma) {
      const userIds = [adminUser.id, weigherUser.id, cashierUser.id].filter(Boolean);
      await prisma.session.deleteMany({ where: { userId: { in: userIds } } }).catch(() => null);
      await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => null);
    }
    await app.close();
  });

  describe('1. Unauthenticated Access & Public Exemptions', () => {
    it('GET /v1/auth/me without token/cookie returns 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .expect(401);

      expect(res.body.statusCode).toBe(401);
      expect(res.body.error).toBe('Unauthorized');
      expect(res.body.requestId).toBeDefined();
    });

    it('GET /v1/users without token/cookie returns 401 Unauthorized', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/users')
        .expect(401);

      expect(res.body.statusCode).toBe(401);
      expect(res.body.error).toBe('Unauthorized');
    });

    it('GET /v1/health is @Public and succeeds without credentials', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/health')
        .expect(200);

      expect(res.body.status).toBe('ok');
    });
  });

  describe('2. Role-Based Access Control (RBAC) Enforcement', () => {
    it('Weigher calling Admin endpoint GET /v1/users returns 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/users')
        .set('Cookie', weigherCookie)
        .expect(403);

      expect(res.body.statusCode).toBe(403);
      expect(res.body.error).toBe('Forbidden');
      expect(res.body.message).toMatch(/Role 'WEIGHER' is not authorized/);
    });

    it('Cashier calling Admin endpoint POST /v1/users returns 403 Forbidden', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/users')
        .set('Cookie', cashierCookie)
        .set(CSRF_HEADER)
        .send({
          username: `hacker_${Date.now()}`,
          password: 'Password12345!',
          role: Role.ADMIN,
        })
        .expect(403);

      expect(res.body.statusCode).toBe(403);
      expect(res.body.error).toBe('Forbidden');
    });

    it('Admin calling GET /v1/users succeeds with 200', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/users')
        .set('Cookie', adminCookie)
        .expect(200);

      expect(res.body.users).toBeInstanceOf(Array);
      expect(res.body.total).toBeGreaterThanOrEqual(1);
    });
  });

  describe('3. Deny-by-Default Architecture Test', () => {
    it('Route without @Public and without @Roles returns 403 Forbidden even with valid Admin auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/v1/unprotected-test/no-roles')
        .set('Cookie', adminCookie)
        .expect(403);

      expect(res.body.statusCode).toBe(403);
      expect(res.body.message).toMatch(/missing explicit role authorization/);
    });
  });

  describe('4. CSRF Protection', () => {
    it('POST /v1/auth/login without custom CSRF header is rejected with 403', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.1.1')
        .send({ username: adminUser.username, password: adminUser.passwordRaw })
        .expect(403);

      expect(res.body.statusCode).toBe(403);
      expect(res.body.message).toMatch(/CSRF validation failed/);
    });

    it('State-changing POST with X-Requested-With header succeeds', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.1.2')
        .set(CSRF_HEADER)
        .send({ username: adminUser.username, password: adminUser.passwordRaw })
        .expect(200);

      expect(res.body.user).toBeDefined();
    });
  });

  describe('5. Login Security, Timing Protection & Lockout', () => {
    it('Wrong password and unknown user return the exact same 401 response payload', async () => {
      const resUnknown = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.2.1')
        .set(CSRF_HEADER)
        .send({ username: 'non_existent_ghost_user_999', password: 'AnyPassword123!' })
        .expect(401);

      const resWrongPass = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.2.2')
        .set(CSRF_HEADER)
        .send({ username: adminUser.username, password: 'WrongPassword123!' })
        .expect(401);

      expect(resUnknown.body.message).toBe('Invalid credentials');
      expect(resWrongPass.body.message).toBe('Invalid credentials');
      expect(resUnknown.body.error).toBe('Unauthorized');
      expect(resWrongPass.body.error).toBe('Unauthorized');
    });

    it('Account locks out after 5 consecutive failed login attempts', async () => {
      const ts = Date.now().toString();
      const realPasswordHash = await argon2.hash('LockTestPassword123!', { type: argon2.argon2id });
      const lockUser = await prisma.user.create({
        data: {
          username: `lock_test_${ts}`,
          passwordHash: realPasswordHash,
          role: Role.CASHIER,
        },
      });

      // 5 failed attempts from dedicated IP
      for (let i = 0; i < 5; i++) {
        await request(app.getHttpServer())
          .post('/v1/auth/login')
          .set('X-Forwarded-For', `10.0.3.${i + 1}`)
          .set(CSRF_HEADER)
          .send({ username: lockUser.username, password: 'WrongPassword!' })
          .expect(401);
      }

      // Check user in database
      const userInDb = await prisma.user.findUnique({ where: { id: lockUser.id } });
      expect(userInDb?.failedLoginAttempts).toBe(5);
      expect(userInDb?.lockedUntil).not.toBeNull();
      expect(new Date(userInDb!.lockedUntil!).getTime()).toBeGreaterThan(Date.now());
    });

    it('11th rapid failed login returns 429 Too Many Requests (Rate Limiting)', async () => {
      const throttledIp = '192.168.99.99';

      // First 10 requests are allowed through (return 401 Unauthorized)
      for (let i = 0; i < 10; i++) {
        await request(app.getHttpServer())
          .post('/v1/auth/login')
          .set('X-Forwarded-For', throttledIp)
          .set(CSRF_HEADER)
          .send({ username: 'brute_force_user', password: 'WrongPassword123!' })
          .expect(401);
      }

      // 11th request from the same IP must be rate-limited with 429
      const res11 = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', throttledIp)
        .set(CSRF_HEADER)
        .send({ username: 'brute_force_user', password: 'WrongPassword123!' })
        .expect(429);

      expect(res11.body.statusCode).toBe(429);
      expect(res11.body.message).toMatch(/ThrottlerException|Too Many Requests/i);
    });
  });

  describe('6. Session Lifecycle & Invalidation', () => {
    it('Logout terminates session and clears cookie; reused cookie returns 401', async () => {
      // 1. Login to create fresh session
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.4.1')
        .set(CSRF_HEADER)
        .send({ username: weigherUser.username, password: weigherUser.passwordRaw })
        .expect(200);

      const sessionCookie = loginRes.headers['set-cookie'][0];

      // 2. Access /v1/auth/me successfully
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', sessionCookie)
        .expect(200);

      // 3. Logout
      const logoutRes = await request(app.getHttpServer())
        .post('/v1/auth/logout')
        .set('Cookie', sessionCookie)
        .set(CSRF_HEADER)
        .expect(200);

      expect(logoutRes.body.message).toBe('Logged out successfully');

      // 4. Attempt to reuse previous cookie -> must be 401
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', sessionCookie)
        .expect(401);
    });

    it('Expired session is rejected with 401 and deleted from DB', async () => {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');

      await prisma.session.create({
        data: {
          userId: cashierUser.id,
          tokenHash,
          expiresAt: new Date(Date.now() - 5000), // expired 5 seconds ago
          lastActivityAt: new Date(Date.now() - 5000),
        },
      });

      const expiredCookie = `${SESSION_COOKIE_NAME}=${rawToken}`;

      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', expiredCookie)
        .expect(401);

      const found = await prisma.session.findUnique({ where: { tokenHash } });
      expect(found).toBeNull();
    });

    it('Idle timeout (>30 minutes inactivity) rejects session with 401', async () => {
      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');

      await prisma.session.create({
        data: {
          userId: cashierUser.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
          lastActivityAt: new Date(Date.now() - 35 * 60 * 1000), // 35 min idle
        },
      });

      const idleCookie = `${SESSION_COOKIE_NAME}=${rawToken}`;

      const res = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', idleCookie)
        .expect(401);

      expect(res.body.message).toMatch(/inactivity/);
    });

    it('Deactivating user immediately purges all of their sessions', async () => {
      const ts = Date.now().toString();
      const victim = await prisma.user.create({
        data: {
          username: `victim_${ts}`,
          passwordHash: await argon2.hash('VictimPass12345!', { type: argon2.argon2id }),
          role: Role.WEIGHER,
        },
      });

      const rawToken = randomBytes(32).toString('hex');
      const tokenHash = createHash('sha256').update(rawToken).digest('hex');
      await prisma.session.create({
        data: {
          userId: victim.id,
          tokenHash,
          expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
          lastActivityAt: new Date(),
        },
      });

      const victimCookie = `${SESSION_COOKIE_NAME}=${rawToken}`;

      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', victimCookie)
        .expect(200);

      // Admin deactivates user
      await request(app.getHttpServer())
        .patch(`/v1/users/${victim.id}/active`)
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({ isActive: false })
        .expect(200);

      // User session is purged and calling with victimCookie returns 401
      await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', victimCookie)
        .expect(401);

      const sessionInDb = await prisma.session.findUnique({ where: { tokenHash } });
      expect(sessionInDb).toBeNull();
    });
  });

  describe('7. Password Security & Sanitization', () => {
    it('Password hashes in DB are Argon2id strings and are NEVER returned by endpoints', async () => {
      // Check in DB
      const dbUser = await prisma.user.findUnique({ where: { id: adminUser.id } });
      expect(dbUser?.passwordHash).toMatch(/^\$argon2id\$/);

      // Check /auth/login response
      const loginRes = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.5.1')
        .set(CSRF_HEADER)
        .send({ username: adminUser.username, password: adminUser.passwordRaw })
        .expect(200);

      expect(loginRes.body.user).not.toHaveProperty('passwordHash');
      expect(loginRes.body.user).not.toHaveProperty('password');

      // Check /auth/me response
      const meRes = await request(app.getHttpServer())
        .get('/v1/auth/me')
        .set('Cookie', adminCookie);
      expect(meRes.body.user).not.toHaveProperty('passwordHash');

      // Check /users response
      const usersRes = await request(app.getHttpServer())
        .get('/v1/users')
        .set('Cookie', adminCookie);
      for (const u of usersRes.body.users) {
        expect(u).not.toHaveProperty('passwordHash');
      }
    });

    it('Enforces minimum password length of 12 on user creation', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/users')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          username: `short_pass_${Date.now()}`,
          password: 'Short123!', // < 12 characters
          role: Role.CASHIER,
        })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringMatching(/at least 12 characters/)]),
      );
    });

    it('Rejects unauthorized roles like MANAGER (strictly ADMIN, WEIGHER, CASHIER only)', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/users')
        .set('Cookie', adminCookie)
        .set(CSRF_HEADER)
        .send({
          username: `manager_${Date.now()}`,
          password: 'ValidPassword123!',
          role: 'MANAGER', // FORBIDDEN ROLE
        })
        .expect(400);

      expect(res.body.message).toEqual(
        expect.arrayContaining([expect.stringMatching(/Role must be one of strictly/)]),
      );
    });
  });

  describe('8. IDOR & Self-Service Password Rotation', () => {
    it('Weigher cannot modify other users or view other users directly via admin route', async () => {
      await request(app.getHttpServer())
        .patch(`/v1/users/${adminUser.id}`)
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({ fullName: 'Tampered Name' })
        .expect(403);
    });

    it('Change password fails with incorrect current password', async () => {
      const res = await request(app.getHttpServer())
        .post('/v1/auth/change-password')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({
          currentPassword: 'WrongCurrentPassword123!',
          newPassword: 'NewValidPassword123!',
        })
        .expect(401);

      expect(res.body.message).toBe('Invalid current password');
    });

    it('User can change own password with valid current password', async () => {
      const newPass = 'BrandNewPassword1234!';
      await request(app.getHttpServer())
        .post('/v1/auth/change-password')
        .set('Cookie', weigherCookie)
        .set(CSRF_HEADER)
        .send({
          currentPassword: weigherUser.passwordRaw,
          newPassword: newPass,
        })
        .expect(200);

      // Verify login works with new password
      const newLogin = await request(app.getHttpServer())
        .post('/v1/auth/login')
        .set('X-Forwarded-For', '10.0.6.1')
        .set(CSRF_HEADER)
        .send({
          username: weigherUser.username,
          password: newPass,
        })
        .expect(200);

      expect(newLogin.body.user).toBeDefined();
    });
  });
});
