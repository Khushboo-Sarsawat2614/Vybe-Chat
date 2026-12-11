export type UniversePresetId =
  | 'aurora-nebula'
  | 'cyber-tokyo'
  | 'bioluminescent-forest'
  | 'zen-cloud'
  | 'synthwave-grid';

export interface UniverseEnvironmentConfig {
  id: UniversePresetId;
  name: string;
  subtitle: string;
  renderer: 'css-2d'; // Extensible for future 'webgl-3d' renderers
  gradientClass: string;
  particleColor: string;
  accentHex: string;
  pattern: 'aurora' | 'cyber-grid' | 'spores' | 'clouds' | 'synthwave';
}

export const UNIVERSE_ENVIRONMENTS: Record<UniversePresetId, UniverseEnvironmentConfig> = {
  'aurora-nebula': {
    id: 'aurora-nebula',
    name: 'Aurora Nebula',
    subtitle: 'Drifting cosmic ribbons & starlight dust',
    renderer: 'css-2d',
    gradientClass: 'from-violet-600/25 via-cyan-500/15 to-transparent',
    particleColor: '#38BDF8',
    accentHex: '#7C3AED',
    pattern: 'aurora',
  },
  'cyber-tokyo': {
    id: 'cyber-tokyo',
    name: 'Cyber Tokyo',
    subtitle: 'Neon rain, holographic skyline & hyper-grid',
    renderer: 'css-2d',
    gradientClass: 'from-fuchsia-600/25 via-sky-500/15 to-transparent',
    particleColor: '#F472B6',
    accentHex: '#06B6D4',
    pattern: 'cyber-grid',
  },
  'bioluminescent-forest': {
    id: 'bioluminescent-forest',
    name: 'Bioluminescent Forest',
    subtitle: 'Glowing emerald fireflies & canopy mist',
    renderer: 'css-2d',
    gradientClass: 'from-emerald-500/25 via-lime-400/10 to-transparent',
    particleColor: '#34D399',
    accentHex: '#84CC16',
    pattern: 'spores',
  },
  'zen-cloud': {
    id: 'zen-cloud',
    name: 'Zen Cloud',
    subtitle: 'Soft breathing halos & weightless drift',
    renderer: 'css-2d',
    gradientClass: 'from-indigo-400/25 via-sky-300/15 to-transparent',
    particleColor: '#BAE6FD',
    accentHex: '#818CF8',
    pattern: 'clouds',
  },
  'synthwave-grid': {
    id: 'synthwave-grid',
    name: 'Synthwave Grid',
    subtitle: 'Ultraviolet horizon & retro laser waves',
    renderer: 'css-2d',
    gradientClass: 'from-rose-500/25 via-purple-600/20 to-transparent',
    particleColor: '#FB7185',
    accentHex: '#A855F7',
    pattern: 'synthwave',
  },
};

export interface ProfileFrameConfig {
  id: 'neon-pulse' | 'aurora-halo' | 'cyber-prism' | 'sakura-glow' | 'emerald-ring';
  name: string;
  ringClass: string;
}

export const PROFILE_FRAMES: Record<ProfileFrameConfig['id'], ProfileFrameConfig> = {
  'neon-pulse': {
    id: 'neon-pulse',
    name: 'Neon Pulse',
    ringClass: 'ring-2 ring-[var(--vybe-accent)] shadow-[0_0_22px_var(--vybe-glow)]',
  },
  'aurora-halo': {
    id: 'aurora-halo',
    name: 'Aurora Halo',
    ringClass: 'ring-2 ring-cyan-400 shadow-[0_0_24px_rgba(34,211,238,0.55)]',
  },
  'cyber-prism': {
    id: 'cyber-prism',
    name: 'Cyber Prism',
    ringClass: 'ring-2 ring-fuchsia-500 shadow-[0_0_24px_rgba(217,70,239,0.55)]',
  },
  'sakura-glow': {
    id: 'sakura-glow',
    name: 'Sakura Glow',
    ringClass: 'ring-2 ring-rose-400 shadow-[0_0_24px_rgba(251,113,133,0.55)]',
  },
  'emerald-ring': {
    id: 'emerald-ring',
    name: 'Emerald Ring',
    ringClass: 'ring-2 ring-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.55)]',
  },
};

export function getUniverseConfig(preset?: string | null): UniverseEnvironmentConfig {
  if (preset && preset in UNIVERSE_ENVIRONMENTS) {
    return UNIVERSE_ENVIRONMENTS[preset as UniversePresetId];
  }
  return UNIVERSE_ENVIRONMENTS['aurora-nebula'];
}
