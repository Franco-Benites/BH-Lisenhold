# Tecnología acordada para la base

Se eligió una sola aplicación modular. Las versiones exactas de las dependencias reproducibles se encuentran en `package-lock.json`. Node.js 24 es la versión de referencia del proyecto.

| Tecnología | Uso presente o reservado |
| --- | --- |
| Next.js 16 y React 19 con TypeScript estricto | App Router, envoltura del laboratorio y manifiesto web |
| Tailwind CSS 4 y CSS con variables | Distribución de ejemplos y estilos de componentes compartidos |
| Radix UI | Dialog, gestión del foco y Dropdown Menu |
| HugeIcons Free | Renderizado semántico con imports individuales |
| Motion y CSS | Fotografía y transiciones con preferencia de movimiento reducido |
| Inter variable | Fuente local de Fontsource. Sin dependencia de un CDN |
| React Hook Form y Zod | Validación del ejemplo A305 mediante esquema |
| TanStack Query y Zustand | Instalados para fases futuras. Introducir proveedores solo al necesitar datos remotos o estado compartido |
| Storybook 11 con React y Vite | Aislar y documentar los componentes sin depender del servidor de Next.js |
| Playwright y axe-core | Interacción, tamaños, teclado y comprobaciones de accesibilidad en Chromium |
| Node test runner y Prettier | Pruebas de contratos y formato |

## Decisiones de entorno

La configuración del ejemplo enlaza con Storybook local. Si se publica el laboratorio en otro host, configurar la dirección durante la compilación. Mantener los servidores de desarrollo en la interfaz local. No se ha elegido proveedor de autenticación, base de datos ni host de despliegue.

Las demostraciones portátiles se compilan con Vite desde Studio y Application. Se puede regenerar con `npm run build:demo`. No incluye la interfaz de Storybook. Los recursos de la fotografía proceden de las referencias previas del proyecto. Antes de una publicación comercial conviene sustituir los datos del ejemplo por información e imágenes autorizadas del inmueble.

