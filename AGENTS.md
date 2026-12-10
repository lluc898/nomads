# AGENTS.md — ViajerosHub (Nomads)

Contexto común para todos los agentes que trabajan en este repositorio.

> [CLAUDE.md](CLAUDE.md), [codex.md](codex.md) y [docs/](docs/) siguen siendo la fuente detallada; este archivo solo es el resumen común. En caso de conflicto, el código manda sobre la documentación, y CLAUDE.md sobre codex.md y docs/. Para Git y despliegue, los agentes del equipo siguen además TEAM-PROTOCOL (`/srv/ai-platform/bots/nomads/TEAM-PROTOCOL.md`, fuera del repositorio) y las secciones 6 y 7 de este archivo.

## 1. Resumen del producto y arquitectura

ViajerosHub es una plataforma web y móvil para crear, descubrir y unirse a viajes grupales. Los viajes pueden ser públicos o privados, tienen un chat para participantes aprobados y enlaces de reserva que el backend convierte en enlaces de afiliado. No vende billetes ni gestiona pagos.

| Pieza                 | Paquete                   | Qué es                                                                    |
| --------------------- | ------------------------- | ------------------------------------------------------------------------- |
| `apps/web`            | `@viajeroshub/web`        | Next.js (App Router): web pública y API (Route Handlers y Server Actions) |
| `apps/mobile`         | `@viajeroshub/mobile`     | App Expo / React Native con Expo Router                                   |
| `packages/api-client` | `@viajeroshub/api-client` | Contrato HTTP tipado                                                      |
| `packages/database`   | `@viajeroshub/database`   | Esquema Drizzle, migraciones, seeds y acceso a PostgreSQL                 |
| `packages/shared`     | `@viajeroshub/shared`     | Contratos Zod, tipos, i18n y lógica compartida                            |
| `packages/ui`         | `@viajeroshub/ui`         | Tokens de diseño                                                          |

Relaciones según los `package.json`:

- `web` depende de `database` y `shared`.
- `mobile` depende de `api-client`, `shared` y `ui`; habla con el backend por la API HTTP de la web.
- `api-client` y `database` dependen de `shared`.
- Hoy `api-client` solo lo usa `mobile`; su uso en la web está planificado.

Reglas de arquitectura (detalle en CLAUDE.md):

- La web y la app móvil nunca acceden directamente a PostgreSQL desde el cliente; `packages/database` solo se importa desde código de servidor.
- La autorización se valida siempre en el servidor.
- Los enlaces de afiliado se generan y validan solo en el backend; la URL original y la monetizada se guardan por separado.
- Toda mutación importante valida la entrada con Zod y comprueba permisos; las operaciones sobre varias tablas usan transacciones.
- La lógica de negocio no va en componentes React.
- Cada módulo de producto se implementa en web y móvil en la misma iteración, salvo excepción acordada.
- Autenticación: Auth.js con Google OAuth y sesiones en base de datos; la app móvil usa PKCE y guarda la sesión en SecureStore.
- El chat y los contadores de notificaciones en tiempo real usan SSE y `LISTEN/NOTIFY` de PostgreSQL, no sondeo.

## 2. Tecnologías y estructura de carpetas

- Monorepo: pnpm workspaces y Turborepo.
- Web: Next.js 16.4, React 19, TypeScript, Tailwind CSS v4.
- Móvil: Expo SDK 58, React Native 0.88, Expo Router, NativeWind (Tailwind CSS 3.4), TypeScript.
- Datos y validación: PostgreSQL (17 en `deploy/compose.yml`), Drizzle ORM, Zod.
- Autenticación: Auth.js (`next-auth`).
- Tests: Vitest; Playwright para E2E de la web.
- Calidad: ESLint, Prettier, TypeScript estricto.

CLAUDE.md marca como «planificado» lo que todavía no está en las dependencias del repositorio: shadcn/ui, Redis + BullMQ, Resend o Postmark, Husky y lint-staged.

```text
.
├── apps/
│   ├── e2e/             # tests/ (Playwright)
│   ├── mobile/          # app/, components/, lib/, scripts/
│   └── web/             # app/, components/, lib/, types/
├── packages/
│   ├── api-client/      # src/
│   ├── database/        # data/, drizzle/, src/
│   ├── shared/          # src/
│   └── ui/              # src/
├── deploy/              # compose.yml, .env.example
├── design-plans/        # revisiones y handoffs de UI
├── docs/                # architecture.md, implementaciones-sesion.md
├── scripts/             # deploy.sh
├── CLAUDE.md
├── codex.md
├── design.md            # guía de la UI
├── README.md
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
└── turbo.json
```

