import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AdminPage } from '../pages/AdminPage';
import { useAuthStore } from '../store/authStore';
import {
  decryptE2eeText,
  deriveAesGcmKey,
  encryptE2eeText,
  generateDeviceKeyPair,
  importPeerPublicKey,
} from '../utils/e2ee';

describe('VYBE Phase 6: Admin RBAC UI & WebCrypto E2EE', () => {
  it('blocks non-admin users in AdminPage and allows ADMIN role view', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    useAuthStore.setState({
      user: {
        id: 'u1',
        email: 'user@vybe.app',
        username: 'user1',
        role: 'USER',
        emailVerified: true,
        profile: null,
        theme: null,
        mood: null,
      },
      isAuthenticated: true,
    });

    const { unmount } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/Restricted Access/i)).toBeInTheDocument();
    unmount();

    useAuthStore.setState({
      user: {
        id: 'u2',
        email: 'admin@vybe.app',
        username: 'admin1',
        role: 'ADMIN',
        emailVerified: true,
        profile: null,
        theme: null,
        mood: null,
      },
      isAuthenticated: true,
    });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText(/ADMIN CONSOLE \(ADMIN\)/i)).toBeInTheDocument();
    expect(screen.getByText(/System Infrastructure/i)).toBeInTheDocument();
  });

  it('performs real ECDH P-256 + HKDF + AES-256-GCM encryption and decryption', async () => {
    const alice = await generateDeviceKeyPair();
    const bob = await generateDeviceKeyPair();

    const bobPubForAlice = await importPeerPublicKey(bob.publicKeyBase64);
    const alicePubForBob = await importPeerPublicKey(alice.publicKeyBase64);

    const aliceAes = await deriveAesGcmKey(alice.keyPair.privateKey, bobPubForAlice);
    const bobAes = await deriveAesGcmKey(bob.keyPair.privateKey, alicePubForBob);

    const secretText = 'End-to-end encrypted VYBE payload 🔐';
    const envelope = await encryptE2eeText(aliceAes, secretText);
    expect(envelope).not.toContain(secretText);

    const decrypted = await decryptE2eeText(bobAes, envelope);
    expect(decrypted).toBe(secretText);
  });
});
