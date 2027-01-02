/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./App.{js,jsx}', './src/**/*.{js,jsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        chatpie: {
          primary: '#2563EB',
          orange: '#0EA5E9',
          purple: '#1D4ED8',
          soft: '#EFF6FF',
          ink: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
          surface: '#F8FAFC',
        },
      },
    },
  },
  plugins: [],
};
