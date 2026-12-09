# Auditoría de seguridad y bugs — diciembre 2026

- **Issue:** #41
- **Fecha:** 2026-12-09
- **Base revisada:** `main` en `55a525f`
- **Autoría:** NOMADS-CODE-REVIEWER (revisión), coordinada por NOMADS-TECH-LEAD

## Metodología

- Revisión estática de solo lectura sobre una copia exportada de `main` (`git archive`), en 6 rondas secuenciales que cubren las 11 áreas de la issue #41.
- Sin pruebas destructivas, de carga ni ataques contra el entorno de pruebas; sin consultas a la base de datos; sin leer `deploy/.env` ni secretos.
- Herramientas: `osv-scanner scan source -r .` y `gitleaks git . --redact` (sobre un clon temporal ya borrado).
- Cada hallazgo accionable de prioridad alta o media se ha encolado como issue propia (`origen:auditoria`) tras comprobar duplicados. Los de prioridad baja solo constan en este informe.
- Esta auditoría no arregla nada: cada issue se arreglará con su propia PR, con un test de regresión que falle sin el arreglo.

## Resumen de hallazgos encolados

| Issue | Gravedad | Área                 | Título                                                                                          |
| ----- | -------- | -------------------- | ----------------------------------------------------------------------------------------------- |
| #43   | alta     | 1. Autenticación     | Acceso móvil: un enlace emite un código de sesión a un destino arbitrario (toma de cuenta)      |
| #44   | media    | 1. Autenticación     | Sesiones móviles: no se pueden revocar salvo desde el propio dispositivo                        |
| #45   | media    | 2. Autorización      | Los enlaces de un viaje expirado dan 404 y excluyen a los integrantes expirados                 |
| #46   | media    | 3. Validación        | Búsqueda y solicitudes: parámetros sin validar provocan errores 500                             |
| #47   | media    | 3. Validación        | Rutas API sin límite de tamaño del cuerpo (incluida una sin autenticar)                         |
| #48   | media    | 7. Abuso             | Unirse, abandonar y volver a solicitar sin límite: spam de pushes y mensajes de sistema         |
| #49   | media    | 7. Abuso             | Sin rate limiting fuera del chat (crear viajes, búsquedas, exchange, perfil)                    |
| #50   | media    | 8. Móvil             | App: una sesión caducada o revocada no lleva al acceso y los streams reintentan sin fin         |
| #51   | media    | 10. Bugs funcionales | Los viajes con la fecha de vuelta pasada siguen publicados, en la búsqueda y admitiendo uniones |
| #52   | media    | 10. Bugs funcionales | Chat: mensajes de sistema guardados en español sin traducir y error con mojibake                |
| #53   | media    | 11. Configuración    | La web no envía cabeceras de seguridad (CSP, frame-ancestors, HSTS, Referrer-Policy)            |
| #54   | media    | 11. Configuración    | deploy/.env acaba dentro de la imagen del migrador por un .dockerignore incompleto              |

Áreas sin hallazgos de prioridad alta o media: 4 (subida de archivos), 5 (URLs y monetización), 6 (exposición de datos) y 9 (base de datos).

Notas:

- #43 debe arreglarse la primera. El arreglo debe permitir solo el host exacto del túnel de Expo Go (por variable de entorno) en pruebas y `viajeroshub://auth/callback` en una build propia, o romperá el login en Expo Go (detalle en un comentario de la issue).
- #54 necesita, además del arreglo, reconstruir las imágenes sin caché y borrar las antiguas en el servidor; si alguna imagen salió de la máquina, rotar los secretos.

## Detalle por rondas

Cada ronda incluye lo revisado, las issues encoladas, los hallazgos de prioridad baja (no encolados) y lo que no se pudo revisar.

### Ronda 1 (áreas 1 y 2) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

