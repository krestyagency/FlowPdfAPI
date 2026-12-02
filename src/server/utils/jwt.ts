import { SignJWT, jwtVerify } from 'jose';
import { env } from '../config/env.ts';

export interface SessionJwtPayload {
  sub: string;
  email: string;
  role: 'admin' | 'user';
}

export interface DownloadTokenPayload {
  generationId: string;
  userId: string;
  purpose: 'pdf-download';
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(env.jwtSecret);
}

export async function signSessionToken(payload: SessionJwtPayload): Promise<string> {
  return new SignJWT({ email: payload.email, role: payload.role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(env.jwtExpiresIn)
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.email !== 'string') {
      return null;
    }
    const role = payload.role === 'admin' ? 'admin' : 'user';
    return {
      sub: payload.sub,
      email: payload.email,
      role,
    };
  } catch {
    return null;
  }
}

export async function signDownloadToken(
  generationId: string,
  userId: string,
  expiresIn = '15m'
): Promise<string> {
  return new SignJWT({ generationId, userId, purpose: 'pdf-download' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey());
}

export async function verifyDownloadToken(token: string): Promise<DownloadTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      payload.purpose !== 'pdf-download' ||
      typeof payload.generationId !== 'string' ||
      typeof payload.userId !== 'string'
    ) {
      return null;
    }
    return {
      generationId: payload.generationId,
      userId: payload.userId,
      purpose: 'pdf-download',
    };
  } catch {
    return null;
  }
}
