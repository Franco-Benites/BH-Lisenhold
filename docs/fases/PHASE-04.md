# P4 · Cobros y comprobantes

Conectar resumen del inquilino, medios, envío, revisión, corrección, abonos, constancia y recordatorios.

**Dependencias** — P1–P3, contrato monetario y servicio de archivos.

**Reutilización posterior** — Evidencia, saldo, avisos y línea de revisión.

**Criterio de salida** — Enviar, observar, corregir y confirmar una vez. Probar adjunto rechazado, fallo incierto, pago parcial y coincidencia.

| Alcance | Piezas que se introducen |
| --- | --- |
| Negocio compartido | B07 ProofSummary |
| Área | R09 TenantBillLines |
| Funcionalidad | F033 BrowseCollections, F034 SendReminder, F035 ReviewPayment, F036 ViewReceipt, F037 RegisterPayment, F038 AdjustPayment, F083 PaymentInstructions, F084 SubmitProof, F085 PaymentConfirmation |
| Local | L04 PaymentMismatch |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A07 Cobros y comprobantes | A701–728 | B05, B06, R01, R02, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U19, U21, U22, U23, U24, U25, U26, U27, U29, U32, U33, U34, U44, U45, U47, U48 |
| I02 Inicio y avisos | I201–205 | B01, B02, B06, B12, F004, F008, F081, R07, R08, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U23, U32, U44, U45 |
| I04 Pagos y comprobantes | I401–418 | B05, B06, F081, R07, R08, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U22, U23, U25, U26, U27, U32, U34, U44, U45, U48 |

**Recorridos que podrán verificarse al terminar esta fase** (38) — A02.12, A02.13, A07.01, A07.02, A07.03, A07.04, A07.05, A07.06, A07.07, A07.09, A07.10, A07.11, A07.12, A13.12, I01.01, I01.02, I01.06, I02.01, I02.02, I02.04, I02.07, I02.08, I02.09, I03.01, I03.02, I03.05, I04.01, I04.02, I04.03, I04.04, I04.05, I04.06, I04.07, I04.08, I04.09, I06.07, I09.03, I09.05.

