'use client'
import { useState, type ImgHTMLAttributes } from 'react'
import { Icon } from '../icons/Icon'
export type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'className'> & {
  src: string
  alt: string
  fit?: 'cover' | 'contain'
  ratio?: string
  className?: string
}
export function Image({
  src,
  alt,
  ratio = '16 / 9',
  fit = 'cover',
  className = '',
  onError,
  onLoad,
  style,
  ...props
}: ImageProps) {
  const [last, setLast] = useState({ src: '', state: 'loading' })
  const state = last.src === src ? last.state : 'loading'
  return (
    <span className={'bh-image ' + className} data-state={state} style={{ aspectRatio: ratio }}>
      {state === 'error' ? (
        <span
          className="bh-image-error"
          role={alt ? 'img' : undefined}
          aria-label={alt ? 'Imagen no disponible. ' + alt : undefined}
          aria-hidden={!alt}
        >
          <Icon name="image" />
          {alt && 'Imagen no disponible'}
        </span>
      ) : (
        <img
          {...props}
          src={src}
          alt={alt}
          style={{ objectFit: fit, ...style }}
          onLoad={(e) => {
            setLast({ src, state: 'ready' })
            onLoad?.(e)
          }}
          onError={(e) => {
            setLast({ src, state: 'error' })
            onError?.(e)
          }}
        />
      )}
    </span>
  )
}
