import type { Meta, StoryObj } from '@storybook/react-vite'
import { SendInquiry } from '../src/features/contact/send-inquiry/SendInquiry'
import { VisitorThemeScope } from '../src/entities/visitor/preferences'

const meta = {
  title: 'Visitante/Consulta de ejemplo',
  component: SendInquiry,
  args: { onClose: () => {} },
  decorators: [
    (Story) => (
      <VisitorThemeScope enabled={false}>
        <Story />
      </VisitorThemeScope>
    ),
  ],
} satisfies Meta<typeof SendInquiry>
export default meta
type Story = StoryObj<typeof meta>
export const Consulta: Story = {}
