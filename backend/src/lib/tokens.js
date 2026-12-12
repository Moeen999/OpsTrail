import { createHmac, timingSafeEqual } from 'node:crypto';

// A small HS256 JWT implementation: sessions are "Bearer" tokens carrying the
// account id and an expiry, signed with JWT_SECRET. No dependency needed.

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const signature = (data, secret) => createHmac('sha256', secret).update(data).digest('base64url');

/** @param {string} subject The account id. */
export function signToken(subject, { secret, ttlSeconds }) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({ sub: subject, iat: issuedAt, exp: issuedAt + ttlSeconds });
  return `${header}.${payload}.${signature(`${header}.${payload}`, secret)}`;
}

/** Returns the token's claims, or null when it is forged, malformed or expired. */
export function verifyToken(token, secret) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, provided] = parts;

  let expected;
  try {
    expected = Buffer.from(signature(`${header}.${payload}`, secret));
  } catch {
    return null;
  }
  const given = Buffer.from(provided);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const meta = JSON.parse(Buffer.from(header, 'base64url').toString());
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (meta.alg !== 'HS256' || typeof claims.sub !== 'string' || typeof claims.exp !== 'number') return null;
    if (claims.exp <= Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}
