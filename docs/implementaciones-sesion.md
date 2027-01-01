# Implementaciones realizadas en la sesión

Documento de traspaso para continuar el trabajo de ViajerosHub. Resume las funciones implementadas, sus reglas de negocio, los puntos principales del código y el estado del despliegue.

## Aviso de mensajes nuevos en el chat (issue #134)

- Al leer a más de 120 px del final en web y móvil, una píldora flotante cuenta los mensajes de otras personas recibidos por el chat en directo y mantiene la posición del historial. Se oculta al pulsarla, al volver a la zona final o al enviar un mensaje propio.
- La carga de historial, las recargas de reconexión y los avisos del sistema conservan el contador. La web mantiene su región viva y móvil anuncia el remitente de los mensajes nuevos con el lector de pantalla.

## Ficha de un viaje inexistente (issue #133)

- El límite `not-found.tsx` de `/viajes/[slug]` muestra la cabecera de visitante y ofrece explorar o crear viajes. La ruta devuelve HTTP 404 y el mensaje usa el idioma del visitante.
- En móvil, un HTTP 404 o el código `trip_not_found` al cargar la ficha muestra el mismo mensaje y ofrece explorar o volver. Un fallo de red al abrir la ficha permite reintentar.

## Recarga de la ficha y «Mis viajes» en móvil (issue #130)

- El gesto nativo de tirar hacia abajo actualiza las solicitudes y plazas en la ficha y recarga el listado en «Mis viajes». El contenido sigue visible durante la consulta. Si falla, ambas pantallas conservan los datos y muestran su aviso de error.
- «Mis viajes» comparte la consulta en curso si coinciden una recarga por foco y otra manual para la misma sesión e idioma. Si el usuario cambia, el listado solicita sus propios datos.

## Espera para volver a unirse a un viaje (issue #127)

- El detalle añade el campo `viewerJoinAvailableAt` con la fecha UTC ISO del fin de la espera de la persona que consulta el viaje. PostgreSQL calcula el plazo a partir de `respondedAt` con los mismos valores que usa al validar una nueva unión. El campo vale `null` cuando la espera ha vencido o no se aplica.
- Durante la espera, la ficha web y móvil explica el rechazo o la salida y muestra la fecha en la zona horaria del dispositivo. Tras vencer el plazo, la siguiente carga del detalle recupera el botón habitual si el viaje admite incorporaciones.

## Edición de ubicaciones en móvil (issue #126)

- «Cambiar» abre y enfoca el campo de búsqueda mientras conserva la ubicación confirmada. El lector de pantalla recibe el foco en el campo identificado como origen o destino.
- El selector espera 180 ms después de perder el foco para permitir que termine un toque sobre una sugerencia. Al elegir una, se cancela ese cierre y se aplica la nueva ubicación. Si no se elige ninguna, reaparece la ubicación confirmada y se cierran las sugerencias.

## Fichas de filtros activos en la búsqueda (issue #122)

- Web y móvil muestran cada filtro activo con su valor y una acción accesible para quitarlo. Cada extremo de un rango se puede quitar de forma independiente.
- En web las fichas siguen visibles con el panel plegado y enlazan a la búsqueda sin el parámetro elegido. En móvil se deslizan horizontalmente y al quitar un filtro se reaplica el borrador conservando el origen, el destino y las fechas.

## Carga incremental del chat (issue #77)

- `GET /api/trips/[slug]/messages?after=<id>` valida UUID y comprueba que el cursor exista en la conversación autorizada. Un cursor inválido responde 400 con `{ code: "invalid_cursor" }`; la consulta incremental compara `(created_at, id)` dentro de PostgreSQL, conserva el límite de salida del miembro y devuelve hasta 100 filas en orden ascendente.
- Sin `after`, el endpoint conserva la lectura histórica y el marcado de avisos. Api-client móvil expone el cursor opcional; web y móvil serializan las recargas SSE, combinan por ID y ordenan por fecha e ID. Una reconexión, cursor inválido, delta de 100 mensajes o ausencia inicial fuerza una recarga completa.
- Regresiones de API cubren validación UUID, cursor de otra conversación, orden por tupla, límite, historial sin cursor y el límite de fecha de salida; `mergeChatMessages` cubre deduplicación y orden.

## Índices de aeropuertos en viajes (issue #73)

- La tabla `trips` tiene índices B-tree simples en `origin_airport_id` y `destination_airport_id`, junto a los índices de país existentes. La migración 0019 solo crea esos dos índices; no modifica ni elimina datos.
- Las regresiones verifican las declaraciones del esquema y que el SQL de la migración contenga exactamente ambos `CREATE INDEX`.

## Cabeceras de seguridad web (issue #53)

- `apps/web/next.config.ts` aplica las cabeceras mediante la regla global `/:path*`, también para `/movil/acceso` y `/go/:id`. La CSP aplicada en modo de bloqueo se limita a `frame-ancestors 'none'`; la política amplia permanece en `Content-Security-Policy-Report-Only` para observar compatibilidad sin bloquear recursos.
- La política de solo informe contempla `thumb.wikimedia.org` y `upload.wikimedia.org` para imágenes, y `api.country.is` y `exp.host` en conexiones externas identificadas en el código web. Los estilos e scripts inline quedan permitidos en el informe por compatibilidad con Next.js. No se encontraron usos web de cámara, micrófono o geolocalización.
- Se aplican `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff` y `Permissions-Policy: camera=(), microphone=(), geolocation=()`. `/media/avatars` ya devuelve `nosniff`; su valor coincide con la cabecera global.
- HSTS lo sirve el proxy frontal, no Next.js: `curl -sk --resolve viajes.llucbosch.com:443:127.0.0.1 -I https://viajes.llucbosch.com/` devolvió `Strict-Transport-Security: max-age=63072000; preload`. No se añade otra cabecera HSTS en la aplicación.

