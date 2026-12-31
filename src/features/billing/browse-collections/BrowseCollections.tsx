import { useState } from 'react'
import {
  demoDebts,
  demoProofs,
  formatDemoMoney,
  type DemoDebt,
  type DemoProof,
} from '../../../entities/billing/demo'
import { Button, KeyValue, ListRow, Notice, Overlay, SegmentedControl } from '../../../shared/ui'
import { usePrivate } from '../../../entities/session/flow'

export type DemoCollectionFilters = { building: string; period: string; partial: boolean }

export function BrowseCollections({
  onReview,
  onReceipt,
  debt,
  onDebt,
  query,
  setQuery,
  method,
  setMethod,
  filters,
  setFilters,
  onExport,
}: {
  onReview: (proof: DemoProof) => void
  onReceipt: (proof: DemoProof) => void
  debt: DemoDebt
  onDebt: (debt: DemoDebt) => void
  query: string
  setQuery: (value: string) => void
  method: string
  setMethod: (value: string) => void
  filters: DemoCollectionFilters
  setFilters: (value: DemoCollectionFilters) => void
  onExport?: (
    scope: DemoCollectionFilters & {
      method: string
      query: string
      totalCents: number
      count: number
    },
  ) => void
}) {
  const { main, view, go } = usePrivate()
  const [draftMethod, setDraftMethod] = useState('Todos')
  const [draftFilters, setDraftFilters] = useState(filters)
  const results = demoProofs.filter(
    (proof) =>
      `${proof.person} ${proof.place}`.toLowerCase().includes(query.toLowerCase()) &&
      (method === 'Todos' || proof.method === method) &&
      (filters.building === 'Todos' || proof.place.includes(filters.building)) &&
      (filters.period === 'Todos' || proof.period === filters.period) &&
      (!filters.partial || proof.partial),
  )
  const openDebt = (item: DemoDebt) => {
    onDebt(item)
    go('A703')
  }
  return (
    <div className="p-flow p4-balance">
      <Notice icon="info">
        Cobros y comprobantes sintéticos. Ningún dato representa una operación real y el periodo de
        la cabecera no modifica estos ejemplos.
      </Notice>
      {main === 'A701' && (
        <>
          <h2>Cobranza del mes · ejemplo</h2>
          <div className="p2-dashboard-hero">
            <span>Cobrado en julio · ejemplo</span>
            <strong>S/ 12,600</strong>
            <span>84 % de S/ 15,000 · Faltan S/ 2,400</span>
          </div>
        </>
      )}
      {['A701', 'A702', 'A717'].includes(main) && (
        <SegmentedControl
          label="Cobros del mes"
          items={['Resumen', 'Vencidos', 'Pagados']}
          value={main === 'A701' ? 0 : main === 'A702' ? 1 : 2}
          onChange={(index) => go((['A701', 'A702', 'A717'] as const)[index])}
        />
      )}
      {main === 'A701' && (
        <>
          {demoDebts.map((item) => (
            <ListRow
              key={item.name}
              leading="user"
              title={item.name}
              detail={item.place}
              end={formatDemoMoney(item.amountCents)}
              onOpen={() => openDebt(item)}
            />
          ))}
          <div className="p4-collection-actions">
            <Button full variant="neutral" icon="file" onClick={() => go('A706')}>
              Por revisar
            </Button>
            <Button full variant="neutral" icon="search" onClick={() => go('A722')}>
              Buscar cobro
            </Button>
            <Button full variant="neutral" icon="contact" onClick={() => go('A704')}>
              Recordar
            </Button>
            <Button full variant="neutral" icon="reports" onClick={() => go('A1201')}>
              Reporte
            </Button>
          </div>
          <Button full onClick={() => go('A714')}>
            Registrar pago de ejemplo
          </Button>
        </>
      )}
      {main === 'A702' && (
        <>
          <h2>Vencidos de ejemplo</h2>
          <p className="p4-amount">S/ 2,400</p>
          {demoDebts.map((item) => (
            <ListRow
              key={item.name}
              leading="user"
              title={item.name}
              detail={item.place}
              end={formatDemoMoney(item.amountCents)}
              onOpen={() => openDebt(item)}
            />
          ))}
          <Notice icon="info">Una revisión real de saldos requiere el servicio de cobros.</Notice>
          <Button full onClick={() => go('A704')}>
            Preparar recordatorios de ejemplo
          </Button>
        </>
      )}
      {main === 'A703' && (
        <>
          <ListRow leading="user" title={debt.name} detail={debt.place} />
          <span>Total pendiente de ejemplo</span>
          <p className="p4-amount">{formatDemoMoney(debt.amountCents)}</p>
          <KeyValue label="Periodo" value="Julio 2026 · ejemplo" />
          <KeyValue label="Alquiler · ejemplo" value={formatDemoMoney(debt.rentCents)} />
          <KeyValue label="Agua · ejemplo" value={formatDemoMoney(4800)} />
          <KeyValue label="Luz · ejemplo" value={formatDemoMoney(5200)} />
          <KeyValue label="Vencimiento de ejemplo" value="2 jul 2026" />
          <Button full onClick={() => go('A720')}>
            Preparar recordatorio de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A714')}>
            Registrar pago de ejemplo
          </Button>
        </>
      )}
      {main === 'A706' && (
        <>
          <h2>Comprobantes de ejemplo</h2>
          {demoProofs.map((proof) => (
            <ListRow
              key={proof.id}
              leading="user"
              title={proof.person}
              detail={proof.place}
              end={formatDemoMoney(proof.amountCents)}
              onOpen={() => onReview(proof)}
            />
          ))}
          <h2>Vencidos de ejemplo</h2>
          {demoDebts.map((item) => (
            <ListRow
              key={item.name}
              leading="user"
              title={item.name}
              detail={item.place}
              end={formatDemoMoney(item.amountCents)}
              onOpen={() => openDebt(item)}
            />
          ))}
          <Button full variant="soft" onClick={() => go('A701')}>
            Ver todos los cobros
          </Button>
        </>
      )}
      {(main === 'A717' || main === 'A722') && (
        <>
          <label htmlFor="collection-search">Nombre o espacio</label>
          <input
            id="collection-search"
            className="p4-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <h2>Julio 2026 · ejemplos</h2>
          {results.length ? (
            results.map((proof) => (
              <ListRow
                key={proof.id}
                leading="user"
                title={proof.person}
                detail={proof.place}
                end={formatDemoMoney(proof.amountCents)}
                onOpen={() => (main === 'A717' ? onReceipt(proof) : onReview(proof))}
              />
            ))
          ) : (
            <p>No hay resultados de ejemplo para esta búsqueda.</p>
          )}
          {main === 'A717' && (
            <Button
              full
              variant="soft"
              onClick={() => {
                setDraftMethod(method)
                setDraftFilters(filters)
                go('A718')
              }}
            >
              Filtrar cobros
            </Button>
          )}
          {main === 'A717' && (
            <Button
              full
              variant="soft"
              onClick={() =>
                onExport
                  ? onExport({
                      ...filters,
                      method,
                      query,
                      totalCents: results.reduce((sum, proof) => sum + proof.amountCents, 0),
                      count: results.length,
                    })
                  : go('A1207')
              }
            >
              Exportar reporte de ejemplo
            </Button>
          )}
          <Button full variant="link" onClick={() => go('A701')}>
            Volver a cobros
          </Button>
        </>
      )}
      <Overlay title="Filtrar cobros" open={view === 'A718'} onDismiss={() => go('A717')}>
        <div className="p-flow p4-proof">
          <label htmlFor="collection-method">Método</label>
          <select
            id="collection-method"
            value={draftMethod}
            onChange={(event) => setDraftMethod(event.target.value)}
          >
            <option>Todos</option>
            <option>Transferencia</option>
            <option>Yape</option>
          </select>
          <label htmlFor="collection-building">Inmueble</label>
          <select
            id="collection-building"
            value={draftFilters.building}
            onChange={(event) => setDraftFilters({ ...draftFilters, building: event.target.value })}
          >
            <option>Todos</option>
            <option>Los Olivos</option>
            <option>Casa Grau</option>
          </select>
          <label htmlFor="collection-period">Periodo de ejemplo</label>
          <select
            id="collection-period"
            value={draftFilters.period}
            onChange={(event) => setDraftFilters({ ...draftFilters, period: event.target.value })}
          >
            <option>Todos</option>
            <option>Julio 2026</option>
            <option>Junio 2026</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={draftFilters.partial}
              onChange={(event) =>
                setDraftFilters({ ...draftFilters, partial: event.target.checked })
              }
            />{' '}
            Solo pagos parciales de ejemplo
          </label>
          <Notice icon="info">El filtro solo afecta los datos sintéticos mostrados.</Notice>
          <Button
            full
            onClick={() => {
              setMethod(draftMethod)
              setFilters(draftFilters)
              go('A717')
            }}
          >
            Aplicar filtros
          </Button>
          <Button
            full
            variant="link"
            onClick={() => {
              setDraftMethod('Todos')
              setMethod('Todos')
              setDraftFilters({ building: 'Todos', period: 'Todos', partial: false })
              setFilters({ building: 'Todos', period: 'Todos', partial: false })
              go('A717')
            }}
          >
            Limpiar filtros
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