Área 1: apps/web/auth.ts; lib/auth/guards.ts, redirects.ts; lib/request-auth.ts; lib/mobile-auth.ts; app/acceso/page.tsx; app/movil/acceso/page.tsx; app/movil/finalizar/route.ts; api/mobile/auth/exchange, logout; api/mobile/profile; packages/database/src/mobile-auth.ts; packages/shared/src/mobile-auth.ts; guards de /mis-viajes, /crear, /perfil, /mensajes, /mensajes/[slug], /notificaciones, /viajes/[slug]; CSRF (Server Actions con protección de origen de Next; rutas API con cookie dependen de SameSite=Lax).
Área 2: trips (GET/POST, [slug], archive, join, leave, messages, messages/stream, notification-preferences, requests/[requestId]); /api/messages; notifications (GET/PATCH, push-token, stream); profiles/[username]; usernames availability; locations; locale; me; auth/[...nextauth]; /go/[id] + lib/trip-link-access.ts (HMAC TTL 10 min, timingSafeEqual); Server Actions perfil/actions.ts, signOut/signIn; BD: archiveTrip, leaveTrip, joinTrip, reviewTripJoinRequest, getTripDetail, canUserAccessTrip, requireTripChatAccess, notificaciones, push devices, preferencias.
Resultado área 2: sin IDOR; userId siempre de la sesión y comprobación de creador/membresía en BD.

#### Issues encoladas

| Nº  | Gravedad | Área | Título                                                                                     |
| --- | -------- | ---- | ------------------------------------------------------------------------------------------ |
| #43 | alta     | 1    | Acceso móvil: un enlace emite un código de sesión a un destino arbitrario (toma de cuenta) |
| #44 | media    | 1    | Sesiones móviles: no se pueden revocar salvo desde el propio dispositivo                   |
| #45 | media    | 2    | Los enlaces de un viaje expirado dan 404 y excluyen a los integrantes expirados            |

Aviso: repo público; #43 describe una vulnerabilidad explotable.

#### Bajos (no encolados)