## 3. Convenciones de código

- TypeScript estricto; evita `any`. `tsconfig.base.json` activa además `noUncheckedIndexedAccess` y `noFallthroughCasesInSwitch` (la app móvil extiende `expo/tsconfig.base` con `strict`).
- Formato (`.editorconfig`): UTF-8, LF, salto de línea final, indentación de 2 espacios.
- Prettier (`.prettierrc.json`): comillas dobles, `trailingComma: "all"`, plugin de Tailwind.
- Nombres en inglés para el código. Los textos de UI se redactan en español de España (idioma base), con tono cercano y profesional, y se traducen a los 8 idiomas (ver i18n).
- Server Components por defecto en Next.js; `"use client"` solo cuando haga falta.
- Componentes pequeños, funciones puras y módulos testeables; errores explícitos, sin `try/catch` vacíos.
- Comentarios solo para decisiones no evidentes; no dejes TODOs sin explicación.
- No añadas dependencias sin justificarlo.
- Contratos y validaciones Zod en `packages/shared`; no dupliques lógica de negocio.
- La UI sigue [design.md](design.md): mobile-first, contraste WCAG AA, navegación por teclado y foco visible, estados de carga, error, vacío y éxito.
- No rompas la compatibilidad de la API sin migración y versión.
- Documenta las decisiones importantes en `docs/` o en la PR.
- Mensajes de commit claros, en inglés y en imperativo.

### i18n

Web y móvil comparten los catálogos de `packages/shared/src/i18n.ts` en 8 idiomas: `es`, `en`, `ca`, `fr`, `de`, `it`, `pt` y `nl`. Todo texto nuevo de UI se añade en los 8. La elección manual persistida (cookie en web, SecureStore en móvil) prevalece sobre la detección inicial.

## 4. Instalación, ejecución, tests, lint y typecheck

Requisitos: Node `>=22.13.0` y pnpm `10.34.9`. Usa `corepack pnpm …` si `pnpm` no está en el `PATH`. Para probar la app móvil hace falta Expo Go compatible con SDK 58.

Variables de entorno: copia `.env.example` a `.env.local` en la raíz (nombres en `.env.example`: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `REDIS_URL`, `NEXT_PUBLIC_APP_URL`, `EXPO_PUBLIC_API_URL`, `EXPO_PACKAGER_HOST`, `EXPO_TOKEN`, `EXPO_ACCESS_TOKEN`, `AVATAR_STORAGE_DIR`, `IP_HASH_SECRET`).

```bash
pnpm install        # instala dependencias
pnpm dev            # turbo run dev
pnpm dev:web        # solo la web (next dev)
pnpm dev:mobile     # solo la app (expo start)
pnpm test           # Vitest
pnpm lint
pnpm typecheck
pnpm format:check   # Prettier sin escribir
pnpm format         # Prettier escribiendo en todo el repo
pnpm build
```

Si el móvil no alcanza el ordenador por LAN: `pnpm --filter @viajeroshub/mobile start --tunnel`.

| Paquete      | `test` | `lint`                      | `typecheck` | `build`                    |
| ------------ | ------ | --------------------------- | ----------- | -------------------------- |
| `web`        | Sí     | `eslint . --max-warnings=0` | Sí          | `next build`               |
| `mobile`     | Sí     | `expo lint`                 | Sí          | `expo export` (bundle iOS) |
| `shared`     | Sí     | solo `tsc --noEmit`         | Sí          | solo `tsc --noEmit`        |
| `api-client` | No     | solo `tsc --noEmit`         | Sí          | solo `tsc --noEmit`        |
| `database`   | No     | solo `tsc --noEmit`         | Sí          | solo `tsc --noEmit`        |
| `ui`         | No     | solo `tsc --noEmit`         | Sí          | solo `tsc --noEmit`        |

### Tests E2E

Están en `apps/e2e` (`@viajeroshub/e2e`) y usan Playwright contra una web ya desplegada, en Chromium de escritorio (`chromium`) y móvil emulado (`mobile-chrome`, Pixel 7).

```bash
pnpm e2e:install                              # prepara Chromium
E2E_BASE_URL=http://127.0.0.1:3010 pnpm e2e   # contra la web de TEST
```

