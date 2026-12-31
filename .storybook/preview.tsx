import type { Preview } from '@storybook/react-vite'
import '../src/shared/styles/base.css'
import '../src/shared/styles/controls.css'
import '../src/areas/portal.css'
import '../src/app/studio/studio.css'
import { TokenStyles } from '../src/shared/tokens/TokenStyles'
import { ThemeScope } from '../src/shared/ui/ThemeScope'
const preview: Preview = {
  parameters: {
    layout: 'fullscreen',
    a11y: { test: 'error' },
    options: { storySort: { order: ['Ejemplos', 'Fundamentos', 'Componentes'] } },
  },
  globalTypes: {
    theme: {
      description: 'Tema del ejemplo',
      toolbar: {
        icon: 'contrast',
        items: [
          { value: 'light', title: 'Claro' },
          { value: 'dark', title: 'Oscuro' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, ctx) => (
      <>
        <TokenStyles />
        <ThemeScope theme={ctx.globals.theme === 'dark' ? 'dark' : 'light'}>
          <div
            style={{
              padding: 'clamp(1rem,5vw,3rem)',
              background: 'var(--canvas)',
              minHeight: ctx.viewMode === 'docs' ? 'auto' : '100dvh',
            }}
          >
            <div className="sample" style={{ marginInline: 'auto' }}>
              <Story />
            </div>
          </div>
        </ThemeScope>
      </>
    ),
  ],
}
export default preview
