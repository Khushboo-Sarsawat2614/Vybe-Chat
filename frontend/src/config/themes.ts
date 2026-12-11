import type { MoodType, ThemePreset, UserMood, UserTheme } from '../types/vybe';

export interface ThemeDefinition {
  id: ThemePreset;
  name: string;
  tagline: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceSolid: string;
  primary: string;
  accent: string;
  text: string;
  muted: string;
  border: string;
  isLight?: boolean;
}

export const THEME_DEFINITIONS: Record<ThemePreset, ThemeDefinition> = {
  CYBERPUNK: {
    id: 'CYBERPUNK',
    name: 'Cyberpunk',
    tagline: 'Electric obsidian & razor cyan',
    bg: '#08090F',
    surface: 'rgba(16, 18, 28, 0.84)',
    surfaceAlt: 'rgba(24, 27, 42, 0.78)',
    surfaceSolid: '#11131F',
    primary: '#7C3AED',
    accent: '#06B6D4',
    text: '#F8FAFC',
    muted: '#94A3B8',
    border: 'rgba(139, 92, 246, 0.22)',
  },
  AMOLED_DARK: {
    id: 'AMOLED_DARK',
    name: 'AMOLED Dark',
    tagline: 'Zero-emission void with surgical highlights',
    bg: '#000000',
    surface: 'rgba(12, 12, 16, 0.92)',
    surfaceAlt: 'rgba(20, 20, 27, 0.88)',
    surfaceSolid: '#0B0B0F',
    primary: '#3B82F6',
    accent: '#22D3EE',
    text: '#FFFFFF',
    muted: '#8E8E98',
    border: 'rgba(255, 255, 255, 0.13)',
  },
  GLASSMORPHISM: {
    id: 'GLASSMORPHISM',
    name: 'Glassmorphism',
    tagline: 'Frosted slate panes over cool refraction',
    bg: '#0A101E',
    surface: 'rgba(24, 34, 53, 0.62)',
    surfaceAlt: 'rgba(35, 48, 72, 0.52)',
    surfaceSolid: '#131C2E',
    primary: '#6366F1',
    accent: '#38BDF8',
    text: '#F1F5F9',
    muted: '#9AA9BE',
    border: 'rgba(255, 255, 255, 0.18)',
  },
  PASTEL_DREAM: {
    id: 'PASTEL_DREAM',
    name: 'Pastel Dream',
    tagline: 'Soft iris parchment & rose quartz',
    bg: '#F7F3FF',
    surface: 'rgba(255, 255, 255, 0.88)',
    surfaceAlt: 'rgba(242, 234, 255, 0.82)',
    surfaceSolid: '#FFFFFF',
    primary: '#9333EA',
    accent: '#DB2777',
    text: '#1E1638',
    muted: '#645A7E',
    border: 'rgba(147, 51, 234, 0.18)',
    isLight: true,
  },
  MIDNIGHT_BLUE: {
    id: 'MIDNIGHT_BLUE',
    name: 'Midnight Blue',
    tagline: 'Deep astral sapphire & bioluminescent teal',
    bg: '#050B18',
    surface: 'rgba(11, 22, 44, 0.86)',
    surfaceAlt: 'rgba(16, 32, 62, 0.76)',
    surfaceSolid: '#0B162C',
    primary: '#2563EB',
    accent: '#2DD4BF',
    text: '#EFF6FF',
    muted: '#93B4DB',
    border: 'rgba(56, 189, 248, 0.2)',
  },
  NEON_PURPLE: {
    id: 'NEON_PURPLE',
    name: 'Neon Purple',
    tagline: 'Ultraviolet synthwave & plasma magenta',
    bg: '#0C0617',
    surface: 'rgba(23, 11, 44, 0.86)',
    surfaceAlt: 'rgba(37, 17, 69, 0.76)',
    surfaceSolid: '#160B2A',
    primary: '#C026D3',
    accent: '#8B5CF6',
    text: '#FAF5FF',
    muted: '#C4B5FD',
    border: 'rgba(217, 70, 239, 0.24)',
  },
  MINIMAL_WHITE: {
    id: 'MINIMAL_WHITE',
    name: 'Minimal White',
    tagline: 'Swiss editorial clarity & crisp daylight ink',
    bg: '#F5F6F8',
    surface: 'rgba(255, 255, 255, 0.94)',
    surfaceAlt: 'rgba(241, 243, 247, 0.96)',
    surfaceSolid: '#FFFFFF',
    primary: '#111827',
    accent: '#4F46E5',
    text: '#0F172A',
    muted: '#525E71',
    border: 'rgba(15, 23, 42, 0.12)',
    isLight: true,
  },
  NATURE: {
    id: 'NATURE',
    name: 'Nature',
    tagline: 'Bioluminescent canopy & moss obsidian',
    bg: '#05110C',
    surface: 'rgba(9, 27, 20, 0.86)',
    surfaceAlt: 'rgba(14, 42, 31, 0.78)',
    surfaceSolid: '#0A1E16',
    primary: '#10B981',
    accent: '#84CC16',
    text: '#ECFDF5',
    muted: '#86CCA7',
    border: 'rgba(16, 185, 129, 0.22)',
  },
  ANIME_INSPIRED: {
    id: 'ANIME_INSPIRED',
    name: 'Anime-Inspired',
    tagline: 'Sakura twilight & cel-shaded neon horizon',
    bg: '#120816',
    surface: 'rgba(29, 13, 39, 0.85)',
    surfaceAlt: 'rgba(46, 20, 60, 0.76)',
    surfaceSolid: '#1D0D27',
    primary: '#F43F5E',
    accent: '#38BDF8',
    text: '#FFF1F2',
    muted: '#E8A5B4',
    border: 'rgba(244, 63, 94, 0.24)',
  },
};

