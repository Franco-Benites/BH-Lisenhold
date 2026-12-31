import type { HTMLAttributes } from 'react'
export type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  tone?: 'panel' | 'card' | 'glass'
  radius?: 'sm' | 'md' | 'card' | 'sheet'
  padding?: 0 | 12 | 16 | 24
  elevation?: 0 | 1 | 2 | 3
}
export function Surface({
  tone = 'card',
  radius = 'card',
  padding = 16,
  elevation = 0,
  className = '',
  ...props
}: SurfaceProps) {
  return (
    <div
      className={'bh-surface ' + className}
      data-tone={tone}
      data-radius={radius}
      data-pad={padding}
      data-depth={elevation}
      {...props}
    />
  )
}
