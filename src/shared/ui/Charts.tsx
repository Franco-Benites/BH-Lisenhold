export function ProgressBar({ value, label }: { value: number; label: string }) {
  return (
    <progress
      className="bh-progress"
      value={Math.max(0, Math.min(100, value))}
      max={100}
      aria-label={label}
    />
  )
}

export function DonutChart({ value, label }: { value: number; label: string }) {
  const percent = Math.max(0, Math.min(100, value))
  return (
    <div
      className="bh-donut"
      role="img"
      aria-label={`${label}: ${percent} %`}
      style={{ background: `conic-gradient(var(--primary) ${percent}%, var(--subtle) 0)` }}
    >
      <strong>{percent}%</strong>
    </div>
  )
}
