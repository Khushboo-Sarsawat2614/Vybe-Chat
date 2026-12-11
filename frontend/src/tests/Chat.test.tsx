import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AiAssistantModal } from '../components/chat/AiAssistantModal';
import { SocialDrawer } from '../components/chat/SocialDrawer';
import { LivingEffectsOverlay } from '../components/living-ui/LivingEffectsOverlay';
import { NotificationBell } from '../components/living-ui/NotificationBell';
import { UniverseStage } from '../components/living-ui/UniverseStage';
import { StoriesBar } from '../components/social/StoriesBar';
import { applyThemeVariables } from '../config/themes';
import { PROFILE_FRAMES, UNIVERSE_ENVIRONMENTS } from '../config/universes';
import { ChatPage } from '../pages/ChatPage';
import { socialApi } from '../services/socialApi';

describe('VYBE Phase 2 & 3 Chat Workspace', () => {
  it('renders conversation rail and universe empty state', () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <ChatPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Select a Universe to Enter/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Open Friends/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Room/i })).toBeInTheDocument();
  });

  it('renders NotificationBell and LivingEffectsOverlay safely', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <NotificationBell />
          <LivingEffectsOverlay events={[{ id: 'e1', kind: 'hearts' }]} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByRole('button', { name: /Notifications/i })).toBeInTheDocument();
    expect(container.querySelectorAll('svg').length).toBeGreaterThan(1);
  });

  it('defines 5 Universe environments, 5 profile frames, and renders UniverseStage', () => {
    expect(Object.keys(UNIVERSE_ENVIRONMENTS)).toHaveLength(5);
    expect(Object.keys(PROFILE_FRAMES)).toHaveLength(5);

    applyThemeVariables({ preset: 'CYBERPUNK' }, { currentMood: 'GAMING', autoAdjustTheme: true });
    expect(document.documentElement.style.getPropertyValue('--vybe-primary')).toBe('#22C55E');

    const { container } = render(<UniverseStage preset="cyber-tokyo" compact />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders StoriesBar and consent-first AiAssistantModal', () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <StoriesBar />
        <AiAssistantModal
          open={true}
          onClose={() => undefined}
          conversationId="conv_1"
          currentDraft="hello world"
          onInsertText={() => undefined}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/24h Mood Stories/i)).toBeInTheDocument();
    expect(screen.getByText(/Privacy-First AI Consent/i)).toBeInTheDocument();
    expect(screen.getByText(/What did I miss\?/i)).toBeInTheDocument();
  });

  it('preserves capital letters in Find Friend input and renders Blocked Users with Unblock action', async () => {
    vi.spyOn(socialApi, 'listFriends').mockResolvedValue({
      friends: [],
      incomingRequests: [],
      outgoingRequests: [],
      blockedUserIds: ['u_blk_1'],
      blockedUsers: [
        {
          id: 'u_blk_1',
          username: 'khushboo',
          displayName: 'Khushboo',
          avatarUrl: null,
          blockedAt: new Date().toISOString(),
        },
      ],
    });
    const searchSpy = vi.spyOn(socialApi, 'searchUsers').mockResolvedValue([
      {
        id: 'u_2',
        username: 'nova_star',
        displayName: 'Nova Star',
        avatarUrl: null,
        customStatus: null,
        moodEmoji: '✨',
        relationship: 'NONE',
        requestId: null,
      },
    ]);
    const unblockSpy = vi.spyOn(socialApi, 'unblockUser').mockResolvedValue(undefined);

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <SocialDrawer open={true} onClose={() => undefined} onStartDirectChat={() => undefined} />
      </QueryClientProvider>,
    );

    const input = screen.getByPlaceholderText(/Search name or @username/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Nova' } });
    expect(input.value).toBe('Nova');

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledWith('Nova');
    });
    expect(await screen.findByText(/Nova Star/i)).toBeInTheDocument();

    expect(await screen.findByText(/Blocked Users \(1\)/i)).toBeInTheDocument();
    const unblockBtn = screen.getByRole('button', { name: /Unblock/i });
    fireEvent.click(unblockBtn);
    await waitFor(() => {
      expect(unblockSpy).toHaveBeenCalledWith('u_blk_1');
    });
  });
});
