# codex.md — Instrucciones para OpenAI Codex

## Contexto del proyecto

**ViajerosHub** es una plataforma web y móvil para organizar viajes grupales. Los usuarios publican viajes —por ejemplo, “Palma de Mallorca a Turquía, julio”— con enlaces a vuelos, hoteles y actividades. Otros usuarios pueden unirse, chatear y comprar directamente en los proveedores mediante enlaces de afiliado.

El objetivo del negocio es generar ingresos por comisiones de afiliados, no vender billetes ni gestionar pagos.

## Stack

- Turborepo + pnpm
- Next.js 16.x / React 19 / TypeScript
- Tailwind CSS v4 (shadcn/ui: planificado)
- Expo SDK 58 + React Native 0.88 + Expo Router + NativeWind
- PostgreSQL + Drizzle ORM
- Zod
- Redis + BullMQ (planificado)
- Vitest + Playwright (E2E de la web, en `apps/e2e`)
- ESLint + Prettier

Lo marcado como «planificado» todavía no está en las dependencias: no lo des por disponible.

## Reglas principales

1. Usa TypeScript estricto en todo el monorepo.
2. Comparte tipos, validaciones y lógica en `packages/shared`.
3. La web está en `apps/web`; la app móvil en `apps/mobile`.
4. Usa Drizzle para todas las consultas SQL.
5. Valida toda entrada externa con Zod.
6. Aplica permisos en el backend, nunca solo en la interfaz.
7. Los enlaces de afiliado se normalizan exclusivamente en el servidor.
8. Guarda URL original y URL de afiliado por separado.
9. Registra clics de afiliado para analítica y detección de fraude.
10. No añadas dependencias sin justificarlo.
11. Cada módulo de producto se desarrolla en web y en la app móvil durante la misma iteración, compartiendo contratos y validaciones. Una excepción debe acordarse explícitamente.

## Estructura esperada

```text
apps/web
apps/mobile
apps/e2e
packages/database
packages/shared
packages/api-client
packages/ui
```

## Tareas habituales

### Crear una feature

1. Define tipos y esquema Zod en `packages/shared`.
2. Crea o modifica el esquema Drizzle en `packages/database`.
3. Genera migración idempotente.
4. Implementa servicio/repositorio con permisos.
5. Expón endpoint o Server Action.
6. Implementa UI en web y, si aplica, en móvil.
7. Añade tests de unidad y, si es una ruta crítica, E2E.

### Convertir un enlace de afiliado

Planificado: todavía no existen las reglas de afiliado. Hoy se guarda la URL original, sin URL afiliada y pendiente de revisión.

1. Recibe URL del usuario.
2. Valida protocolo HTTPS y dominio.
3. Busca regla en `affiliate_rules` por dominio.
4. Aplica plantilla y parámetros de tracking.
5. Crea registro en `trip_links` con URL original y URL final.
6. Devuelve URL corta interna `/go/:id`.
7. Al hacer clic, registra el evento y redirige con 302.

### Buscador

- Origen y destino admiten ciudad, región o país.
- Debe funcionar la búsqueda con destino vacío.
- Debe funcionar la búsqueda por mes completo.
- La búsqueda no pide cantidad de viajeros: cada cuenta busca una plaza para sí misma.
- En la app móvil, el buscador vive en Inicio y no tiene una pestaña independiente.
- Al enviar una búsqueda en móvil se abre una pantalla nativa de resultados con un resumen compacto y la opción de modificar los filtros; el formulario completo no comparte pantalla permanentemente con el listado.
- Los criterios seleccionados se conservan al mostrar resultados tanto en web como en móvil.
- La interfaz comparte i18n para `es`, `en`, `ca`, `fr`, `de`, `it`, `pt` y `nl`; la selección manual persistida prevalece sobre la detección inicial por país/IP.
- Usa índices PostgreSQL y consultas eficientes.
- Devuelve resultados paginados con filtros y orden.
- La paginación de viajes usa un cursor estable por `createdAt` + `id`, nunca `OFFSET`; el total solo se calcula y muestra tras una búsqueda explícita. Las cargas posteriores no repiten el recuento.
- Origen y destino reutilizan el catálogo `countries`/`airports`; el origen exige país o aeropuerto y el destino admite además `anywhere` ("Cualquier lugar").
- La fuente mundial inicial es OurAirports. Se incluyen aeropuertos activos grandes, medianos, pequeños e hidroaeropuertos; no se muestran instalaciones cerradas, helipuertos ni balloonports.

## Estilo de código

- Componentes pequeños y con una responsabilidad clara.
- Server Components por defecto en Next.js; usa `"use client"` solo cuando haga falta.
- Nombres descriptivos en inglés para código y español para textos de UI.
- Evita `any`.
- Prefiere funciones puras y módulos testables.
- Maneja errores explícitamente; no uses try/catch vacíos.
- No uses comentarios obvios; documenta solo decisiones no evidentes.

## Seguridad

