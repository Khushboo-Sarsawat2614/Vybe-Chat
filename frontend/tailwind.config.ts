import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        editorial: ['"Syne"', '"Space Grotesk"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        vybe: {
          bg: 'var(--vybe-bg)',
          surface: 'var(--vybe-surface)',
          surfaceAlt: 'var(--vybe-surface-alt)',
          surfaceSolid: 'var(--vybe-surface-solid)',
          primary: 'var(--vybe-primary)',
          accent: 'var(--vybe-accent)',
          text: 'var(--vybe-text)',
          muted: 'var(--vybe-muted)',
          border: 'var(--vybe-border)',
          hover: 'var(--vybe-hover)',
        },
      },
      boxShadow: {
        'vybe-glow': '0 0 28px -6px var(--vybe-glow)',
        'vybe-card': '0 18px 44px -18px var(--vybe-shadow)',
        'vybe-hairline': 'inset 0 1px 0 0 var(--vybe-specular)',
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'pulse-slow': 'pulseSlow 4s ease-in-out infinite',
        shimmer: 'shimmer 2.8s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseSlow: {
          '0%, 100%': { opacity: '0.45' },
          '50%': { opacity: '0.9' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
