import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const views = read('docs/referencias/indice.json')
const files = read('docs/referencias/archivos.json')
const routes = read('docs/fases/recorridos.json')
const info = (id) => read('docs/fases/' + id + '.json')
const key = process.argv[2]?.toUpperCase()
const list = Object.values(views)
const keys = Object.keys
function check() {
  const seen = new Set(),
    pieces = new Set(),
    features = new Set(),
    links = new Set()
  const records = Object.values(files)
  assert.equal(records.length, 1054)
  assert.equal(new Set(records.map((x) => x.ruta)).size, records.length)
  assert.equal(new Set(records.map((x) => x.sha256)).size, 1052)
  for (const { ruta, sha256 } of records) {
    assert.equal(createHash('sha256').update(readFileSync(ruta)).digest('hex'), sha256, ruta)
  }
  const count = (group) => records.filter((x) => x.grupo === group).length
  assert.deepEqual(
    ['vistas', 'mapas', 'guías', 'antecedentes', 'estilo'].map(count),
    [1000, 32, 3, 9, 10],
  )
  assert.equal(list.length, 500)
  for (let n = 0; n < 10; n++) {
    const phase = 'P' + n
    const data = info(phase)
    assert.equal(data.vistas.length, [0, 54, 48, 48, 51, 38, 42, 126, 81, 12][n])
    for (const part of data.primera_necesidad) {
      assert(!pieces.has(part.ID))
      pieces.add(part.ID)
    }
    for (const op of data.operaciones) {
      assert(!features.has(op.ID))
      features.add(op.ID)
    }
    for (const id of data.recorridos_que_cierran) {
      assert(!links.has(id))
      links.add(id)
      assert.equal(routes[id].fase, phase)
    }
    for (const row of data.vistas) {
      const id = row.ID,
        v = views[id]
      assert(!seen.has(id))
      seen.add(id)
      assert.equal(v.fase, phase, id)
      assert.equal(v.operacion, row['Función'], id)
      assert.equal(row.mapa, files[id[0] + '-' + v.modulo.slice(1) + '-00'].ruta)
      assert.equal(row.guia, files[id[0] + '-00-00'].ruta)
      assert.deepEqual(row.referencias, [v.movil, v.escritorio])
      for (const [i, x] of ['M', 'E'].entries()) {
        assert.equal(row.referencias[i], files[id + x].ruta, id + x)
        assert.equal(row.controles[i].PNG, id + x)
        assert.equal(row.detalle[i].PNG, id + x)
      }
      assert(v.flujos.length > 0)
      for (const f of v.flujos) assert(routes[f].vistas.includes(id))
    }
  }
  assert.equal(features.size, 112)
  assert.equal(pieces.size, 198)
  assert.equal(seen.size, 500)
  assert.equal(links.size, 339)
  assert.equal(keys(routes).length, 339)
  for (const f of Object.values(routes)) {
    assert.equal(
      f.fase,
      f.vistas
        .map((v) => views[v].fase)
        .sort()
        .at(-1),
    )
    assert.deepEqual(
      f.operaciones,
      f.vistas.map((v) => views[v].operacion),
    )
    for (const id of f.vistas) {
      assert(views[id].flujos.includes(f.id))
      assert(features.has(views[id].operacion))
    }
  }
  console.log(
    'Inventario verificado · 500 pares, 32 mapas, 3 guías, 19 antecedentes y ejemplos de estilo.\n339 recorridos · 198 piezas · 112 operaciones. El resultado comprueba referencias, no la implementación.',
  )
}
function inspect(id) {
  const v = views[id]
  const phase = info(v.fase)
  const row = phase.vistas.find((r) => r.ID === id)
  const owner = Array.from({ length: 10 }, (_, n) => info('P' + n).operaciones)
    .flat()
    .find((r) => r.ID === v.operacion)
  console.log(
    JSON.stringify(
      { ...row, contrato: owner, recorridos: v.flujos.map((f) => routes[f]) },
      null,
      2,
    ),
  )
}
if (key === '--CHECK') check()
else if (views[key]) inspect(key)
else if (routes[key]) {
  const flow = routes[key]
  console.log(flow.secuencia + '\nVerificar en ' + flow.fase)
  console.table(
    flow.vistas.map((k) => {
      const v = views[k]
      return { id: k, tarea: v.operacion, fase: v.fase, movil: v.movil, escritorio: v.escritorio }
    }),
  )
} else if (files[key]) console.log(files[key].ruta)
else if (key === 'P0')
  console.table(info(key).primera_necesidad.map((p) => ({ id: p.ID, nombre: p.Componente })))
else {
  const found = list.filter((v) => [v.fase, v.operacion, v.modulo].includes(key))
  if (!found.length) {
    console.log('Usa npm run refs -- A305, A305M, A03, P2, F010 o A02.08')
    if (key) process.exitCode = 1
  } else
    console.table(
      found.map(({ fase, modulo, id, titulo, estado, operacion }) => ({
        fase,
        modulo,
        id,
        titulo,
        estado,
        operacion,
      })),
    )
}
