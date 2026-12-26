# Contribuir a BH-Lisenhold



## Flujo de trabajo

* Crea una rama desde main actualizada para cada cambio y mantén el PR enfocado.
* Integra en main mediante PR y resuelve las conversaciones. No hagas push directo, forcé push ni borres main.
* Vincula el issue o especificación y actualiza pruebas y documentación.

## Commits

Usa `tipo(ámbito): descripción` (ámbito opcional). Tipos: feat, fix, docs, test, refactor, chore, ci. Ejemplo: `fix(backend): validar acceso`.



## PR y QA

Completa la plantilla con resumen, pruebas, riesgos y QA; indica omisiones. Solicita revisión y atiende comentarios. El ruleset actual no exige aprobaciones ni checks de CI.



## Comprobaciones

En backend: `go test ./...`. En frontend: `npm ci`, `npm run typecheck` y `npm run test:unit`. Evalúa `npm run test:e2e` para cambios de interfaz.