## Mensajes de sistema del chat (issue #52)

- Las entradas y salidas guardan `messages.system_action` (`joined` o `left`) y el nombre del actor en `content`. La interfaz traduce el evento según el idioma activo; las filas con una acción nula o desconocida conservan el contenido original.
- La migración aditiva 0017 añade la columna nullable y convierte únicamente mensajes `system` cuyo contenido termina con uno de los dos sufijos históricos conocidos. El servicio `migrate` del despliegue web ejecuta `db:deploy` antes de levantar la web, por lo que la migración se aplica durante el despliegue web; no hace falta una operación manual de datos.
- El preview de conversaciones identifica eventos de sistema para traducirlos sin anteponer el nombre del remitente. Los mensajes ordinarios siguen usando el contenido original en lista, SSE, notificaciones y push.

## Viajes con fecha de vuelta pasada (issue #51)

- Un viaje se considera pasado cuando `return_date < (now() at time zone 'Europe/Madrid')::date`; la vuelta sigue siendo válida durante todo el día indicado en Madrid. `packages/database/src/trip-date.ts` centraliza esta expresión SQL para que los listados, las uniones y el chat compartan la misma referencia horaria.
- Los listados públicos excluyen viajes publicados pasados por defecto. `includeExpired=true` conserva el comportamiento de incluir viajes publicados pasados y viajes archivados; las consultas con `userId` (incluido «Mis viajes») mantienen el historial de sus propietarios e integrantes.
- Las nuevas uniones y aceptaciones de solicitudes privadas a viajes pasados responden 409. Los mensajes de usuario también se rechazan con 409; los avisos internos de sistema siguen permitidos. El viaje permanece publicado y su detalle accesible: no hay cron, cambio de estado ni migración.
- Los errores de viaje no disponible se localizan en las interfaces web y móvil mediante la clave compartida `tripUnavailable` en los ocho idiomas.

## Limitación de solicitudes (issue #49)

- `apps/web/lib/rate-limit.ts` mantiene ventanas fijas en memoria por ruta e identidad, elimina entradas caducadas en cada comprobación y permite inyectar el reloj y vaciar el estado desde tests. Es un límite por proceso y asume el único contenedor web actual; si se ejecutan varias réplicas, se debe mover a un almacenamiento compartido.
- Las IP se resuelven desde `X-Real-IP`, luego desde el último valor de `X-Forwarded-For` (Nginx Proxy Manager añade la IP real al final), y finalmente `unknown`. Nunca se confía en el primer valor de XFF.
- Límites de aplicación: crear viajes 10 por usuario cada 24 h; canje OAuth móvil 10/IP/min; ubicaciones 60/IP/min; búsqueda de viajes 120/IP/min (compartido por `GET /api/trips` y `/buscar`); actualizar perfil 20/usuario/h (en PATCH limita toda la actualización, incluido texto e imagen); disponibilidad de username 60/IP/min. Las respuestas API con exceso usan 429 y `Retry-After` en segundos; `/buscar` muestra un aviso localizado y omite la consulta.
- La creación de viajes cuenta y añade el viaje dentro de una transacción serializada con `pg_advisory_xact_lock(hashtextextended(userId, 1))`; el conteo usa `now()` de PostgreSQL y el límite de las últimas 24 horas, así que solicitudes concurrentes no rebasan el máximo. El endpoint API responde 429 con `Retry-After` hasta que expire el viaje más antiguo contado; la Server Action devuelve el mensaje localizado correspondiente. No requiere migración.
- El limitador en memoria barre entradas como máximo cada 60 segundos, salvo una pasada al llegar al tope de 50.000 claves; si sigue lleno, descarta las claves más antiguas por orden de inserción. El PATCH móvil y la acción web comparten la clave de cuota de perfil, por lo que conjuntamente permiten como máximo 20 actualizaciones por usuario y hora.
- Recomendación operativa: añadir `limit_req` en el proxy frontal para amortiguar tráfico abusivo antes de Next.js. Esta tarea no modifica la configuración del proxy; deben mantenerse límites coherentes con los de aplicación.

## Límite de cuerpos de la API (issue #47)

- `apps/web/lib/http/read-body.ts` procesa JSON y multipart con un límite de bytes: 16 KB para JSON por defecto, 256 KB para crear viajes y 6 MB para actualizar el perfil móvil. Creación admite hasta 20 enlaces de 2.000 caracteres y una descripción de 3.000; 256 KB deja margen para codificación UTF-8 de URLs legítimas largas. Content-Length superior al límite se rechaza con 413 antes de leer el stream; si falta o infravalora el tamaño, se cuentan los chunks y se cancela la lectura al cruzar el límite.
- JSON o multipart malformado responde 400. La ruta `/api/mobile/profile` permite solicitudes sin Content-Length porque aplica el mismo límite de 6 MB al stream antes de llamar a `formData()`; el cliente Expo existente puede seguir enviando FormData sin depender de una cabecera de longitud.
- Todas las llamadas `request.json()` y `request.formData()` de Route Handlers bajo `apps/web/app/api` se sustituyen por el helper acotado. Los Route Handlers restantes no leen cuerpos.
- El proxy frontal también debe tener un límite superior compatible con los 6 MB permitidos por el perfil (por ejemplo, `client_max_body_size 7m` en Nginx); su configuración queda fuera de esta tarea.

