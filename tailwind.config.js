/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: 'color-mix(in srgb, var(--background) calc(<alpha-value> * 100%), transparent)',
        card: 'color-mix(in srgb, var(--card) calc(<alpha-value> * 100%), transparent)',
        foreground: 'color-mix(in srgb, var(--foreground) calc(<alpha-value> * 100%), transparent)',
        'foreground-muted': 'color-mix(in srgb, var(--foreground-muted) calc(<alpha-value> * 100%), transparent)',
        border: 'color-mix(in srgb, var(--border) calc(<alpha-value> * 100%), transparent)',
        primary: {
          DEFAULT: 'rgb(var(--primary) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
}
