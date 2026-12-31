const months = ['Julio', 'Agosto', 'Setiembre', 'Octubre', 'Noviembre', 'Diciembre']

export function MeterSeries({ values, unit }: { values: number[]; unit: string }) {
  const maximum = Math.max(...values, 1)
  return (
    <figure className="p5-series">
      <figcaption>Consumos ilustrativos de julio a diciembre ({unit})</figcaption>
      <div className="p5-bars" aria-hidden="true">
        {values.map((value, index) => (
          <div key={months[index]}>
            <span>{value}</span>
            <span
              className="p5-bar"
              style={{ height: `${Math.max((value / maximum) * 70, 3)}%` }}
            />
            <small>{months[index].slice(0, 3)}</small>
          </div>
        ))}
      </div>
      <details className="p5-series-data">
        <summary>Ver datos del gráfico</summary>
        <table className="p5-history">
          <caption>Datos del gráfico</caption>
          <thead>
            <tr>
              <th scope="col">Mes</th>
              <th scope="col">Consumo</th>
            </tr>
          </thead>
          <tbody>
            {months.map((month, index) => (
              <tr key={month}>
                <th scope="row">{month}</th>
                <td>
                  {values[index]} {unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
