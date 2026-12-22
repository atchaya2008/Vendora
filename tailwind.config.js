/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#142B25',
          light: '#1C3B33',
          dark: '#0E1F1B',
          muted: '#23463C',
        },
        emerald: {
          brand: '#23966B',
          hover: '#1D7E5A',
          soft: '#E7F5EE',
        },
        mint: {
          DEFAULT: '#B8E5C5',
          soft: '#DDF4E4',
        },
        ivory: {
          DEFAULT: '#F7F8F3',
          dark: '#ECEEE6',
        },
        slate: {
          brand: '#53645D',
          light: '#7A8B84',
          border: '#E1E5DC',
        },
        amber: {
          brand: '#E9A23B',
          soft: '#FDF3E3',
          text: '#9B6313',
        },
        danger: {
          DEFAULT: '#DC5555',
          soft: '#FCECEC',
          text: '#A93232',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(20, 43, 37, 0.05), 0 1px 2px rgba(20, 43, 37, 0.03)',
        'card-hover': '0 6px 16px rgba(20, 43, 37, 0.08), 0 2px 4px rgba(20, 43, 37, 0.04)',
        modal: '0 20px 50px rgba(14, 31, 27, 0.18)',
      },
    },
  },
  plugins: [],
};