## Validación de parámetros de búsqueda (issue #46)

- `packages/shared/src/trips.ts` exporta un contrato de búsqueda que valida de forma independiente origen, destino, fechas exactas y mes flexible. Las fechas deben ser ISO reales y la vuelta no puede preceder a la ida.
- `GET /api/trips` responde 400 con `message` y `errors` cuando los filtros de búsqueda o sus valores repetidos no son válidos. La web descarta parámetros de búsqueda inválidos o repetidos y muestra el aviso existente de filtros inválidos.
- `findTripCardPage` ignora fechas y meses ISO inválidos aunque se invoque directamente. La ruta PATCH de solicitudes responde 404 ante un `requestId` que no sea UUID antes de acceder al repositorio de viajes.
- Sin cambios en la app móvil: se mantiene compatible el contrato que envía sus búsquedas exactas y flexibles.

## Viajes expirados: baja por parte del creador

- Se añadió `POST /api/trips/[slug]/archive`, accesible desde sesión web o token móvil. Solo el creador puede dar de baja el viaje.
- `archiveTrip` bloquea el viaje durante la operación, cambia su estado a `archived` y cambia membresías `approved` y solicitudes `pending` a `expired`. El registro y la conversación no se eliminan.
- Los viajes expirados dejan de aceptar incorporaciones y cambios que requieren que el viaje siga publicado. Los integrantes previos conservan el chat en modo de solo lectura.
- El viaje expirado puede seguir consultándose. Ya no se muestran participantes activos.
- La web y Expo Go tienen el control **Dar de baja viaje** y un diálogo propio de confirmación. En web el cursor indica que el control es pulsable.

## Abandonar un viaje

- Se añadió `POST /api/trips/[slug]/leave`, también compatible con sesión web y token móvil.
- `leaveTrip` solo permite salir a una persona con membresía `approved`. El creador no puede abandonar su propio viaje. La operación bloquea el viaje, cambia la membresía a `left` y crea un mensaje informativo del sistema dentro de la transacción.
- El contenido del aviso usa el nombre visible o, si no existe, el nombre de usuario: «X ha abandonado el grupo».
- Quien sale deja de contar como integrante, conserva el historial del chat en modo de solo lectura y puede volver a unirse si el viaje continúa publicado y tiene plazas.
- La web y Expo Go muestran un diálogo propio para confirmar el abandono. Los avisos del chat se muestran centrados y con estilo de sistema.

## Avisos cuando alguien se une

- Cuando una incorporación pública se aprueba inmediatamente, se crea en el chat el aviso «X se ha unido al grupo».
- Cuando una solicitud privada se acepta, se crea el mismo aviso al aprobarla. Una solicitud aún pendiente no genera aviso de incorporación.
- Los endpoints de unión y aprobación notifican a los suscriptores del chat para que web y móvil actualicen la conversación en tiempo real.
- Las notificaciones existentes de incorporación y la entrega push siguen funcionando.

## Modelo y acceso al chat

- `trip_participant_status` incluye `expired` y `left`. `expired` representa integrantes retirados por la expiración del viaje; `left` registra una salida voluntaria.
- Los mensajes tienen el campo `kind`, con valores `message` y `system`. Los mensajes normales usan `message` por defecto.
- Las personas con membresía `left` pueden leer el chat, pero el servidor rechaza nuevos mensajes. El control de composición también se oculta en las interfaces.
- La lista de conversaciones conserva los chats de integrantes que salieron y de participantes de viajes expirados.
- El estado de membresía compartido incluye `left`, para que API, web y móvil presenten correctamente la opción de reingreso o el acceso al historial.

## Compatibilidad de Expo Go

- Se declaró `@babel/plugin-transform-react-jsx@7.29.7` como dependencia de desarrollo explícita de la app móvil. Esto corrige el error de Metro/Babel que indicaba que no podía resolver el plugin.
- Se actualizó `pnpm-lock.yaml` y se comprobó que Expo puede generar el bundle iOS sin ese error.

## Migraciones

- `packages/database/drizzle/0014_expired_trip_members.sql`: incorpora el estado `expired`.
- `packages/database/drizzle/0015_past_dark_phoenix.sql`: incorpora el estado `left`, el enum `message_kind` y el campo `messages.kind`.
- El journal y snapshots Drizzle correspondientes están en `packages/database/drizzle/meta/`.

## Archivos principales

- Persistencia y reglas: `packages/database/src/schema.ts`, `packages/database/src/trips.ts`, `packages/database/src/chat.ts`.
- Contratos compartidos: `packages/shared/src/trips.ts`, `packages/shared/src/chat.ts`.
- Rutas: `apps/web/app/api/trips/[slug]/archive/route.ts`, `apps/web/app/api/trips/[slug]/leave/route.ts`, `apps/web/app/api/trips/[slug]/join/route.ts` y `apps/web/app/api/trips/[slug]/requests/[requestId]/route.ts`.
- Interfaz web: `apps/web/app/viajes/[slug]/trip-membership.tsx`, `apps/web/app/viajes/[slug]/trip-chat.tsx` y `apps/web/app/mensajes/[slug]/page.tsx`.
- Interfaz móvil: `apps/mobile/app/trips/[slug].tsx`, `apps/mobile/components/trip-chat.tsx`, `apps/mobile/lib/auth-context.tsx`.
- Cliente API móvil: `packages/api-client/src/index.ts`.

