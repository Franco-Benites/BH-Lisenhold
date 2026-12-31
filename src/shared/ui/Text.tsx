import type { HTMLAttributes } from 'react'
export type TextProps = HTMLAttributes<HTMLElement> & {
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3' | 'h4' | 'strong' | 'small' | 'div'
  variant?: 'caption' | 'label' | 'body' | 'section' | 'title' | 'display' | 'amount'
  weight?: 400 | 500 | 600 | 700
  tone?: 'inherit' | 'sub' | 'link' | 'success' | 'warning' | 'danger'
}
export function Text({
  as: Element = 'span',
  variant = 'body',
  weight,
  tone = 'inherit',
  style,
  ...props
}: TextProps) {
  return (
    <Element
      data-text={variant}
      style={{
        fontWeight: weight,
        color: tone === 'inherit' ? undefined : 'var(--' + tone + ')',
        ...style,
      }}
      {...props}
    />
  )
}
