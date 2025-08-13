import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'dev_refresh_secret';

export function signAccessToken(payload, expiresIn = '30m') {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function signRefreshToken(payload, expiresIn = '14d') {
  return jwt.sign(payload, REFRESH_SECRET, { expiresIn });
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}