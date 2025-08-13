import express from 'express';
import { PrismaClient } from '@prisma/client';
import { requireAuth } from '../middleware/auth.js';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  res.render('profile', { user });
});

router.post('/update', requireAuth, async (req, res) => {
  const { phone } = req.body;
  await prisma.user.update({ where: { id: req.user.id }, data: { phone } });
  res.json({ ok: true });
});

export default router;