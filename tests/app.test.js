import request from 'supertest';
import app from '../index.js';
import { PrismaClient, Role, UserStatus, ProductStatus } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

describe('Auth and Admin flows', () => {
  const userCred = { email: 'user1@example.com', username: 'user1', password: 'secret123', phone: '01000000000' };

  test('1) Register success', async () => {
    const res = await request(app).post('/api/auth/register').send(userCred);
    expect(res.status).toBe(200);
    const created = await prisma.user.findUnique({ where: { username: userCred.username } });
    expect(created).toBeTruthy();
    expect(created.role).toBe('FREE');
  });

  test('2) Duplicate username fails', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...userCred, email: 'another@example.com' });
    expect(res.status).toBe(409);
  });

  test('3) Login with username success', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ identifier: userCred.username, password: userCred.password });
    expect(res.status).toBe(200);
  });

  test('4) Owner can access admin dashboard', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: 'guide', password: 'ddkcy1914' });
    const res = await agent.get('/api/admin/dashboard');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total');
  });

  test('5) Owner can suspend a FREE user', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: 'guide', password: 'ddkcy1914' });
    const u = await prisma.user.findUnique({ where: { username: userCred.username } });
    const res = await agent.post(`/api/admin/users/${u.id}/status`).send({ status: 'SUSPENDED' });
    expect(res.status).toBe(200);
    const updated = await prisma.user.findUnique({ where: { id: u.id } });
    expect(updated.status).toBe('SUSPENDED');
  });

  test('6) Admin cannot manage Owner', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: 'admin1', password: 'adminpass' });
    const owner = await prisma.user.findFirst({ where: { role: Role.OWNER } });
    const res = await agent.post(`/api/admin/users/${owner.id}/status`).send({ status: 'SUSPENDED' });
    expect(res.status).toBe(403);
  });

  test('7) Create bot and visible in public list', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: 'guide', password: 'ddkcy1914' });
    const slug = 'bot-x';
    const created = await agent.post('/api/admin/bots').send({ name: 'Bot X', slug, summary: 'Test', inviteUrl: '', imageUrl: '', contentMd: '# Hello' });
    expect(created.status).toBe(200);
    const list = await request(app).get('/api/public/bots');
    expect(list.status).toBe(200);
    expect(list.body.find(b => b.slug === slug)).toBeTruthy();
  });

  test('8) Create hosting category/product and SSR page 200', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: 'guide', password: 'ddkcy1914' });
    const cat = await agent.post('/api/admin/hosting/categories').send({ name: 'Game', slug: 'game', description: 'desc' });
    expect(cat.status).toBe(200);
    const product = await agent.post('/api/admin/hosting/products').send({ categoryId: cat.body.id, name: 'Game VPS', priceWon: 12000, imageUrl: '', status: 'ONSALE', descriptionMd: 'detail' });
    expect(product.status).toBe(200);
    const ssr = await request(app).get(`/hosting/${cat.body.slug}/${product.body.id}`);
    expect(ssr.status).toBe(200);
  });

  test('9) Change password and re-login works', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: userCred.username, password: userCred.password });
    const changed = await agent.post('/api/auth/change-password').send({ currentPassword: userCred.password, newPassword: 'newpass123' });
    expect(changed.status).toBe(200);
    // old should fail
    const fail = await request(app).post('/api/auth/login').send({ identifier: userCred.username, password: userCred.password });
    expect(fail.status).toBe(401);
    // new ok
    const ok = await request(app).post('/api/auth/login').send({ identifier: userCred.username, password: 'newpass123' });
    expect(ok.status).toBe(200);
  });

  test('10) Logout invalidates refresh', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send({ identifier: userCred.username, password: 'newpass123' });
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(200);
    const ref = await agent.post('/api/auth/refresh');
    expect(ref.status).toBe(401);
  });
});