/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#121A5E',
        deep: '#0B123D',
        night: '#040717',
        ice: '#F8FAFC',
        flame: '#E51E25',
        gold: '#F5B942',
      },
      fontFamily: {
        display: ['Outfit', 'Montserrat', 'sans-serif'],
        sans: ['Montserrat', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
