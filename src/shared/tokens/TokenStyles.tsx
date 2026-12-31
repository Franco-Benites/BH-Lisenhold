import { foundation } from './foundation'
import { components } from './components'
import { light, dark } from './semantic'

const vars = (values: Record<string, string>) =>
  Object.entries(values)
    .map(([key, value]) => '--' + key + ':' + value + ';')
    .join('')
// Exponer las variables al sitio y a cada iframe de Storybook sin copiar los valores.
const css =
  ':root{' +
  vars(foundation) +
  '} :root,[data-theme=light]{' +
  vars(light) +
  vars(components) +
  '} [data-theme=dark]{' +
  vars(dark) +
  vars(components) +
  '}'
export function TokenStyles() {
  return <style>{css}</style>
}