export interface MoodDefinition {
  id: MoodType;
  label: string;
  emoji: string;
  description: string;
  accentOverride: string;
  primaryOverride: string;
  auraClass: string;
}

export const MOOD_DEFINITIONS: Record<MoodType, MoodDefinition> = {
  HAPPY: {
    id: 'HAPPY',
    label: 'Happy',
    emoji: '☀️',
    description: 'Bright, buoyant & radiant',
    primaryOverride: '#F59E0B',
    accentOverride: '#EC4899',
    auraClass: 'from-amber-400/20 via-pink-500/15 to-violet-500/10',
  },
  CHILL: {
    id: 'CHILL',
    label: 'Chill',
    emoji: '🌊',
    description: 'Lo-fi waves & calm drift',
    primaryOverride: '#0EA5E9',
    accentOverride: '#14B8A6',
    auraClass: 'from-cyan-500/20 via-teal-500/12 to-indigo-500/12',
  },
  BUSY: {
    id: 'BUSY',
    label: 'Busy',
    emoji: '⚡',
    description: 'Heads down, minimal noise',
    primaryOverride: '#EF4444',
    accentOverride: '#F97316',
    auraClass: 'from-rose-500/18 via-orange-500/12 to-slate-800/20',
  },
  GAMING: {
    id: 'GAMING',
    label: 'Gaming',
    emoji: '🎮',
    description: 'High-FPS RGB overdrive',
    primaryOverride: '#22C55E',
    accentOverride: '#A855F7',
    auraClass: 'from-emerald-500/20 via-purple-600/18 to-cyan-500/15',
  },
  ROMANTIC: {
    id: 'ROMANTIC',
    label: 'Romantic',
    emoji: '💖',
    description: 'Warm velvet twilight',
    primaryOverride: '#EC4899',
    accentOverride: '#FB7185',
    auraClass: 'from-pink-500/20 via-rose-500/15 to-fuchsia-600/15',
  },
  FOCUS: {
    id: 'FOCUS',
    label: 'Focus',
    emoji: '🎯',
    description: 'Deep flow state',
    primaryOverride: '#6366F1',
    accentOverride: '#38BDF8',
    auraClass: 'from-indigo-500/18 via-blue-600/12 to-slate-900/20',
  },
  CREATIVE: {
    id: 'CREATIVE',
    label: 'Creative',
    emoji: '🎨',
    description: 'Prismatic spark & ideation',
    primaryOverride: '#8B5CF6',
    accentOverride: '#06B6D4',
    auraClass: 'from-violet-500/20 via-fuchsia-500/15 to-cyan-400/15',
  },
};

export function applyThemeVariables(theme: Partial<UserTheme> | null, mood?: Partial<UserMood> | null) {
  const root = document.documentElement;
  const preset = theme?.preset && THEME_DEFINITIONS[theme.preset] ? theme.preset : 'CYBERPUNK';
  const def = THEME_DEFINITIONS[preset];

  const moodDef =
    mood?.currentMood && mood.autoAdjustTheme !== false ? MOOD_DEFINITIONS[mood.currentMood] : null;

  const primary = moodDef?.primaryOverride || theme?.primaryColor || def.primary;
  const accent = moodDef?.accentOverride || theme?.accentColor || def.accent;
  const isLight = Boolean(def.isLight);

  root.dataset.vybeThemeMode = isLight ? 'light' : 'dark';
  root.style.setProperty('--vybe-bg', def.bg);
  root.style.setProperty('--vybe-surface', def.surface);
  root.style.setProperty('--vybe-surface-alt', def.surfaceAlt);
  root.style.setProperty('--vybe-surface-solid', def.surfaceSolid);
  root.style.setProperty('--vybe-primary', primary);
  root.style.setProperty('--vybe-accent', accent);
  root.style.setProperty('--vybe-glow', `${primary}${isLight ? '33' : '58'}`);
  root.style.setProperty('--vybe-text', def.text);
  root.style.setProperty('--vybe-muted', def.muted);
  root.style.setProperty('--vybe-border', def.border);
  root.style.setProperty('--vybe-hover', isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.06)');
  root.style.setProperty('--vybe-specular', isLight ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.07)');
  root.style.setProperty('--vybe-shadow', isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(2, 6, 23, 0.62)');
  root.style.setProperty('--vybe-danger-text', isLight ? '#BE123C' : '#FDA4AF');
  root.style.setProperty('--vybe-danger-bg', isLight ? 'rgba(244, 63, 94, 0.10)' : 'rgba(244, 63, 94, 0.14)');
  root.style.setProperty('--vybe-danger-border', isLight ? 'rgba(225, 29, 72, 0.28)' : 'rgba(244, 63, 94, 0.34)');
  root.style.setProperty('--vybe-success-text', isLight ? '#047857' : '#6EE7B7');
  root.style.setProperty('--vybe-success-bg', isLight ? 'rgba(16, 185, 129, 0.10)' : 'rgba(16, 185, 129, 0.14)');
  root.style.setProperty('--vybe-success-border', isLight ? 'rgba(5, 150, 105, 0.28)' : 'rgba(16, 185, 129, 0.34)');
  root.style.setProperty('--vybe-warn-text', isLight ? '#B45309' : '#FCD34D');
  root.style.setProperty('--vybe-warn-bg', isLight ? 'rgba(245, 158, 11, 0.10)' : 'rgba(245, 158, 11, 0.14)');
  root.style.setProperty('--vybe-warn-border', isLight ? 'rgba(217, 119, 6, 0.28)' : 'rgba(245, 158, 11, 0.34)');
}
