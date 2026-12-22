export interface PublicConfig {
  readonly appOrigin: string
  readonly turnstileSiteKey: string
}

// Read only the two public settings. Never spread the environment into a view.
export function publicConfig(): PublicConfig {
  const raw = import.meta.env.VITE_APP_ORIGIN
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  if (!/^https:\/\/[^/?#@\\\s]+$/.test(raw) || !URL.canParse(raw) || !turnstileSiteKey?.trim()) {
    throw new Error('Invalid public configuration')
  }
  const { origin } = new URL(raw)
  if (origin !== location.origin) throw new Error('Invalid API origin')
  return { appOrigin: origin, turnstileSiteKey }
}
