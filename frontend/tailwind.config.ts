import type { Config } from 'tailwindcss';
import typography from '@tailwindcss/typography';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // "ink" palette driven by CSS vars: inverted in dark mode.
        ink: {
          50: 'rgb(var(--ink-50) / <alpha-value>)',
          100: 'rgb(var(--ink-100) / <alpha-value>)',
          200: 'rgb(var(--ink-200) / <alpha-value>)',
          300: 'rgb(var(--ink-300) / <alpha-value>)',
          400: 'rgb(var(--ink-400) / <alpha-value>)',
          500: 'rgb(var(--ink-500) / <alpha-value>)',
          600: 'rgb(var(--ink-600) / <alpha-value>)',
          700: 'rgb(var(--ink-700) / <alpha-value>)',
          800: 'rgb(var(--ink-800) / <alpha-value>)',
          900: 'rgb(var(--ink-900) / <alpha-value>)',
        },
        // Semantic: page background, surfaces (cards), borders. Follows the theme.
        page: 'rgb(var(--page) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--surface-2) / <alpha-value>)',

        // Brand: blue of the Cockpit logo (circle), identical in every theme
        brand: {
          50: '#eaf7fd',
          100: '#cfecfa',
          200: '#a3dcf5',
          300: '#6cc6ef',
          400: '#38b4e8',
          500: '#1FA8E0',
          600: '#0c8ac0',
          700: '#0a6f9c',
          800: '#0d5b7e',
          900: '#114a66',
        },
        // Accent: red of the Cockpit logo (plane). Use it for visual accents
        // (badges, highlights), not for "danger" states.
        accent: {
          50: '#fff0f1',
          100: '#ffdde0',
          200: '#ffbac0',
          300: '#ff8b95',
          400: '#ff5260',
          500: '#EF1F2D',
          600: '#cc1320',
          700: '#a8131e',
          800: '#86161f',
          900: '#6e171e',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05), 0 1px 3px 0 rgb(0 0 0 / 0.05)',
      },
    },
  },
  plugins: [typography],
};

export default config;