## Trabajo sobre el repositorio

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P4.json](P4.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

### Cierre del alcance frontend · 29 de diciembre de 2026

P4 queda cerrada para el alcance de demostración frontend delimitado por el propietario. La confirmación de un mismo comprobante entre roles, la autorización de documentos y la constancia descargable son dependencias del servicio. La entrada sintética de I06.07 desde mensajes se probó después con P6 hasta la revisión del comprobante, en móvil y escritorio; no se transmitió ningún archivo ni se verificaron permisos reales. Las filas I04.09 e I06.07 permanecen parciales por esas dependencias.

Se compararon los 51 pares móviles y de escritorio con sus referencias y se consultaron los mapas A07, I02 e I04. Las composiciones incluyen avisos de ejemplo y acciones adaptadas para dejar claros los efectos inexistentes; las capturas posteriores al ajuste están en `%TEMP%/bh-p4-states`. La comparación se realizó en Chromium a 426 × 900 y 1400 × 900, no implica identidad pixel a pixel ni validación en dispositivos físicos.

`scripts/review-p4.cjs` abrió las 51 vistas en ambos anchos, con movimiento reducido y texto al 200 %, y recorrió 553 paradas de foco visibles en el área o diálogo activo: comprobó desbordamiento horizontal, posición y obstrucción del centro del foco y confinamiento del foco en diálogos, sin incidencias en esa ejecución. También ejecutó axe sin filtrar reglas en esas 102 páginas o diálogos; no detectó infracciones tras los ajustes. El resultado detallado se guarda en `%TEMP%/bh-p4-states/full-axe.json`. La apertura técnica de algunas vistas sirve para su revisión, no demuestra navegación de producto; los recorridos se registran por separado más abajo. La revisión detectó que acciones flotantes tapaban controles móviles y se pasaron al flujo con márgenes de desplazamiento; la prueba `enlarged payment controls remain visible above mobile navigation` cubre el caso. I406 ofrece Cámara, Fotos y Archivos con selectores del navegador; se comprobó la configuración del selector con archivos sintéticos, no la cámara de un teléfono.

Se añadieron historias de los pasos y estados de F084 para inspeccionarlos. La verificación automatizada de contraste y nombres mediante axe, teclado y capturas no sustituye una revisión con lector de pantalla, pruebas físicas, otros navegadores ni una auditoría completa de accesibilidad. Las constancias reales, permisos, conciliación, mensajería, persistencia e integración entre roles siguen fuera de esta entrega.

En la compilación final pasaron `npm run refs:check`, `npm run format:check` y `npm run verify`; esta última incluyó 17 pruebas de contratos y 74 pruebas de navegador, 28 específicas de P4. Una primera ejecución de la prueba nueva de foco falló mientras el navegador aún se desplazaba; se cambió la aserción para esperar la posición efectiva y pasó junto con la suite final.

Las 51 historias se abrieron en los dos temas y anchos y se ejecutaron 204 auditorías axe de WCAG 2 A/AA y 2.1 A/AA sin infracciones detectadas. La primera auditoría sin filtrar también señaló ausencia de `main`, `h1` y regiones en historias aisladas de componentes; esas reglas de documento se revisaron en páginas completas. El primer barrido de las 102 combinaciones de página y ancho señaló 44 saltos de jerarquía y 14 regiones sin nombre único; se ajustaron los títulos de P4 y se nombraron los paneles laterales. En I201 se detectó además un contraste transitorio de 4.44:1 durante el desvanecimiento de entrada: la entrada de P4 mantiene el desplazamiento sin desvanecer el contenido. Las pruebas adicionales de A701 e I201 pasaron con movimiento normal a ambos anchos; en I201 se comprobó además el contraste tras terminar la transición y al pasar el puntero sobre el botón.

Las capturas excluyen el aviso temporal de navegación para permitir revisar la pantalla subyacente. El barrido de Tab revisa el centro de los elementos y el foco del área activa, no constituye una comprobación manual exhaustiva de lectores de pantalla, de cada estado interactivo ni de todos los tamaños posibles.

Para reproducir la revisión de vistas, ejecutar `npm run build`, iniciar `npm run start -- -H 127.0.0.1 -p 3401` y luego `node scripts/review-p4.cjs`. Para las historias, ejecutar `npm run build-storybook`, iniciar `python -m http.server 3402 --bind 127.0.0.1 --directory storybook-static` y ejecutar `node scripts/review-p4-stories.cjs`. Ambos comandos escriben o leen únicamente recursos locales.

El despacho indica `gpt-6.1-terra` con esfuerzo `xhigh`; la consulta local no expone Fast, por lo que ese ajuste no pudo verificarse de manera independiente.

Siguiente paso del cierre original: devolver el control al coordinador; en ese momento P5 no se había iniciado. Tras la prueba sintética desde P6, al integrar el backend deben verificarse la constancia y los permisos, la continuidad real entre roles y el envío efectivo de I06.07.

### Historial de implementación · 29 de diciembre de 2026

#### Continuación de P4

Se añadieron demostraciones para A701–A728, I201–I205 e I401–I418: revisión y observación de comprobantes, reintento de envío, registro parcial o completo mediante escenarios fijos, recordatorios, constancias, inicio y avisos. El acceso habitual y la activación conducen al inicio; las entradas desde avisos, paneles, alquiler y ajustes apuntan a sus ejemplos correspondientes. Los datos son sintéticos: no se transmite ni almacena un archivo, no se mueve dinero, no se envían mensajes, no se modifica un saldo y los estados de distintas personas o roles no están sincronizados. Las descargas reales permanecen deshabilitadas.

Se consultaron los pares móviles y de escritorio de A701–A728, I201–I205 e I401–I418 y los mapas A07 e I04; consultarlos no equivale a comparar todas las implementaciones. `npm run check` pasó con 17 pruebas; `npm run build` pasó y `tests/e2e/p4-proof.spec.ts` pasó en Chromium a 426 y 1400 px (seis pruebas que incluyen archivo inválido y reemplazo, fallo y reintento, observación, confirmación, recordatorio, abono parcial e inicio/avisos). `tests/e2e/p1.spec.ts` pasó diez pruebas tras actualizar el destino inicial, incluidas dos pestañas y dos estancias. Estas ejecuciones preceden a los últimos enlaces de navegación y deben repetirse sobre la compilación final.

En ese corte aún no se había completado la revisión frontend; la continuidad real entre roles, la autorización de servidor, el servicio de archivos y la constancia descargable son dependencias posteriores.

La secuencia de demostración se recorrió en Chromium a 426 y 1400 px con dos contextos independientes: selección de archivo, observación, corrección y confirmación ilustrativas. Los estados se eligieron manualmente en cada rol y no comparten cambios; no se envió el archivo. También se comprobó que un borrador de monto desaparece al terminar la estancia desde otra pestaña, y se auditó el diálogo de envío con axe, Escape, retorno de foco, movimiento reducido y texto al 200 %. El cambio de tamaño mantiene el borrador del formulario.

Se contrastaron inicialmente A701 e I201 en ambos tamaños y se ajustaron sus composiciones. También se contrastaron A707 e I409 en ambos tamaños; a partir de esa comparación se añadieron el contexto de selección en escritorio y una línea de seguimiento ilustrativa, y se repitieron sus capturas. Los avisos de demostración y las acciones adicionales son diferencias deliberadas respecto de las referencias. Las opciones de filtro actúan exclusivamente sobre datos sintéticos y el periodo de la cabecera no los cambia.

Posteriormente se generaron y contrastaron capturas iniciales de las 51 vistas en Chromium a 426 y 1400 px; las vistas de página se abrieron también mediante navegación técnica para la captura, por lo que esto no prueba sus recorridos. Los montajes temporales están en `%TEMP%/bh-p4-states`. Tras el contraste se completaron campos ilustrativos de registro, desglose de deuda, lista de vencidos y selección de archivo en español. Se repitieron las capturas de A714 y de I411 con un archivo seleccionado. En A714 las acciones permanecen en el flujo para no ocultar controles al aumentar el texto, y la fecha incluye un resumen legible en español. La fidelidad visual restante, dispositivos físicos y lector de pantalla siguen pendientes.

En un corte anterior, `npm run refs:check`, `npm run format:check` y `npm run verify` pasaron; esta última incluyó 17 pruebas de contratos y 71 pruebas de navegador, con 25 específicas de P4. Se abrieron 43 historias de P4 en ambos temas y se ejecutaron 172 auditorías axe: cada historia en claro y oscuro, a 426 y 1400 px, sin infracciones automáticas detectadas. Una auditoría se reintentó por una ejecución simultánea del complemento de Storybook. En Chromium se recorrieron además A02.13, I02.08, I03.01, I03.02, I03.05 e I09.05 a 426 y 1400 px mediante pruebas dirigidas; I03.01 pasa por I907 y las descargas reales están deshabilitadas. Una primera prueba dirigida usó un selector de nombre incorrecto y falló; se corrigió el selector y se repitió con éxito.

El despacho indicó `gpt-6.1-terra` con esfuerzo `xhigh`. La consulta local de la sesión no expone el ajuste Fast, por lo que no se pudo verificar independientemente.

Ese siguiente paso de revisión frontend se completó en el bloque de cierre anterior; las dependencias de integración permanecen abiertas.

Se incorporó `/mi/pagos` con saldo sintético, acceso desde alquiler y navegación del inquilino, medios de ejemplo y un único diálogo de comprobante con monto, método, selección de archivo, rechazo de formato y revisión. La demostración no envía ni conserva archivos, no registra pagos y no proporciona datos bancarios; el estado de revisión es solo ilustrativo. Los importes fijos se representan en céntimos. El formulario es temporal y se descarta al cerrar o cambiar de estancia.

`npm run refs:check`, `npm run check` (17 pruebas), `npm run format:check`, `npm run build` y `npm run build-storybook` pasaron. La prueba `tests/e2e/p4-proof.spec.ts` pasó en Chromium a 426 y 1400 px, cubriendo la selección de medios, regreso, Escape y recuperación del foco, error de monto, archivo inválido y reemplazo; una iteración intermedia detectó claves duplicadas al volver, corregidas antes de repetirla. Se comparó inicialmente I401 en ambos tamaños y el formulario I404 en escritorio con sus PNG: faltan el panel de cobros de escritorio, precisión visual y estados. La última revisión precede al ajuste de estilo de campos. Se consultaron los pares I401, I402, I403, I404, I406, I407, I408 e I409 y el mapa I04; no se afirma comparación visual de todos esos estados.

En ese primer corte quedaban pendientes la mayor parte de las vistas y recorridos. El bloque de cierre registra la revisión posterior.

## Control por vista

Cada fila registra la comparación de referencia y la revisión automatizada de teclado descritas arriba para ambos anchos. Los efectos reales y las pruebas físicas siguen pendientes; el detalle de cada recorrido está en la tabla siguiente.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A701](../../REFERENCIAS.html#A701) | Cobros · Cobros | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A702](../../REFERENCIAS.html#A702) | Cobros · Vencidos | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A703](../../REFERENCIAS.html#A703) | Cobro vencido · Deuda | F033 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A704](../../REFERENCIAS.html#A704) | Enviar recordatorio · Recordatorio | F034 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A705](../../REFERENCIAS.html#A705) | Recordatorios · Enviados | F034 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A706](../../REFERENCIAS.html#A706) | Por revisar · Revisar | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A707](../../REFERENCIAS.html#A707) | Revisar comprobante · Comprobante | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A708](../../REFERENCIAS.html#A708) | Pago de Lucía · Ver archivo | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A709](../../REFERENCIAS.html#A709) | Confirmar pago · Confirmar | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A710](../../REFERENCIAS.html#A710) | Pago registrado · Pagado | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A711](../../REFERENCIAS.html#A711) | Constancia · Constancia | F036 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A712](../../REFERENCIAS.html#A712) | Pedir corrección · Observar | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A713](../../REFERENCIAS.html#A713) | Por corregir · Observado | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A714](../../REFERENCIAS.html#A714) | Registrar pago · Registrar | F037 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A715](../../REFERENCIAS.html#A715) | Pago parcial · Parcial | F037 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A716](../../REFERENCIAS.html#A716) | Abono registrado · Saldo | F037 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A717](../../REFERENCIAS.html#A717) | Cobros · Historial | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A718](../../REFERENCIAS.html#A718) | Filtrar cobros · Filtrar | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A719](../../REFERENCIAS.html#A719) | Posible pago repetido · Duplicado | F037 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A720](../../REFERENCIAS.html#A720) | Recordar a Elena · Recordar uno | F034 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A721](../../REFERENCIAS.html#A721) | Recordatorio enviado · Recordado | F034 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A722](../../REFERENCIAS.html#A722) | Buscar cobro · Buscar | F033 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A723](../../REFERENCIAS.html#A723) | Revisar comprobante · Abono Andres | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A724](../../REFERENCIAS.html#A724) | Pago de Andrés · Confirmar Andres | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A725](../../REFERENCIAS.html#A725) | Pedir corrección · Observar Andres | F035 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A726](../../REFERENCIAS.html#A726) | Registrar pago · Completo | F037 | `/admin/cobros` | Referencia M/E; Tab 200 % M/E |
| [A727](../../REFERENCIAS.html#A727) | Pago registrado · Elena | F033 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [A728](../../REFERENCIAS.html#A728) | Corregir un cobro · Ajustar | F038 | `/admin/cobros/:id` | Referencia M/E; Tab 200 % M/E |
| [I201](../../REFERENCIAS.html#I201) | Hola, Lucía · Inicio | F081 | `/mi/inicio` | Referencia M/E; Tab 200 % M/E |
| [I202](../../REFERENCIAS.html#I202) | Notificaciones · Avisos | F008 | `/mi/avisos` | Referencia M/E; Tab 200 % M/E |
| [I203](../../REFERENCIAS.html#I203) | Notificaciones · Avisos leidos | F008 | `/mi/avisos` | Referencia M/E; Tab 200 % M/E |
| [I204](../../REFERENCIAS.html#I204) | Historial de mi estancia · Historial | F081 | `/mi/inicio` | Referencia M/E; Tab 200 % M/E |
| [I205](../../REFERENCIAS.html#I205) | Sin conexión · Sin conexion | F004 | `/mi/acceso` | Referencia M/E; Tab 200 % M/E |
| [I401](../../REFERENCIAS.html#I401) | Pagos · Pagos | F081 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I402](../../REFERENCIAS.html#I402) | Cómo pagar · Como pagar | F083 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I403](../../REFERENCIAS.html#I403) | Cómo pagar · Billeteras | F083 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I404](../../REFERENCIAS.html#I404) | Enviar comprobante · Ingresar pago | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I405](../../REFERENCIAS.html#I405) | Método de pago · Elegir metodo | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I406](../../REFERENCIAS.html#I406) | Añadir comprobante · Adjuntar | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I407](../../REFERENCIAS.html#I407) | Revisa el archivo · Archivo invalido | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I408](../../REFERENCIAS.html#I408) | Enviar comprobante · Revisar envio | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I409](../../REFERENCIAS.html#I409) | Estado del pago · En revision | F084 | `/mi/pagos/:id` | Referencia M/E; Tab 200 % M/E |
| [I410](../../REFERENCIAS.html#I410) | Estado del pago · Observado | F084 | `/mi/pagos/:id` | Referencia M/E; Tab 200 % M/E |
| [I411](../../REFERENCIAS.html#I411) | Corregir comprobante · Corregir | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |
| [I412](../../REFERENCIAS.html#I412) | Pago confirmado · Confirmado | F085 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I413](../../REFERENCIAS.html#I413) | Constancia de pago · Constancia | F036 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I414](../../REFERENCIAS.html#I414) | Pagos · Historial | F081 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I415](../../REFERENCIAS.html#I415) | Pagos · Sin deuda | F081 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I416](../../REFERENCIAS.html#I416) | Comprobante enviado · Comprobante | F084 | `/mi/pagos/:id` | Referencia M/E; Tab 200 % M/E |
| [I417](../../REFERENCIAS.html#I417) | Pago vencido · Vencido | F081 | `/mi/pagos` | Referencia M/E; Tab 200 % M/E |
| [I418](../../REFERENCIAS.html#I418) | No se pudo enviar · Envio fallido | F084 | `/mi/pagos/:id/comprobante` | Referencia M/E; Tab 200 % M/E |

## Referencias locales

[Índice de P4](P4.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A07](../referencias/A07/A-07-00.png) · [Mapa de I02](../referencias/I02/I-02-00.png) · [Mapa de I04](../referencias/I04/I-04-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A02.12 | Abrir una alerta | A206 Avisos → A707 Comprobante → A709 Confirmar → A710 Pagado | Simulado | Simulado | Chromium; datos sintéticos |
| A02.13 | Cambiar periodo | A201 Mes → A208 Elegir periodo → A209 Cobros → A701 Detalle | Simulado | Simulado | Chromium; datos sintéticos |
| A07.01 | Revisar un archivo | A701 Cobros → A706 Por revisar → A707 Lucía → A708 Ver PDF | Simulado | Simulado | Chromium; datos sintéticos |
| A07.02 | Confirmar pago | A707 Comprobante → A709 Verificar → A710 Confirmado → A711 Constancia | Simulado | Simulado | Chromium; datos sintéticos |
| A07.03 | Corregir un cobro | A717 Pagados → A711 Constancia → A728 Corregir → A711 Actualizada | Simulado | Simulado | Chromium; datos sintéticos |
| A07.04 | Archivo ilegible | A707 Comprobante → A712 Pedir corrección → A713 En espera → A706 Volver a revisar | Simulado | Simulado | Chromium; datos sintéticos |
| A07.05 | Validar Yape | A706 Por revisar → A723 Andrés → A724 Verificar → A717 Pagados | Simulado | Simulado | Chromium; datos sintéticos |
| A07.06 | Observar Yape | A723 Andrés → A725 Pedir corrección → A706 Por revisar | Simulado | Simulado | Chromium; datos sintéticos |
| A07.07 | Deuda individual | A701 Cobros → A702 Vencidos → A703 Elena → A720 Recordar → A721 Aviso enviado | Simulado | Simulado | Chromium; datos sintéticos |
| A07.09 | Abono parcial | A703 Deuda → A714 Recibido → A715 Revisar saldo → A716 S/ 500 pendientes | Simulado | Simulado | Chromium; datos sintéticos |
| A07.10 | Pago completo | A701 Cobros → A714 Registrar → A726 Pago íntegro → A727 Saldo al día | Simulado | Simulado | Chromium; datos sintéticos |
| A07.11 | Posible duplicado | A714 Registrar → A719 Detener → A710 Pago existente | Simulado | Simulado | Chromium; datos sintéticos |
| A07.12 | Buscar por persona | A701 Cobros → A722 Buscar → A707 Comprobante | Simulado | Simulado | Chromium; datos sintéticos |
| A13.12 | Ayuda sobre cobros | A1310 Ayuda → A728 Corregir cobro | Simulado | Simulado | Chromium; datos sintéticos |
| I01.01 | Primera vez | I101 Ingresar → I102 Crear clave → I201 Inicio | Simulado | Simulado | Chromium; datos sintéticos |
| I01.02 | Acceso habitual | I101 Ingresar → I201 Inicio | Simulado | Simulado | Chromium; datos sintéticos |
| I01.06 | Sin conexión | I205 Reintentar → I101 Ingresar → I201 Inicio | Simulado | Simulado | Chromium; datos sintéticos |
| I02.01 | Activar los avisos | I201 Inicio → I202 Campana → I804 Configurar → I808 Guardar | Simulado | Simulado | Chromium; datos sintéticos |
| I02.02 | Leer todo | I202 Avisos → I203 Sin leer → I202 Ver todas | Simulado | Simulado | Chromium; datos sintéticos |
| I02.04 | Desglose del mes | I201 Alquiler → I305 Renta de julio → I401 Total de julio | Simulado | Simulado | Chromium; datos sintéticos |
| I02.07 | Ver movimientos | I201 Historial → I204 Mi estancia → I414 Pagos anteriores | Simulado | Simulado | Chromium; datos sintéticos |
| I02.08 | Enviar un pago | I201 Inicio → I404 Comprobante → I406 Adjuntar → I408 Revisar → I409 En revisión | Simulado | Simulado | Chromium; datos sintéticos |
| I02.09 | Conexión perdida | I205 Reintentar → I201 Inicio | Simulado | Simulado | Chromium; datos sintéticos |
| I03.01 | Consultar la estancia | I801 Perfil → I301 Mi alquiler → I401 Ver pagos | Simulado | Simulado | Chromium; pasa por I907 antes de I301 |
| I03.02 | Abrir el contrato | I201 Contrato → I302 Vista previa → I303 Descargar | Simulado | Simulado | Chromium; datos sintéticos; descarga real deshabilitada |
| I03.05 | Revisar la renta | I201 Alquiler → I305 Renta mensual → I302 Contrato | Simulado | Simulado | Chromium; datos sintéticos |
| I04.01 | Elegir cómo pagar | I401 Por pagar → I402 Transferencia → I403 Yape o Plin | Simulado | Simulado | Chromium; datos sintéticos |
| I04.02 | Registrar el pago | I401 Por pagar → I404 Monto → I405 Método → I406 Adjuntar → I408 Revisar | Simulado | Simulado | Chromium; datos sintéticos |
| I04.03 | Corregir el formato | I406 Elegir archivo → I407 No admitido → I406 Reemplazar → I408 Revisar | Simulado | Simulado | Chromium; datos sintéticos |
| I04.04 | Esperar la respuesta | I408 Enviar → I409 En revisión → I412 Confirmado → I413 Constancia | Simulado | Simulado | Chromium; datos sintéticos; estados independientes |
| I04.05 | Si Diego lo observa | I409 En revisión → I410 Ver motivo → I411 Corregir → I409 En revisión | Simulado | Simulado | Chromium; datos sintéticos |
| I04.06 | Si falla el envío | I408 Enviar → I418 Reintentar → I409 En revisión | Simulado | Simulado | Chromium; datos sintéticos |
| I04.07 | Pago vencido | I417 Vencido → I402 Cómo pagar → I404 Comprobante | Simulado | Simulado | Chromium; datos sintéticos |
| I04.08 | Ver lo pagado | I415 Sin deuda → I414 Historial → I412 Detalle → I416 Ver archivo | Simulado | Simulado | Chromium; datos sintéticos |
| I04.09 | Descargar constancia | I414 Historial → I412 Confirmado → I413 Descargar | Parcial | Parcial | Constancia ilustrativa; descarga real deshabilitada |
| I06.07 | Adjuntar un pago | I602 Adjuntar → I401 Pagos → I404 Comprobante → I406 Adjuntar → I408 Revisar | Parcial | Parcial | `p6-messages.spec.ts`: entrada desde chat y archivo sintético hasta revisión en ambos formatos; transmisión y permisos reales pendientes |
| I09.03 | Inactividad | I906 Sesión vencida → I101 Ingresar → I201 Inicio | Simulado | Simulado | Chromium; datos sintéticos |
| I09.05 | Guardar constancias | I907 Fin de alquiler → I414 Historial → I412 Pago → I413 Constancia | Simulado | Simulado | Chromium; datos sintéticos |
