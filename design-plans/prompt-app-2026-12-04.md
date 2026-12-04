# Prompt para el agente de desarrollo de la app móvil (2026-12-04)

Contexto: la iteración de UI web del 2026-12-03/04 (`design-plans/ui-review-web-2026-12-03.md`) se hizo solo en web por excepción a la regla 11 de CLAUDE.md. Este prompt cierra la paridad en la app y elimina la lógica duplicada.

```text
Trabaja en el repositorio /home/lluc/apps/viajeroshub. Lee CLAUDE.md y, como contexto, la sección "Completion evidence" de design-plans/ui-review-web-2026-12-03.md (cambios ya hechos en la web el 2026-12-03 y 2026-12-04). Tu objetivo es llevar a la app (apps/mobile) la paridad pendiente y quitar la lógica de negocio duplicada entre web y app. Comprueba cada supuesto en el código antes de editar.

1. Lógica compartida de Crear viaje (prioridad alta):
   - Mueve `linkFieldErrors` y `createTripErrorStep` (con su tabla `stepByField`) de apps/mobile/lib/create-trip.ts a packages/shared (por ejemplo packages/shared/src/create-trip.ts, exportado desde index.ts), con sus tests (pásalos de apps/mobile/lib/create-trip.test.ts a packages/shared).
   - Usa la versión compartida en apps/mobile/app/(tabs)/create.tsx y en apps/web/app/crear/trip-form.tsx, que hoy tiene una copia local (`stepByField`, `linkErrors`, `firstErrorStep`). En la web solo cambia los imports y borra la copia; no cambies su comportamiento.
   - Sin APIs Intl que falten en Hermes.

2. Perfil: el campo Instagram de apps/mobile/components/profile-editor.tsx muestra la URL guardada. Usa `instagramHandleFromUrl` de @viajeroshub/shared para mostrar `@usuario`, y la clave `instagramHint` como ayuda. El servidor sigue aceptando usuario o URL y el formato guardado no cambia.

3. Textos fijos en español en la app: pásalos a i18n en los 8 idiomas, reutilizando las claves existentes cuando encajen (`accessErrorGeneric`, `accessErrorCallback`, `invalidLinkTitle`, `invalidLinkHelp`, `traveler`, `avatarAlt`…). Como mínimo: app/acceso.tsx ("No hemos podido iniciar sesión."), app/auth/callback.tsx ("No hemos recibido un código de acceso."), y los errores de lib/auth-context.tsx ("Tu sesión ha caducado.", "Google no ha devuelto un acceso válido.", "La solicitud de acceso ya no está disponible."). Busca más con grep de cadenas con tildes en app/, components/ y lib/. Toda clave nueva, en los 8 idiomas.

4. Notificaciones (app/notifications.tsx): hoy una notificación no leída solo se distingue por el fondo. Anuncia el estado con la clave `unread` en su accessibilityLabel, usa negrita para las no leídas y un peso menor para las leídas, y muestra "Marcar todas como leídas" solo si hay alguna sin leer (paridad con la web, UI-010). Formatea la fecha en la zona horaria del dispositivo, como ahora.

5. Comprueba en la app que la búsqueda y las tarjetas se ven bien con las fotos de país nuevas (packages/database/src/curated-country-images.ts): muchas son banners panorámicos de Wikivoyage, de proporción ~7:1. Si el recorte con object-cover queda mal en alguna pantalla de la app (tarjeta, portada del detalle), ajústalo en la app sin tocar los datos.

Reglas: no cambies el comportamiento de la web salvo el cambio de import del punto 1. No instales dependencias. Comparte contratos y validaciones en packages/shared. Textos en español de España, tono cercano pero profesional.

Al terminar: `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test` y `corepack pnpm build` en verde, además de `expo export --platform ios`. Haz commits pequeños en inglés e imperativo y `git push origin main`. Despliega con `scripts/deploy.sh all` (tocas packages/shared y la web). Verifica con `curl --resolve viajes.llucbosch.com:443:127.0.0.1` que la web responde 200 y que /expo redirige al túnel. Actualiza docs/implementaciones-sesion.md. No afirmes haber verificado en dispositivo, VoiceOver o TalkBack si no lo has hecho.
```
