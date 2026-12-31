# Auditoría de recorridos P2 y P3

Mapa inicial por ID. Las coincidencias literales identifican estados mencionados en pruebas o notas; no prueban por sí solas el recorrido completo ni efectos de servicio. Las filas actualizadas en PHASE-02 y PHASE-03 distinguen el alcance confirmado de los tramos pendientes.

| ID | Secuencia de referencia | Estados citados por pruebas (archivo:línea) | Notas de fase (líneas) |
| --- | --- | --- | --- |
| A01.01 | A101 Ingresar → A201 Resumen | A101=p1:104,p2:369; A201=p2:411 | A201=75 |
| A01.02 | A101 Ingresar → A102 Verificar código → A201 Resumen | A101=p1:104,p2:369; A102=p1:125; A201=p2:411 | A201=75 |
| A01.03 | A101 Ingresar → A102 Verificar código → A211 Bienvenida → A305 Crear inmueble | A101=p1:104,p2:369; A102=p1:125; A211=p1:36,p2:8; A305=p2:375 | A211=3; A305=3 |
| A01.06 | A107 Volver a entrar → A101 Ingresar → A201 Resumen | A107=p1:223; A101=p1:104,p2:369; A201=p2:411 | A201=75 |
| A01.07 | A305 Crear inmueble → A108 Reintentar → A305 Retomar datos → A306 Continuar | A305=p2:375; A108=p1:138 | A305=3; A306=3 |
| A02.07 | A202 Mi gestión → A1301 Ajustes → A1306 Seguridad | A1301=p1:38; A1306=p1:171 | A202=49 |
| A02.08 | A201 Botón + → A203 Elegir registro → A305 Crear inmueble | A201=p2:411; A305=p2:375 | A201=75; A203=49; A305=3 |
| A02.10 | A204 Búsqueda → A205 Sin resultados → A204 Probar de nuevo | A205=p2:820 | A204=51; A205=51 |
| A02.11 | A201 Campana → A206 Avisos → A207 Marcar leídos | A201=p2:411; A206=p2:112; A207=p2:807 | A201=75; A206=53; A207=53 |
| A02.14 | A201 Resumen → A210 Ocupación → A401 Mapa | A201=p2:411; A210=p2:753; A401=p2:528,p9-reports:105 | A201=75; A210=55; A401=87 |
| A02.15 | A201 Ícono del ojo → A212 Montos ocultos → A201 Mostrar | A201=p2:411; A212=p2:774 | A201=75; A212=43 |
| A02.16 | A211 Bienvenida → A305 Datos → A306 Portada → A307 Inmueble listo | A211=p1:36,p2:8; A305=p2:375; A307=p2:337 | A211=3; A305=3; A306=3; A307=3 |
| A03.01 | A301 Inmuebles → A302 Con vacantes → A402 Espacios libres | A301=p2:148; A302=p2:863; A402=p2:602,p9-reports:216 | A301=59; A302=33; A402=87 |
| A03.02 | A301 Inmuebles → A303 Filtrar → A302 Resultados | A301=p2:148; A302=p2:863 | A301=59; A303=33; A302=33 |
| A03.04 | A203 Registrar → A305 Datos → A306 Portada → A307 Guardar → A405 Crear espacio | A305=p2:375; A307=p2:337; A405=p2:466 | A203=49; A305=3; A306=3; A307=3; A405=3 |
| A03.05 | A304 Ficha → A308 Administrar → A309 Editar → A304 Guardar | A304=p2:200 | A304=61; A308=127; A309=91 |
| A03.06 | A304 Ficha → A308 Administrar → A310 Portada → A304 Guardar | A304=p2:200 | A304=61; A308=127; A310=91 |
| A03.07 | A304 Ficha → A308 Administrar → A412 Historial → A413 Estancia previa | A304=p2:200; A412=p2:137,p3:64; A413=p2:137,p3:149 | A304=61; A308=127; A412=109; A413=109 |
| A03.09 | A308 Administrar → A312 Archivar → A313 Archivados | A313=p2:958 | A308=127; A312=43; A313=91 |
| A03.10 | A303 Ver archivados → A313 Restaurar → A314 Confirmación → A301 Inmuebles | A313=p2:958; A301=p2:148 | A303=33; A313=91; A314=91; A301=59 |
| A04.01 | A301 Inmuebles → A401 Mapa → A402 Libres → A416 Filtrar | A301=p2:148; A401=p2:528,p9-reports:105; A402=p2:602,p9-reports:216; A416=p2:604 | A301=59; A401=87; A402=87; A416=99 |
| A04.02 | A401 Mapa → A419 Ocupados → A403 Dpto. 302 → A420 Editar | A401=p2:528,p9-reports:105; A419=p2:530; A403=p2:137; A420=p2:137 | A401=87; A419=113; A403=113; A420=113 |
| A04.04 | A402 Libres → A404 Dpto. 301 → A411 Editar → A404 Guardar | A402=p2:602,p9-reports:216 | A402=87; A404=81; A411=93 |
| A04.05 | A402 Libres → A417 Habitación 303 → A421 Editar → A417 Guardar | A402=p2:602,p9-reports:216; A417=p2:198; A421=p2:709 | A402=87; A417=81; A421=93 |
| A04.06 | A402 Libres → A418 Minidepa 102 → A422 Editar → A418 Guardar | A402=p2:602,p9-reports:216; A418=p2:573; A422=p2:582 | A402=87; A418=81; A422=93 |
| A04.07 | A203 Registrar → A405 Ubicación → A406 Tipo → A408 Características → A409 Precio y fotos | A405=p2:466; A406=p2:468; A408=p2:488 | A203=49; A405=3; A406=101; A408=79; A409=79 |
| A04.08 | A405 Número → A407 Corregir → A405 Reintentar | A405=p2:466 | A405=3; A407=103 |
| A04.10 | A403 Ocupado → A412 Historial → A413 Estancia anterior | A403=p2:137; A412=p2:137,p3:64; A413=p2:137,p3:149 | A403=113; A412=109; A413=109 |
| A04.11 | A404 Disponible → A414 Bloquear → A415 Liberar → A404 Disponible | A415=p2:899 | A404=81; A414=95; A415=95 |
| A13.01 | A202 Mi gestión → A1301 Ajustes → A1302 Perfil → A1321 Foto → A1302 Guardar | A1301=p1:38; A1302=p1:131; A1321=p1:133 | A202=49 |
| A13.05 | A206 Notificaciones → A1305 Preferencias → A1301 Ajustes | A206=p2:112; A1305=p1:166; A1301=p1:38 | A206=53 |
| A13.09 | A1306 Seguridad → A212 Montos ocultos → A201 Mostrar | A1306=p1:171; A212=p2:774; A201=p2:411 | A212=43; A201=75 |
| A13.17 | A202 Mi gestión → A1313 Cerrar sesión → A101 Ingresar | A1313=p1:220; A101=p1:104,p2:369 | A202=49 |
| A02.02 | A201 Foto de perfil → A202 Mi gestión → A501 Alquileres → A601 Inquilinos | A201=p2:411; A501=p2:561,p3:135; A601=p3:309 | A501=34; A601=42 |
| A02.09 | A201 Lupa → A204 Buscar 302 → A403 Espacio → A502 Alquiler | A201=p2:411; A403=p2:137; A502=p3:201 | A502=98 |
| A03.03 | A301 Inmuebles → A304 Los Olivos → A403 Dpto. 302 → A502 Alquiler | A301=p2:148; A304=p2:200; A403=p2:137; A502=p3:201 | A502=98 |
| A03.08 | A308 Administrar → A311 Archivo bloqueado → A501 Ver alquileres | A501=p2:561,p3:135 | A501=34 |
| A04.03 | A403 Dpto. 302 → A502 Alquiler → A607 Accesos | A403=p2:137; A502=p3:201 | A502=98; A607=114 |
| A04.13 | A404 Dpto. 301 → A503 Elegir espacio → A504 Inquilino | A503=p3:345 | A503=100; A504=124 |
| A05.01 | A501 Alquileres → A502 Vigente → A510 Contrato → A511 Adenda | A501=p2:561,p3:135; A502=p3:201; A510=p2:43 | A501=34; A502=98; A510=98; A511=76 |
| A05.02 | A502 Vigente → A519 Condiciones → A502 Guardar | A502=p3:201 | A502=98; A519=58 |
| A05.03 | A501 Alquileres → A503 Espacio → A504 Inquilino → A505 Condiciones → A506 Contrato | A501=p2:561,p3:135; A503=p3:345 | A501=34; A503=100; A504=124; A505=126; A506=126 |
| A05.04 | A504 Inquilino → A603 Crear ficha → A604 Sin asignar → A503 Espacio → A504 Asignar | A604=p3:343; A503=p3:345 | A504=124; A603=90; A604=42; A503=100 |
| A05.05 | A506 Contrato → A507 Revisar → A508 Reservado → A613 Invitación | Sin cita literal | A506=126; A507=128; A508=100; A613=92 |
| A05.06 | A505 Condiciones → A509 Corregir fecha → A505 Reintentar | Sin cita literal | A505=126; A509=110 |
| A05.07 | A502 Vigente → A513 Nuevas fechas → A514 Renovado | A502=p3:201 | A502=98; A513=62; A514=62 |
| A05.08 | A501 Alquileres → A512 Por vencer → A521 Renovar 101 → A522 Renovado | A501=p2:561,p3:135; A512=p3:306; A521=p3:41; A522=p3:49 | A501=34; A512=78; A521=60; A522=60 |
| A05.09 | A502 Vigente → A515 Entrega → A516 Garantía → A517 Revisar cierre → A518 Acceso revocado | A502=p3:201; A518=p3:271 | A502=98; A515=64; A516=64; A517=66; A518=9 |
| A05.10 | A518 Cierre → A523 Nuevo inquilino → A524 Revisar acceso → A525 Invitación → A618 Nueva cuenta | A518=p3:271; A618=p3:293 | A518=9; A523=68; A524=72; A525=68; A618=70 |
| A05.11 | A501 Alquileres → A520 Cerrados → A412 Historial → A413 Ver estancia | A501=p2:561,p3:135; A412=p2:137,p3:64; A413=p2:137,p3:149 | A501=34; A520=80; A412=116; A413=116 |
| A06.01 | A601 Inquilinos → A602 Ficha → A605 Editar → A602 Guardar | A601=p3:309; A602=p2:35 | A601=42; A602=56; A605=90 |
| A06.02 | A203 Registrar → A603 Datos → A604 Sin asignar → A503 Elegir espacio | A604=p3:343; A503=p3:345 | A603=90; A604=42; A503=100 |
| A06.03 | A602 Ficha → A502 Alquiler → A510 Contrato | A602=p2:35; A502=p3:201; A510=p2:43 | A602=56; A502=98; A510=98 |
| A06.05 | A601 Inquilinos → A606 Accesos → A607 Dpto. 302 | A601=p3:309 | A601=42; A606=108; A607=114 |
| A06.06 | A607 Cuenta → A608 Renovar → A609 Enlace enviado → A613 Pendientes | Sin cita literal | A607=114; A608=120; A609=86; A613=92 |
| A06.07 | A607 Cuenta → A608 Renovar → A610 Clave temporal | Sin cita literal | A607=114; A608=120; A610=120 |
| A06.08 | A607 Cuenta → A611 Suspender → A612 Reactivar → A609 Invitación | Sin cita literal | A607=114; A611=120; A612=86; A609=86 |
| A06.09 | A607 Cuenta → A614 Actividad → A615 Cierre remoto | Sin cita literal | A607=114; A614=86; A615=86 |
| A06.10 | A606 Accesos → A616 Inactivas → A503 Nuevo alquiler | A503=p3:345 | A606=108; A616=92; A503=100 |
| A06.11 | A601 Inquilinos → A617 Anteriores → A412 Historial → A413 Contrato previo | A601=p3:309; A412=p2:137,p3:64; A413=p2:137,p3:149 | A601=42; A617=32; A412=116; A413=116 |
| A06.12 | A518 Revocar acceso → A523 Nueva estancia → A524 Revisar → A525 Renovar → A618 Acceso vigente | A518=p3:271; A618=p3:293 | A518=9; A523=68; A524=72; A525=68; A618=70 |
| A13.11 | A1310 Ayuda → A1311 Renovar clave → A606 Accesos | A1310=p1:201; A1311=p1:206 | A606=108 |
| I03.07 | I907 Fin de alquiler → I302 Contrato → I303 Descargar | I907=p1:323; I302=p1:345,p3:117 | I907=102; I302=50; I303=50 |
| I08.08 | I801 Perfil → I301 Mi alquiler → I302 Ver contrato | I801=p1:45; I301=p3:115; I302=p1:345,p3:117 | I301=82; I302=50 |
| I09.04 | I907 Fin de alquiler → I302 Contrato → I303 Descargar | I907=p1:323; I302=p1:345,p3:117 | I907=102; I302=50; I303=50 |
