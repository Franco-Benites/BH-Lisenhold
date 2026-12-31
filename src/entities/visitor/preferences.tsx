'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { ThemeScope } from '../../shared/ui'
import { ReducedMotionContext } from '../../shared/ui/MotionPreference'
import { VisualPreferenceContext, visualPreferenceClasses } from '../../shared/ui/VisualPreference'
import type { Theme } from '../../shared/tokens/semantic'

export type VisitorPreferences = {
  theme: Theme
  size: 'normal' | 'large' | 'very-large'
  reducedMotion: boolean
  highContrast: boolean
  largeControls: boolean
  photoDescriptions: boolean
}
export const visitorDefaults: VisitorPreferences = {
  theme: 'dark',
  size: 'normal',
  reducedMotion: false,
  highContrast: false,
  largeControls: false,
  photoDescriptions: false,
}
const key = 'bh.visitor.reading-preferences'
const changeEvent = 'bh-visitor-preferences'

function read(): VisitorPreferences {
  try {
    const value: Partial<VisitorPreferences> = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      theme: value.theme === 'light' ? 'light' : 'dark',
      size: value.size === 'large' || value.size === 'very-large' ? value.size : 'normal',
      reducedMotion: value.reducedMotion === true,
      highContrast: value.highContrast === true,
      largeControls: value.largeControls === true,
      photoDescriptions: value.photoDescriptions === true,
    }
  } catch {
    return visitorDefaults
  }
}

export function useVisitorPreferences(enabled = true) {
  const [preferences, setPreferences] = useState<VisitorPreferences>(visitorDefaults)
  const [ready, setReady] = useState(!enabled)
  useEffect(() => {
    if (!enabled) return
    const refresh = () => {
      setPreferences(read())
      setReady(true)
    }
    refresh()
    window.addEventListener('storage', refresh)
    window.addEventListener(changeEvent, refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(changeEvent, refresh)
    }
  }, [enabled])
  function save(next: VisitorPreferences) {
    try {
      localStorage.setItem(key, JSON.stringify(next))
      window.dispatchEvent(new Event(changeEvent))
      return true
    } catch {
      return false
    }
  }
  return { preferences, save, ready }
}

export function VisitorThemeScope({
  children,
  className = '',
  enabled = true,
  overrideTheme,
}: {
  children: ReactNode
  className?: string
  enabled?: boolean
  overrideTheme?: Theme
}) {
  const { preferences } = useVisitorPreferences(enabled)
  useEffect(() => {
    if (!enabled) return
    const old = document.documentElement.style.fontSize
    document.documentElement.style.fontSize =
      preferences.size === 'large' ? '125%' : preferences.size === 'very-large' ? '150%' : ''
    return () => {
      document.documentElement.style.fontSize = old
    }
  }, [enabled, preferences.size])
  return (
    <ReducedMotionContext.Provider value={enabled && preferences.reducedMotion}>
      <VisualPreferenceContext.Provider
        value={{
          highContrast: enabled && preferences.highContrast,
          largeControls: enabled && preferences.largeControls,
          photoDescriptions: enabled && preferences.photoDescriptions,
        }}
      >
        <ThemeScope
          theme={overrideTheme ?? preferences.theme}
          className={`${className}${enabled && preferences.reducedMotion ? ' bh-reduced-motion' : ''} ${enabled ? visualPreferenceClasses(preferences) : ''}`}
        >
          {children}
        </ThemeScope>
      </VisualPreferenceContext.Provider>
    </ReducedMotionContext.Provider>
  )
}
