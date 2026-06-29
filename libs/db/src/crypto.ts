import { createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from 'crypto';

// AES-256-GCM encryption for vehicle OAuth tokens and sensitive settings
// Storage format: base64(12-byte-IV):base64(16-byte-authTag):base64(ciphertext)

function getKey(): Buffer {
  const key = process.env['VEHICLE_TOKEN_KEY'];
  if (!key) throw new Error('VEHICLE_TOKEN_KEY env var is required');
  const buf = Buffer.from(key, 'hex');
  if (buf.length !== 32) throw new Error('VEHICLE_TOKEN_KEY must be 32 bytes (64 hex chars)');
  return buf;
}

export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decrypt(encrypted: string): string {
  const key = getKey();
  const parts = encrypted.split(':');
  if (parts.length !== 3) throw new Error('Invalid encrypted format');
  const [ivB64, tagB64, ctB64] = parts as [string, string, string];
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

// SHA-256 for refresh token hashes (high-entropy tokens need no bcrypt cost)
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function verifyToken(token: string, hash: string): boolean {
  const incoming = Buffer.from(createHash('sha256').update(token).digest('hex'), 'hex');
  const stored = Buffer.from(hash, 'hex');
  if (incoming.length !== stored.length) return false;
  return timingSafeEqual(incoming, stored);
}

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}
