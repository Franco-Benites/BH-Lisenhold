# Identity Access T020–T030 execution
Objective: complete the authorized 002 Identity Access tasks T020–T030 in sequence, focusing on the test contracts before implementation tasks T031 onward.
Branch: `codex/shared-water`; delivery: `ask-on-risk`; runner: Vitest, Playwright, Go tests and PostgreSQL 17 integration tests as applicable.

## Specs

### S1 — Authorized task range

User request, verbatim: “Debes hacer desde T20 T21 T22 T23 así sucesivamente hasta T30, edita tu objetivo”.

Scope: finish Spec Kit tasks T020 through T030 in ascending order for `specs/002-identity-access`. Add or refine only the task-specific test and validation documentation needed for those tasks. Do not proceed into T031 or later implementation tasks as part of this objective. Mark a task complete only after its task-level artifact and checks have been observed. Report compile-time RED honestly when the system under test is scheduled for a later task.

Acceptance: T020–T030 each have an accurate status in `specs/002-identity-access/tasks.md`; test results and pending implementation dependencies are documented in `quickstart.md`; no report claims that the actual login, session, permissions, or recovery flows work before their implementation tasks run.

### S2 — Spec Kit workflow

User instruction, verbatim: “Utilizá $speckit-implement.”

Use the installed project Spec Kit implementation skill and the approved feature specification, plan, contracts, and task list. Follow test-first sequencing where a runnable deterministic test exists.

### S3 — Preserve the working tree and language

User instructions, verbatim: “Mantené el código y la documentación técnica en inglés, y nuestra conversación en español.” and “No hagas commits ni publiques cambios.”

Keep technical artifacts in English; do not commit or publish. Preserve pre-existing local changes and do not alter the persistent feature selector or the 003 feature documents. For 002 commands, use the temporary selector only:

```powershell
$env:SPECIFY_FEATURE_DIRECTORY='specs/002-identity-access'
$env:SPECIFY_FEATURE_NO_PERSIST='1'
```

### S4 — Gentle AI and task sequence

User authorization, verbatim: “Quiero que tomes como objetivo llegar al T30 y en todas será granted según gentle AI”. The user then clarified the ordered scope: “Debes hacer desde T20 T21 T22 T23 así sucesivamente hasta T30, edita tu objetivo”.

Complete tasks serially in ascending order and use the Gentle AI review mechanism for applicable candidates. The user has authorized the `granted` response for candidate consent. Do not ask for per-task approval to continue within this authorized range; report results and the remaining work when T030 closes.

### S5 — Explain authentication status accurately

The user asked whether frontend work had started and whether backend authentication, sessions, and permissions were complete. They then stated: “al parecer no tenemos ni siquiera lo básico que es la autenticación. O sea todo el auth, sesiones, permisos, etcétera”.

Treat this as a request for accurate status. Distinguish tests and contracts from implemented authentication behavior. The current task range prepares tests; backend session, factor, persistence, and HTTP implementation tasks after T030 remain outside this range.

## Tasks

- T020 — S1, inline, complete; Vitest and typecheck evidence recorded in the 002 quickstart.
- T021 — S1, inline, complete; Playwright shell checks and acknowledged Gentle AI review recorded in the 002 quickstart.
- T022 — S1/S2, inline, complete; HTTP contract test artifact authored; runtime remains RED until T047.
- T023 — S1/S2, inline, complete; principal and unit-view tests authored; runtime remains RED until T045/T049/T050.
- T024 — S1/S2, inline, complete; factor and RFC 6238 test artifacts authored; runtime remains RED until T031/T034/T041.
- T025 — S1/S2, inline, complete; credential and work-pool tests authored; runtime remains RED until T033.
- T026 — S1/S2, inline, complete; Turnstile adapter tests authored; runtime remains RED until T035/T036/T042.
- T027 — S1/S2, inline, complete; session lifecycle tests authored; focused run is RED because `NewSessionService` and `NewMemorySessionRepository` are planned for T032.
- T028 — S1/S2, inline, complete; auth database concurrency probes passed against PostgreSQL 17.10; service-level repository behavior remains pending T036/T037.
- T029 — S1/S2, inline, complete; four of nine browser contract tests passed, five remain expected RED pending T051–T053; TypeScript passed.
- T030 — S1/S2, inline, complete; owner recovery browser test artifact authored with disposable in-memory secrets and recording disabled; TypeScript passed and all three focused E2E cases remain expected RED because the authentication form is not implemented until T051–T053.

## Log

### L1 — Original user request

“Continuemos con el desarrollo de BH-Lisenhold utilizando SDD (Spec-Driven Development).

Antes de comenzar, revisá AGENTS.md, la constitución del proyecto y las especificaciones existentes. Utilizá las skills oficiales de Spec Kit instaladas.

## Estado actual

- 001 Shared Water parcialmente implementado.
- 002 Identity Access con T001–T018 completadas.
- T013 con cobertura del dominio del 100 %.
- T014–T018 implementadas y verificadas con PostgreSQL 17.10 real.
- Las cuatro migraciones de Identity Access funcionan correctamente juntas.
- T018 aprobada por Gentle AI. Su última advertencia R3-001 fue resuelta mediante una prueba de vencimiento y reutilización de reservas.
- 168/168 ejecuciones focalizadas aprobadas.
- Cobertura del adaptador PostgreSQL del 90,7 %.
- go vet aprobado.
- Las suites completas únicamente mantienen los fallos esperados por el adaptador HTTP pendiente de T019.
- 003 Property Management completamente especificado, pendiente de implementación.
- Existen cambios locales sin commits que debés preservar.