## Verificación y despliegue

- `corepack pnpm typecheck` pasó después de implementar la baja, la salida y los avisos de chat.
- `expo export --platform ios` generó correctamente el bundle Expo con el plugin Babel añadido.
- Se reconstruyeron y desplegaron `web` y `mobile-dev` con Docker Compose. La migración 0015 se aplicó junto al despliegue de salida/unión.
- En la última comprobación, web, base de datos y Metro estaban saludables; la web respondía HTTP 200 y `/expo` redirigía al túnel Expo activo.
- URL de Expo Go: <https://viajes.llucbosch.com/expo>.

## Barra de navegación móvil como isla flotante (2026-11-30)

- `apps/mobile/components/floating-tab-bar.tsx`: la barra se posiciona en absoluto sobre el contenido (sin franja reservada) y el `BlurView` se recorta dentro de una cápsula con `overflow: hidden`, eliminando el fondo blanco cuadrado. Pestaña activa en forma de píldora.
- `apps/mobile/lib/tab-bar-inset.ts`: constantes de altura y `useTabBarInset()` para que los scrolls de las pestañas reserven espacio inferior; `ProfileEditor` solo lo aplica dentro de las pestañas.
- Typecheck, lint y tests en verde. Desplegado `mobile-dev` (healthy). Verificado a través del proxy local: web HTTP 200 y `/expo` → 302 al túnel Expo. Desde el propio servidor el dominio público no respondía (timeout de conexión al 443).
- Animación de selección (2026-11-30): la burbuja azul de la pestaña activa se desliza y redimensiona con un muelle de Reanimated; los anchos de las pestañas usan el mismo muelle para ir sincronizados y la etiqueta activa aparece con fundido. Respeta "Reducir movimiento" del sistema. Typecheck, lint, tests y `expo export --platform ios` en verde; `mobile-dev` redesplegado (healthy), web 200 y `/expo` → túnel Expo vía proxy local.

## Expo Go: cierre al abrir y URL estable del túnel (2026-11-30)

- **Cierre al iniciar:** la animación de la barra era el primer código que ejecutaba Reanimated en tiempo de ejecución (NativeWind solo lo carga si se usan animaciones), coincidiendo con el cierre nativo sin error JS en Metro. Se reescribió con `Animated` del núcleo de React Native (sin módulos nativos extra), con el mismo efecto. Además se alinearon las dependencias Expo con la versión de SDK que espera Expo Go (`expo` 58.1, `expo-router` 58.0.33, `react-native-safe-area-context` 5.11, etc.; `expo install --check` limpio).
- **URL estable del túnel:** el túnel de cuenta de Expo genera un host aleatorio (`c-…-<aleatorio>.on.expo.app`) en cada arranque, por eso el proyecto guardado en Expo Go quedaba en gris. `apps/mobile/scripts/start-server.mjs` usa ahora el túnel anónimo con subdominio fijo (`EXPO_TUNNEL_SUBDOMAIN` en `deploy/.env`, no versionado) → `https://<subdominio>.boltexpo.dev`, que se mantiene entre reinicios y despliegues. Healthcheck, `/expo` y la lista de retorno OAuth móvil aceptan `boltexpo.dev`.
- `scripts/deploy.sh` verifica a través del proxy local (`curl --resolve … 127.0.0.1`) porque el servidor no alcanza su propia IP pública.
- Verificado: typecheck, lint, tests y `expo export --platform ios` en verde; web healthy; `mobile-dev` healthy; `/expo` → `exp://<subdominio>.boltexpo.dev/`; tras `docker restart` la URL es idéntica y el manifiesto responde 200.

## Revisión de UI de la app móvil (2026-12-02)

Implementado el handoff `design-plans/ui-review-app-2026-12-02.md` (UI-001 a UI-015), un commit por grupo de la secuencia (`720bb08` … `64c3d60`). Detalle completo, desviaciones y validación en la sección "Completion evidence" del handoff.

- **Tokens y campos:** `brand-700` (inexistente) → `brand-600`; inputs de perfil a `h-14`; username fijo como dato de solo lectura con candado.
- **Iconografía:** Feather en toda la app (MaterialCommunityIcons solo para avión y cama en enlaces de reserva); fuera los glifos Unicode, los emoji y los iconos dibujados con `View`.
- **Formato compartido:** `packages/shared/src/format.ts` (`formatPrice`, `formatPlaces`, `formatParticipants`, `formatDateRange`) con plurales en 8 idiomas. `priceFrom` recibe el precio ya formateado; web (`trip-card.tsx`, `viajes/[slug]/page.tsx`) y app actualizadas a la vez.
- **Chat:** abre en el último mensaje y sigue los nuevos salvo si se lee historial; separadores de día y agrupación (`packages/shared/src/chat-timeline.ts`); cabecera con viaje, integrantes y campana; botón de envío con estados claros.
- **Detalle:** chat primero en la tarjeta de estado; abandonar o finalizar al final como acción `ghost` destructiva (confirmaciones intactas); precio y plazas con formato; créditos de la foto legibles bajo la portada.
- **Buscador de Inicio:** el botón ya no se deshabilita en silencio; indica qué falta y enfoca el primer campo. El placeholder de destino es una instrucción y no se preselecciona "Cualquier lugar".
- **Crear viaje:** sin hueco en el paso 2, sufijo "€ por persona", enlaces numerados con etiquetas visibles y validación por campo, `publishError` y salto al paso con error de servidor.
- **Accesibilidad:** nombres y roles en atrás, filas, integrantes, solicitudes y selector de ubicación; calendario con objetivos de 44 pt; `components/avatar.tsx` con alternativa si falla la imagen.
- **Pulido:** tarjetas finalizadas legibles con badge e icono; hero y cabeceras más compactos; lista de Mensajes con fechas relativas.

