import express from 'express';
import { PrismaClient, ProductStatus } from '@prisma/client';

const prisma = new PrismaClient();
const router = express.Router();

// bots
router.get('/bots', async (req, res) => {
  const items = await prisma.bot.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.get('/bots/:slug', async (req, res) => {
  const item = await prisma.bot.findUnique({ where: { slug: req.params.slug } });
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

// hosting
router.get('/hosting/categories', async (req, res) => {
  const items = await prisma.hostingCategory.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.get('/hosting/categories/:slug', async (req, res) => {
  const item = await prisma.hostingCategory.findUnique({ where: { slug: req.params.slug } });
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});
router.get('/hosting/products', async (req, res) => {
  const items = await prisma.hostingProduct.findMany({ where: { status: ProductStatus.ONSALE }, orderBy: { createdAt: 'desc' } });
  res.json(items);
});
router.get('/hosting/products/:id', async (req, res) => {
  const item = await prisma.hostingProduct.findUnique({ where: { id: req.params.id } });
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json(item);
});

export default router;