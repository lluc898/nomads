# Implementaciones realizadas en la sesión

Documento de traspaso para continuar el trabajo de ViajerosHub. Resume las funciones implementadas, sus reglas de negocio, los puntos principales del código y el estado del despliegue.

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
