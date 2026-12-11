/**
 * VYBE End-to-End Encryption (E2EE) Client Cryptography Module
 *
 * Uses established, standard WebCrypto primitives only:
 * - ECDH (P-256) for asymmetric key agreement
 * - HKDF-SHA-256 for deriving symmetric session keys
 * - AES-256-GCM for authenticated encryption with random 96-bit IVs
 */

function toBase64(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i += 1) {
    bin += String.fromCharCode(arr[i]!);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export async function generateDeviceKeyPair(): Promise<{
  keyPair: CryptoKeyPair;
  publicKeyBase64: string;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    ['deriveBits'],
  );

  const rawPub = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  return {
    keyPair,
    publicKeyBase64: toBase64(rawPub),
  };
}

export async function importPeerPublicKey(publicKeyBase64: string): Promise<CryptoKey> {
  const rawBytes = fromBase64(publicKeyBase64);
  return crypto.subtle.importKey(
    'raw',
    rawBytes.buffer as ArrayBuffer,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
}

export async function deriveAesGcmKey(
  myPrivateKey: CryptoKey,
  peerPublicKey: CryptoKey,
  saltLabel = 'vybe-e2ee-v1',
): Promise<CryptoKey> {
  const sharedBits = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: peerPublicKey },
    myPrivateKey,
    256,
  );

  const hkdfKey = await crypto.subtle.importKey('raw', sharedBits, 'HKDF', false, ['deriveKey']);

  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new TextEncoder().encode(saltLabel),
      info: new TextEncoder().encode('aes-256-gcm-message'),
    },
    hkdfKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function encryptE2eeText(aesKey: CryptoKey, plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, encoded);

  return JSON.stringify({
    v: 1,
    alg: 'ECDH-P256-HKDF-AES256GCM',
    iv: toBase64(iv),
    ct: toBase64(ciphertext),
  });
}

export async function decryptE2eeText(aesKey: CryptoKey, envelopeJson: string): Promise<string> {
  const envelope = JSON.parse(envelopeJson) as { v: number; iv: string; ct: string };
  if (envelope.v !== 1 || !envelope.iv || !envelope.ct) {
    throw new Error('Invalid E2EE envelope');
  }
  const iv = fromBase64(envelope.iv);
  const ct = fromBase64(envelope.ct);
  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    aesKey,
    ct.buffer as ArrayBuffer,
  );
  return new TextDecoder().decode(plainBuf);
}
