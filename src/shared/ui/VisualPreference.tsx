'use client'

import { createContext } from 'react'

export const VisualPreferenceContext = createContext({
  highContrast: false,
  largeControls: false,
  photoDescriptions: false,
})

export function visualPreferenceClasses(preferences: {
  highContrast: boolean
  largeControls: boolean
  photoDescriptions: boolean
}) {
  return [
    preferences.highContrast && 'bh-high-contrast',
    preferences.largeControls && 'bh-large-controls',
    preferences.photoDescriptions && 'bh-photo-descriptions',
  ]
    .filter(Boolean)
    .join(' ')
}
