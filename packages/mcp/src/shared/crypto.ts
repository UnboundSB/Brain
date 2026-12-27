/**
 * Small symmetric helpers.
 *
 * MVP: AES-256-GCM keyed from the room token (scrypt). The relay sees only
 * ciphertext; it never holds the key.
 *
 * Future: per-node X25519 identities + XChaCha20-Poly1305 (libsodium/noble)
 * for true end-to-end encryption between agent and node.
 */

import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);

export interface SealedBox {
  ciphertext: Buffer; // ciphertext || authTag (last 16 bytes)
  iv: Buffer;
}

export async function deriveKey(secret: string, salt: Buffer): Promise<Buffer> {
  return (await scryptAsync(secret, salt, 32)) as Buffer;
}

export function encrypt(plaintext: string | Buffer, key: Buffer): SealedBox {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const first = cipher.update(
    Buffer.isBuffer(plaintext) ? plaintext : Buffer.from(plaintext, 'utf8')
  );
  const second = cipher.final();
  const tag = cipher.getAuthTag();
  return { ciphertext: Buffer.concat([first, second, tag]), iv };
}

export function decrypt(box: SealedBox, key: Buffer): Buffer {
  const ciphertext = box.ciphertext.subarray(0, box.ciphertext.length - 16);
  const tag = box.ciphertext.subarray(box.ciphertext.length - 16);
  const decipher = createDecipheriv('aes-256-gcm', key, box.iv);
  decipher.setAuthTag(tag);
  const first = decipher.update(ciphertext);
  const second = decipher.final();
  return Buffer.concat([first, second]);
}

