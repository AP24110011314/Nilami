import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        nilami: {
          green: {
            DEFAULT: '#5D866C',
            dark: '#3F5F4B',
            pressed: '#314B3B',
            light: '#CBD8D0',
            surface: '#EEF3EF',
            subtle: '#EEF3EF',
          },
          tan: {
            DEFAULT: '#C2A68C',
            dark: '#6E5239',
            light: '#F2EAE1',
          },
          sand: {
            DEFAULT: '#E6D8C3',
            dark: '#CBB99F',
            surface: '#EDE3D4',
            light: '#F7F2EB',
          },
          ivory: {
            DEFAULT: '#F5F5F0',
            surface: '#FAFAF7',
          },
          border: {
            DEFAULT: '#D9CCB8',
            subtle: '#E8DFCF',
            strong: '#C2A68C',
          },
          text: {
            DEFAULT: '#1F2A24',
            secondary: '#43534A',
            muted: '#516157',
          },
          danger: {
            DEFAULT: '#B5523B',
            dark: '#963E29',
            surface: '#FBF0ED',
            subtle: '#FBF0ED',
            border: '#F0D0C8',
          },
          warning: {
            DEFAULT: '#C47D2B',
            dark: '#7B460B',
            surface: '#FDF4EA',
            border: '#E8CAA2',
          },
          success: {
            DEFAULT: '#3F5F4B',
            surface: '#EEF3EF',
            border: '#CBD8D0',
          },
        },
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
    },
  },
} satisfies Config;
