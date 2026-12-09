# Auditoría de calidad y eficiencia del código — diciembre de 2026

Issue de origen: [#42](https://github.com/lluc898/nomads/issues/42). Revisión hecha por NOMADS-CODE-REVIEWER en 5 rondas sobre `main` en f7a16c6. Es una auditoría de solo lectura: no cambia código y cada mejora va en su propia issue.

## Metodología

- **Código revisado.** Todas las rondas usaron una copia temporal de `main` hecha con `git archive`. Nunca se usó el clon base ni la BD de pruebas, y al acabar se borraron las copias, contenedores, redes e imágenes.
- **Rendimiento de BD (ronda 1).** Construí la imagen del migrador desde `main` y levanté PostgreSQL 17 en una red Docker aislada. Ejecuté `db:deploy` con el catálogo real (249 países y 49 376 aeropuertos) y generé datos sintéticos: 5 000 usuarios, 100 000 viajes y 300 000 participaciones. Medí las consultas con `EXPLAIN ANALYZE`.
- **App móvil (ronda 2).** Lectura de pantallas, contextos y listas, y medición con curl del peso real de las imágenes de Wikimedia. No usé dispositivo ni profiler.
- **Duplicación y arquitectura (ronda 3).** Comprobé los límites entre paquetes con búsquedas de imports (BD solo en servidor, móvil solo vía api-client, contratos en shared). Comparé funciones homónimas en web y móvil y conté el uso de esquemas zod en las respuestas.
- **Mantenibilidad (ronda 4).** Tamaño de archivos, TODO/FIXME, `any`, casts, supresiones de ESLint y TypeScript, exports sin referencias y manejo de errores.
- **Tests y tooling (ronda 5).** `pnpm install` y medida en frío y con caché de lint, typecheck, test y build. Cruce de rutas y acciones con sus tests, y revisión de Turborepo, ESLint, TypeScript, Vitest, Playwright y CI.
- **Criterio de prioridad.** Alta: hay un problema real hoy. Media: mejora clara, pequeña e independiente. Baja: estilo, gusto o beneficio pequeño; queda solo en este informe. Antes de crear cada issue comprobé que no duplicara otra.

## Áreas revisadas

| Ronda | Áreas de #42               | Alcance                                                                                          |
| ----- | -------------------------- | ------------------------------------------------------------------------------------------------ |
| 1     | Rendimiento web y BD       | packages/database y apps/web (páginas, Server Components, componentes cliente, imágenes y caché) |
| 2     | Rendimiento móvil          | apps/mobile (pantallas, listas, contextos, imágenes y peticiones)                                |
| 3     | Duplicación y arquitectura | Todo el monorepo                                                                                 |
| 4     | Mantenibilidad             | Todo el monorepo                                                                                 |
| 5     | Tests y tooling            | Tests de web, móvil y shared, E2E, Turborepo, ESLint, TypeScript y CI                            |

## Mejoras encoladas

Ninguna se encoló como alta: con el volumen actual ninguna causa un fallo ni una lentitud notable hoy. Todas son de prioridad media.

| Issue                                              | Área                  | Mejora                                                                        | Impacto o medida                                                                                                     |
| -------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [#73](https://github.com/lluc898/nomads/issues/73) | BD                    | Índices para buscar viajes por aeropuerto de origen o destino                 | Seq Scan de unos 13 ms → 0.25 ms (100 000 viajes)                                                                    |
| [#74](https://github.com/lluc898/nomads/issues/74) | BD                    | El total de la búsqueda con filtro de plazas evalúa una subconsulta por viaje | 330 ms (15 458 subconsultas) con 100 000 viajes                                                                      |
| [#75](https://github.com/lluc898/nomads/issues/75) | Web                   | Memoizar `auth()` por petición                                                | 2-3 consultas de sesión por página → 1                                                                               |
| [#76](https://github.com/lluc898/nomads/issues/76) | Web/BD                | Ficha de viaje: unas 10 consultas secuenciales en getTripDetail               | 10 idas y vueltas → 3                                                                                                |
| [#77](https://github.com/lluc898/nomads/issues/77) | Web/móvil             | Chat: recargar solo los mensajes nuevos tras cada evento SSE                  | 100 filas (unos 30 KB) por cliente y mensaje → 1 fila                                                                |
| [#78](https://github.com/lluc898/nomads/issues/78) | Móvil                 | Chat: cada tecla vuelve a renderizar todo el historial                        | 100-200 elementos por tecla → solo el campo de texto                                                                 |
| [#79](https://github.com/lluc898/nomads/issues/79) | Móvil                 | Resultados de búsqueda con FlatList en vez de ScrollView sin límite           | 120 tarjetas montadas con 10 páginas → solo las visibles                                                             |
| [#80](https://github.com/lluc898/nomads/issues/80) | Móvil                 | Las tarjetas descargan fotos de Wikimedia de 1280-1920 px                     | 137-328 KB → 50-185 KB por tarjeta (2.5-3 veces menos)                                                               |
| [#81](https://github.com/lluc898/nomads/issues/81) | Duplicación/seguridad | Quitar las 8 copias de authenticatedUserId y usar lib/request-auth            | Un único punto para la regla de autenticación                                                                        |
| [#82](https://github.com/lluc898/nomads/issues/82) | Arquitectura          | Disponibilidad del nombre de usuario sin api-client ni zod                    | Un 429 o 500 se muestra hoy como «ocupado»                                                                           |
| [#83](https://github.com/lluc898/nomads/issues/83) | Duplicación           | Texto de notificaciones repetido en web, móvil y push                         | 3 copias → 1 en shared                                                                                               |
| [#84](https://github.com/lluc898/nomads/issues/84) | Duplicación           | Lógica del calendario duplicada en web y móvil                                | 2 copias → 1 en shared                                                                                               |
| [#85](https://github.com/lluc898/nomads/issues/85) | Contratos             | Validar con los esquemas compartidos las respuestas que consume la app        | Respuestas sin validar (p. ej. GET /api/trips 0/10)                                                                  |
| [#86](https://github.com/lluc898/nomads/issues/86) | Mantenibilidad/i18n   | Mensajes de error de la API fijos en español                                  | 51 mensajes; 12 sitios en móvil y 8 en web los muestran tal cual                                                     |
| [#87](https://github.com/lluc898/nomads/issues/87) | Mantenibilidad/BD     | Tabla geo_places y columnas origin_place_id y destination_place_id sin uso    | **Pendiente de decisión del propietario.** El TECH-LEAD la bloqueó porque quitarla es un DROP, un cambio destructivo |
| [#88](https://github.com/lluc898/nomads/issues/88) | Mantenibilidad        | Dividir packages/database/src/trips.ts (1199 líneas) por responsabilidades    | Módulos de búsqueda, membresía, ficha y ciclo de vida                                                                |
| [#89](https://github.com/lluc898/nomads/issues/89) | Tooling/CI            | Guardar la caché de Turborepo entre ejecuciones de CI                         | lint, typecheck, test y build: 126 s → 1.75 s con todo en caché                                                      |
| [#90](https://github.com/lluc898/nomads/issues/90) | Tooling               | ESLint en packages/*, donde hoy el lint es tsc                                | ESLint en el código de BD y del cliente HTTP; tsc deja de ejecutarse 3 veces por paquete                             |
| [#91](https://github.com/lluc898/nomads/issues/91) | Tests                 | Tests para packages/api-client (SSE, errores y respuestas)                    | Hoy no tiene ningún test                                                                                             |
| [#92](https://github.com/lluc898/nomads/issues/92) | Tests/E2E             | Ejecutar los E2E de solo lectura tras cada despliegue a TEST                  | Hoy solo se ejecutan a mano                                                                                          |

## Mejoras de prioridad baja (no encoladas)

### Rendimiento web y BD (ronda 1)

- **Buscador de ubicaciones con 1-2 letras** (packages/database/src/locations.ts:33-80). Hace un Seq Scan de unos 16 ms. Lo mitigan el debounce y el límite de 60/min. Opción: exigir un mínimo de caracteres o un índice de prefijo para iata_code.
- **Búsqueda por mes o fechas** (trips.ts:627-641). Hace un Seq Scan de unos 10 ms con 100 000 viajes; es aceptable a esa escala.
- **Dos pools de conexión.** apps/web/auth.ts:17 crea su propio `createDatabase` para el adapter; podría reutilizar `getDatabase()`.
- **Logo.** apps/web/components/logo.tsx es "use client" solo para leer t(); podría ser un componente de servidor.
- **Sin caché de página.** Las páginas son dinámicas porque la cabecera lee la sesión. Se podría cachear el bloque de viajes destacados de la portada.

### Rendimiento móvil (ronda 2)

- **Notificaciones** (app/notifications.tsx:94). Usa ScrollView con hasta 100 elementos; FlatList sería mejor.
- **Mis viajes y Mensajes** (lib/use-focus-list.ts:33-37). Recargan en cada foco; una ventana de frescura de unos 30 s ahorraría peticiones.
- **Idioma al arrancar** (lib/i18n-context.tsx:22-41). Empieza en «es» y cambia tras la detección, con un parpadeo y una petición listTrips repetida en la primera instalación.
- **Notificaciones en tiempo real.** Cada evento SSE vuelve a pedir la lista completa; es el mismo patrón que #77.
- **TripCard.** No está memoizado; conviene React.memo una vez exista #79.

### Duplicación y arquitectura (ronda 3)

- **packages/ui.** Casi no tiene contenido: solo `colors`, que nadie importa.
- **Fetch en la web.** La web hace fetch a /api con parseo manual en 6 componentes; un helper `fetchJson` común reduciría repetición.
- **`trip_unavailable`.** Se compara como texto literal en la web; convendría una constante compartida en shared.
- **Reglas repetidas.** «Fecha de ida en el pasado» y «perfil incompleto» se comprueban en la ruta POST /api/trips y en la Server Action de crear viaje, en vez de en el esquema o en createPublishedTrip.

### Mantenibilidad (ronda 4)

- **Archivos grandes.** Conviene partirlos cuando se toquen: móvil trips/[slug].tsx (682), (tabs)/create.tsx (546), web crear/trip-form.tsx (538), móvil trip-chat.tsx (512), auth-context.tsx (503), web trip-chat.tsx (431) y profile-editor.tsx (415).
- **Bloque catch repetido** en cada acción de apps/mobile/app/trips/[slug].tsx:94-150. Encaja con #86.
- **Exports usados solo en su propio archivo o en sus tests:** formatSystemMessageForLocale, searchTripsSchema, travelRouteSchema, parseLocationId, normalizeInstagramUrl, isSingular, chatDayKey, getMobileDevReturnOrigins, notificationTitleKey, notificationBodyKey, RATE_LIMIT_*, canViewTripContent y TAB_BAR_BOTTOM_GAP.
- **Código limpio.** No hay TODO/FIXME, `any`, `as unknown as`, ts-ignore ni eslint-disable.

### Tests y tooling (ronda 5)

- **Rutas sin tests.** /api/locale, /api/notifications/stream, /expo y /favicon.ico. El resto de la API, las Server Actions, /movil/finalizar y /go/[id] están cubiertos (247 tests web).
- **Pantallas y componentes.** Ni las pantallas del móvil ni los componentes cliente de la web tienen tests; la lógica vive en lib/ y shared, que sí están probados.
- **PGlite.** Se migra en cada archivo de test (unos 1.6 s cada uno); una plantilla migrada en globalSetup ahorraría unos 6-8 s.
- **turbo.json.** `test` depende de `^build` sin necesitarlo.
- **TypeScript dos veces en la web.** `next build` repite el chequeo de TypeScript (16.5 s) que ya hace typecheck.
- **Cobertura.** Vitest no tiene informe ni umbral de cobertura.
- **ESLint de la web.** No usa reglas con tipos (no-floating-promises).

## No revisado

- Tamaño real del bundle de la web (sin analizador) y del bundle JS móvil.
- Medidas en dispositivo o Expo Go (FPS, memoria, arranque) y animaciones con profiler.
- Rendimiento con la BD de pruebas real (se midió con datos sintéticos) y los tiempos de red y proxy.
- Tiempos en GitHub Actions: las medidas de CI son locales, con 4 núcleos.
- Ejecución de los E2E: apuntan por defecto al dominio público y no se lanzaron.
- Herramientas no instaladas: jscpd (duplicados), knip, ts-prune o depcheck (código y dependencias sin usar), complejidad ciclomática y cobertura.
- Estilos, CSS y nombres de claves de i18n.
