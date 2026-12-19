// Интеграционные тесты. Требуют запущенный PostgreSQL и применённую схему (см. README).
// Запуск: npm test
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

const stamp = Date.now();
const password = 'Passw0rdTest';
const adminEmail = `test-admin-${stamp}@example.com`;
const userEmail = `test-user-${stamp}@example.com`;
const otherEmail = `test-other-${stamp}@example.com`;

const ctx = {};
const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  assert.equal(res.status, 200);
  return res.body.data.token;
}

describe('Equipment API', () => {
  before(async () => {
    // admin нельзя создать через публичную регистрацию — создаём напрямую в БД
    const admin = await prisma.user.create({
      data: { email: adminEmail, name: 'Test Admin', role: 'admin', passwordHash: await bcrypt.hash(password, 4) },
    });
    ctx.adminId = admin.id;
  });

  after(async () => {
    // Очистка данных, созданных тестами
    const emails = [adminEmail, userEmail, otherEmail];
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.movement.deleteMany({ where: { movedById: { in: ids } } });
    await prisma.equipment.deleteMany({ where: { createdById: { in: ids } } });
    await prisma.location.deleteMany({ where: { name: { startsWith: `TEST-${stamp}` } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });

  describe('Служебное и ошибки', () => {
    it('GET /api/health доступен без токена (200)', async () => {
      const res = await request(app).get('/api/health');
      assert.equal(res.status, 200);
    });

    it('неизвестный маршрут -> 404 JSON', async () => {
      const res = await request(app).get('/api/unknown');
      assert.equal(res.status, 404);
      assert.ok(res.body.error.message);
    });

    it('некорректный JSON -> 400', async () => {
      const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad json');
      assert.equal(res.status, 400);
    });
  });

  describe('Аутентификация', () => {
    it('регистрация -> 201, роль user, без passwordHash', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: userEmail, name: 'Test User', password, role: 'admin' }); // role должна игнорироваться
      assert.equal(res.status, 201);
      assert.equal(res.body.data.role, 'user');
      assert.equal(res.body.data.passwordHash, undefined);
      ctx.userId = res.body.data.id;

      const other = await request(app).post('/api/auth/register').send({ email: otherEmail, name: 'Other User', password });
      assert.equal(other.status, 201);
      ctx.otherId = other.body.data.id;
    });

    it('повторная регистрация -> 409', async () => {
      const res = await request(app).post('/api/auth/register').send({ email: userEmail, name: 'Dup User', password });
      assert.equal(res.status, 409);
    });

    it('невалидные данные регистрации -> 400 с деталями', async () => {
      const res = await request(app).post('/api/auth/register').send({ email: 'bad', name: 'x', password: '123' });
      assert.equal(res.status, 400);
      assert.ok(Array.isArray(res.body.error.details));
    });

    it('вход -> 200 и JWT', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: userEmail, password });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.token);
      assert.equal(res.body.data.user.passwordHash, undefined);
      ctx.userToken = res.body.data.token;
      ctx.adminToken = await login(adminEmail);
      ctx.otherToken = await login(otherEmail);
    });

    it('неверный пароль -> 401', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: userEmail, password: 'WrongPass1' });
      assert.equal(res.status, 401);
    });

    it('запрос без JWT -> 401', async () => {
      const res = await request(app).get('/api/equipment');
      assert.equal(res.status, 401);
    });

    it('поддельный JWT -> 401', async () => {
      const res = await request(app).get('/api/equipment').set(auth('fake.token.value'));
      assert.equal(res.status, 401);
    });

    it('GET /api/auth/me -> 200', async () => {
      const res = await request(app).get('/api/auth/me').set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.email, userEmail);
    });
  });

  describe('Права доступа (роли)', () => {
    it('user не может создать место -> 403', async () => {
      const res = await request(app).post('/api/locations').set(auth(ctx.userToken)).send({ name: `TEST-${stamp}-A` });
      assert.equal(res.status, 403);
    });

    it('admin создаёт места -> 201', async () => {
      const a = await request(app).post('/api/locations').set(auth(ctx.adminToken)).send({ name: `TEST-${stamp}-A`, description: 'Тест A' });
      const b = await request(app).post('/api/locations').set(auth(ctx.adminToken)).send({ name: `TEST-${stamp}-B` });
      assert.equal(a.status, 201);
      assert.equal(b.status, 201);
      ctx.locA = a.body.data.id;
      ctx.locB = b.body.data.id;
    });

    it('дублирующее имя места -> 409', async () => {
      const res = await request(app).post('/api/locations').set(auth(ctx.adminToken)).send({ name: `TEST-${stamp}-A` });
      assert.equal(res.status, 409);
    });

    it('user читает места -> 200', async () => {
      const res = await request(app).get('/api/locations').set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(res.body.data));
    });

    it('user не видит список пользователей -> 403, admin -> 200 без passwordHash', async () => {
      const denied = await request(app).get('/api/users').set(auth(ctx.userToken));
      assert.equal(denied.status, 403);
      const ok = await request(app).get('/api/users').set(auth(ctx.adminToken));
      assert.equal(ok.status, 200);
      assert.ok(ok.body.data.every((u) => u.passwordHash === undefined));
    });
  });

  describe('CRUD оборудования', () => {
    it('POST -> 201, владелец берётся из JWT, а не из тела', async () => {
      const res = await request(app)
        .post('/api/equipment')
        .set(auth(ctx.userToken))
        .send({
          name: 'Тестовый ноутбук',
          inventoryNumber: `T-${stamp}-1`,
          serialNumber: 'SN-1',
          status: 'IN_USE',
          purchaseDate: '2025-01-15',
          locationId: ctx.locA,
          createdById: ctx.adminId, // должен игнорироваться
        });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.createdBy.id, ctx.userId);
      assert.equal(res.body.data.location.id, ctx.locA);
      ctx.eqId = res.body.data.id;
    });

    it('при создании появляется запись «первичное размещение»', async () => {
      const res = await request(app).get(`/api/equipment/${ctx.eqId}/movements`).set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].fromLocation, null);
    });

    it('POST с невалидными данными -> 400', async () => {
      const res = await request(app).post('/api/equipment').set(auth(ctx.userToken)).send({ name: 'a', locationId: 'abc' });
      assert.equal(res.status, 400);
    });

    it('POST с несуществующим местом -> 404', async () => {
      const res = await request(app)
        .post('/api/equipment')
        .set(auth(ctx.userToken))
        .send({ name: 'Устройство', inventoryNumber: `T-${stamp}-X`, locationId: 999999 });
      assert.equal(res.status, 404);
    });

    it('POST с дублирующим инвентарным номером -> 409', async () => {
      const res = await request(app)
        .post('/api/equipment')
        .set(auth(ctx.userToken))
        .send({ name: 'Дубликат', inventoryNumber: `T-${stamp}-1`, locationId: ctx.locA });
      assert.equal(res.status, 409);
    });

    it('GET список с пагинацией и фильтром -> 200', async () => {
      const res = await request(app).get(`/api/equipment?locationId=${ctx.locA}&limit=5`).set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.equal(res.body.meta.total, 1);
      assert.equal(res.body.data[0].location.name, `TEST-${stamp}-A`); // include
    });

    it('GET поиск по тексту -> 200', async () => {
      const res = await request(app).get(`/api/equipment?search=${encodeURIComponent('Тестовый')}`).set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.ok(res.body.data.some((e) => e.id === ctx.eqId));
    });

    it('GET по ID -> 200, несуществующий -> 404, некорректный -> 400', async () => {
      const ok = await request(app).get(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken));
      assert.equal(ok.status, 200);
      assert.equal(ok.body.data.createdBy.passwordHash, undefined);
      const nf = await request(app).get('/api/equipment/999999').set(auth(ctx.userToken));
      assert.equal(nf.status, 404);
      const bad = await request(app).get('/api/equipment/abc').set(auth(ctx.userToken));
      assert.equal(bad.status, 400);
    });

    it('PATCH владельцем -> 200', async () => {
      const res = await request(app).patch(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken)).send({ status: 'REPAIR', notes: 'Не включается' });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.status, 'REPAIR');
    });

    it('PATCH с locationId запрещён -> 400', async () => {
      const res = await request(app).patch(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken)).send({ locationId: ctx.locB });
      assert.equal(res.status, 400);
    });

    it('PATCH чужим пользователем -> 403, администратором -> 200', async () => {
      const denied = await request(app).patch(`/api/equipment/${ctx.eqId}`).set(auth(ctx.otherToken)).send({ notes: 'взлом' });
      assert.equal(denied.status, 403);
      const ok = await request(app).patch(`/api/equipment/${ctx.eqId}`).set(auth(ctx.adminToken)).send({ status: 'IN_USE' });
      assert.equal(ok.status, 200);
    });
  });

  describe('Перемещения', () => {
    it('POST -> 201, movedBy из JWT, местоположение обновляется', async () => {
      const res = await request(app)
        .post('/api/movements')
        .set(auth(ctx.otherToken))
        .send({ equipmentId: ctx.eqId, toLocationId: ctx.locB, comment: 'Переезд' });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.movedBy.id, ctx.otherId);
      assert.equal(res.body.data.fromLocation.id, ctx.locA);
      assert.equal(res.body.data.toLocation.id, ctx.locB);

      const eq = await request(app).get(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken));
      assert.equal(eq.body.data.locationId, ctx.locB);
      ctx.movementId = res.body.data.id;
    });

    it('перемещение в то же место -> 409', async () => {
      const res = await request(app).post('/api/movements').set(auth(ctx.userToken)).send({ equipmentId: ctx.eqId, toLocationId: ctx.locB });
      assert.equal(res.status, 409);
    });

    it('несуществующее оборудование/место -> 404', async () => {
      const a = await request(app).post('/api/movements').set(auth(ctx.userToken)).send({ equipmentId: 999999, toLocationId: ctx.locA });
      assert.equal(a.status, 404);
      const b = await request(app).post('/api/movements').set(auth(ctx.userToken)).send({ equipmentId: ctx.eqId, toLocationId: 999999 });
      assert.equal(b.status, 404);
    });

    it('история оборудования -> 200 (2 записи)', async () => {
      const res = await request(app).get(`/api/equipment/${ctx.eqId}/movements`).set(auth(ctx.userToken));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.length, 2);
    });

    it('GET /api/movements, GET /api/movements/:id -> 200', async () => {
      const list = await request(app).get(`/api/movements?equipmentId=${ctx.eqId}`).set(auth(ctx.userToken));
      assert.equal(list.status, 200);
      assert.equal(list.body.meta.total, 2);
      const one = await request(app).get(`/api/movements/${ctx.movementId}`).set(auth(ctx.userToken));
      assert.equal(one.status, 200);
    });

    it('списанное оборудование перемещать нельзя -> 409', async () => {
      await request(app).patch(`/api/equipment/${ctx.eqId}`).set(auth(ctx.adminToken)).send({ status: 'WRITTEN_OFF' });
      const res = await request(app).post('/api/movements').set(auth(ctx.userToken)).send({ equipmentId: ctx.eqId, toLocationId: ctx.locA });
      assert.equal(res.status, 409);
    });
  });

  describe('Удаление и роли admin', () => {
    it('место с оборудованием удалить нельзя -> 409', async () => {
      const res = await request(app).delete(`/api/locations/${ctx.locB}`).set(auth(ctx.adminToken));
      assert.equal(res.status, 409);
    });

    it('DELETE оборудования чужим -> 403, владельцем -> 200, повторно -> 404', async () => {
      const denied = await request(app).delete(`/api/equipment/${ctx.eqId}`).set(auth(ctx.otherToken));
      assert.equal(denied.status, 403);
      const ok = await request(app).delete(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken));
      assert.equal(ok.status, 200);
      const gone = await request(app).get(`/api/equipment/${ctx.eqId}`).set(auth(ctx.userToken));
      assert.equal(gone.status, 404);
    });

    it('admin меняет роль пользователя -> 200; себе — 400; user — 403', async () => {
      const denied = await request(app).patch(`/api/users/${ctx.otherId}/role`).set(auth(ctx.userToken)).send({ role: 'admin' });
      assert.equal(denied.status, 403);
      const self = await request(app).patch(`/api/users/${ctx.adminId}/role`).set(auth(ctx.adminToken)).send({ role: 'user' });
      assert.equal(self.status, 400);
      const ok = await request(app).patch(`/api/users/${ctx.otherId}/role`).set(auth(ctx.adminToken)).send({ role: 'admin' });
      assert.equal(ok.status, 200);
      assert.equal(ok.body.data.role, 'admin');
    });

    it('admin удаляет место: PATCH 200, у пустого и без истории места DELETE 200', async () => {
      const patch = await request(app).patch(`/api/locations/${ctx.locB}`).set(auth(ctx.adminToken)).send({ description: 'Обновлено' });
      assert.equal(patch.status, 200);
      const created = await request(app).post('/api/locations').set(auth(ctx.adminToken)).send({ name: `TEST-${stamp}-C` });
      const del = await request(app).delete(`/api/locations/${created.body.data.id}`).set(auth(ctx.adminToken));
      assert.equal(del.status, 200);
    });
  });
});
