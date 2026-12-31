# BH-Lisenhold · Proyecto frontend y referencias P0–P9

> La publicación pública excluye las referencias visuales internas y las capturas de evidencia. Las consultas y comprobaciones de referencias requieren disponer de esos archivos localmente.

Para continuar el desarrollo, abre [IMPLEMENTACION.md](IMPLEMENTACION.md) y el [estado actual](docs/IMPLEMENTATION_STATUS.md). Para revisar los diseños, abre [REFERENCIAS.html](REFERENCIAS.html) desde la carpeta descomprimida.

Portal de demostración de acceso, cuenta y estancia. Incluye la base P0, el laboratorio y las 54 vistas de P1. Los formularios usan datos de prueba. No ingreses claves, números de cuenta, fotos ni documentos reales.

## Ejecutar

Usa Node.js 24 con npm. Abre esta carpeta en la terminal.

```sh
npm ci
npm run studio
```

| Dirección | Contenido |
| --- | --- |
| [http://127.0.0.1:3000](http://127.0.0.1:3000) | Acceso de administración y selector de rol |
| [Administrador](http://127.0.0.1:3000/admin/acceso) | Acceso, ajustes, pagos, seguridad, ayuda e instalación |
| [Inquilino](http://127.0.0.1:3000/mi/acceso) | Activación, perfil, preferencias, sesiones y salida |
| [Laboratorio P0](http://127.0.0.1:3000/studio) | Cuatro composiciones, biblioteca y controles del proyecto original |
| [Storybook](http://127.0.0.1:6006) | 95 historias y 34 páginas de componentes documentados |

Con Ctrl+C se cierran ambos servidores. También puedes usar `npm run dev` o `npm run storybook`. No se necesitan variables de entorno para iniciar.

## Probar en dos minutos

1. Pulsa **Ingresar** con los datos precargados. En el desafío del administrador, pulsa **Usar código de prueba** y luego **Verificar e ingresar**. Abre Medios de pago para agregar una cuenta o configurar Yape. Los importes y datos de cobro son de muestra.
2. En Ajustes, pulsa **Cerrar sesión** y confirma. Elige **Soy inquilino** en la foto para cambiar de portal. Pulsa **Ingresar** para llegar al perfil. Para la activación inicial, abre **Demo → Probar primer ingreso** antes de entrar.
3. Desde Perfil, prueba **Seguridad → Ver sesiones** o **Mi alquiler → Simular fin de estancia**. Esta última acción cierra el acceso en las demás pestañas del mismo origen. En la pantalla de salida abre **Demo → Iniciar nueva estancia** y comprueba que cambia la titular sin cambiar el usuario.
4. El menú **Demo** se abre también tocando la marca en escritorio o los tres puntos del encabezado móvil. Permite simular caducidad, pérdida de red y otros estados. Para volver a Lucía, elige **Reiniciar ejemplo de inquilino** tras el cambio de estancia.

| Ejemplo | Identificador | Clave inicial de prueba |
| --- | --- | --- |
| Propietario | `diego@ejemplo.com` | `Lima2026!` |
| Estancia de Lucía | `olivos302` | `Lima2026!` |
| Primer ingreso alternativo | `olivos302` | `Inicio302!` |
| Estancia de Valeria tras la rotación | `olivos302` | `Nueva302!` |

El código inicial es `123456`. Al reenviar se muestra el código nuevo. El enlace de recuperación del propietario se abre con el botón de prueba en la vista del correo. La clave temporal dura un uso en la instancia activa. Al cambiar la contraseña debes escribir la nueva para entrar de nuevo.

## Revisar y construir

```sh
npx playwright install chromium
npm run verify
npm run review
```

El primer comando prepara el navegador. El segundo comprueba tipos, pruebas de contrato, compilaciones, Storybook y recorridos. El tercero genera `out/comparacion/index.html` para contrastar cada mockup de P1 con la vista ejecutada en Chromium. Abre el archivo dentro de su carpeta para conservar las referencias relativas.

- `npm run build:demo` genera `out/BH-Lisenhold-P1.html` y `out/BH-Lisenhold-P0.html` con fotografías y fuente incluidas. Se pueden abrir sin servidores. Storybook y la instalación PWA se prueban desde el proyecto.
- `npm run build` y `npm start` ejecutan la aplicación compilada. El navegador puede ofrecer instalación en localhost o HTTPS. El service worker de producción solo precarga recursos públicos de contingencia.
- `npm run build-storybook` genera `storybook-static/`. `npm run check` ejecuta TypeScript y los contratos de Node. `npm run format:check` verifica Prettier.

## Qué se conserva

La sesión, los perfiles editados, el medio de pago, los adjuntos y las claves de prueba viven en memoria. Recargar o cambiar de portal reinicia los datos de esa instancia. Se conservan localmente preferencias de lectura por rol y el escenario de ocupación de prueba. La sincronización entre pestañas comunica cierres, revocaciones y rotación. Un servicio real debe controlar permisos y sincronizar los datos entre equipos. La demo no realiza cobros, envíos, cambios de credenciales externas ni operaciones de soporte reales.

Los botones de inicio, inmuebles, chat, contratos, recibos y otros destinos posteriores muestran la fase prevista. P1 termina en Ajustes o Perfil después del ingreso. La aplicación de visitante comienza en P7.

## Continuar con Codex

> Lee AGENTS.md e IMPLEMENTACION.md y revisa docs/IMPLEMENTATION_STATUS.md. Implementa en el repositorio todo el frontend pendiente, desde la primera fase incompleta hasta P9. Conserva P0 y P1. Abre los dos PNG de cada vista y el mapa de su módulo. Programa, prueba y documenta cada recorrido en móvil y escritorio. Continúa a la fase siguiente al pasar sus criterios, sin pedir confirmación entre fases. Antes de terminar cada sesión, deja anotados el avance real y el siguiente paso exacto.

Usa `npm run refs -- A305` para localizar el par de una vista o `npm run refs -- A02.08` para ver una secuencia. Ejecuta `npm run refs:check` para validar los originales y sus relaciones.

| Documento | Uso |
| --- | --- |
| [Implementación](IMPLEMENTACION.md) | Secuencia completa, criterios y reanudación hasta P9 |
| [Galería](REFERENCIAS.html) | Consulta local por fase, módulo, perfil, operación y recorrido |
| [AGENTS.md](AGENTS.md) | Reglas para el agente |
| [Guía de arquitectura](FRONTEND_ARCHITECTURE.md) | Áreas, dependencias y decisiones |
| [Estado del proyecto](docs/IMPLEMENTATION_STATUS.md) | Implementación y límites |
| [Entrega de P1](docs/P1.md) | Mapa de código, recorridos y diferencias |
| [Control por vista](docs/fases/PHASE-01.md) | Cobertura de los 54 pares |
| [Plan P2](docs/fases/PHASE-02.md) y [P2.json](docs/fases/P2.json) | 48 vistas siguientes, controles y dependencias |
| [Referencias](docs/referencias/README.md) | 500 pares, 32 mapas y 3 guías |
| [Tecnologías](docs/TECH_STACK.md) y [pruebas](docs/TESTING.md) | Entorno y reproducción |
| [Sistema visual](docs/DESIGN_TOKENS.md) y [componentes](docs/COMPONENT_RULES.md) | Variantes y contratos de interfaz |

