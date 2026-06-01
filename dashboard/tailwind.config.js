/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#FFFFFF',
        surface: '#F9FAFB',
        'surface-raised': '#FFFFFF',
        border: '#E5E7EB',
        'border-strong': '#D1D5DB',
        ink: '#111827',
        'ink-secondary': '#4B5563',
        'ink-tertiary': '#9CA3AF',
        'ink-disabled': '#D1D5DB',
        // Premium vibrant colors
        accent: {
          DEFAULT: '#FF6B35',
          light: '#FF8C5A',
          muted: '#FFB8A3',
          bg: '#FFF5F0',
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
        card: '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
        'card-md': '0 4px 12px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
        dropdown: '0 8px 24px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06)',
      },
      borderRadius: {
        pill: '9999px',
        card: '10px',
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
      },
      animation: {
        'fade-in': 'fade-in 0.3s ease',
        'fade-out': 'fade-out 0.3s ease forwards',
        'scale-in': 'scale-in 0.4s cubic-bezier(0.16,1,0.3,1)',
        'slide-up': 'slide-up 0.25s ease',
        'shimmer': 'shimmer 1.4s ease infinite',
        'shake': 'shake 0.45s ease-in-out',
      },
    },
  },
  plugins: [],
}
