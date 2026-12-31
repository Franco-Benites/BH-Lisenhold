import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { build } from 'vite'
const photos = ['casa', 'lucia', 'verde', 'diego']
const images = Object.fromEntries(
  photos.map((id) => [
    id,
    'data:image/webp;base64,' + readFileSync('public/portal/' + id + '.webp').toString('base64'),
  ]),
)
const bundle = await build({
  configFile: false,
  publicDir: false,
  define: { 'process.env.NEXT_PUBLIC_STORYBOOK_URL': '""', 'process.env.NODE_ENV': '"production"' },
  esbuild: { jsx: 'automatic' },
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: 200000,
    rollupOptions: {
      input: 'scripts/portal.tsx',
      output: { format: 'iife', inlineDynamicImports: true },
      onwarn(w, show) {
        if (w.code !== 'MODULE_LEVEL_DIRECTIVE') show(w)
      },
    },
  },
})
const css = bundle.output.find((part) => part.fileName.endsWith('.css')).source
const js = bundle.output.find((part) => part.type === 'chunk').code
const html =
  '<!doctype html><html lang="es-PE"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>BH-Lisenhold · Portal P1</title><style>' +
  css +
  '</style></head><body><div id="root"></div><script>window.__BH_ASSETS__=' +
  JSON.stringify(images) +
  ';<\/script><script>' +
  js.replaceAll('</script', '<\\/script') +
  '<\/script></body></html>'
mkdirSync('out', { recursive: true })
writeFileSync('out/BH-Lisenhold-P1.html', html)
