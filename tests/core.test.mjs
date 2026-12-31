import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { themes } from '../src/shared/tokens/semantic.ts'
import { registry } from '../src/shared/icons/registry.ts'
import { money, parseCents, inputAmount } from '../src/shared/utils/money.ts'
import { calendarDate } from '../src/shared/utils/calendar-date.ts'
import { problemFor } from '../src/shared/api/problem.ts'
import './property-registration.test.mjs'
import './unit-registration.test.mjs'

test('Amount input preserves cents at the safe integer boundary', () => {
  assert.equal(parseCents('90071992547409.90'), 9007199254740990)
  assert.equal(inputAmount(9007199254740990), '90071992547409.90')
})
test('Calendar dates retain their day when displayed', () => {
  assert.equal(calendarDate('2027-01-01'), '1 ene 2027')
  assert.equal(calendarDate('2027-12-31'), '31 dic 2027')
  assert.equal(calendarDate(''), 'Sin información')
})

function luminance(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const [min, max] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (max + 0.05) / (min + 0.05)
}
for (const [name, theme] of Object.entries(themes)) {
  test('Contraste de texto y controles · ' + name, () => {
    for (const [fg, bg, ratio] of [
      ['ink', 'raised'],
      ['sub', 'canvas'],
      ['sub', 'subtle'],
      ['link', 'soft'],
      ['onPrimary', 'primary'],
      ['onPrimary', 'destructive'],
      ['success', 'success-bg'],
      ['warning', 'warning-bg'],
      ['danger', 'danger-bg'],
      ['control', 'raised', 3],
      ['focus', 'canvas', 3],
    ]) {
      assert.ok(contrast(theme[fg], theme[bg]) >= (ratio ?? 4.5), fg + ' sobre ' + bg)
    }
  })
}
test('Soles, decimales, importe cero y valor ausente', () => {
  assert.match(money(180000), /S\/\s*1,800/)
  assert.match(money(1259), /12\.59/)
  assert.notEqual(money(0), money(null))
  assert.match(money(9007199254740991), /409\.91$/)
  assert.match(money(-1), /-.*0\.01$/)
  assert.throws(() => money(0.5), RangeError)
})
test('Una escritura con respuesta perdida tiene resultado incierto', () => {
  assert.equal(problemFor(null, true).outcome, 'uncertain')
  assert.equal(problemFor(503, true).outcome, 'uncertain')
  assert.equal(problemFor(401).kind, 'unauthorized')
  assert.equal(problemFor(403).kind, 'forbidden')
  assert.equal(problemFor(409).kind, 'conflict')
  assert.equal(problemFor(422).kind, 'invalid')
})
test('Un solo registro de glifos y un adaptador de renderizado', () => {
  assert.ok(Object.keys(registry).length >= 181)
  assert.ok(registry.property.length > 0)
  assert.notDeepEqual(registry.property, registry.home)
  for (const path of readdirSync('src', { recursive: true }).filter((p) => /\.tsx?$/.test(p))) {
    const file = path.replaceAll('\\', '/')
    const body = readFileSync('src/' + file, 'utf8')
    if (file !== 'shared/icons/registry.ts')
      assert.ok(!body.includes('@hugeicons/core-free-icons'), file)
    if (file !== 'shared/icons/Icon.tsx') assert.ok(!body.includes('@hugeicons/react'), file)
    if (file.startsWith('shared/'))
      assert.doesNotMatch(body, /from ['"][^'"]*\/(app|areas|entities|features)\//)
  }
})
test('Los quince puntos de entrada de P0 tienen historias', () => {
  for (const name of 'Icon Text Button IconButton Surface Badge Image ListRow Alert ResultState Overlay FormField Input NavigationBar PageHeader'.split(
    ' ',
  )) {
    assert.match(
      readFileSync('stories/' + name + '.stories.tsx', 'utf8'),
      new RegExp('U[0-9]{2} ' + name),
    )
  }
})
