/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    colors: {
      ink: '#0A0A0A', panel: '#111111', card: '#141414', line: '#262626',
      primary: '#34D399', blue2: '#5B8DEF', pink2: '#EC4899', amber2: '#EAB308',
      teal2: '#14B8A6', violet2: '#A78BFA', red2: '#F87171', muted2: '#A1A1A1'
    },
    fontFamily: { display: ['Inter', 'system-ui', 'sans-serif'], body: ['Inter', 'system-ui', 'sans-serif'] }
  }},
  plugins: []
};
