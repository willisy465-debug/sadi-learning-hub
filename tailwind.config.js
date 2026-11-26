/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // SADI brand palette. Keep this the single source of brand colour.
        brand: {
          navy: '#2B3960', // primary: buttons, links, headings
          navyDark: '#1F2A48', // primary hover
          ink: '#1A2238', // strong text and headings
          slate: '#334155', // body text
          sage: '#A2CEB7', // accent
          sageDeep: '#5A9F7C', // accent on light backgrounds
          gold: '#E0A93B', // prices
          accent: '#A2CEB7',
          mist: '#F4F7F5', // tinted surface (panels, table headers)
          line: '#D5E0DA', // borders and dividers
          surface: '#FBFDFA', // page background
        },
        // Sage-tinted greens used for success / positive states.
        emerald: {
          50: '#F0F8F4',
          100: '#DCEFE6',
          200: '#B8DEC9',
          300: '#A2CEB7',
          400: '#7FBA9A',
          500: '#5A9F7C',
          600: '#457A5F',
          700: '#365E49',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'Plus Jakarta Sans', 'Segoe UI', 'sans-serif'],
        display: ['var(--font-display)', 'Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        brand: '0 10px 30px -12px rgba(43, 57, 96, 0.35)',
        sage: '0 8px 24px -10px rgba(162, 206, 183, 0.55)',
      },
    },
  },
  plugins: [],
};
