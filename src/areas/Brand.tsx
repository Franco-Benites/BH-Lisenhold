import { useFlow } from '../entities/session/flow'
export function Brand() {
  const { demo } = useFlow()
  return (
    <button
      type="button"
      className="p-brand"
      onClick={demo}
      aria-label="BH-Lisenhold · Opciones de prueba"
    >
      <svg
        viewBox="0 0 52 26"
        width={50}
        height={26}
        fill="none"
        stroke="currentColor"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M3 21L19 5L35 21M26 13L36 3L49 16" />
      </svg>
      BH-Lisenhold
    </button>
  )
}
