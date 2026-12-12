import { promisify } from 'node:util';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

// scrypt is built into Node.js, so passwords are hashed with no extra
// dependency. Format: scrypt$N$r$p$<salt>$<hash> (base64url).
const scryptAsync = promisify(scrypt);
const PARAMS = { N: 16384, r: 8, p: 1 };
const KEY_LENGTH = 64;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password.normalize('NFKC'), salt, KEY_LENGTH, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password, stored) {
  try {
    const [algorithm, N, r, p, salt, expected] = String(stored).split('$');
    if (algorithm !== 'scrypt') return false;
    const expectedBytes = Buffer.from(expected, 'base64url');
    const actualBytes = await scryptAsync(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), expectedBytes.length, {
      N: Number(N),
      r: Number(r),
      p: Number(p),
    });
    return expectedBytes.length === actualBytes.length && timingSafeEqual(expectedBytes, actualBytes);
  } catch {
    return false;
  }
}

/**
 * A valid hash of a throwaway password. Verifying against it when an email is
 * unknown keeps sign-in takes the same time either way, so the response time
 * cannot be used to discover which emails have accounts.
 */
export const DUMMY_HASH =
  'scrypt$16384$8$1$DF2pQ-6WcdX_ywQfrEP2bQ$dFTro2QiV3e3Wb2lNiuAtwn8KoCyetIJiTsiqin6igJFFLX3F3GCmi1gfYwl4sQlbyHJrkKRXykx_IzyOxL-Vw';
