import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/**/*.{html,js}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          purple: '#35204F',
          violet: '#76539A',
          lavender: '#C9B6E4',
        },
        secondary: {
          emerald: '#075B46',
          gold: '#D6B56D',
          ivory: '#FFF7ED',
          pink: '#F1D9C8',
        },
        plum: {
          900: '#24152F',
        },
        purple: {
          800: '#35204F',   // Royal Purple - dominant identity
          700: '#4A2D6B',
          600: '#5D3EA3',
        },
        violet: {
          400: '#76539A',   // Muted Violet
        },
        emerald: {
          700: '#075B46',   // Emerald Green - dominant identity
          800: '#054538',
        },
        gold: {
          400: '#D6B56D',   // Champagne Gold
        },
        ivory: {
          50: '#FFF7ED',    // Warm Ivory background
        },
        pink: {
          100: '#F1D9C8',   // Blush Pink
          200: '#E8C4B4',
        },
        lavender: {
          300: '#C9B6E4',   // Lavender
        },
      },
      fontFamily: {
        serif: ['Gloock', 'Georgia', 'serif'],
        sans: ['Lato', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        handwritten: ['Allura', 'cursive'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'float-delayed': 'float 6s ease-in-out 3s infinite',
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'sparkle': 'sparkle 1.5s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        sparkle: {
          '0%, 100%': { opacity: '0', transform: 'scale(0.5)' },
          '50%': { opacity: '1', transform: 'scale(1.2)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;