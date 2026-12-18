/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#15803D',
          dark: '#14532D',
          accent: '#22C55E',
          light: '#DCFCE7',
        },
        secondary: {
          DEFAULT: '#F97316',
          light: '#FFEDD5',
        },
        canvas: '#F8FAF5',
        ink: '#17251C',
        muted: '#64748B',
        line: '#E5E7EB',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', '"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
