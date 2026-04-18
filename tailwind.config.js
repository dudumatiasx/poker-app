/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#fdf9e8',
          100: '#faf0c2',
          200: '#f5df85',
          300: '#eec94a',
          400: '#e0b324',
          500: '#c99a18',
          600: '#a27612',
          700: '#7a5810',
          800: '#5a4210',
          900: '#3d2d0c',
        },
        felt: {
          900: '#0a1f14',
          800: '#0f2a1c',
          700: '#143524',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        gold: '0 0 20px rgba(224,179,36,0.25)',
      },
    },
  },
  plugins: [],
};
