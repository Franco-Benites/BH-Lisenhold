import type { Meta, StoryObj } from '@storybook/react-vite'
import { ListingDetail } from '../src/features/listing/listing-detail/ListingDetail'

const meta = { title: 'P7/Ficha pública de ejemplo', component: ListingDetail } satisfies Meta<
  typeof ListingDetail
>
export default meta
type Story = StoryObj<typeof meta>
export const Publica: Story = {}
export const VistaPrevia: Story = { args: { preview: true } }
export const TemaClaro: Story = { args: { theme: 'light' } }
