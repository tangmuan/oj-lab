import jwt from 'jsonwebtoken';
import { config } from '../config';
import { AuthUser } from '../types';

export function signToken(user: AuthUser): string {
  return jwt.sign({ uid: user.id, username: user.username, role: user.role }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: config.jwtExpiresIn,
  } as jwt.SignOptions);
}

export function verifyToken(token: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !Number.isSafeInteger(payload.uid) || payload.uid <= 0
      || typeof payload.username !== 'string' || !['user', 'admin'].includes(payload.role)) return null;
    return { id: payload.uid, username: payload.username, role: payload.role };
  } catch {
    return null;
  }
}
