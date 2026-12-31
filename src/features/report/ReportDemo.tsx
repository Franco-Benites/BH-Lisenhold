import { useRef, useState, type FormEvent } from 'react'
import { usePrivate, type View } from '../../entities/session/flow'
import { Button, DonutChart, Image, ListRow, Notice, Overlay, ProgressBar } from '../../shared/ui'

type Expense = {
  id: string
  property: string
  category: string
  concept: string
  cents: number
  date: string
}
type Filters = { from: string; to: string; properties: string[] }
export type CollectionScope = {
  building: string
  period: string
  partial: boolean
  method: string
  query: string
  totalCents: number
  count: number
}
const properties = ['Los Olivos', 'Casa Grau', 'Las Palmeras']
const initialFilters: Filters = { from: '2026-07-01', to: '2026-07-31', properties }
const initialExpenses: Expense[] = [
  {
    id: '1',
    property: 'Los Olivos',
    category: 'Mantenimiento',
    concept: 'Cambio de empaque',
    cents: 8000,
    date: '2026-07-08',
  },
  {
    id: '2',
    property: 'Casa Grau',
    category: 'Mantenimiento',
    concept: 'Pintura',
    cents: 35000,
    date: '2026-07-06',
  },
  {
    id: '3',
    property: 'Todos',
    category: 'Administración',
    concept: 'Administración',
    cents: 50000,
    date: '2026-07-05',
  },
  {
    id: '4',
    property: 'Las Palmeras',
    category: 'Otros',
    concept: 'Otros gastos',
    cents: 20000,
    date: '2026-07-04',
  },
  {
    id: '5',
    property: 'Las Palmeras',
    category: 'Mantenimiento',
    concept: 'Reparación de techo',
    cents: 67000,
    date: '2026-07-02',
  },
]
const money = (cents: number) =>
  `S/ ${(cents / 100).toLocaleString('es-PE', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 })}`
