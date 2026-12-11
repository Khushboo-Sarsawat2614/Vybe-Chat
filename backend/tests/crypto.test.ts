import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  sanitizePlainText,
  sha256,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyPassword,
  verifyRefreshToken,
} from '../src/utils/crypto';

describe('Crypto & Security Utilities', () => {
  it('hashes and verifies passwords securely', async () => {
    const hash = await hashPassword('VybeSecure123');
    expect(hash).not.toBe('VybeSecure123');
    expect(await verifyPassword('VybeSecure123', hash)).toBe(true);
    expect(await verifyPassword('WrongPass123', hash)).toBe(false);
  });

  it('signs and verifies access and refresh tokens', () => {
    const access = signAccessToken({
      sub: 'user_1',
      role: 'USER',
      tokenVersion: 0,
      sessionId: 'sess_1',
    });
    const decodedAccess = verifyAccessToken(access);
    expect(decodedAccess.sub).toBe('user_1');
    expect(decodedAccess.sessionId).toBe('sess_1');

    const refresh = signRefreshToken(
      {
        sub: 'user_1',
        sessionId: 'sess_1',
        familyId: 'fam_1',
        jti: 'jti_1',
      },
      true,
    );
    const decodedRefresh = verifyRefreshToken(refresh);
    expect(decodedRefresh.familyId).toBe('fam_1');
  });

  it('sanitizes XSS angle brackets and control characters', () => {
    const clean = sanitizePlainText('  Hello <script>alert(1)</script> VYBE  ');
    expect(clean).toBe('Hello scriptalert(1)/script VYBE');
    expect(sha256('abc')).toHaveLength(64);
  });
});
