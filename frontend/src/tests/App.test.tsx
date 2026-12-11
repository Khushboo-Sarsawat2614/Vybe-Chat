import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { THEME_DEFINITIONS } from '../config/themes';
import { LandingPage } from '../pages/LandingPage';

describe('VYBE Landing & Living UI Design System', () => {
  it('renders VYBE branding, tagline, and interactive mood engine', () => {
    render(
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Your Conversations\./i)).toBeInTheDocument();
    expect(screen.getByText(/Your Mood\./i)).toBeInTheDocument();
    expect(screen.getByText(/9 Bespoke Digital Atmospheres/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send Pulse/i })).toBeInTheDocument();
  });

  it('defines all 9 required themes', () => {
    expect(Object.keys(THEME_DEFINITIONS)).toHaveLength(9);
    expect(THEME_DEFINITIONS.CYBERPUNK).toBeDefined();
    expect(THEME_DEFINITIONS.AMOLED_DARK).toBeDefined();
    expect(THEME_DEFINITIONS.ANIME_INSPIRED).toBeDefined();
  });
});
