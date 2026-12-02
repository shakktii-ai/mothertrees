/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,jsx}',
    './src/components/**/*.{js,jsx}',
    './src/app/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f2f9f4',
          100: '#e0f1e5',
          200: '#c2e3cc',
          300: '#93cea6',
          400: '#5cb078',
          500: '#379358',
          600: '#257643',
          700: '#1d5e36',
          800: '#194b2d',
          900: '#153e26',
        },
        earth: {
          50: '#fbf8f3',
          100: '#f5ede0',
          200: '#e9d8be',
          500: '#b87d32',
          600: '#9d6426',
          700: '#7f4c20',
        },
      },
      minHeight: {
        touch: '44px',
      },
      minWidth: {
        touch: '44px',
      },
    },
  },
  plugins: [],
};