### Verificación y despliegue

- `corepack pnpm typecheck`, `lint` y `test` (shared 44, mobile 8, web 12) en verde; `expo export --platform ios` OK; greps de clases inexistentes y glifos sin resultados.
- `scripts/deploy.sh all`: web (con migraciones) y `mobile-dev` reconstruidos y healthy. Vía proxy local: web HTTP 200 y `/expo` → 302 a `exp://viajeroshub-b3427f4329.boltexpo.dev/` (manifiesto 200).
- Web comprobada en el HTML renderizado: "1 plaza disponible", "Desde 6464 €" y detalle con "Plazas" y "6464 €".
- **Pendiente en dispositivo:** repetir las capturas C1–C11 en iPhone (Expo Go), una pasada en Android, VoiceOver/TalkBack y iPhone SE. No se ha podido verificar visualmente la app en este entorno.
- **Decisiones abiertas de producto:** atribución con botón de info en tarjetas (hoy, línea siempre visible) y copy del hero para que "Buscar viajes" quepa sin scroll en 375 x 667.
- **Corrección posterior (`03141e4`):** Expo Go fallaba al renderizar las tarjetas ("undefined cannot be used as a constructor" en `formatPlaces`) porque Hermes no implementa `Intl.PluralRules`. Los tests pasaban en Node. Ahora el plural usa reglas explícitas (`isSingular`: `fr` trata 0 y 1 como singular; el resto, solo 1; `pt` sigue a pt-PT), con un test que lo compara con `Intl.PluralRules` en Node y otro que simula su ausencia. `chatDayKey` usa los métodos de `Date` en lugar de `formatToParts`. Redesplegado: web 200 y `/expo` → túnel.

## Revisión de UI de la web (2026-12-03)

Implementado el handoff `design-plans/ui-review-web-2026-12-03.md` (UI-001 a UI-018), solo web por excepción acordada a la regla 11 (`apps/mobile` sin cambios). Commits `c149c37` … `383269c`. Detalle, matriz de validación y desviaciones en la sección "Completion evidence" del handoff; capturas en `design-plans/evidence/web-*.png`.

- **Cascada y foco:** estilos base en `@layer base`; los CTA azules vuelven a tener texto blanco, los botones su peso y el foco un contorno azul de 2 px (4,5:1).
- **Contraste y cabecera:** texto pequeño a AA; selector de idioma sin borde con iconos SVG; «Crear viaje» activo sin anillo.
- **Estructura:** `PageHeader` y `PageContainer` comunes; `LocalTime` para horas en la zona del navegador.
- **Crear viaje:** una tarjeta por paso con ayuda, enlaces con etiquetas y validación por campo, revisión con formato y errores de publicación seguros. Corregido un fallo previo: «Siguiente» en el paso 4 publicaba sin revisión.
- **Detalle, chat, notificaciones y perfil:** chat primero y salida al final; chat a altura de pantalla con separadores, reintento y campana con `aria-pressed`; «Sin leer» accesible; Instagram como `@usuario`.
- **Inicio:** accesos rápidos con filtros reales. Decisión del propietario: «Desde España», «En julio», «Sin destino» y «Últimos viajes» (Baleares y Verano no son expresables con el contrato actual).
- **Componentes:** combobox con `aria-activedescendant`, calendario de 44 px que cabe a 360 px, avatar con inicial si falla la imagen, tarjeta con un único crédito, iconos SVG en lugar de emoji.
- **Datos:** fotos curadas para Costa de Marfil e Islandia y filtro de fotos no paisajísticas ampliado (también cambió Bangladés).
- **Shared (aditivo):** claves i18n nuevas en 8 idiomas e `instagramHandleFromUrl` con tests.

### Verificación y despliegue

- `corepack pnpm typecheck`, `lint`, `test` (shared 49, mobile 8, web 12) y `build` en verde.
- `scripts/deploy.sh all` y después `scripts/deploy.sh web`: web healthy, HTTP 200 vía proxy local; `/expo` → 302 a `exp://viajeroshub-b3427f4329.boltexpo.dev/`.
- Validación con Chromium (imagen Docker de Playwright, fuera del repo) y axe-core contra producción con una sesión temporal ya eliminada. Sin verificar: lectores de pantalla, zoom 200 %, Safari/Firefox, varios estados de participación del detalle.
- Incidencia: durante la validación se publicaron por error dos viajes de prueba («Bastia») por el fallo de «Siguiente»; se borraron enseguida.

### Seguimiento (2026-12-04)

