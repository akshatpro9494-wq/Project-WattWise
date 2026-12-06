/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#193C31',
        sage: '#648575',
        lime: '#D6E7BA',
        atlasBg: '#F4F3EC',
        atlasText: '#222925',
        atlasMuted: '#586B60',
        atlasSurface: '#FFFFFF',
        atlasBorder: '#D8DED3',
        atlasSoftGreen: '#E2EBD6',
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
      },
      borderRadius: {
        atlas: '8px',
      },
    },
  },
  plugins: [],
};
