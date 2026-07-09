/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        'bg-deep': 'var(--color-bg-deep)',
        'surface-dim': 'var(--color-surface-dim)',
        'surface-container': 'var(--color-surface-container)',
        'surface-container-high': 'var(--color-surface-container-high)',
        'surface-container-highest': 'var(--color-surface-container-highest)',
        'surface-card': 'var(--color-surface-card)',
        'border-subtle': 'var(--color-border-subtle)',
        'text-primary': 'var(--color-text-primary)',
        'text-secondary': 'var(--color-text-secondary)',
        'primary': 'var(--color-primary)',
        'primary-light': 'var(--color-primary-light)',
        'primary-container': 'var(--color-primary-container)',
        'secondary': 'var(--color-secondary)',
        'secondary-light': 'var(--color-secondary-light)',
        'secondary-container': 'var(--color-secondary-container)',
        'tertiary': 'var(--color-tertiary)',
        'tertiary-light': 'var(--color-tertiary-light)',
        'tertiary-container': 'var(--color-tertiary-container)',
        'error': 'var(--color-error)',
        'ai-glow': 'var(--color-ai-glow)',
        'ai-glow-strong': 'var(--color-ai-glow-strong)',
      },
      fontFamily: {
        sans: 'var(--font-sans)',
      },
      spacing: {
        sidebar: 'var(--spacing-sidebar)',
        'sidebar-icon': 'var(--spacing-sidebar-icon)',
        'grid-gutter': 'var(--spacing-grid-gutter)',
        'card-pad': 'var(--spacing-card-pad)',
        'stack-gap': 'var(--spacing-stack-gap)',
      },
    },
  },
  plugins: [],
}