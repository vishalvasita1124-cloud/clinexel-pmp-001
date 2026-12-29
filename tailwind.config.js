/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f0f4f8',
          100: '#d9e2ec',
          700: '#1e3a5f',
          800: '#102a43',
          900: '#0a1929',
        },
        clinical: {
          teal: '#0d9488',
          cyan: '#0891b2',
          emerald: '#059669',
          amber: '#d97706',
          rose: '#e11d48',
        },
      },
    },
  },
  plugins: [],
};
