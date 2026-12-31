import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'BH-Lisenhold',
    short_name: 'BH-Lisenhold',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'es-PE',
    background_color: '#ffffff',
    theme_color: '#ffffff',
    icons: [192, 512].map((n) => ({
      src: `/icon-` + n + '.png',
      sizes: n + 'x' + n,
      type: 'image/png',
    })),
  }
}
