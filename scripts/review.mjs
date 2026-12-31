import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
// Comparador local. Las capturas nunca se sirven desde la aplicación.
const dir = 'out/comparacion'
mkdirSync(dir, { recursive: true })
const bin = join(process.cwd(), 'node_modules', '@playwright', 'test', 'cli.js')
const result = spawnSync(
  process.execPath,
  [bin, 'test', 'tests/e2e/p1.spec.ts', '-g', '54 vistas', '--fully-parallel'],
  { stdio: 'inherit', env: { ...process.env, BH_SNAPSHOTS: dir } },
)
if (result.status !== 0) process.exit(result.status || 1)
const { vistas } = JSON.parse(readFileSync('docs/fases/P1.json', 'utf8'))
const options = vistas
  .map(
    (item) =>
      '<option value="' +
      item.ID +
      '">' +
      item.ID +
      ' · ' +
      item['Título de referencia'] +
      '</option>',
  )
  .join('')
const sources = Object.fromEntries(vistas.map((item) => [item.ID, item.referencias]))
const html = `<!doctype html>
<html lang="es-PE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Comparación P1 · BH-Lisenhold</title>
<style>body{margin:0;background:#eef2f8;color:#151920;font:16px/1.45 system-ui}header{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;padding:14px 3vw}strong{margin-right:auto}button,select{font:inherit;max-width:100%;cursor:pointer;padding:10px;border-radius:12px;background:white;border:1px solid #abb2c1}button{background:#0052be;color:white;border:0;min-width:44px}main{display:grid;grid-template-columns:1fr 1fr;gap:2vw;margin:auto;padding:15px;max-width:2000px}main.phone{max-width:850px}figure{margin:0;min-width:0}img{width:100%;border-radius:14px}figcaption{text-align:center;padding:6px 0 12px;font-weight:600}p{text-align:center;margin:auto;max-width:780px;font-size:.94rem;padding:12px} @media(max-width:620px){main{grid-template-columns:1fr}}</style>
</head><body><header><strong>BH-Lisenhold · P1</strong><button aria-label="Anterior" id="prev">←</button><select aria-label="Vista" id="view">${options}</select><button aria-label="Siguiente" id="next">→</button><select id="type" aria-label="Dispositivo"><option value="M">Móvil</option><option value="E">Escritorio</option></select></header>
<main><figure><figcaption>Mockup de referencia</figcaption><img id="ref" alt="Referencia"></figure><figure><figcaption>Implementación en Chromium</figcaption><img id="actual" alt="Resultado"></figure></main>
<p>Los datos de los formularios varían con el recorrido. Se omiten mensajes flotantes para facilitar la revisión. Las barras del sistema operativo son propias del teléfono.</p>
<script>
const views=${JSON.stringify(sources)},select=document.querySelector('#view'),format=document.querySelector('#type');
function show(){
 const id=select.value,m=format.value==='M';
 document.querySelector('main').classList.toggle('phone',m);
 document.querySelector('#ref').src='../../'+views[id][m?0:1];
 document.querySelector('#actual').src=id+format.value+'.png';
}
select.onchange=format.onchange=show;
function step(d){select.selectedIndex=(select.selectedIndex+d+select.length)%select.length;show()}
document.querySelector('#prev').onclick=()=>step(-1);
document.querySelector('#next').onclick=()=>step(1);show()
</script></body></html>`
writeFileSync(dir + '/index.html', html)
console.log('Abre out/comparacion/index.html en tu navegador.')