- `E2E_BASE_URL` es obligatorio; no hay una URL pública por defecto.
- Tras desplegar `web`, `scripts/deploy.sh` ejecuta estos E2E contra `http://127.0.0.1:3010`; con `all`, los ejecuta después de desplegar también móvil. Se pueden omitir con `E2E_AFTER_DEPLOY=0`.
- Si fallan, la web queda desplegada pero el script devuelve error para señalar que los E2E fallaron.
- Prueban lo que haya desplegado en la URL configurada, no el código del worktree: despliega antes la rama (sección 6).
- Son de solo lectura y sin login. Importa `test` de `tests/fixtures.ts`, que fija el idioma a español y hace fallar el test si el navegador intenta una petición distinta de `GET`, `HEAD` u `OPTIONS`.
- Selecciona por rol, etiqueta o texto, con los textos de `@viajeroshub/shared` (`t("…")`); nunca por clases CSS.
- El test de un viaje público se salta si no hay ninguno en la primera página del listado.
- Resultados en `apps/e2e/playwright-report/` y `apps/e2e/test-results/` (ignorados por git).
- No forman parte de `pnpm test` ni de la CI; solo se ejecutan automáticamente tras un despliegue web a TEST.

### Tests de rutas de la API

Están en `apps/web/test/api/`. Llaman a los handlers exportados (`GET`, `POST`, …) contra un PostgreSQL en memoria ([PGlite](https://pglite.dev)) con las migraciones reales, así que comprueban también los permisos de las consultas de `packages/database`. No necesitan variables de entorno ni tocan ninguna base real.

Para añadir uno:

1. Declara los dobles al principio del archivo: `vi.mock("@/auth", () => import("@/test/mocks/auth"))` y `vi.mock("@/lib/database", () => import("@/test/mocks/database"))`. Dobla además lo que salga del proceso (`@/lib/notification-push`) o dependa de Next (`next/cache`).
2. Llama a `setupTestWorld()` (`apps/web/test/api-helpers.ts`): crea la base y restaura antes de cada test los usuarios y viajes de ejemplo, sin sesión.
3. Usa `signInAs("member")` para la sesión web o `bearerFor(database, "member")` para el token móvil, y construye la petición con `apiRequest` y `routeParams`.
4. Cubre, cuando el endpoint lo admita: sin sesión, sesión de otra persona, cuerpo no válido y caso correcto, comprobando en la base qué se ha escrito.

El entorno reproduce `LISTEN/NOTIFY`, así que el stream SSE del chat también se puede probar. Los tests con `it.skip` marcan fallos conocidos y explican el motivo.

### CI

GitHub Actions (`.github/workflows/ci.yml`) ejecuta el job `ci` en cada PR contra `main` y en cada push a `main`. No usa secretos ni variables de entorno y no despliega. El job `ci` es el candidato a check obligatorio en la protección de rama.
El job restaura y guarda las cachés locales de Turborepo y Next.js; los artefactos de Turbo y Next.js con más de siete días se podan antes de guardar. `turbo.json` declara los archivos globales de los que dependen los hashes de tarea.

Para reproducirlo en local, con Node 22:

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Turbo puede reutilizar resultados en caché; con `TURBO_FORCE=true` se ejecuta todo de nuevo, como en CI.

## 5. Base de datos y migraciones

- PostgreSQL con Drizzle ORM.
- Esquema: `packages/database/src/schema.ts`. Migraciones: `packages/database/drizzle/` (journal y snapshots en `meta/`). Configuración: `packages/database/drizzle.config.ts`, que lee `DATABASE_URL` del `.env.local` de la raíz.

```bash
pnpm db:generate   # genera una migración a partir del esquema
pnpm db:migrate    # aplica las migraciones
pnpm db:studio     # abre Drizzle Studio
```

- Si cambia el esquema, incluye la migración y datos de prueba coherentes. Revisa el SQL generado antes de aplicarlo; codex.md pide migraciones idempotentes.
- El despliegue web ejecuta el servicio `migrate`, que lanza `db:deploy` de `@viajeroshub/database`: migraciones más los seeds de ubicaciones e imágenes de país. Por tanto, **desplegar una rama aplica sus migraciones a la base de datos del entorno**.
- Procedimiento de copia de seguridad y de reversión de migraciones: Pendiente.

> **Advertencia:** nunca ejecutes operaciones destructivas (`DROP`, `TRUNCATE`, borrados masivos), tampoco en la base de datos de pruebas.

## 6. Despliegue al entorno de PRUEBAS

Entorno: <https://viajes.llucbosch.com> y Expo Go (<https://viajes.llucbosch.com/expo>, que redirige al túnel activo). El equipo de agentes usa este servidor como entorno de pruebas. Es un único entorno: cada despliegue sustituye lo que hubiera.

En el equipo de agentes despliega QA, solo con:

```bash
/srv/ai-platform/operations/scripts/nomads-deploy-test.sh <worktree> [web|mobile|all]
```

Ese script (vive en el servidor, fuera del repositorio):

- Comprueba que el worktree es de `lluc898/nomads` y que tiene `scripts/deploy.sh` ejecutable.
- Si el worktree no tiene `deploy/.env`, enlaza temporalmente el del clon principal y al terminar retira solo el enlace que haya creado.
- Impide dos despliegues simultáneos (`flock`): **un despliegue a la vez**.
- Ejecuta el `scripts/deploy.sh` de la rama; el destino por defecto es `all`.
- Registra inicio, resultado, rama y commit en `/srv/ai-platform/logs/nomads-deploy.log`.
- Con `--check` en lugar del destino, solo valida la configuración de Compose, sin construir ni reiniciar.

`scripts/deploy.sh [web|mobile|all]` usa Docker Compose (`deploy/compose.yml`):

- `web`: construye `migrate` y `web`, levanta `viajeroshub-web` (aplicando antes las migraciones), espera a que esté healthy y comprueba la respuesta HTTP.
- `mobile`: reconstruye y levanta `mobile-dev` (Metro y túnel Expo), espera a que esté healthy y comprueba `/expo`.
- La verificación pasa por el proxy local (`curl --resolve`), porque el servidor no alcanza su propia IP pública.

Si el cambio toca `packages/shared` o `packages/api-client`, despliega web y móvil. Expo Go no admite push remotas: para probarlas hace falta una development build. Procedimiento de rollback: Pendiente.

## 7. Reglas de seguridad

Del equipo de agentes:

- No toques ni imprimas `.env`, `.env.local`, `deploy/.env`, sus copias ni ningún secreto o token. Nunca los incluyas en un commit.
- No trabajes en `main` ni en el clon base `/home/lluc/apps/viajeroshub`: solo en worktrees de Orca, en ramas `Lluc/<tarea>`.
- Nada de `git push --force` ni push directo a `main`: el merge lo hace solo el TECH-LEAD, con `/srv/ai-platform/operations/scripts/nomads-merge-and-deploy.sh`.
- Base de datos sin operaciones destructivas.
- No modifiques nunca secretos. No modifiques la CI salvo que el plan lo indique.

Del producto (detalle en CLAUDE.md):

- Valida sesión y rol en cada endpoint protegido; nunca confíes en datos del cliente.
- Valida las URLs externas: solo HTTPS y sin credenciales; bloquea `javascript:` y `data:`.
- Rate limiting en login, registro, creación de viajes, mensajes y generación de enlaces.
- Hashea las IPs antes de guardarlas; cumple el RGPD y no registres datos personales innecesarios.
- Cookies `httpOnly`, `secure` y `sameSite`; cabeceras CSP, HSTS, X-Frame-Options y Referrer-Policy.
- Nunca expongas secretos en el cliente.

## 8. Criterios de calidad / Definition of Done

- [ ] `pnpm test`, `pnpm lint`, `pnpm typecheck` y `pnpm format:check` en verde.
- [ ] `pnpm build` en verde si el cambio toca la web (criterio del equipo, no de CLAUDE.md).
- [ ] Permisos comprobados en el servidor.
- [ ] Estados de carga, error, vacío y éxito cubiertos.
- [ ] Paridad web y móvil cuando el módulo tenga interfaz en ambas, con el mismo contrato de API.
- [ ] Compatible con Expo Go (SDK 58). Hermes no implementa todo lo que Node: que los tests pasen no basta (por ejemplo, no hay `Intl.PluralRules`).
- [ ] Todo texto nuevo de UI traducido a los 8 idiomas.
- [ ] Accesible con teclado y en móvil.
- [ ] Si cambia el esquema: migración incluida y revisada.
- [ ] Tests nuevos para la lógica nueva; E2E en rutas críticas de la web (`apps/e2e`).
- [ ] Sin secretos ni datos sensibles en el código.

Si `pnpm format:check` falla en `main` por archivos ajenos a tu tarea, no añadas fallos nuevos y formatea solo los archivos que toques; no ejecutes `pnpm format` sobre todo el repo dentro de otra tarea.

Una tarea termina cuando la PR está aprobada, integrada por el TECH-LEAD con `nomads-merge-and-deploy.sh` y verificada en el entorno de pruebas.