const blank = (): Expense => ({
  id: '',
  property: 'Los Olivos',
  category: 'Mantenimiento',
  concept: '',
  cents: 0,
  date: '2026-07-08',
})
export function useReportDemo() {
  const editRequested = useRef(false)
  const [expenses, setExpenses] = useState(initialExpenses)
  const [filters, setFilters] = useState<Filters>(initialFilters)
  const [draftFilters, setDraftFilters] = useState<Filters>(initialFilters)
  const [selected, setSelected] = useState('1')
  const [draft, setDraft] = useState<Expense>(blank)
  const [amount, setAmount] = useState('')
  const [error, setError] = useState('')
  const [category, setCategory] = useState('Todos')
  const [collectionScope, setCollectionScope] = useState<CollectionScope | null>(null)
  const [format, setFormat] = useState('PDF')
  const [content, setContent] = useState(['Ingresos', 'Gastos propios', 'Ocupación'])
  const [snapshot, setSnapshot] = useState<{
    income: number
    total: number
    format: string
    content: string[]
    filters: Filters
    collectionScope: CollectionScope | null
  } | null>(null)
  return {
    editRequested,
    expenses,
    setExpenses,
    filters,
    setFilters,
    draftFilters,
    setDraftFilters,
    selected,
    setSelected,
    draft,
    setDraft,
    amount,
    setAmount,
    error,
    setError,
    category,
    setCategory,
    collectionScope,
    setCollectionScope,
    format,
    setFormat,
    content,
    setContent,
    snapshot,
    setSnapshot,
  }
}
type Model = ReturnType<typeof useReportDemo>
const tabs: [View, string, 'reports' | 'payments' | 'receipt' | 'property' | 'download'][] = [
  ['A1201', 'Balance', 'reports'],
  ['A1202', 'Ingresos', 'payments'],
  ['A1203', 'Gastos', 'receipt'],
  ['A1206', 'Ocupación', 'property'],
  ['A1207', 'Exportaciones', 'download'],
]
export function ReportContext() {
  const { main, go } = usePrivate()
  return (
    <aside className="p-context p-card p-flow">
      <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
      <h2>Reportes de ejemplo</h2>
      <p>Julio de 2026</p>
      <nav aria-label="Secciones de reportes">
        {tabs.map(([id, title, icon]) => (
          <ListRow
            key={id}
            leading={icon}
            title={title}
            selected={
              id === main || (id === 'A1203' && ['A1204', 'A1205', 'A1210', 'A1211'].includes(main))
            }
            onOpen={() => go(id)}
          />
        ))}
      </nav>
      <Button full variant="soft" onClick={() => go('A1204')}>
        Registrar gasto
      </Button>
    </aside>
  )
}
export function ReportDemo({ model }: { model: Model }) {
  const { main, go } = usePrivate()
  const m = model
  const propertyOptions = Array.from(
    new Set([...properties, ...m.filters.properties, m.draft.property]),
  ).filter((name) => name !== 'Todos')
  const visible = m.expenses.filter(
    (e) =>
      e.date >= m.filters.from &&
      e.date <= m.filters.to &&
      (e.property === 'Todos'
        ? properties.every((property) => m.filters.properties.includes(property))
        : m.filters.properties.includes(e.property)),
  )
  const total = visible.reduce((sum, e) => sum + e.cents, 0)
  const income = (
    [
      ['Los Olivos', 510000],
      ['Casa Grau', 430000],
      ['Las Palmeras', 320000],
    ] as const
  ).reduce(
    (sum, [name, cents]) =>
      sum +
      (m.filters.properties.includes(name) &&
      m.filters.from <= '2026-07-15' &&
      m.filters.to >= '2026-07-15'
        ? cents
        : 0),
    0,
  )
  const expense = m.expenses.find((e) => e.id === m.selected)
  const begin = (item?: Expense) => {
    m.editRequested.current = Boolean(item)
    m.setDraft(item ?? blank())
    m.setAmount(item ? String(item.cents / 100) : '')
    m.setError('')
    go('A1204')
  }
  const open = (item: Expense) => {
    m.setSelected(item.id)
    go('A1205')
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalized = m.amount.trim().replace(',', '.')
    if (
      !m.draft.concept.trim() ||
      !/^\d+(\.\d{1,2})?$/.test(normalized) ||
      Number(normalized) <= 0 ||
      !Number.isSafeInteger(Math.round(Number(normalized) * 100)) ||
      !m.draft.date
    ) {
      m.setError(
        'Completa el concepto, una fecha y un monto válido mayor que cero con hasta dos decimales.',
      )
      return
    }
    const item = {
      ...m.draft,
      id: m.draft.id || globalThis.crypto.randomUUID(),
      concept: m.draft.concept.trim(),
      cents: Math.round(Number(normalized) * 100),
    }
    m.setExpenses((old) =>
      m.draft.id ? old.map((e) => (e.id === item.id ? item : e)) : [item, ...old],
    )
    m.setSelected(item.id)
    m.setError('')
    go('A1205')
  }
  const row = (item: Expense) => (
    <ListRow
      key={item.id}
      leading="receipt"
      title={item.concept}
      detail={`${item.date} · ${item.property}`}
      end={money(item.cents)}
      onOpen={() => open(item)}
    />
  )
  return (
    <div className="p-flow p9-report">
      <Notice icon="info">
        Datos sintéticos de demostración. Los cambios solo duran esta sesión; no hay exportación ni
        permisos del servidor.
      </Notice>
      {['A1201', 'A1207', 'A1209'].includes(main) && (
        <>
          <p>
            {m.filters.from} al {m.filters.to} ·{' '}
            {m.filters.properties.length === properties.length &&
            properties.every((property) => m.filters.properties.includes(property))
              ? 'Todos los inmuebles'
              : m.filters.properties.join(', ') || 'Ningún inmueble'}
          </p>
          <div className="p2-dashboard-hero">
            <span>Balance de ejemplo</span>
            <strong>{money(income - total)}</strong>
            <span>Cobrado menos gastos propios</span>
          </div>
          <ListRow
            leading="payments"
            title="Ingresos cobrados"
            end={money(income)}
            onOpen={() => go('A1202')}
          />
          <ListRow
            leading="receipt"
            title="Gastos propios"
            end={money(total)}
            onOpen={() => go('A1203')}
          />
          <ListRow
            leading="clock"
            title="Por cobrar · ejemplo"
            end="S/ 2,400"
            onOpen={() => go('A702')}
          />
          <ListRow
            leading="property"
            title="Ocupación · ejemplo"
            end="80 %"
            onOpen={() => go('A1206')}
          />
          <Button
            full
            variant="soft"
            onClick={() => {
              m.setDraftFilters({ ...m.filters, properties: [...m.filters.properties] })
              m.setError('')
              go('A1209')
            }}
          >
            Filtrar reporte
          </Button>
          <div className="p-actions">
            <Button full onClick={() => go('A1207')}>
              Preparar reporte de ejemplo
            </Button>
            <Button full variant="link" onClick={() => begin()}>
              Registrar gasto
            </Button>
          </div>
        </>
      )}
      {main === 'A1202' && (
        <>
          <h3>Ingresos cobrados · ejemplo</h3>
          <p className="p4-amount">{money(income)}</p>
          <p>Los ingresos sintéticos se sitúan el 15 de julio de 2026.</p>
          <h3>Últimos seis meses · ejemplo fijo</h3>
          <div className="p9-history" aria-label="Ingresos históricos de ejemplo en soles">
            {[
              ['Feb', 12500],
              ['Mar', 13300],
              ['Abr', 12100],
              ['May', 14100],
              ['Jun', 13500],
              ['Jul', 12600],
            ].map(([month, amount]) => (
              <div key={month}>
                <span>{Number(amount).toLocaleString('es-PE')}</span>
                <div
                  className="p9-history-bar"
                  style={{ height: `${(Number(amount) / 14100) * 5}rem` }}
                />
                <small>{month}</small>
              </div>
            ))}
          </div>
          {[
            ['Los Olivos', 510000],
            ['Casa Grau', 430000],
            ['Las Palmeras', 320000],
          ]
            .filter(([name]) => m.filters.properties.includes(String(name)))
            .map(([name, cents]) => (
              <ListRow
                key={name}
                title={String(name)}
                end={money(
                  m.filters.from <= '2026-07-15' && m.filters.to >= '2026-07-15'
                    ? Number(cents)
                    : 0,
                )}
              />
            ))}
          <div className="p-actions">
            <Button full onClick={() => go('A701')}>
              Ver cobros
            </Button>
            <Button full variant="link" onClick={() => go('A1207')}>
              Preparar reporte de ingresos
            </Button>
          </div>
        </>
      )}
      {(main === 'A1203' || main === 'A1211') && (
        <>
          <div className="p2-dashboard-hero">
            <span>Gastos propios · ejemplo</span>
            <strong>{money(total)}</strong>
            <span>No incluye gastos repartidos</span>
          </div>
          {main === 'A1203' && (
            <>
              <h3>Por categoría</h3>
              {['Mantenimiento', 'Administración', 'Otros'].map((category) => (
                <ListRow
                  key={category}
                  title={category}
                  end={money(
                    visible
                      .filter((item) => item.category === category)
                      .reduce((sum, item) => sum + item.cents, 0),
                  )}
                />
              ))}
            </>
          )}
          {main === 'A1211' && (
            <div className="p9-categories" role="group" aria-label="Filtrar categoría">
              {['Todos', 'Mantenimiento', 'Administración', 'Otros'].map((category) => (
                <button
                  type="button"
                  key={category}
                  aria-pressed={m.category === category}
                  onClick={() => m.setCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          )}
          <h3>{main === 'A1211' ? 'Movimientos' : 'Recientes'}</h3>
          {visible
            .filter((e) => m.category === 'Todos' || main !== 'A1211' || e.category === m.category)
            .slice(0, main === 'A1211' ? undefined : 2)
            .map(row)}
          {visible.filter(
            (e) => m.category === 'Todos' || main !== 'A1211' || e.category === m.category,
          ).length === 0 && <p>No hay gastos de ejemplo para esta selección.</p>}
          <div className="p-actions">
            <Button full onClick={() => begin()}>
              Registrar gasto
            </Button>
            {main === 'A1203' ? (
              <Button full variant="link" onClick={() => go('A1211')}>
                Ver todos los gastos
              </Button>
            ) : (
              <Button full variant="link" onClick={() => go('A1207')}>
                Preparar reporte de gastos
              </Button>
            )}
          </div>
        </>
      )}
      {main === 'A1204' && (
        <form className="p-flow" onSubmit={save} noValidate>
          <label>
            Inmueble
            <select
              className="p4-search"
              value={m.draft.property}
              onChange={(e) => m.setDraft({ ...m.draft, property: e.target.value })}
            >
              {[...propertyOptions, 'Todos'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Categoría
            <select
              className="p4-search"
              value={m.draft.category}
              onChange={(e) => m.setDraft({ ...m.draft, category: e.target.value })}
            >
              {['Mantenimiento', 'Administración', 'Otros'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Concepto
            <input
              className="p4-search"
              value={m.draft.concept}
              onChange={(e) => m.setDraft({ ...m.draft, concept: e.target.value })}
              aria-describedby={m.error ? 'expense-error' : undefined}
            />
          </label>
          <label>
            Monto en soles
            <input
              className="p4-search"
              inputMode="decimal"
              value={m.amount}
              onChange={(e) => m.setAmount(e.target.value)}
              aria-describedby={m.error ? 'expense-error' : undefined}
            />
          </label>
          <label>
            Fecha
            <input
              className="p4-search"
              type="date"
              value={m.draft.date}
              onChange={(e) => m.setDraft({ ...m.draft, date: e.target.value })}
            />
          </label>
          {m.error && (
            <p id="expense-error" role="alert">
              {m.error}
            </p>
          )}
          <Notice>
            Este gasto es ilustrativo y no se cobra a ningún inquilino. No se adjuntan archivos.
          </Notice>
          {m.draft.id === '1' && (
            <ListRow
              leading="file"
              title="Boleta de ejemplo"
              detail="Referencia ilustrativa, sin archivo"
            />
          )}
          <div className="p-actions">
            <Button full type="submit">
              Guardar gasto de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A1203')}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      {(main === 'A1205' || main === 'A1210') &&
        (expense ? (
          <>
            <h3>{expense.concept}</h3>
            <p className="p4-amount">{money(expense.cents)}</p>
            <ListRow title="Inmueble" end={expense.property} />
            <ListRow title="Fecha" end={expense.date} />
            <ListRow title="Categoría" end={expense.category} />
            {expense.id === '1' && (
              <ListRow
                leading="file"
                title="Boleta de ejemplo"
                detail="Referencia ilustrativa, sin archivo"
              />
            )}
            <Notice>Gasto propio de ejemplo. No se cobra al inquilino.</Notice>
            <div className="p-actions">
              <Button full onClick={() => begin(expense)}>
                Editar gasto
              </Button>
              <Button full variant="link" onClick={() => go('A1210')}>
                Eliminar gasto
              </Button>
              <Button full variant="link" onClick={() => go('A1203')}>
                Volver a gastos
              </Button>
            </div>
            <Overlay title="Eliminar gasto" open={main === 'A1210'} onDismiss={() => go('A1205')}>
              <div className="p-flow">
                <p>¿Eliminar {expense.concept} de los datos de ejemplo?</p>
                <p>
                  Balance actualizado:{' '}
                  {money(income - total + (visible.includes(expense) ? expense.cents : 0))}
                </p>
                <Button
                  full
                  variant="destructive"
                  onClick={() => {
                    m.setExpenses((old) => old.filter((e) => e.id !== expense.id))
                    go('A1203')
                  }}
                >
                  Eliminar gasto de ejemplo
                </Button>
                <Button full variant="link" onClick={() => go('A1205')}>
                  Cancelar
                </Button>
              </div>
            </Overlay>
          </>
        ) : (
          <>
            <p>El gasto ya no está disponible.</p>
            <Button onClick={() => go('A1203')}>Volver a gastos</Button>
          </>
        ))}
      {main === 'A1206' && (
        <>
          <h3>Ocupación ilustrativa</h3>
          <div className="p2-chart-row">
            <DonutChart value={80} label="Ocupación de ejemplo" />
            <p>12 ocupados · 3 disponibles</p>
          </div>
          {[
            ['Los Olivos', 100, '5 de 5'],
            ['Casa Grau', 80, '4 de 5'],
            ['Las Palmeras', 60, '3 de 5'],
          ].map(([name, value, detail]) => (
            <div key={name} className="p2-occupancy-example">
              <div className="p2-chart-heading">
                <span>{name}</span>
                <strong>{detail}</strong>
              </div>
              <ProgressBar value={Number(value)} label={`${name}: ocupación ilustrativa`} />
            </div>
          ))}
          <Notice>Estos valores son una muestra fija y no reflejan disponibilidad real.</Notice>
          <div className="p-actions">
            <Button full onClick={() => go('A401')}>
              Ver disponibilidad
            </Button>
            <Button full variant="link" onClick={() => go('A1207')}>
              Preparar reporte de ocupación
            </Button>
          </div>
        </>
      )}
      {main === 'A1209' && (
        <Overlay title="Filtrar reporte" open onDismiss={() => go('A1201')}>
          <form
            className="p-flow"
            onSubmit={(e) => {
              e.preventDefault()
              if (
                !m.draftFilters.from ||
                !m.draftFilters.to ||
                m.draftFilters.from > m.draftFilters.to
              ) {
                m.setError('Elige fechas válidas; el inicio debe preceder al fin.')
                return
              }
              m.setFilters(m.draftFilters)
              m.setError('')
              go('A1201')
            }}
          >
            <label>
              Desde
              <input
                type="date"
                className="p4-search"
                value={m.draftFilters.from}
                onChange={(e) => m.setDraftFilters({ ...m.draftFilters, from: e.target.value })}
              />
            </label>
            <label>
              Hasta
              <input
                type="date"
                className="p4-search"
                value={m.draftFilters.to}
                onChange={(e) => m.setDraftFilters({ ...m.draftFilters, to: e.target.value })}
              />
            </label>
            <fieldset>
              <legend>Inmuebles</legend>
              {propertyOptions.map((p) => (
                <label key={p} className="p9-choice">
                  <input
                    type="checkbox"
                    checked={m.draftFilters.properties.includes(p)}
                    onChange={(e) =>
                      m.setDraftFilters({
                        ...m.draftFilters,
                        properties: e.target.checked
                          ? [...m.draftFilters.properties, p]
                          : m.draftFilters.properties.filter((x) => x !== p),
                      })
                    }
                  />{' '}
                  {p}
                </label>
              ))}
            </fieldset>
            {m.error && <p role="alert">{m.error}</p>}
            <Button full type="submit">
              Aplicar filtros
            </Button>
            <Button
              full
              variant="link"
              onClick={() => {
                m.setDraftFilters(initialFilters)
                m.setError('')
              }}
            >
              Restablecer
            </Button>
            <Button full variant="link" onClick={() => go('A1201')}>
              Cancelar
            </Button>
          </form>
        </Overlay>
      )}
      {main === 'A1207' && (
        <Overlay
          title="Exportar reporte"
          open
          onDismiss={() => go(m.collectionScope ? 'A717' : 'A1201')}
        >
          <div className="p-flow">
            <p>Prepara una vista previa ilustrativa; no se crea ningún archivo.</p>
            {m.collectionScope && (
              <Notice>
                Pagos filtrados de ejemplo: {m.collectionScope.count} resultados ·{' '}
                {money(m.collectionScope.totalCents)}. Inmueble: {m.collectionScope.building};
                periodo: {m.collectionScope.period}; método: {m.collectionScope.method}; parciales:{' '}
                {m.collectionScope.partial ? 'sí' : 'todos'}; búsqueda:{' '}
                {m.collectionScope.query || 'sin texto'}.
              </Notice>
            )}
            <fieldset>
              <legend>Contenido</legend>
              {(m.collectionScope ? ['Ingresos'] : ['Ingresos', 'Gastos propios', 'Ocupación']).map(
                (x) => (
                  <label className="p9-choice" key={x}>
                    <input
                      type="checkbox"
                      checked={m.content.includes(x)}
                      onChange={(e) =>
                        m.setContent(
                          e.target.checked ? [...m.content, x] : m.content.filter((y) => y !== x),
                        )
                      }
                    />{' '}
                    {x}
                  </label>
                ),
              )}
            </fieldset>
            <fieldset>
              <legend>Formato de ejemplo</legend>
              {['PDF', 'Hoja de cálculo'].map((x) => (
                <label className="p9-choice" key={x}>
                  <input
                    type="radio"
                    name="report-format"
                    checked={m.format === x}
                    onChange={() => m.setFormat(x)}
                  />{' '}
                  {x}
                </label>
              ))}
            </fieldset>
            {m.error && <p role="alert">{m.error}</p>}
            <Button
              full
              onClick={() => {
                if (!m.content.length) {
                  m.setError('Selecciona al menos un contenido.')
                  return
                }
                m.setSnapshot({
                  income: m.collectionScope?.totalCents ?? income,
                  total,
                  format: m.format,
                  content: [...m.content],
                  filters: { ...m.filters, properties: [...m.filters.properties] },
                  collectionScope: m.collectionScope ? { ...m.collectionScope } : null,
                })
                m.setError('')
                go('A1208')
              }}
            >
              Preparar vista previa
            </Button>
            <Button full variant="link" onClick={() => go(m.collectionScope ? 'A717' : 'A1201')}>
              Volver
            </Button>
          </div>
        </Overlay>
      )}
      {main === 'A1208' && (
        <>
          <h3>Vista de ejemplo preparada</h3>
          <p>Formato elegido: {m.snapshot?.format ?? m.format}. No se generó ningún archivo.</p>
          <Button full onClick={() => go('A1212')}>
            Ver vista previa
          </Button>
          <Button full variant="link" onClick={() => go('A1201')}>
            Volver al balance
          </Button>
        </>
      )}
      {main === 'A1212' && (
        <>
          <div className="p9-document">
            <strong>BH-Lisenhold · Vista previa de ejemplo</strong>
            <h3>
              {m.snapshot?.collectionScope ? 'Pagos filtrados de ejemplo' : 'Balance mensual'}
            </h3>
            {!m.snapshot?.collectionScope && (
              <>
                <p>
                  {m.snapshot?.filters.from ?? m.filters.from} al{' '}
                  {m.snapshot?.filters.to ?? m.filters.to}
                </p>
                <p>
                  {(m.snapshot?.filters.properties ?? m.filters.properties).join(', ') ||
                    'Ningún inmueble'}
                </p>
              </>
            )}
            {m.snapshot?.collectionScope && (
              <p>
                Pagos filtrados de ejemplo: {m.snapshot.collectionScope.count} ·{' '}
                {m.snapshot.collectionScope.building} · {m.snapshot.collectionScope.period} ·{' '}
                {m.snapshot.collectionScope.method} ·{' '}
                {m.snapshot.collectionScope.partial ? 'solo parciales' : 'todos los pagos'} ·{' '}
                {m.snapshot.collectionScope.query || 'sin búsqueda'}
              </p>
            )}
            {(m.snapshot?.content ?? m.content).includes('Ingresos') && (
              <ListRow title="Ingresos" end={money(m.snapshot?.income ?? income)} />
            )}
            {(m.snapshot?.content ?? m.content).includes('Gastos propios') && (
              <ListRow title="Gastos propios" end={money(m.snapshot?.total ?? total)} />
            )}
            {(m.snapshot?.content ?? m.content).includes('Ingresos') &&
              (m.snapshot?.content ?? m.content).includes('Gastos propios') && (
                <ListRow
                  title="Balance"
                  end={money((m.snapshot?.income ?? income) - (m.snapshot?.total ?? total))}
                />
              )}
            {(m.snapshot?.content ?? m.content).includes('Ocupación') && (
              <ListRow title="Ocupación ilustrativa" end="80 %" />
            )}
          </div>
          <Button full variant="soft" onClick={() => go('A1207')}>
            Cambiar formato
          </Button>
          <Notice>
            La descarga requiere un servicio y una autorización que aún no están disponibles.
          </Notice>
          <Button full variant="link" onClick={() => go('A1208')}>
            Volver
          </Button>
        </>
      )}
    </div>
  )
}