- **Favicon:** `/favicon.ico` daba 404 en la primera visita (era el error de consola de Inicio). Ahora `app/icon.svg` declara el icono y `/favicon.ico` sirve el mismo SVG.
- **Textos fijos traducidos (8 idiomas):** `alt` del avatar, etiqueta del calendario, errores y aviso de configuración de `/acceso`, toda la página `/movil/acceso` (la que abre la app para iniciar sesión) y «Perfil actualizado.».
- **Fotos de país:** revisión visual de las 249 (hojas en `design-plans/evidence/countries-photos-*.png`). 114 eran mapas, satélite, cuadros, sellos, documentos, banderas o actos oficiales. Ahora usan el banner de Wikivoyage del país (Wikidata P948) o una foto concreta de Commons, todas con licencia comprobada. Catálogo en `packages/database/src/curated-country-images.ts` (117 países). Puerto Rico: Fuerte San Cristóbal a color. Se usan miniaturas estándar de Commons porque los originales devuelven 429 al descargarlos en serie.
- **Etiqueta de la campana del chat:** se mantiene fija con `aria-pressed` (decisión del propietario).
- **Prompt para la app:** `design-plans/prompt-app-2026-12-04.md` (lógica de Crear viaje en shared, Instagram como `@usuario`, textos fijos y notificaciones en la app).
- Typecheck, lint, tests y build en verde. `scripts/deploy.sh all`: web 200, `/expo` → túnel; el seed importó 110 + 4 fotos.

## Paridad de la app con la revisión web y lógica compartida (2026-12-04)

- **Crear viaje, lógica compartida (`709703c`):** `linkFieldErrors`, `createTripErrorStep` y la tabla de pasos (`CREATE_TRIP_STEP_BY_FIELD`) pasan de `apps/mobile/lib/create-trip.ts` a `packages/shared/src/create-trip.ts`, con sus tests. La web (`apps/web/app/crear/trip-form.tsx`) borra su copia (`stepByField`, `linkErrors`, `firstErrorStep`) y usa `linkFieldErrors` y `createTripFieldErrorStep`. Esta última conserva exactamente la semántica de la antigua `firstErrorStep` (solo nombres de campo), de modo que la web no cambia de comportamiento.
- **Perfil (`c0dabea`):** el campo Instagram muestra `@usuario` con `instagramHandleFromUrl`, la ayuda `instagramHint` (visible y como `accessibilityHint`) y un teclado normal (el de URL de iOS no muestra la «@»). El servidor sigue aceptando usuario o URL y guarda la URL normalizada.
- **Textos fijos (`1016692`):** acceso, retorno de Google, errores de sesión de `lib/auth-context.tsx` (traducidos al lanzarse mediante una referencia a `t`), mensajes del editor de perfil, cabecera de perfil público en carga y los «Error» genéricos de detalle y chat. Claves reutilizadas: `accessErrorGeneric`, `accessErrorCallback`, `photoSizeError`, `profileSaved`, `traveler` y `retry`. Claves nuevas en 8 idiomas: `sessionExpired`, `accessCodeInvalid`, `accessRequestExpired`, `accessCodeMissing`, `accessFailedTitle`, `usernameChooseAvailable`, `photoRequired`, `profileSaveError`, `unexpectedError` y `usernamePlaceholder`. Quedan en español solo los errores de desarrollo (`useAuth debe usarse dentro de AuthProvider.`) y los mensajes que devuelve el servidor.
- **Notificaciones (`7e64026`):** las no leídas se anuncian con «Sin leer» (`unread`) en la etiqueta accesible, en negrita; las leídas van en `font-medium slate-700`. El punto es decorativo, «Marcar todas como leídas» solo aparece si hay alguna sin leer y la fecha sigue en la zona horaria del dispositivo. Se usa el `Avatar` con alternativa y se añaden roles a aceptar y rechazar.
- **Fotos panorámicas:** 96 de las 117 fotos curadas son banners de ~7:1 (1920×274 px). Simulación de `resizeMode="cover"` con Chromium a 3x (`design-plans/evidence/app-banner-crop-simulation.jpg`, Band-e Amir y Albania):
  - Tarjeta (400×128 pt): buen encuadre y nitidez.
  - Portada del detalle (440×260 pt): encuadre correcto pero algo blanda, por la resolución del original (300 px de alto).
  - No se cambió el código: el recorte no queda mal y la falta de nitidez no se arregla en la app sin tocar los datos.
- **Verificación:** `corepack pnpm typecheck`, `lint`, `test` (shared 55, mobile 4, web 12) y `build` en verde; `expo export --platform ios` OK. `scripts/deploy.sh all`: web y `mobile-dev` healthy; vía proxy local, web 200, `/expo` → 302 a `exp://viajeroshub-b3427f4329.boltexpo.dev/` (manifiesto 200).
- **No verificado:** la app en dispositivo (iPhone o Android), VoiceOver y TalkBack. La web del asistente de Crear solo se comprobó con typecheck, lint y build (sin prueba con sesión).

## Acceso móvil con confirmación (2026-12, issue #43)