- api/*/route.ts (8 rutas): authenticatedUserId duplicado en vez de lib/request-auth.ts.
- Mutaciones API con cookie sin comprobar Origin/Sec-Fetch-Site; solo SameSite=Lax (subdominios hermanos de llucbosch.com son same-site).
- auth.ts: flags de cookie dependen de defaults de Auth.js y AUTH_URL/AUTH_TRUST_HOST; no verificado en ejecución.
- trips/[slug]/requests/[requestId]: requestId no UUID → 500 de Postgres en vez de 404 (falta zod).
- database/src/trips.ts:186-189 joinTrip: rechazado puede re-solicitar sin límite, notificando al creador (spam).
- trips/[slug]/notification-preferences/route.ts:24,:45: catch {} convierte fallos de BD en 403; requireTripMember (notifications.ts:427) Error genérico e ignora estado del viaje (expirados de viaje archivado → 403).
- notifications/stream y messages/stream: SSE no revalida sesión/membresía tras abrir (sin fuga; sobrevive a logout).
- notifications.ts:109-116 registerPushDevice: en conflicto reasigna token push al nuevo usuario.
- trips/[slug]/route.ts:24: anónimo recibe 404 de API para viaje privado mientras la página muestra cabecera (incoherente, sin fuga nueva).
- chat.ts:318,:344: mojibake «estÃ¡» en mensaje de error.

#### No revisado

- Flags reales de cookies/cabeceras en pruebas (sin respuesta desde la máquina; QA puede usar curl -sI /api/auth/csrf).
- AUTH_URL/AUTH_TRUST_HOST/AUTH_SECRET (deploy/.env, prohibido).
- URIs de redirección del cliente OAuth de Google (consola de Google).
- Lado móvil PKCE: ronda 8.

### Ronda 2 (áreas 3, 4 y 5) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

Área 3: esquemas de packages/shared (trips.ts, locations.ts, chat.ts, notifications.ts, profile.ts, mobile-auth.ts, trip-filters.ts) y su uso en cada ruta de apps/web/app/api/* y la Server Action de perfil. SQL crudo (trips.ts, chat.ts:43, locations.ts:37, seeds) parametrizado por Drizzle, sin sql.raw con entrada de usuario; cursor de paginación validado, limit 1-30. XSS: sin dangerouslySetInnerHTML/innerHTML en web ni móvil; hrefs dinámicos solo /go/<id>, instagramUrl normalizada e imágenes de catálogo curado.
Área 4: lib/profile/avatar-storage.ts (≤5 MB, tipo real con sharp().metadata() jpeg/png/webp, limitInputPixels 40 MP, failOn error, rotate+resize 512×512 WebP sin EXIF, nombre randomUUID().webp, flag wx); app/media/avatars/[filename] (regex estricta, nosniff, Content-Type fijo, sin path traversal); save-profile.ts, perfil/actions.ts, api/mobile/profile. No existe subida de banner.
Área 5: tripLinkInputSchema (https, sin credenciales, ≤2000); createPublishedTrip guarda originalUrl, affiliateUrl null, pending_review; nada sobrescribe originalUrl; /go/[id] valida id y 302 a affiliateUrl ?? originalUrl; /acceso con getSafeCallbackUrl, /movil (ver #43), /expo solo exp:// a host de archivo del servidor. Sin SSRF: el servidor no hace fetch a URLs de usuario.

#### Issues encoladas

| Nº                                     | Gravedad | Área | Título                                                                                                        |
| -------------------------------------- | -------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| #46                                    | media    | 3    | Búsqueda y solicitudes: parámetros sin validar provocan errores 500 (incluye requestId no UUID de la ronda 1) |
| #47                                    | media    | 3    | Rutas API sin límite de tamaño del cuerpo (incluida una sin autenticar)                                       |
| Áreas 4 y 5: sin hallazgos alta/media. |

#### Bajos (no encolados)

- app/go/[id]/route.ts:49: /go/<id> redirige a cualquier https publicado por un usuario (redirector de confianza para phishing); endurecer con página intermedia o lista de dominios.
- database/src/locations.ts:33-34: % y _ sin escapar en LIKE (solo afecta resultados).
- shared/src/trips.ts y chat.ts: sin filtrar caracteres de control/bidi (U+202E).
- api/mobile/profile/route.ts:16: Content-Type con startsWith; multipart corrupto → 500 (cubierto por #47).
- shared/src/profile.ts: reservados no incluyen media, go, expo, movil, buscar (sin colisión hoy).
- deploy/compose.yml: AUTH_URL https y AUTH_TRUST_HOST true → cookies Secure y __Secure- (configuración; falta verificación en ejecución).

#### No revisado

- Límite de cuerpo del proxy (Nginx Proxy Manager, fuera del repo); afecta a la gravedad real de #47.
- Proceso de affiliateUrl: no existe código.
- Pruebas reales de subida con archivos manipulados: no permitidas; análisis estático.
- Validación del lado móvil: ronda 8.

### Ronda 3 (áreas 6 y 7) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

Área 6: respuesta de cada ruta de apps/web/app/api/* y esquemas zod de salida (tripDetailSchema, tripCardSchema, publicProfileSchema, chatMessageSchema, tripConversationCenterSchema, notificationCenterSchema). Selecciones de BD: publicProfileSelection sin email; getTripDetail con canViewPrivateContent, solicitudes solo al creador, enlaces como /go/<id>; listUserTripConversations; notificaciones por userId. Email solo en /api/me y /api/mobile/profile (propios). Sesiones y códigos móviles guardados con sha256, token solo en la respuesta de exchange. Logs sin tokens ni cuerpos; /go guarda UA e IP con hash salado. Errores: 500 genérico en producción, 400 solo con errores de zod. Push a Expo con nombre del actor, título y preview.
Área 7: único rate limiting en el chat (20/min, chat.ts:28). Revisados login web, exchange móvil, crear viaje, join/leave/requests, mensajes, búsqueda (trips, locations), perfil y foto, push-token, usernames/availability, profiles. Enumeración: solo de usernames, que son públicos por diseño; ninguna por email.

#### Issues encoladas

| Nº                                | Gravedad | Área | Título                                                                                                                                   |
| --------------------------------- | -------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| #48                               | media    | 7    | Unirse, abandonar y volver a solicitar sin límite: spam de pushes y mensajes de sistema (incluye re-solicitud de joinTrip de la ronda 1) |
| #49                               | media    | 7    | Sin rate limiting fuera del chat (crear viajes, búsquedas, exchange, perfil)                                                             |
| Área 6: sin hallazgos alta/media. |

#### Bajos (no encolados)

- api/trips/[slug]/route.ts:47 y tripDetailSchema: participantes de viaje público con userId interno a anónimos; quitarlo o darlo solo a integrantes.
- lib/notification-push.ts:31-43: preview del chat pasa por Expo y la pantalla de bloqueo; opción «ocultar contenido» y mención en privacidad.
- lib/notification-push.ts:31: fetch a exp.host sin timeout dentro de la petición; receipts sin leer y tokens DeviceNotRegistered sin purgar.
- api/usernames/[username]/availability: sin límite (cubierto por #49).
- database/src/chat.ts:28: el límite del chat no cuenta mensajes de sistema (causa de la parte de chat de #48).
- lib/profile/save-profile.ts:82, :119, :139, :152: console.error del error completo de Drizzle con datos personales en logs.

#### No revisado

- Logs reales del contenedor y del proxy (posibles datos personales).
- Rate limiting en el proxy (Nginx Proxy Manager, fuera del repo).
- Abuso del login web por OAuth: depende de Google/Auth.js.
- Exposición de datos en la app móvil: ronda 8.

### Ronda 4 (área 8, app móvil) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

- Almacenamiento: todo lo persistente en expo-secure-store (token de sesión, verifier PKCE, push token, idioma); sin AsyncStorage; perfil y listas solo en memoria.
- PKCE móvil: lib/auth-context.tsx (verifier de 2 randomUUID, challenge SHA-256), openAuthSessionAsync con Linking.createURL("auth/callback"), exchange y borrado del verifier, deduplicación del código; app/auth/callback.tsx. Un deep link con código de un tercero no fija sesión (exige el verifier del dispositivo).
- Tokens en logs: ninguno; el token va en Authorization (también en SSE), nunca en la URL.
- Deep links/URLs abiertas: solo instagramUrl normalizada, sourceUrl del catálogo y ${WEB_URL}/go/<id>; el push solo navega a /trips/<slug>.
- Respuestas de API validadas con zod en packages/api-client.
- Variables: solo EXPO_PUBLIC_API_URL; app.json sin secretos (projectId de EAS público); Dockerfile.dev y start-server.mjs solo EXPO_TUNNEL_*.
- Duplicados comprobados con #36, #38, #43, #44.

#### Issues encoladas

| Nº  | Gravedad | Área | Título                                                                                  |
| --- | -------- | ---- | --------------------------------------------------------------------------------------- |
| #50 | media    | 8    | App: una sesión caducada o revocada no lleva al acceso y los streams reintentan sin fin |

Coordinación con #43: el arreglo debe permitir solo el host exacto del túnel de Expo Go (por variable de entorno) en pruebas y viajeroshub://auth/callback en build propia, o romperá el login en Expo Go (añadido como comentario en #43).

#### Bajos (no encolados)

- mobile/lib/auth-context.tsx:176-184: verifier PKCE queda en SecureStore si la app se cierra durante el login (inofensivo; borrarlo al arrancar).
- mobile/lib/auth-context.tsx:189-201: signOut borra el token local antes de logoutMobile; si falla la red, la sesión sigue viva 30 días (ver #44).
- mobile/lib/notifications-context.tsx:141-151: getLastNotificationResponseAsync puede reabrir el mismo viaje en cada arranque en frío; slug sin validar.
- mobile/lib/notifications-context.tsx:135-136: push token re-registrado en cada cambio de status/locale.
- mobile/lib/config.ts:1-3: sin comprobar que EXPO_PUBLIC_API_URL sea https.
- mobile/components/trip-chat.tsx:127-135 y notifications-context.tsx:100-108: reconexión cada 3 s sin backoff (el 401 está en #50).
- Sin pantalla de privacidad ni FLAG_SECURE en el chat (no es requisito).

#### No revisado

- Pruebas en dispositivo (Expo Go iOS/Android).
- SecureStore en Expo Go frente a build propia (keychain accessibility; depende del runtime de Expo Go).
- Builds de producción (EAS, ATS, network security config): no hay configuración de EAS build; solo Expo Go.

### Ronda 5 (áreas 9 y 10) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

Área 9: packages/database/src/schema.ts; 17 migraciones drizzle (0000-0016) y _journal.json coherentes; 0014-0016 manuales (ADD VALUE de enums, UPDATE acotado en 0016); sin DROP/DELETE/TRUNCATE; no reversibles (sin down, habitual). Índices: trigram GIN en airports/countries.search_text; trips (status, created_at, id) para cursor, status/departure, creator, países; trip_participants unique (trip,user), (trip,status), (user,status); messages (conversation,created), (sender,created); notifications (user,created), (user,read); conversations unique por trip. Integridad: unique en slug, username, email, token_hash, code_hash; participación única (impide solicitudes duplicadas). Cascadas: borrar usuario arrastra sesiones, participaciones, mensajes, notificaciones, dispositivos; trips.creator_id sin cascada; borrar viaje arrastra todo lo suyo (no hay función de borrado). Carreras: joinTrip, reviewTripJoinRequest, archiveTrip y leaveTrip con FOR UPDATE en transacción; conversación con onConflictDoNothing; username unique → 409; exchange móvil DELETE … RETURNING de un solo uso.
Área 10: ciclo de vida de viajes y fechas, validación de fechas (API, web, móvil), i18n de textos del servidor, mensajes de sistema, estados de carga/error (ya vistos en PR #33-#39). Duplicados comprobados con #14, #16, #17, #26, #36, #38, #43-#50 y PR #31-#40.

#### Issues encoladas

| Nº                                | Gravedad | Área | Título                                                                                                       |
| --------------------------------- | -------- | ---- | ------------------------------------------------------------------------------------------------------------ |
| #51                               | media    | 10   | Los viajes con la fecha de vuelta pasada siguen publicados, en la búsqueda y admitiendo uniones              |
| #52                               | media    | 10   | Chat: mensajes de sistema guardados en español sin traducir y error con mojibake (incluye chat.ts:318, :344) |
| Área 9: sin hallazgos alta/media. |

#### Bajos (no encolados)

- schema.ts (trips): sin CHECK para return_date >= departure_date, max_participants >= 2, budget >= 0 (solo zod).
- api/trips/route.ts:99-100: «hoy» en UTC en el servidor frente a fecha local del selector; desde UTC-x por la noche se rechaza la fecha de hoy.
- database/src/chat.ts:212-224: límite de 20/min contado sin bloqueo; peticiones simultáneas pueden superarlo ligeramente.
- database/src/trips.ts:200-213: quien abandona y vuelve ve todo el historial del chat, incluido el periodo ausente (decidir si es intencionado).
- database/src/trips.ts:374: título «Viaje a ${nameEs}» en español en conversaciones, notificaciones y pushes de todos los idiomas.
- Mensajes de error de la API solo en español en los 8 idiomas (#52 propone códigos de error).
- schema.ts: sin limpieza de mobile_auth_codes, mobile_sessions caducados ni notificaciones antiguas.
- trips.creator_id sin ON DELETE: una futura baja de usuario fallará hasta definirlo.

#### No revisado

- Estado real de la BD de pruebas (migraciones aplicadas, datos, tamaño, EXPLAIN): no se consultó la BD.
- Pruebas reales de concurrencia del aforo.
- Revisión visual en los 8 idiomas (solo código; QA puede completar con capturas).

### Ronda 6 (área 11) — NOMADS-CODE-REVIEWER, main 55a525f

#### Revisado

- gitleaks git . --redact sobre todo el historial (clon temporal, borrado): 0 hallazgos.
- osv-scanner scan source -r .: 3 medias en 2 paquetes, las mismas justificadas tras la PR #22: esbuild 0.18.20 (GHSA-67mh-4wv8-2f99, 5.3, servidor de desarrollo) y minimatch 10.2.6 (GHSA-c859-jr93-m5j4 5.4, GHSA-g3hv-75wg-m249 6.9, ReDoS en herramientas de build/lint). Ninguna alta/crítica.
- Cabeceras: apps/web/next.config.ts sin headers(); no hay middleware.ts ni proxy.ts (ver #53).
- Variables públicas: NEXT_PUBLIC_APP_URL y EXPO_PUBLIC_API_URL, ambas URLs públicas; los secretos solo se leen en servidor.
- Dockerfiles y compose: web con usuario no root (uid 1001), multi-stage, standalone, pnpm 10.34.9, --frozen-lockfile; web solo en 127.0.0.1:3010; Postgres en red internal sin puertos al host; mobile-dev con network_mode host solo con perfil «mobile»; .dockerignore (ver #54).
- .gitignore: ignora .env y .env.* salvo .env.example; solo versionados .env.example y deploy/.env.example.
- Duplicados comprobados con #8, #11, PR #22 y #43-#52.

#### Issues encoladas

| Nº                                                                                                                                                                  | Gravedad | Área | Título                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---- | ------------------------------------------------------------------------------------ |
| #53                                                                                                                                                                 | media    | 11   | La web no envía cabeceras de seguridad (CSP, frame-ancestors, HSTS, Referrer-Policy) |
| #54                                                                                                                                                                 | media    | 11   | deploy/.env acaba dentro de la imagen del migrador por un .dockerignore incompleto   |
| #54 requiere además, fuera del código, reconstruir sin caché y borrar imágenes/caché antiguas en el servidor; si alguna imagen salió de la máquina, rotar secretos. |

#### Bajos (no encolados)

- apps/web/Dockerfile:1, :29 y apps/mobile/Dockerfile.dev:1: imágenes base por etiqueta, no por digest.
- apps/mobile/Dockerfile.dev: contenedor de Expo como root (solo desarrollo, con network_mode host).
- deploy/compose.yml (mobile-dev): network_mode host y REACT_NATIVE_PACKAGER_HOSTNAME con IP de LAN por defecto; Metro expuesto en todas las interfaces con el perfil activo.
- apps/web/Dockerfile (migrator): imagen completa con dependencias de desarrollo para un one-shot (se resuelve con #54 copiando solo packages/database).
- apps/web/next.config.ts:5: loadEnvConfig carga el .env de la raíz en cualquier entorno (mezcla variables en local).
- Sin Dependabot ni Renovate en .github/.
- Siguen las 3 medias de osv (esbuild, minimatch) hasta que suban sus dependientes.

#### No revisado

- Cabeceras reales que añade Nginx Proxy Manager (configuración fuera del repo; QA con curl -sI).
- Contenido real de las imágenes Docker del servidor (#54 es análisis estático).
- deploy/.env y secretos (por regla).
- Licencias y paquetes abandonados.

## Lo que no se pudo revisar (resumen)

- Comportamiento en ejecución del entorno de pruebas (flags reales de cookies, cabeceras que añade Nginx Proxy Manager): desde esta máquina la URL pública no respondió. Puede comprobarlo QA con `curl -sI`.
- Configuración fuera del repositorio: `deploy/.env` (prohibido leerlo), Nginx Proxy Manager (límites de cuerpo, rate limiting, cabeceras) y las URIs de redirección del cliente OAuth en la consola de Google.
- Estado real de la base de datos de pruebas y pruebas de concurrencia: no se consultó la base de datos.
- Pruebas en dispositivo (Expo Go en iOS y Android) y revisión visual de los 8 idiomas.
- Contenido real de las imágenes Docker del servidor, logs reales y licencias de dependencias.
