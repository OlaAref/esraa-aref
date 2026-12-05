import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

/**
 * EsraaAref design tokens ("Quiet editorial").
 * Colours live as HSL CSS variables in src/index.css so light/dark themes and the
 * student (forest) / instructor (indigo) accents can be swapped at runtime.
 */
const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1.5rem', screens: { '2xl': '1240px' } },
    extend: {
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        surface: 'hsl(var(--surface))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: 'hsl(var(--primary-hover))',
          soft: 'hsl(var(--primary-soft))',
        },
        secondary: { DEFAULT: 'hsl(var(--secondary))', foreground: 'hsl(var(--secondary-foreground))' },
        muted: { DEFAULT: 'hsl(var(--muted))', foreground: 'hsl(var(--muted-foreground))' },
        subtle: { DEFAULT: 'hsl(var(--subtle))', foreground: 'hsl(var(--subtle-foreground))' },
        accent: { DEFAULT: 'hsl(var(--accent))', foreground: 'hsl(var(--accent-foreground))' },
        popover: { DEFAULT: 'hsl(var(--popover))', foreground: 'hsl(var(--popover-foreground))' },
        card: { DEFAULT: 'hsl(var(--card))', foreground: 'hsl(var(--card-foreground))' },
        destructive: { DEFAULT: 'hsl(var(--destructive))', foreground: 'hsl(var(--destructive-foreground))' },
        success: { DEFAULT: 'hsl(var(--success))', soft: 'hsl(var(--success-soft))' },
        warning: { DEFAULT: 'hsl(var(--warning))', soft: 'hsl(var(--warning-soft))' },
        danger: { DEFAULT: 'hsl(var(--danger))', soft: 'hsl(var(--danger-soft))' },
        highlight: 'hsl(var(--highlight))',
        faint: 'hsl(var(--faint))',
        sidebar: {
          DEFAULT: 'hsl(var(--sidebar))',
          foreground: 'hsl(var(--sidebar-foreground))',
          muted: 'hsl(var(--sidebar-muted))',
          active: 'hsl(var(--sidebar-active))',
          'active-foreground': 'hsl(var(--sidebar-active-foreground))',
          border: 'hsl(var(--sidebar-border))',
          hover: 'hsl(var(--sidebar-hover))',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        serif: ['var(--font-serif)'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        display: ['3.25rem', { lineHeight: '1.05', letterSpacing: '-0.02em' }],
        h1: ['2.75rem', { lineHeight: '1.08', letterSpacing: '-0.015em' }],
        h2: ['1.75rem', { lineHeight: '1.2' }],
      },
      borderRadius: { lg: '10px', md: '8px', sm: '6px', xs: '4px' },
      boxShadow: {
        raised: '0 1px 2px rgb(23 23 26 / 0.04), 0 6px 18px rgb(23 23 26 / 0.06)',
        overlay: '0 12px 32px rgb(23 23 26 / 0.12)',
        modal: '0 24px 64px rgb(23 23 26 / 0.22)',
      },
      maxWidth: { content: '1240px' },
      keyframes: {
        shimmer: { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
      },
      animation: { shimmer: 'shimmer 1.4s linear infinite' },
    },
  },
  plugins: [animate],
};

export default config;