- **Qué cambia:** abrir `/movil/finalizar` o `/movil/acceso` con sesión web ya no emite ningún código. `/movil/acceso` muestra «Autorizar la app ViajerosHub en este dispositivo» con la cuenta y el destino, y solo el POST de ese formulario a `/movil/finalizar` crea el código (con comprobación de origen y 303 a la app). Un GET a `/movil/finalizar` solo redirige a la confirmación.
- **Destinos aceptados (`getSafeMobileReturnUrl`):** por defecto solo `viajeroshub://auth/callback`. Para Expo Go se aceptan, con la ruta exacta `/--/auth/callback`, los orígenes `exp://` o `exps://` de `MOBILE_AUTH_DEV_RETURN_URLS` (lista separada por comas, p. ej. `exp://192.168.1.200:8081`) y el host exacto del túnel que contiene `EXPO_TUNNEL_FILE` (el mismo archivo que usa `/expo`). Ya no se aceptan `*.on.expo.app` ni `*.boltexpo.dev` en general.
- **Despliegue:** el entorno de pruebas ya define `EXPO_TUNNEL_FILE` en `deploy/compose.yml`, así que Expo Go sigue funcionando sin cambios en `deploy/.env`. Un despliegue real no debe definir ni `MOBILE_AUTH_DEV_RETURN_URLS` ni `EXPO_TUNNEL_FILE`.

## Cerrar sesión en todos los dispositivos (2026-12, issue #44)

- **Qué hace:** revoca todas las sesiones de la app del usuario (`mobile_sessions`), incluida la actual. Desde la web, botón en `/perfil` (acción de servidor que solo usa el usuario de la sesión web); desde la app, en la pantalla de perfil, con confirmación; por API, `POST /api/mobile/auth/logout-all` con Bearer (401 sin token válido, 204 si revoca). El cierre de sesión web normal no toca las sesiones de la app.
- **Limpieza:** al canjear un código (`/api/mobile/auth/exchange`) se borran las sesiones y los códigos caducados; si falla, el acceso sigue.
- **App:** si la revocación falla (sin red), la sesión local se mantiene y se muestra el error; si va bien, borra la sesión local y el token de notificaciones.

## Límites de cuerpos HTTP (2026-12, issue #47)

- Las lecturas de cuerpos en Route Handlers usan `readJsonBody` o los helpers de `readFormData` de `apps/web/lib/http/read-body.ts`, que limitan el tamaño antes de parsearlo. El formulario de confirmación móvil (`POST /movil/finalizar`) acepta `multipart/form-data` y `application/x-www-form-urlencoded` con un máximo de 16 KB; los formularios malformados responden 400 y los cuerpos mayores responden 413.
- El helper consume el stream en fragmentos, cancela el lector al terminar o fallar y pasa el buffer recogido directamente al parser de `Response`.

## Enfriamiento al unirse a viajes (issue #48)

- `joinTrip` bloquea la fila de membresía existente y comprueba su `respondedAt`: quien abandonó espera una hora para volver a unirse y quien recibió un rechazo espera siete días para volver a solicitarlo. Las solicitudes que siguen pendientes mantienen el resultado duplicado existente y no generan otra notificación.
- Se permiten como máximo 10 registros de participación por usuario cuya `requestedAt` esté dentro de la última hora. Un advisory lock transaccional por usuario serializa las incorporaciones entre viajes distintos para que solicitudes simultáneas no superen el límite.
- Las comprobaciones y marcas temporales usan el reloj de PostgreSQL. Los rechazos de enfriamiento responden HTTP 429 con un mensaje en español; al fallar la transacción no se crean mensajes de sistema, notificaciones ni pushes.
- Expo ya muestra el mensaje de error del cliente API en el detalle del viaje, también para respuestas 429; no hacen falta textos móviles nuevos.

## Sesión móvil caducada o revocada (issue #50)

- Las llamadas autenticadas de la app móvil centralizan el tratamiento de HTTP 401: se borra la sesión y el token push local, el estado cambia a `signedOut` y se muestra `sessionExpired` una sola vez aunque coincidan varias respuestas 401. El cierre local no intenta desregistrar el token push con una sesión inválida.
- Las respuestas HTTP 401 al conectar los streams de notificaciones y chat detienen la reconexión. Los demás errores reconectan con espera exponencial desde 3 segundos hasta 60 segundos; una conexión establecida reinicia la espera y desmontar o abortar limpia el temporizador.
- El arranque conserva el manejo anterior de una sesión caducada: limpia la clave de sesión y abre el acceso sin mostrar un aviso adicional.

## Push vinculadas a la sesión móvil (issue #65)

- `push_devices.mobile_session_id` identifica la sesión Bearer que registró el token. La FK `ON DELETE CASCADE` elimina el dispositivo al cerrar esa sesión o al depurar sesiones caducadas; `getPushDeliveries` exige además que la sesión siga vigente (`expires_at > now`). Los registros anteriores quedan con `mobile_session_id = NULL` y dejan de recibir push; no se migran ni se borran en masa.
- `POST /api/notifications/push-token` requiere una sesión Bearer móvil activa. Una cookie web no acredita un dispositivo móvil, por lo que responde 401 (`Se requiere una sesión móvil activa.`) aunque haya sesión web; `DELETE` conserva la autenticación de usuario existente para permitir retirar tokens.
- El upsert reasigna el token Expo a la sesión Bearer más reciente, incluso si antes pertenecía a otro usuario o sesión. La app móvil ya obtiene y registra el token en cada arranque autenticado desde `NotificationsProvider`; la migración no requiere cambios en la app.
- Orden de despliegue: aplicar primero la migración aditiva 0018 y después desplegar la web que requiere la columna y filtra entregas. La migración conserva filas existentes como legacy y no ejecuta borrados masivos. El cliente móvil no necesita actualización para el cambio de API.

## Acciones desactivadas tras la vuelta (issue #67)

