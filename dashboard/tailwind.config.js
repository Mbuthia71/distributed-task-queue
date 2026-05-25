/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: '#E8E6E1',
        surface: '#F2F0ED',
        'surface-raised': '#F7F5F2',
        border: '#D4D2CE',
        'border-strong': '#B8B5B0',
        ink: '#1A1A1A',
        'ink-secondary': '#555555',
        'ink-tertiary': '#888888',
        'ink-disabled': '#BBBBBB',
        accent: {
          DEFAULT: '#2D6A4F',
          light: '#52B788',
          muted: '#74C69D',
          bg: '#D8F3DC',
        },
        danger: '#C0392B',
        warning: '#D68910',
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
