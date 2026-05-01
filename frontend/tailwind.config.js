/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0f4ff',
          100: '#dde6ff',
          200: '#c2d0ff',
          300: '#9db3ff',
          400: '#7590ff',
          500: '#4f6ef7',
          600: '#3a52ed',
          700: '#2e3ed9',
          800: '#2933b0',
          900: '#27308b',
        },
      },
    },
  },
  plugins: [],
}