- `getTripDetail` expone `returnDateIsPast` usando el reloj PostgreSQL en `Europe/Madrid`, y `GET /api/trips/[slug]` lo devuelve. El contrato Zod aplica `false` cuando una versión anterior de la API no envía el campo, para mantener compatibilidad con clientes móviles ya instalados.
- En web y móvil se conserva la ficha y el historial del chat, pero se ocultan las acciones para unirse o aceptar solicitudes y se desactiva el envío de mensajes. La interfaz muestra «Este viaje ya ha terminado» en los ocho idiomas; las escrituras del servidor siguen respondiendo 409 (`trip_unavailable`) como respaldo. No requiere migración.

## Recuento de miembros en filtros de búsqueda (issue #74)

- `findTripCardPage` calcula primero si son válidos el rango de fechas y el mes, y separa los filtros base de los que dependen de integrantes o plazas. El total usa `member_counts` agrupado y limitado a viajes candidatos solo cuando hay filtros de integrantes/plazas y ningún filtro base selectivo: sin origen, destino concreto, fechas válidas, mes válido, `userId`, presupuesto ni límites de capacidad. En cualquier combinación selectiva —incluido solo origen con plazas— usa el recuento correlacionado de la consulta de `main`. La página también conserva ese recuento correlacionado para aplicar el filtro antes del `LIMIT` y reutiliza `row.approvedParticipantCount` para mostrar las plazas; no ejecuta una consulta agregada adicional por las tarjetas visibles. Sin filtros de integrantes/plazas el total cuenta viajes directamente.
- Se conserva la semántica: se cuentan integrantes `approved`; `expired` cuenta únicamente en viajes `archived`; el creador cuenta como una persona para mínimo/máximo y se resta al calcular plazas; capacidad `NULL` supera el mínimo de plazas disponibles; el valor de plazas mostrado en tarjeta sigue igual.
- Regresión en `apps/web/test/api/trip-filters.test.ts`: mínimo y máximo de integrantes, plazas mínimas, total con paginación, viajes publicados con registros `expired` (no se cuentan) y archivados (sí se cuentan), además de `origin + minAvailableSpots` para comprobar el total, las tarjetas y las plazas con el plan correlacionado.
- Comparación en una instancia PostgreSQL 17 temporal y privada, eliminada al terminar: mismo fixture sintético de 100.000 viajes y 300.000 membresías para la consulta equivalente a `minAvailableSpots >= 3` (`/buscar?plazasLibres=3`), en `main` y en la rama. Hay 98.000 viajes publicados, 2.000 archivados, destino `ES` en el 5 % de los viajes e índice `(trip_id, status)`; la página devuelve 13 filas. JIT desactivado, estadísticas analizadas, caché caliente tras la pasada inicial y configuración normal del planner (sin forzar `enable_seqscan` ni otros métodos). Tiempos de `EXPLAIN ANALYZE` en milisegundos:

  | Consulta                             | `main`, sin destino | Iteración 2, sin destino | `main`, destino `ES` | Iteración 2, destino `ES` |
  | ------------------------------------ | ------------------: | -----------------------: | -------------------: | ------------------------: |
  | Total                                |               219,0 |                    161,6 |                 25,8 |                      21,1 |
  | Página y recuento de las 13 tarjetas |                0,63 |                     0,82 |                 0,70 |                      0,67 |

- La primera versión que unía el agregado acotado también a la página tardó 143,2 ms sin destino y 44,0 ms con `ES` para la página: ordenaba y evaluaba candidatos antes del `LIMIT`. El híbrido de la iteración 2 recuperó la parada temprana de la página. En ese mismo fixture, el agregado agrupado con destino `ES` tardó 43,9 ms en el total frente a 25,8 ms con el recuento correlacionado de `main`; por eso la regla final extiende el plan correlacionado a todo filtro base selectivo, incluido origen, fechas, mes, usuario, presupuesto y capacidad. Para un caso sin esos filtros, el agregado del total agrupó una vez 98.000 filas de membresía y usó `Hash Left Join` (161,6 ms frente a 219,0 ms de `main`).
- La regla final aplica así los planes medidos: el total no selectivo con filtros de miembros conserva el agregado de 161,6 ms; un combo selectivo como destino `ES` conserva el recuento correlacionado de `main` (25,8 ms, contra 43,9 ms del agregado); el combo solo origen + plazas usa ese mismo recuento correlacionado y el test verifica el total y los valores de tarjeta. Los 25,8 ms son el plan correlacionado medido en `main`, que usa la misma expresión SQL elegida por la regla final; no es una pasada nueva de la rama. Los 0,67 ms de página corresponden a la iteración 2, previa a eliminar la consulta agrupada extra de tarjetas; en la implementación final cada tarjeta reutiliza el recuento seleccionado por la consulta de página. Los planes observados usan `(trip_id, status)` para los recuentos correlacionados y `(created_at, id)` para encontrar pronto las 13 filas de página.
- Limitaciones: fixture y esquema mínimos sintéticos, distribución uniforme de destinos (5 % `ES`) y página de 13 filas; cada cifra publicada es una única pasada de `EXPLAIN ANALYZE` tras calentar caché, mide ejecución del servidor y no incluye red, ORM ni concurrencia. No se midió por separado el combo de origen ni la página después de quitar la consulta adicional. Los tiempos no predicen producción; la selectividad real afecta al plan y a la mejora.
