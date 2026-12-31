'use client'
import { createContext, useContext, type ReactNode } from 'react'
import type { Theme } from '../tokens/semantic'
const Context = createContext<Theme>('light')
export const useTheme = () => useContext(Context)
export function ThemeScope({
  theme,
  children,
  className,
}: {
  theme: Theme
  children: ReactNode
  className?: string
}) {
  return (
    <Context.Provider value={theme}>
      <div data-theme={theme} className={className}>
        {children}
      </div>
    </Context.Provider>
  )
}
