import { PrismaClient, Role } from '@prisma/client';
import { verifyAccessToken } from '../utils/jwt.js';

const prisma = new PrismaClient();

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.access_token;
    if (!token) return res.status(401).json({ error: 'Unauthorized' });
    const payload = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: 'Unauthorized' });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

function roleRank(role) {
  switch (role) {
    case Role.OWNER: return 5;
    case Role.ADMIN: return 4;
    case Role.ULTRA: return 3;
    case Role.PRO: return 2;
    case Role.FREE: return 1;
    default: return 0;
  }
}

export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (req.user.role !== Role.OWNER && req.user.role !== Role.ADMIN) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
}

export function canManage(targetUser, actingUser) {
  if (!actingUser) return false;
  if (actingUser.role === Role.OWNER) return true;
  if (actingUser.role === Role.ADMIN) {
    return targetUser.role !== Role.OWNER && targetUser.role !== Role.ADMIN;
  }
  return false;
}

export function ensureHigherPrivilege(actingUser, targetUser) {
  return roleRank(actingUser.role) > roleRank(targetUser.role);
}