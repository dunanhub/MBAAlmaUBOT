import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        ink: '#172033',
        line: '#d9dee7',
        panel: '#f7f8fb',
        brand: '#1f6feb',
      },
    },
  },
  plugins: [],
};

export default config;
