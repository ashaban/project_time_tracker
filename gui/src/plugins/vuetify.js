import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'

// "Midnight" — one dark theme for the whole app, matched to the stopwatch
// dial on the Track page (violet primary, lume-green accent).
export default createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases,
    sets: { mdi }
  },
  theme: {
    defaultTheme: 'midnight',
    themes: {
      midnight: {
        dark: true,
        colors: {
          background: '#0d0c15',
          surface: '#17151f',
          'surface-bright': '#221f30',
          'surface-variant': '#2b2840',
          'on-surface-variant': '#e8e6f0',
          primary: '#8b6cff',
          secondary: '#a5a1c2',
          accent: '#46d68c',
          error: '#ff6b81',
          info: '#5ab8ff',
          success: '#46d68c',
          warning: '#ffc247'
        },
        variables: {
          'border-color': '#e8e6f0',
          'border-opacity': 0.12,
          'medium-emphasis-opacity': 0.66
        }
      }
    }
  },
  defaults: {
    VTextField: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VTextarea: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VSelect: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VAutocomplete: { variant: 'outlined', density: 'comfortable', color: 'primary', rounded: 'lg' },
    VBtn: { rounded: 'lg' },
    VCard: { rounded: 'xl' },
    VDataTable: { hover: true }
  }
})
