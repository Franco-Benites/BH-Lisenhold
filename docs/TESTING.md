# Pruebas reproducibles

Usar Node.js 24 y ejecutar desde la raíz.

```sh
npm ci
npx playwright install chromium
npm run verify
```

En sistemas Linux que carezcan de bibliotecas gráficas, Playwright puede requerir dependencias de sistema. Si ya dispones de un ejecutable Chromium compatible, la variable `CHROMIUM_PATH` permite seleccionar su ruta sin cambiar la configuración del proyecto.

## Contenido de la verificación

1. `npm run check` valida TypeScript y ejecuta las seis pruebas de contratos de Node. Cubren contraste de pares sólidos en ambos temas, dinero, errores, registro de iconos y presencia de historias de P0.
2. `npm run build` genera la aplicación de producción. `npm run build-storybook` genera la biblioteca estática y `npm run build:demo` genera los dos HTML portátiles.
3. `npm run test:e2e` inicia los dos servidores de prueba en 127.0.0.1, puertos 3399 y 6010. Se ejecuta con las compilaciones ya generadas. El recorrido de Storybook abre cada historia y comprueba el estilo del botón y el cierre del diálogo. El laboratorio se prueba con Chromium, teclado, 16 anchos entre 320 y 1600 px, preferencia de movimiento reducido y axe-core.
4. `npm run format:check` comprueba el formato de las fuentes. `npm run format` lo normaliza.

Los ensayos de accesibilidad automatizados se aplican al laboratorio y superficies seleccionadas. Una revisión completa también requiere lector de pantalla y equipos físicos. Los avisos de Vite sobre directivas de cliente en módulos React y tamaño de la interfaz de Storybook afectan el empaquetado de la documentación. Revisar las salidas antes de publicar.

## Verificaciones manuales de regresión

| Prueba | Resultado esperado |
| --- | --- |
| Sustituir temporalmente el valor de `property` por otro glifo ya importado en el registro | Cambian tanto la barra de ejemplos como el campo de A305. `home` conserva su dibujo. Restaurar el valor al terminar. |
| Seleccionar Enviar comprobante, editar el monto y cambiar de 390 a 1300 px | Mantiene importe, foco y error. Una única instancia de formulario. |
| Abrir Agendar visita con Enter, tabular, elegir una hora con Espacio y cerrar | El foco se mantiene dentro de la superficie hasta el cierre y regresa al disparador. |
| Abrir el menú Ambiente con teclado, elegir con flechas y confirmar | La foto cambia y el foco se restaura. |
| Desactivar movimiento en el sistema y repetir el cambio de foto | No aparece zoom animado. |
| Ampliar texto al 200 % y navegar con teclado | Debe poderse acceder a todos los controles sin superposición con la barra inferior. |
| Cargar el HTML exportado sin red | Aparecen los cuatro ejemplos y las fotos. El servidor de Storybook es independiente. |

## Regresión de P1

En `tests/e2e/p1.spec.ts` se recorre el inventario A01, I01, A13, I08 e I09 a 426 × 923 y 1400 × 880. Se verifica el conjunto de identificadores, el ancho, la navegación y el contenido de los pasos principales. La suite cubre los flujos en dos pestañas, cambio de estancia, contraseña de un solo uso, enlace vencido, reenvío de código, desconexión, archivos de prueba, preferencias, teclado, servicio de contingencia y HTML local sin red.

La compilación de Storybook se comprueba abriendo cada historia. Los controles de accesibilidad automática cubren muestras. Para contrastar la composición de las 108 vistas contra sus PNG, ejecuta `npm run review` después de `npm run verify` y abre `out/comparacion/index.html`. No subas capturas reales a la biblioteca pública del sitio.

Los casos anteriores se ejecutan en Chromium. La versión móvil usa su motor con el área de visualización indicada. Sigue pendiente verificar Safari, Firefox, dispositivos físicos y el proveedor remoto.