## Selector temporal obligatorio para 002

$env:SPECIFY_FEATURE_DIRECTORY='specs/002-identity-access'
$env:SPECIFY_FEATURE_NO_PERSIST='1'

El selector permanente apunta a 003. No lo modifiques ni sobrescribas sus documentos.

## Reglas de trabajo

- Respetá la constitución y todas las decisiones aprobadas.
- Aplicá TDD (RED → GREEN → REFACTOR).
- Utilizá $speckit-implement.
- Mantené el código y la documentación técnica en inglés, y nuestra conversación en español.
- Resolvé autónomamente las cuestiones técnicas básicas.
- Explicame las decisiones importantes con ejemplos prácticos de mi negocio.
- Haceme las preguntas de una en una.
- Respetá el mecanismo de revisión de Gentle AI.
- No hagas commits ni publiques cambios.
- Trabajá una tarea a la vez y esperá mi aprobación antes de avanzar a la siguiente.

## Siguiente tarea

Avanzá con T019 de la fase 2 de 002 Identity Access.

Implementá el adaptador HTTP compartido conforme a las especificaciones y contratos aprobados.

Verificá las pruebas focalizadas, las suites completas, la cobertura y las regresiones con PostgreSQL 17 real.

Mostrame los resultados y esperá mi aprobación antes de avanzar a T020.”

### L2 — User-authorized continuation

“Quiero que tomes como objetivo llegar al T30 y en todas será granted según gentle AI”

### L3 — Sequential scope clarification

“Debes hacer desde T20 T21 T22 T23 así sucesivamente hasta T30, edita tu objetivo”

### L4 — T020–T027 observed progress

The 002 tasks file already records T020 and T021 complete. T020 passed 31 focused and 42 full Vitest tests plus TypeScript. T021 passed four shell Playwright tests and its Gentle AI candidate was acknowledged. T022–T026 test artifacts are recorded complete, with compile-time RED because their production constructors and handlers are scheduled for T031–T050. T027's focused command produced the expected compile-time RED: undefined `NewSessionService` and `NewMemorySessionRepository`; no session assertion ran. The exact command and limits are recorded in `specs/002-identity-access/quickstart.md`.

Engram did not accept the detected repository project (`bh-lisenhold`); it returned `unknown_project` and did not list this project among available projects. The local task document is the source of progress and the Engram mirror remains pending until the project is available there.

### L5 — T028 PostgreSQL evidence

The focused `^TestAuth` integration run passed on a disposable local PostgreSQL 17.10 container, including three atomic state subtests, source-window admission at 59 concurrent submissions, cross-connection failure samples, one deduplicated throttling event, and one recovery set after replaying a lost replacement response. The Go race detector was unavailable because CGO and a C compiler are not configured. These probes use SQL directly; application-level evidence remains scheduled for T036/T037. No commit was created.

Next: proceed sequentially with T030, then run the complete applicable suite and report every expected RED caused by unimplemented tasks after T030.

### L6 — T029 browser evidence

The production frontend bundle typechecked. The focused `access.spec.ts` run executed nine tests: four passed (anonymous listing/private denial, both day-399/day-401 client modes, and exact owner expiry with peer access); five were expected RED because sign-in forms, retry presentation and suspended-tab revalidation are not implemented until T051–T053. The API and Turnstile are simulated, and the fixture blocks service workers. `Risk: none` — this change adds one test file and does not change application behavior or existing shared helpers.

### L7 — T030 browser recovery evidence

Added the owner recovery browser contract tests with disposable in-memory TOTP seeds and recovery codes; Playwright trace, screenshot and video recording are disabled. `npm run typecheck` passed. The focused Playwright command ran three cases; all three stopped at the absent authentication form, so no recovery assertion ran against an implementation. This is expected until the frontend authentication tasks T051–T053. T030 is complete as a test-authoring task, not as delivered recovery behavior.

### L8 — T020–T030 verification closeout

The complete frontend unit suite passed 42/42; typecheck passed. Full E2E ran 23 tests: 15 passed, seven stopped at missing authentication forms and one at missing suspended-tab revalidation. `go test ./...` and `go vet ./...` are blocked by undefined constructors planned for T031 onward. The full PostgreSQL adapter integration suite passed against the disposable local PostgreSQL 17.10 server at 90.7% coverage. Available package coverage is recorded in the 002 quickstart. No application auth, session, or recovery behavior is claimed from the test-only T020–T030 scope.

### L9 — Gentle AI candidate assessment

The initial `review.status` call included lens options while its next transition required intended-untracked selection. Re-running selectorless status without lens options returned that collection step, confirming the response was expected; no provider defect was reported. The full selected candidate then exceeded the native lens context budget before authority creation. T021's separate candidate had already been acknowledged. Reduced assessments returned `medium` / `under_budget` for T020 shared UI and transport (7 paths, 568 lines), T022–T027 backend auth contracts (7 paths, 1,668 lines), T028 PostgreSQL concurrency probes (1 path, 337 lines), and T029–T030 browser access/recovery tests (3 paths, 1,026 lines). Native policy did not require lens runs for those candidates. No new review authority or receipt was created, and no commit or GitHub issue was made.

Next: no work remains within T020–T030; T031 is outside this authorization. The Engram mirror remains pending because the detected project is unavailable there.
