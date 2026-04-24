import { md3 } from 'vuetify/blueprints'

export const vuetifyConfig = {
  vuetifyOptions: {
    blueprint: md3,
    icons: {
      defaultSet: 'mdi',
      sets: ['mdi', 'custom'],
      aliases: {
        md: 'mdi',
      },
    },
    theme: {
      defaultTheme: 'light',
      themes: {
        light: {
          dark: false,
          colors: {
            primary: '#1565C0',
            surfaceTint: '#1565C0',
            onPrimary: '#FFFFFF',
            primaryContainer: '#D1E4FF',
            onPrimaryContainer: '#001D36',
            secondary: '#535F70',
            onSecondary: '#FFFFFF',
            secondaryContainer: '#D7E3F7',
            onSecondaryContainer: '#101C2B',
            background: '#F8F9FF',
            onBackground: '#191C20',
            surface: '#F8F9FF',
            onSurface: '#191C20',
            error: '#BA1A1A',
            onError: '#FFFFFF',
          },
        },
        dark: {
          dark: true,
          colors: {
            primary: '#9ECAFF',
            surfaceTint: '#9ECAFF',
            onPrimary: '#003258',
            primaryContainer: '#1565C0',
            onPrimaryContainer: '#D1E4FF',
            secondary: '#BBC7DB',
            onSecondary: '#263141',
            secondaryContainer: '#3C4858',
            onSecondaryContainer: '#D7E3F7',
            background: '#111318',
            onBackground: '#E2E2E9',
            surface: '#111318',
            onSurface: '#E2E2E9',
            error: '#FFB4AB',
            onError: '#690005',
          },
        },
      },
    },
  },
  moduleOptions: {},
}