- Nunca confíes en datos del cliente.
- Valida sesión y rol en cada endpoint protegido.
- Escapa o valida URLs externas.
- Aplica rate limiting a acciones sensibles.
- No registres datos personales innecesarios.
- Cumple RGPD: consentimiento de cookies, política de privacidad y minimización de datos.

## Perfil de viajero

- Cada viajero elige un `username` público, único y en minúsculas.
- El `username` queda fijado en el primer guardado y no se puede cambiar desde producto.
- Tras el primer inicio de sesión, el viajero debe completar obligatoriamente el perfil antes de acceder a las áreas privadas; como mínimo debe reservar un `username` disponible.
- La disponibilidad del `username` se muestra durante la edición, pero la restricción única de PostgreSQL es la garantía definitiva frente a condiciones de carrera.
- Un perfil completo requiere `username` y foto; esta condición se comprobará antes de crear o unirse a un viaje.
- La foto parte de la cuenta de Google y puede sustituirse subiendo JPEG, PNG o WebP desde el dispositivo.
- Las fotos subidas se validan por contenido, se convierten a WebP cuadrado sin metadatos y se guardan en almacenamiento persistente.
- Instagram es opcional, se normaliza en servidor y es el único enlace social del perfil MVP.
- El correo nunca forma parte del perfil público.

## Creación de viajes

- Crear un viaje exige perfil completo, origen y destino del catálogo mundial y fechas exactas de ida y vuelta.
- El título se deriva del destino; descripción, presupuesto, tamaño del grupo y privacidad son configurables.
- Un viaje puede tener hasta 20 enlaces de reserva, cada uno con nombre y tipo `flight` o `accommodation`.
- Solo se aceptan enlaces HTTPS sin credenciales. Se conserva la URL original y la URL afiliada por separado.
- La interfaz nunca enlaza directamente al proveedor: usa `/go/:id`, comprueba acceso, registra el clic con IP hasheada y redirige.
- Los viajes publicados se muestran en el buscador por las mismas claves de país/aeropuerto usadas al crearlos.
- La sección de portada "Viajes que están tomando forma" consume viajes publicados reales de PostgreSQL; no usa tarjetas estáticas y cada tarjeta debe abrir un detalle existente.
- La portada limita esta sección a tres viajes y los presenta en un carrusel horizontal con `scroll snap`, adaptado a web y móvil.
- Las tarjetas de portada y resultados muestran la fotografía libre del país de destino con su atribución y licencia.
- En la app móvil, las tarjetas abren el detalle como pantalla nativa; el navegador solo se abre al visitar un proveedor externo.
- Unirse a un viaje público es inmediato; en uno privado crea una solicitud que solo puede aceptar o rechazar su creador.
- El creador cuenta dentro del aforo. La unión y la aceptación bloquean el viaje en transacción y nunca pueden superar `maxParticipants`.
- Los integrantes aprobados aparecen en el detalle y sus viajes se incluyen en `Mis viajes`.
- Solo el creador puede finalizar un viaje publicado. Finalizar cambia su estado a `archived`: nunca elimina el viaje, marca a los integrantes como `expired`, rechaza las solicitudes pendientes y bloquea nuevas uniones y apariciones en el buscador.
- Los viajes finalizados permanecen atenuados en `Mis viajes` para conservar el historial y siguen accesibles para su creador e integrantes actuales.
- Un integrante aprobado puede abandonar un viaje, pero el creador no. La membresía se conserva como `left` en vez de eliminarse para mantener trazabilidad y permitir una nueva solicitud posterior.
- El chat de un viaje finalizado o abandonado conserva el historial en modo de solo lectura. Las entradas y salidas aprobadas generan mensajes de sistema.
- Cada viaje tiene un chat persistente exclusivo para el creador y participantes aprobados; el permiso se valida en cada lectura y envío desde el backend.
- Los mensajes admiten hasta 1.000 caracteres, se muestran los 100 más recientes y se limitan a 20 envíos por usuario y minuto.
- El chat en tiempo real usa SSE y `LISTEN/NOTIFY` de PostgreSQL; no debe volver a sondeo periódico mientras esta infraestructura siga disponible.
- Las solicitudes, decisiones de acceso, nuevos integrantes y mensajes generan notificaciones persistentes. Los contadores en web y móvil se actualizan mediante SSE y `LISTEN/NOTIFY`, no mediante sondeo.
- Cada integrante puede silenciar los avisos de chat por viaje sin dejar de recibir los mensajes dentro del chat.
- Las push usan Expo Push Service y se prueban en una development build; Expo Go mantiene el centro interno pero no admite push remotas.

## Criterios de aceptación

- `pnpm typecheck`, `pnpm lint` y `pnpm test` pasan.
- La funcionalidad funciona en desktop y móvil.
- La interfaz web y la interfaz nativa consumen el mismo contrato de API y cubren el mismo flujo de producto cuando sea aplicable.
- Los estados de carga, error, vacío y éxito están cubiertos.
- La autorización está implementada en servidor.
- Si cambia el esquema, hay migración y datos de prueba coherentes.
- La UI sigue `design.md`.
