import express from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { PrismaClient, Role, UserStatus } from '@prisma/client';
import { signAccessToken, signRefreshToken, verifyRefreshToken, verifyAccessToken } from '../utils/jwt.js';
import dayjs from 'dayjs';

const prisma = new PrismaClient();
const router = express.Router();

const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3),
  password: z.string().min(6),
  phone: z.string().optional(),
});

router.post('/register', async (req, res) => {
  const parse = registerSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'Invalid input', details: parse.error.flatten() });
  const { email, username, password, phone } = parse.data;
  const exists = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
  if (exists) return res.status(409).json({ error: 'Email or username already exists' });
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({ data: { email, username, passwordHash, phone, role: 'FREE' } });
  res.json({ ok: true, user: { id: user.id, username: user.username, email: user.email } });
});

const loginSchema = z.object({
  identifier: z.string(), // email or username
  password: z.string().min(6),
});

router.post('/login', async (req, res) => {
  try {
    const parse = loginSchema.safeParse(req.body);
    if (!parse.success) return res.status(400).json({ error: 'Invalid input', details: parse.error.flatten() });
    const { identifier, password } = parse.data;
    const user = await prisma.user.findFirst({ where: { OR: [{ email: identifier }, { username: identifier }] } });
    if (!user || user.status !== UserStatus.ACTIVE) return res.status(401).json({ error: 'Invalid credentials' });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    await prisma.user.update({ where: { id: user.id }, data: { lastLogin: new Date() } });

    const access = signAccessToken({ sub: user.id, role: user.role, v: user.sessionVersion }, '30m');
    const refresh = signRefreshToken({ sub: user.id, v: user.sessionVersion }, '14d');

    const refreshHash = await bcrypt.hash(refresh, 12);
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: refreshHash,
        expiresAt: dayjs().add(14, 'day').toDate(),
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      },
    });

    res.cookie('access_token', access, { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 30 * 60 * 1000 });
    res.cookie('refresh_token', refresh, { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 14 * 24 * 60 * 60 * 1000 });
    res.json({ ok: true });
  } catch (e) {
    console.error('Login error:', e);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

router.post('/logout', async (req, res) => {
  try {
    let userId = null;
    const access = req.cookies?.access_token;
    const refresh = req.cookies?.refresh_token;
    if (access) {
      try { userId = verifyAccessToken(access)?.sub; } catch {}
    }
    if (!userId && refresh) {
      try { userId = verifyRefreshToken(refresh)?.sub; } catch {}
    }
    if (userId) {
      await prisma.user.update({ where: { id: userId }, data: { sessionVersion: { increment: 1 } } });
      await prisma.refreshToken.deleteMany({ where: { userId } });
    }
  } catch {}
  res.clearCookie('access_token');
  res.clearCookie('refresh_token');
  res.json({ ok: true });
});

router.post('/refresh', async (req, res) => {
  try {
    const token = req.cookies?.refresh_token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const payload = verifyRefreshToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || payload.v !== user.sessionVersion) return res.status(401).json({ error: 'Unauthorized' });
    const access = signAccessToken({ sub: user.id, role: user.role, v: user.sessionVersion }, '30m');
    res.cookie('access_token', access, { httpOnly: true, sameSite: 'lax', secure: false, maxAge: 30 * 60 * 1000 });
    res.json({ ok: true });
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
});

const changePwSchema = z.object({ currentPassword: z.string().min(6), newPassword: z.string().min(6) });
router.post('/change-password', async (req, res) => {
  try {
    const token = req.cookies?.access_token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const payload = verifyAccessToken(token);
    const parse = changePwSchema.safeParse(req.body);
    if (!parse.success) return res.status(400).json({ error: 'Invalid input' });
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    const ok = await bcrypt.compare(parse.data.currentPassword, user.passwordHash);
    if (!ok) return res.status(400).json({ error: 'Current password incorrect' });
    const newHash = await bcrypt.hash(parse.data.newPassword, 12);
    await prisma.user.update({ where: { id: user.id }, data: { passwordHash: newHash, sessionVersion: { increment: 1 } } });
    await prisma.refreshToken.deleteMany({ where: { userId: user.id } });
    res.clearCookie('access_token');
    res.clearCookie('refresh_token');
    res.json({ ok: true });
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
});

export default router;