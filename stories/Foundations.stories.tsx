import type { Meta, StoryObj } from '@storybook/react-vite'
import { Library } from '../src/app/studio/Library'
import { foundation } from '../src/shared/tokens/foundation'
const meta = { title: 'Fundamentos/Tokens' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
export const Paleta: Story = { render: () => <Library id="color" /> }
export const Tipografia: Story = { render: () => <Library id="type" /> }
export const Iconos: Story = { render: () => <Library id="icon" /> }
export const Escalas: Story = {
  render: () => (
    <dl className="grid gap-2">
      {Object.entries(foundation).map(([k, v]) => (
        <div className="flex justify-between flex-wrap gap-2" key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  ),
}
