/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#E23744',
          hover: '#CB202D',
          dark: '#CB202D',
          light: '#FFF0F1',
          accent: '#24963F',
        },
        secondary: {
          DEFAULT: '#24963F',
          light: '#DCFCE7',
        },
        success: {
          DEFAULT: '#24963F',
          light: '#EAF7EE',
        },
        warning: {
          DEFAULT: '#F5A623',
          light: '#FEF6E7',
        },
        danger: {
          DEFAULT: '#DC2626',
          light: '#FEF2F2',
        },
        canvas: '#FFFFFF',
        surface: '#F8F8F8',
        ink: '#1C1C1C',
        muted: '#696969',
        line: '#E8E8E8',
      },
      fontFamily: {
        sans: ['Inter', '"Plus Jakarta Sans"', 'Poppins', 'system-ui', 'sans-serif'],
        display: ['Poppins', 'Inter', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 12px rgba(28, 28, 28, 0.06)',
        elevated: '0 8px 28px rgba(28, 28, 28, 0.08)',
      },
    },
  },
  plugins: [],
};
