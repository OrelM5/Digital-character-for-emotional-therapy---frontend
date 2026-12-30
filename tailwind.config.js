/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Rubik', 'system-ui', '-apple-system', 'sans-serif'],
      },
      colors: {
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          muted: 'rgb(var(--surface-muted) / <alpha-value>)',
          rail: 'rgb(var(--surface-rail) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          secondary: 'rgb(var(--ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--line) / <alpha-value>)',
          strong: 'rgb(var(--line-strong) / <alpha-value>)',
        },
        therapy: {
          soft: 'rgb(var(--accent-soft) / <alpha-value>)',
          medium: 'rgb(var(--accent) / <alpha-value>)',
          strong: 'rgb(var(--accent-hover) / <alpha-value>)',
          border: 'rgb(var(--accent-border) / <alpha-value>)',
          ink: 'rgb(var(--accent-ink) / <alpha-value>)',
          'ink-muted': 'rgb(var(--accent-ink-muted) / <alpha-value>)',
        },
        brand: {
          50: '#f3f7fa',
          100: '#e5eef5',
          200: '#cbdce9',
          300: '#a3bfd6',
          400: '#729aba',
          500: '#4b779b',
          600: '#395e7f',
          700: '#2e4c68',
          800: '#274057',
          900: '#223548',
        },
        status: {
          'success-bg': 'rgb(var(--status-success-bg) / <alpha-value>)',
          'success-border': 'rgb(var(--status-success-border) / <alpha-value>)',
          'success-ink': 'rgb(var(--status-success-ink) / <alpha-value>)',
          'warning-bg': 'rgb(var(--status-warning-bg) / <alpha-value>)',
          'warning-border': 'rgb(var(--status-warning-border) / <alpha-value>)',
          'warning-ink': 'rgb(var(--status-warning-ink) / <alpha-value>)',
          danger: 'rgb(var(--status-danger) / <alpha-value>)',
          'danger-hover': 'rgb(var(--status-danger-hover) / <alpha-value>)',
          'danger-bg': 'rgb(var(--status-danger-bg) / <alpha-value>)',
          'danger-border': 'rgb(var(--status-danger-border) / <alpha-value>)',
          'danger-ink': 'rgb(var(--status-danger-ink) / <alpha-value>)',
          'info-bg': 'rgb(var(--status-info-bg) / <alpha-value>)',
          'info-border': 'rgb(var(--status-info-border) / <alpha-value>)',
          'info-ink': 'rgb(var(--status-info-ink) / <alpha-value>)',
        },
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(24 34 38 / 0.04)',
        elevated: '0 12px 32px -8px rgb(24 34 38 / 0.14)',
      },
      animation: {
        'pulse-soft': 'pulse 2.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
};
