import { addons } from 'storybook/manager-api'
import { create } from 'storybook/theming'
addons.setConfig({
  theme: create({
    base: 'light',
    brandTitle: 'BH-Lisenhold',
    brandUrl: './',
    colorPrimary: '#066bee',
    colorSecondary: '#0253b8',
    appBorderRadius: 14,
    inputBorderRadius: 12,
  }),
})
