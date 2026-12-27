/**
 * Small symmetric helpers.
 *
 * MVP: AES-256-GCM keyed from the room token (scrypt). The relay sees only
 * ciphertext; it never holds the key.
 *
 * Future: per-node X25519 identities + XChaCha20-Poly1305 (libsodium/noble)
 * for true end-to-end encryption between agent and node.
 */
export interface SealedBox {
    ciphertext: Buffer;
    iv: Buffer;
}
export declare function deriveKey(secret: string, salt: Buffer): Promise<Buffer>;
export declare function encrypt(plaintext: string | Buffer, key: Buffer): SealedBox;
export declare function decrypt(box: SealedBox, key: Buffer): Buffer;
