import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { FlowContext, type Flow } from '../src/entities/session/flow'
import { demoResidents } from '../src/entities/resident/demo'
import { ResidentForm } from '../src/features/resident/register-resident/ResidentForm'

const meta = {
  title: 'Funciones/Registro de inquilino',
  component: ResidentForm,
  args: { save: fn(), cancel: fn() },
  decorators: [
    (Story) => (
      <FlowContext.Provider value={{ busy: false, back: () => {} } as unknown as Flow}>
        <Story />
      </FlowContext.Provider>
    ),
  ],
} satisfies Meta<typeof ResidentForm>
export default meta
type Story = StoryObj<typeof meta>
export const Nuevo: Story = {}
export const Edición: Story = {
  args: { initial: demoResidents[0], detail: demoResidents[0].detail },
}
