import express from 'express';
import { PrismaClient, Role, UserStatus, ProductStatus } from '@prisma/client';
import { requireAuth, requireAdmin, canManage } from '../middleware/auth.js';

const prisma = new PrismaClient();
const router = express.Router();

router.use(requireAuth, requireAdmin);

// Dashboard summary
router.get('/dashboard', async (req, res) => {
  const [total, active, suspended, recentLogins] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
    prisma.user.count({ where: { status: UserStatus.SUSPENDED } }),
    prisma.user.findMany({ orderBy: { lastLogin: 'desc' }, take: 10, select: { id: true, username: true, lastLogin: true } }),
  ]);
  res.json({ total, active, suspended, recentLogins });
});

// Users list with search/filter/pagination
router.get('/users', async (req, res) => {
  const { q, role, status, page = 1, pageSize = 20 } = req.query;
  const where = {
    AND: [
      q ? { OR: [{ username: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] } : {},
      role ? { role } : {},
      status ? { status } : {},
    ],
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, skip: (Number(page) - 1) * Number(pageSize), take: Number(pageSize), orderBy: { createdAt: 'desc' } }),
    prisma.user.count({ where }),
  ]);
  res.json({ items, total, page: Number(page), pageSize: Number(pageSize) });
});

// User detail
router.get('/users/:id', async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) return res.status(404).json({ error: 'Not found' });
  res.json(user);
});

// Update status
router.post('/users/:id/status', async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (!canManage(target, req.user)) return res.status(403).json({ error: 'Forbidden' });
  const { status } = req.body;
  if (!Object.values(UserStatus).includes(status)) return res.status(400).json({ error: 'Invalid status' });
  const updated = await prisma.user.update({ where: { id: target.id }, data: { status } });
  await prisma.adminActionLog.create({ data: { adminId: req.user.id, targetUserId: target.id, actionType: 'STATUS_CHANGE', actionPayload: { status } } });
  res.json(updated);
});

// Update role
router.post('/users/:id/role', async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (!canManage(target, req.user)) return res.status(403).json({ error: 'Forbidden' });
  const { role } = req.body;
  if (!Object.values(Role).includes(role)) return res.status(400).json({ error: 'Invalid role' });
  const updated = await prisma.user.update({ where: { id: target.id }, data: { role } });
  await prisma.adminActionLog.create({ data: { adminId: req.user.id, targetUserId: target.id, actionType: 'ROLE_CHANGE', actionPayload: { role } } });
  res.json(updated);
});

// Force logout (bump sessionVersion)
router.post('/users/:id/logout', async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (!canManage(target, req.user)) return res.status(403).json({ error: 'Forbidden' });
  const updated = await prisma.user.update({ where: { id: target.id }, data: { sessionVersion: { increment: 1 } } });
  await prisma.adminActionLog.create({ data: { adminId: req.user.id, targetUserId: target.id, actionType: 'FORCE_LOGOUT' } });
  res.json({ ok: true, sessionVersion: updated.sessionVersion });
});

// Reset password (issue temp)
router.post('/users/:id/reset-password', async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (!canManage(target, req.user)) return res.status(403).json({ error: 'Forbidden' });
  // For now just bump session
  await prisma.user.update({ where: { id: target.id }, data: { sessionVersion: { increment: 1 } } });
  await prisma.adminActionLog.create({ data: { adminId: req.user.id, targetUserId: target.id, actionType: 'RESET_PASSWORD' } });
  res.json({ ok: true });
});

// Admin action logs
router.get('/logs', async (req, res) => {
  const { page = 1, pageSize = 30 } = req.query;
  const [items, total] = await Promise.all([
    prisma.adminActionLog.findMany({ orderBy: { createdAt: 'desc' }, skip: (Number(page) - 1) * Number(pageSize), take: Number(pageSize) }),
    prisma.adminActionLog.count(),
  ]);
  res.json({ items, total });
});

// Bots CRUD
router.get('/bots', async (req, res) => {
  const items = await prisma.bot.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.post('/bots', async (req, res) => {
  const { name, summary, imageUrl, inviteUrl, contentMd, slug } = req.body;
  const created = await prisma.bot.create({ data: { name, summary, imageUrl, inviteUrl, contentMd, slug, createdById: req.user.id } });
  res.json(created);
});
router.put('/bots/:id', async (req, res) => {
  const updated = await prisma.bot.update({ where: { id: req.params.id }, data: req.body });
  res.json(updated);
});
router.delete('/bots/:id', async (req, res) => {
  await prisma.bot.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

// Hosting categories
router.get('/hosting/categories', async (req, res) => {
  const items = await prisma.hostingCategory.findMany({ include: { products: true }, orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.post('/hosting/categories', async (req, res) => {
  const created = await prisma.hostingCategory.create({ data: req.body });
  res.json(created);
});
router.put('/hosting/categories/:id', async (req, res) => {
  const updated = await prisma.hostingCategory.update({ where: { id: req.params.id }, data: req.body });
  res.json(updated);
});
router.delete('/hosting/categories/:id', async (req, res) => {
  await prisma.hostingCategory.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

// Hosting products
router.get('/hosting/products', async (req, res) => {
  const { categoryId } = req.query;
  const items = await prisma.hostingProduct.findMany({ where: { categoryId: categoryId || undefined }, orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.post('/hosting/products', async (req, res) => {
  const created = await prisma.hostingProduct.create({ data: req.body });
  res.json(created);
});
router.put('/hosting/products/:id', async (req, res) => {
  const updated = await prisma.hostingProduct.update({ where: { id: req.params.id }, data: req.body });
  res.json(updated);
});
router.delete('/hosting/products/:id', async (req, res) => {
  await prisma.hostingProduct.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

export default router;