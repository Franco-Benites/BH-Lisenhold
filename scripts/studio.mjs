import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

// Usar los CLI locales directamente evita depender de un shell específico del sistema.
function start(name, args) {
  const dir = join(process.cwd(), 'node_modules', name)
  const { bin } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  return spawn(process.execPath, [join(dir, typeof bin === 'string' ? bin : bin[name]), ...args], {
    stdio: 'inherit',
  })
}
const processes = [
  start('next', ['dev', '--port', '3000', '--hostname', '127.0.0.1']),
  start('storybook', ['dev', '-p', '6006', '--ci', '--host', '127.0.0.1', '--exact-port']),
]
let closing = false
function close(code) {
  if (closing) return
  closing = true
  process.exitCode = code
  for (const p of processes) if (p.exitCode === null && !p.killed) p.kill('SIGTERM')
}
process.on('SIGTERM', () => close(0))
process.on('SIGINT', () => close(0))
for (const p of processes) {
  p.on('error', (error) => {
    console.error(error)
    close(1)
  })
  p.on('exit', (code) => close(code ?? 0))
}
