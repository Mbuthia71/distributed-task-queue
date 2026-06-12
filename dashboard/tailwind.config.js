/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: 'rgba(255,255,255,0.40)',
        surface: 'rgba(255,255,255,0.55)',
        'surface-raised': 'rgba(255,255,255,0.78)',
        border: 'rgba(255,255,255,0.65)',
        'border-strong': 'rgba(255,255,255,0.95)',
        ink: '#111827',
        'ink-secondary': '#4B5563',
        'ink-tertiary': '#9CA3AF',
        'ink-disabled': '#D1D5DB',
        // Premium vibrant colors
        accent: {
          DEFAULT: '#FF6B35',
          light: '#FF8C5A',
          muted: '#FFB8A3',
          bg: 'rgba(255,107,53,0.12)',
        },
        primary: {
          50: '#F0F9FF',
          100: '#E0F2FE',
          200: '#BAE6FD',
          300: '#7DD3FC',
          400: '#38BDF8',
          500: '#0EA5E9',
          600: '#0284C7',
          700: '#0369A1',
          800: '#075985',
          900: '#0C3D66',
        },
        success: '#10B981',
        danger: '#EF4444',
        warning: '#F59E0B',
        info: '#3B82F6',
      },
      boxShadow: {
        card: '0 4px 24px rgba(31,38,135,0.10), inset 0 1px 0 rgba(255,255,255,0.65)',
        'card-md': '0 8px 32px rgba(31,38,135,0.14), inset 0 1px 0 rgba(255,255,255,0.75)',
        dropdown: '0 16px 48px rgba(31,38,135,0.20), inset 0 1px 0 rgba(255,255,255,0.8)',
        glass: '0 8px 32px rgba(31,38,135,0.12), inset 0 1px 0 rgba(255,255,255,0.7)',
      },
      borderRadius: {
        pill: '9999px',
        card: '16px',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'fade-out': { from: { opacity: '1' }, to: { opacity: '0' } },
        'scale-in': { from: { opacity: '0', transform: 'scale(0.92)' }, to: { opacity: '1', transform: 'scale(1)' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'shimmer': { '0%': { backgroundPosition: '-400px 0' }, '100%': { backgroundPosition: '400px 0' } },
        'shake': {
          '0%,100%': { transform: 'translateX(0)' },
          '20%': { transform: 'translateX(-7px)' },
          '40%': { transform: 'translateX(7px)' },
          '60%': { transform: 'translateX(-5px)' },
          '80%': { transform: 'translateX(5px)' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.55', transform: 'scale(0.8)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.3s ease',
        'fade-out': 'fade-out 0.3s ease forwards',
        'scale-in': 'scale-in 0.4s cubic-bezier(0.16,1,0.3,1)',
        'slide-up': 'slide-up 0.25s ease',
        'shimmer': 'shimmer 1.4s ease infinite',
        'shake': 'shake 0.45s ease-in-out',
        'pulse-dot': 'pulse-dot 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
