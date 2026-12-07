# UI review and implementation handoff — App móvil

Reviewed on: `2026-12-02`
Written against: `f172e5dbe16fe4de34c150f34d84e184a3bfda75` (`main`, working tree limpio)
Product classification: `App` (esta sesión). El producto completo es `Both`; la web queda fuera de alcance salvo los consumidores de contratos compartidos que se indican.
Platforms and stack: `iOS/Android nativa con Expo SDK 58, React Native 0.88.1, Expo Router 58, NativeWind 4.2.7 sobre Tailwind CSS 3.4, @expo/vector-icons (Feather), expo-blur, react-native-safe-area-context 5.11`

Veredicto: **Changes required before merge** — no hay bloqueantes de tarea, pero hay defectos verificados de tokens inexistentes, campos colapsados, iconos que parecen rotos y una búsqueda principal deshabilitada sin explicación.

## Objective

Revisar la app móvil de ViajerosHub en los recorridos principales (Inicio y búsqueda, detalle de viaje, creación de viaje, Mis viajes, Mensajes, chat del grupo y perfil) a partir de capturas reales de iPhone en Expo Go y del código que las genera. El resultado esperado es una app sin defectos visuales verificados, con iconografía coherente, formularios con etiquetas visibles, chat legible y jerarquía de acciones clara, manteniendo la identidad clara, azul y práctica del producto y la isla de navegación flotante ya implementada.

## Review scope

### Reviewed

- Inicio `app/(tabs)/index.tsx` + `components/home-search.tsx`, `location-picker.tsx`, `travel-date-picker.tsx`, `trip-card.tsx`: estado vacío del buscador, carrusel de destacados con scroll intermedio. Captura 1.
- Detalle de viaje `app/trips/[slug].tsx`: miembro aprobado de un viaje público, parte superior y scroll hasta el CTA del chat. Capturas 2 y 3.
- Crear viaje `app/(tabs)/create.tsx`: pasos 1, 2 y 3 con datos introducidos. Capturas 4, 6 y 7. Pasos 4 y 5 solo por código.
- Mis viajes `app/(tabs)/trips.tsx`: tres tarjetas, una finalizada. Captura 8.
- Mensajes `app/(tabs)/messages.tsx`: cinco conversaciones. Captura 9.
- Perfil `app/(tabs)/profile.tsx` → `components/profile-editor.tsx`: perfil existente con username fijo. Captura 10.
- Chat `app/messages/[slug].tsx` + `components/trip-chat.tsx`: mensajes de otros, propios y de sistema. Capturas 5 y 11.
- Isla flotante `components/floating-tab-bar.tsx`, `lib/tab-bar-inset.ts`, `app/(tabs)/_layout.tsx`.
- Tokens: `apps/mobile/tailwind.config.js`, `packages/ui/src/index.ts`, `design.md`.
- Revisión anterior `design-plans/ui-review-web-and-app-2026-11-11.md`: UI-001 a UI-007 constan como completados. No se repiten. Donde un hallazgo nuevo toca algo de ese alcance se indica.

Dispositivo de las capturas: iPhone de 1320 x 2868 px (clase 6.9", 440 pt de ancho), tema claro, tamaño de texto por defecto, Expo Go.

### Not reviewed

- Web (`apps/web`): fuera de alcance. Solo se comprobó que `apps/web/components/trip-card.tsx:103,120-121` y `apps/web/app/viajes/[slug]/page.tsx:256,261` consumen las mismas claves i18n que UI-008.
- `app/search-results.tsx`, `app/notifications.tsx`, `app/acceso.tsx`, `app/travelers/[username].tsx`, `app/auth/callback.tsx`: sin captura. Solo aparecen como consumidores en UI-001 y UI-003.
- Android, iPhone pequeño (375 pt), texto dinámico grande, VoiceOver/TalkBack, teclado abierto, modo reducido de movimiento, estados de carga/error/vacío en dispositivo: no verificados.
- Final del scroll con la isla flotante en Inicio y Mis viajes: las capturas muestran scroll intermedio, no el final.
- Pasos 4 y 5 de Crear viaje, solicitudes pendientes (vista del creador), viaje privado sin acceso y chat en solo lectura: solo por código.

### Evidence inspected

- 11 capturas de iPhone aportadas por el usuario (numeradas en este documento como C1–C11 en el orden del encargo: C1 Inicio, C2 Detalle arriba, C3 Detalle scroll, C4 Crear paso 1, C5 Chat otros, C6 Crear paso 2, C7 Crear paso 3, C8 Mis viajes, C9 Mensajes, C10 Perfil, C11 Chat propios/sistema).
- Código fuente citado con archivo:línea en cada corrección (líneas del commit indicado).
- `packages/shared/src/i18n.ts` (cadenas `es`) y `translate()` en `:1590-1599`.
- `grep` de clases `brand-700` (12 apariciones) y de glifos Unicode/emoji usados como icono (32 apariciones).

### Indicios del encargo que NO se confirman como defecto de producto

- **Botón flotante de engranaje** (C1–C11): ningún archivo de `apps/mobile` lo renderiza (`grep -i "gear|cog|settings"` sin resultados). Es el botón de herramientas de desarrollo de Expo Go, no está en la app y no aparecerá en una build de desarrollo ni de producción. Se oculta desde el menú de desarrollo de Expo Go. Para capturas de validación, ocultarlo o ignorarlo. No requiere cambios.
- **La isla flotante tapa contenido al final del scroll**: `lib/tab-bar-inset.ts:21-25` reserva `64 + max(insetInferior, 12) + 16` (114 pt en este iPhone) y Inicio (`index.tsx:68`), Crear (`create.tsx:126`), Mis viajes (`trips.tsx:49`), Mensajes (`messages.tsx:75`) y Perfil (`profile-editor.tsx:163-165`) lo aplican. C1 y C8 muestran un scroll intermedio, donde el solapamiento con una barra traslúcida es lo esperado. Queda como comprobación obligatoria en la matriz de validación, no como corrección.
- **"Abandonar viaje" sin confirmación**: sí la tiene (`Alert.alert` en `trips/[slug].tsx:131-140`). El problema real es de jerarquía y se trata en UI-007.
- **Avatar de "Lluc Bosch" como círculo azul sin inicial** (C2, C3, C11): el avatar alternativo del código es `bg-brand-50` con inicial (`trips/[slug].tsx:495-502`, `trip-chat.tsx:217-224`) y se vería azul muy claro, no azul saturado. El círculo azul uniforme indica que `participant.image` / `message.author.image` existe y es una imagen remota azul lisa (probablemente el avatar por defecto del proveedor de identidad). El círculo morado con "A" de Alex encaja con el mismo patrón. No se trata como defecto de UI. Ver la incertidumbre de UI-001.

### Verificación previa a la implementación (2026-12-02)

- `HEAD` = `f172e5d` (el mismo commit del handoff); el único cambio en el árbol era este archivo sin seguimiento. Todas las rutas, números de línea, clases (`brand-700` ×12, `h-13` ×2), glifos (32 apariciones), claves i18n (`anywhere`, `availablePlaces`, `priceFrom`, `loadError`, `tripTo`, `linkName`, `linkUrl`, `remove`, `back`, `change`) y consumidores web citados siguen siendo válidos.
- Iconos verificados en `@expo/vector-icons` 15.1.1: `MaterialCommunityIcons` incluye `airplane` y `bed-outline`; todos los nombres Feather del mapeo existen.
- UI-010: `api-client` (`apiError`) expone `errors`, y `POST /api/trips` devuelve `parsed.error.flatten().fieldErrors` indexado por campo de `CreateTripInput`. Se puede asignar cada error a su paso.
- UI-015: `TripConversationSummary` no expone el tipo del último mensaje (`lastMessageKind`); según la stop condition, la vista previa de los mensajes de sistema no se cambia.
- `i18n.test.ts:26` fija `priceFrom` = "From €450": el test se actualiza con UI-008 porque el contrato de la clave cambia a recibir un precio ya formateado.
- Sin desviaciones respecto al estado del repo.

## Product and design system

- Product type: app nativa iOS/Android (Expo), parte de un producto `Both`.
- Shared design owners: `packages/shared/src/i18n.ts` (textos, `translate`), `packages/ui/src/index.ts` (`colors`), `design.md` (paleta, escala, radios, accesibilidad).
- Web-specific owners: no aplica en esta sesión, salvo los consumidores i18n de UI-008.
- App-specific owners: `apps/mobile/tailwind.config.js` (solo define `brand.50`, `brand.500`, `brand.600` y `accent`), clases de NativeWind por pantalla, `components/*`, `@expo/vector-icons` (`Feather`, ya usado en `floating-tab-bar.tsx:1` y `create.tsx:1,412-416`).
- Governing design sources: `design.md` (paleta `:49-63`, tipografía con caption de 12–13 px `:67-80`, radios y espaciado `:86-90`, tarjeta de viaje `:111-130`, estados `:156-162`, accesibilidad con 44x44 y 4.5:1 `:242-250`, copy `:252-258`), `CLAUDE.md` (UX y accesibilidad, español de España, sin dark patterns).
- Existing tokens/components/variants to reuse: `brand-50/500/600`, `slate-*` neutros, `red-600/700` para destructivo, `green-700` para éxito; `Feather` de `@expo/vector-icons`; `EmptyState`, `ErrorState` y skeletons de `components/content-state.tsx`; `SegmentedRadio`, `FieldLabel` y `ReviewRow` locales de `create.tsx`; altura de input `h-14` (usada en `create.tsx:204,213,233,249` y `location-picker.tsx:106`); `useTabBarInset`.
- Explicit exceptions: la isla flotante de cinco destinos es una decisión aprobada en la revisión anterior (aclaración del 2026-11-12) y difiere de `design.md:206-213` (cuatro pestañas). No se cambia.

## Executive summary

La base es sólida: la paleta, los radios, las tarjetas, el progreso por pasos y la isla flotante son coherentes y legibles. Los problemas vienen de cuatro causas comunes:

1. **Clases que NativeWind ignora en silencio**: `brand-700` no existe en `tailwind.config.js` y `h-13` no existe en la escala de Tailwind 3. Por eso hay iconos y etiquetas en negro donde se esperaba azul, y campos de perfil colapsados con el texto recortado.
2. **Iconos dibujados a mano o con glifos Unicode/emoji**: rectángulos con borde que parecen iconos rotos (Mensajes, CTA del chat), lupas y glifos de calendario diminutos y poco reconocibles, y emoji en color (🔔, ✈️, 🏨) que rompen el estilo de línea de la isla.
3. **Flujos sin explicación**: el botón "Buscar viajes" está deshabilitado sin indicar el motivo, aunque el placeholder "Cualquier lugar" sugiere que el destino ya está resuelto.
4. **Chat y detalle con jerarquía mejorable**: título duplicado, el chat no identifica el viaje ni abre en el último mensaje, mensajes consecutivos sin agrupar, la acción destructiva arriba y la acción principal del miembro al final, y precios y plazas con formato inconsistente.

Orden recomendado: tokens y campos (UI-001, UI-002) → iconografía (UI-003) → búsqueda (UI-004) → chat (UI-005, UI-006) → detalle (UI-007) → formato compartido (UI-008) → formularios de creación (UI-009, UI-010) → tarjetas y accesibilidad (UI-011, UI-012) → pulido (UI-013 a UI-015).

| Priority |                   Verified defects | Implementation risks | Design recommendations |
| -------- | ---------------------------------: | -------------------: | ---------------------: |
| P0       |                                  0 |                    0 |                      0 |
| P1       |         3 (UI-001, UI-002, UI-003) |           1 (UI-005) |             1 (UI-004) |
| P2       | 4 (UI-006, UI-008, UI-009, UI-010) |           1 (UI-012) |     2 (UI-007, UI-011) |
| P3       |                         1 (UI-013) |                    0 |     2 (UI-014, UI-015) |

Total: 15 correcciones.

## Corrections

### UI-001 — Sustituir las clases de color inexistentes `brand-700` por el token documentado

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** App: iOS y Android
- **Surface and state:** Detalle de viaje (badge de visibilidad, icono de compartir, iniciales de avatar, enlaces de reserva), chat (nombre del autor, iniciales), isla flotante (etiqueta activa), perfil público de viajero.
- **User task affected:** Reconocer acciones e identidad visual de los elementos interactivos.
- **Observation:** `tailwind.config.js:7` solo define `brand.50`, `brand.500` y `brand.600`. Las 12 clases `text-brand-700` y `border-brand-700` no generan estilo y el texto cae al color por defecto (negro). En las capturas, el icono de compartir es negro (C2) cuando el código pretende azul, el badge "Público" es negro (C2), los nombres de autor del chat son negros (C5, C11) y la etiqueta activa "Inicio" / "Mensajes" / "Mi perfil" de la isla es negra junto a un icono azul (C1, C9, C10).
- **Evidence:** `apps/mobile/app/trips/[slug].tsx:184,187,236,381,497,539,542`; `apps/mobile/components/trip-chat.tsx:219,235`; `apps/mobile/components/floating-tab-bar.tsx:225`; `apps/mobile/app/travelers/[username].tsx:94,102`; `apps/mobile/tailwind.config.js:6-9`; `packages/ui/src/index.ts:1-11` (sin `brand700`); `design.md:49-60` (sin `brand-700`).
- **Impact:** Pérdida del color de marca en acciones y etiquetas, inconsistencia icono/etiqueta en la navegación primaria e intención de diseño que no se cumple sin que nada avise.
- **Root cause:** Uso de un tono no definido en el sistema de tokens.
- **Required correction:** Sustituir cada `text-brand-700` por `text-brand-600` y `border-brand-700` por `border-brand-600` (`brand-600` está documentado para "estados activos"). No añadir `brand-700` al config: `design.md` no lo define. Si el icono de compartir se rehace con Feather (UI-003), usar `color={colors.brand600}` o `#0857C9`. Añadir una comprobación de regresión: `grep -rnE "(text|bg|border)-brand-(100|200|300|400|700|800|900)" apps/mobile/app apps/mobile/components` debe devolver 0 resultados (anótalo en el handoff; un test o regla de lint no es obligatorio).
- **Reuse:** `brand-600` de `tailwind.config.js:7` y `colors.brand600` de `packages/ui`.
- **Affected files and consumers:** Los cuatro archivos citados; se heredan Inicio, Mis viajes y Mensajes vía `floating-tab-bar.tsx`.
- **Preserve:** El contraste de los badges sobre `bg-white/95` (`brand-600` sobre blanco es aproximadamente 6.2:1, cumple AA) y el resto de colores.
- **Acceptance criteria:**
  - [ ] No queda ninguna clase `brand-700` (ni otro tono no definido) en `apps/mobile`.
  - [ ] Icono de compartir, badge de visibilidad del detalle, nombres de autor del chat, iniciales alternativas y etiqueta activa de la isla se ven en `#0857C9`.
  - [ ] La etiqueta activa de la isla tiene el mismo color que su icono.
- **Validation:** iPhone en Expo Go, tema claro: Detalle (C2), Chat (C5), las cinco pestañas activas; el `grep` indicado.
- **Dependencies:** Ninguna.
- **Uncertainty:** Ninguna sobre el defecto. Avatares: confirmar con la URL de `participant.image` de "Lluc Bosch" que la imagen remota es realmente azul lisa. Si la URL falla o es SVG/no soportada, añadir `onError` que muestre la inicial alternativa (ver UI-012).
- **Stop condition:** Si producto quiere un tono más oscuro que `brand-600`, debe documentarse primero en `design.md` y `packages/ui`.

### UI-002 — Corregir la altura colapsada de los campos de perfil y mostrar el username fijo como dato de solo lectura

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** App: iOS y Android
- **Surface and state:** Pestaña Perfil (`profile-editor.tsx`), perfil existente y también la configuración obligatoria inicial (mismo componente).
- **User task affected:** Revisar y editar el perfil; elegir username en el primer acceso.
- **Observation:** En C10, los campos "@llu" e Instagram miden unos 28 pt de alto, el texto queda recortado y el "@" se desalinea respecto al valor. `h-13` no existe en la escala por defecto de Tailwind 3.4, así que NativeWind no aplica altura. Además, el username fijo se presenta dentro de un borde de input aunque no es editable: parece un campo roto.
- **Evidence:** `apps/mobile/components/profile-editor.tsx:216-236` (contenedor sin altura e input `h-13`), `:258` (Instagram `h-13`); `tailwind.config.js` sin `spacing` extendido; otros inputs usan `h-14` (`create.tsx:204`, `location-picker.tsx:106`).
- **Impact:** Texto recortado y aspecto de error en la pantalla de identidad. En el primer acceso el campo de username es obligatorio y queda igual de colapsado.
- **Root cause:** Clase de utilidad inexistente.
- **Required correction:** (1) Sustituir `h-13` por `h-14` en ambos inputs y dar `min-h-14` al contenedor del username (`:216`). Alinear el prefijo "@" verticalmente con `items-center` (ya presente) y `leading-6`. (2) Con `usernameIsFixed`, renderizar el username como texto de solo lectura (fondo `bg-slate-50`, sin aspecto de campo editable, `@username` en `text-slate-900 font-semibold`, icono `Feather lock` de 16 px en `slate-500`) seguido del texto existente `usernameFixed`. Exponer `accessibilityLabel` con "Nombre de usuario, @llu, no se puede cambiar". (3) Añadir `placeholderTextColor="#94A3B8"` al input de username, que hoy no lo tiene.
- **Reuse:** `h-14`, `FieldError`, texto `usernameFixed`, `Feather`.
- **Affected files and consumers:** `apps/mobile/components/profile-editor.tsx`. Consumidores: `app/(tabs)/profile.tsx`, `app/perfil-configuracion.tsx`.
- **Preserve:** Comprobación de disponibilidad, `usernameSchema`, aviso de username definitivo antes del primer guardado (`design.md:239`), "Cerrar sesión".
- **Acceptance criteria:**
  - [ ] Ambos campos miden al menos 56 pt y el texto se ve completo, centrado verticalmente y sin recortes con el tamaño de texto por defecto y con el más grande de iOS.
  - [ ] Con username fijo no se muestra como input editable y VoiceOver lo anuncia como no modificable.
  - [ ] En la configuración obligatoria el input sigue siendo editable y el estado de disponibilidad funciona.
- **Validation:** iPhone de C10; Configuración de perfil con una cuenta nueva (o simulando `profile.username = null`); texto dinámico máximo.
- **Dependencies:** UI-003 (icono de candado).
- **Uncertainty:** Ninguna.
- **Stop condition:** Ninguna.

### UI-003 — Unificar la iconografía con Feather y eliminar los iconos dibujados con Views, glifos Unicode y emoji

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** App: iOS y Android
- **Surface and state:** Mensajes, detalle, chat, buscador (Inicio y Crear), selector de fechas, perfil, cabeceras con "atrás".
- **User task affected:** Reconocer acciones y tipos de contenido de un vistazo.
- **Observation:**
  - El "icono" de chat es un rectángulo con borde dibujado con un `View`: en Mensajes (C9) y en "Ir al chat del grupo" (C3) parece un glifo roto.
  - La lupa `⌕` se ve diminuta en los inputs y en "Buscar viajes" (C1).
  - El icono de "Cuándo" es un cuadrado `▣` sin significado (C1, C4) y el desplegable usa `⌄`.
  - Los tipos de ubicación usan `✈ ◎ ✦` (C4: "◎" para un país no se entiende).
  - El chat usa los emoji 🔔/🔕 en color (C5, C11) y el envío usa `➤`.
  - Los enlaces de reserva usan los emoji ✈️/🏨 y `↗`.
  - El icono de compartir está compuesto con `↑` y un `View` (C2).
  - El lápiz del avatar es `✎` (C10).
  - Los botones de atrás usan `‹` y `←` de forma distinta en Detalle (C2) y Chat (C5).
  - Los chevrons de las filas usan `›`.
  - En conjunto rompe el estilo de línea que ya establece la isla (`Feather`).
- **Evidence:** `messages.tsx:103-105`; `trips/[slug].tsx:172,183-188,398,514,540,542,557`; `trip-chat.tsx:177,288`; `messages/[slug].tsx:320`; `home-search.tsx:80`; `location-picker.tsx:67-72,90,128-133`; `travel-date-picker.tsx:141,156,195,206,287,298`; `profile-editor.tsx:203`; `language-selector.tsx:19`; además `notifications.tsx:63,110`, `search-results.tsx:108,218`, `acceso.tsx:41`, `travelers/[username].tsx:63`, `placeholder-screen.tsx:15` (no vistas en captura); `notification-bell.tsx:18-21` (campana dibujada con Views). Referencia correcta: `floating-tab-bar.tsx:1,215` y `create.tsx:412-416` (`Feather`).
- **Impact:** Aspecto de app rota o inacabada en dos superficies primarias (Mensajes y CTA del chat), iconos poco reconocibles y estilo incoherente. Los glifos Unicode dependen de la fuente del sistema y no escalan igual en Android.
- **Root cause:** No existe una convención de iconos para pantallas; solo la isla y `SegmentedRadio` usan la librería ya instalada.
- **Required correction:** Usar `Feather` de `@expo/vector-icons` (ya es dependencia, sin coste nuevo) en todos los casos listados, con este mapeo: chat → `message-circle`; buscar → `search`; fecha → `calendar`; desplegable → `chevron-down`/`chevron-up`; aeropuerto → `map-pin`; país y "Cualquier lugar" → `globe`; notificaciones → `bell` / `bell-off`; enviar → `send`; compartir → `share` (un único icono para ambas plataformas); enlace externo → `external-link`; tipo vuelo / alojamiento en enlaces de reserva → `MaterialCommunityIcons "airplane"` y `"bed-outline"`, solo para estos dos tipos porque Feather no tiene avión ni cama (`@expo/vector-icons` incluye ambas familias sin dependencia nueva); editar foto → `edit-2`; atrás → `chevron-left` igual en Detalle y Chat; filas navegables → `chevron-right`; idioma → `globe`; campana de `NotificationBell` → `bell`. Tamaños: 20 px en inputs y botones, 22 px en botones de cabecera de 44x44 y 16 px en chevrons. Colores: `#0B6EFD` (brand500) en iconos de inputs, `#0F172A`/`#334155` en cabeceras, blanco en botones primarios y `#94A3B8` en chevrons. Todos los iconos son decorativos (`accessibilityElementsHidden`/`importantForAccessibility="no-hide-descendants"`, o dentro de un `Pressable` con `accessibilityLabel`). Para no duplicar, crear un único `components/icon.tsx` solo si se usan dos familias. En caso contrario, importar `Feather` directamente como hace `floating-tab-bar.tsx`.
- **Reuse:** `Feather` y `MaterialCommunityIcons` de `@expo/vector-icons`; colores de `packages/ui`.
- **Affected files and consumers:** Archivos listados en Evidence. Heredan el cambio todas las pantallas que usan `LocationPicker`, `TravelDatePicker`, `NotificationBell` y `LanguageSelector`.
- **Preserve:** Tamaños táctiles de 44x44, badges de notificaciones, `accessibilityLabel` existentes y diseño de la isla.
- **Acceptance criteria:**
  - [ ] Ningún icono de las pantallas listadas se dibuja con `View`s con borde ni con glifos Unicode o emoji (`grep -nE "⌕|▣|➤|✎|🔔|🔕|✈|🏨|◎|✦|↗|‹|›|⌄|⌃|\\\\u2190" apps/mobile/app apps/mobile/components` sin resultados, salvo texto de contenido).
  - [ ] Las filas de Mensajes y el CTA "Ir al chat del grupo" muestran un bocadillo de chat reconocible.
  - [ ] Los iconos de "Desde", "Hacia" y "Cuándo" son reconocibles a 20 px y están alineados verticalmente con el placeholder.
  - [ ] Los botones de atrás de Detalle y Chat son idénticos.
- **Validation:** Capturas C1–C11 repetidas en iPhone y una pasada en Android (Expo Go). Comprobar que no hay "tofu" (□) en Android.
- **Dependencies:** Ninguna. UI-002, UI-005 y UI-006 la reutilizan.
- **Uncertainty:** `MaterialCommunityIcons` está incluido en `@expo/vector-icons` 15. Verificar los nombres `airplane` y `bed-outline` en la versión instalada antes de usarlos. Si no existen, usar `Feather "send"` para vuelo y `Feather "home"` para alojamiento.
- **Stop condition:** No añadir otra librería de iconos.

### UI-004 — Explicar y resolver el bloqueo de "Buscar viajes" en Inicio

- **Classification:** Design recommendation (basada en un comportamiento verificado)
- **Priority:** P1
- **Platform:** App: iOS y Android
- **Surface and state:** Inicio, buscador vacío o incompleto (C1).
- **User task affected:** Buscar viajes, la tarea principal de la app.
- **Observation:** El botón está deshabilitado (`opacity-40`) hasta que haya origen, destino y fechas (`home-search.tsx:38,66-74`), sin ningún texto que diga qué falta. El campo "Hacia" muestra el placeholder "Cualquier lugar", que se lee como un valor ya elegido, pero `destination` es `null` hasta que el usuario enfoca el campo y toca la opción "anywhere" en los resultados (`location-picker.tsx:111-147`). El botón resultante, con texto blanco sobre azul al 40 %, apenas se distingue de un estado activo (C1).
- **Evidence:** `apps/mobile/components/home-search.tsx:33-74`; `apps/mobile/components/location-picker.tsx:86-150`; `packages/shared/src/i18n.ts:96` (`anywhere: "Cualquier lugar"`); `design.md:138-144` (campo Hacia con opción "Cualquier destino"); `CLAUDE.md` ("búsqueda sin destino", "Formularios con errores claros").
- **Impact:** El usuario no sabe por qué no puede buscar, sobre todo si cree que el destino ya es "Cualquier lugar". Es fricción directa en la conversión principal.
- **Root cause:** Validación por deshabilitado silencioso y un placeholder que imita un valor.
- **Required correction:**
  1. Mantener el botón habilitado salvo `loading`. Al pulsar con datos incompletos, no navegar: mostrar debajo del botón un texto `accessibilityRole="alert"` (`text-sm font-semibold text-red-700`) con lo que falta (claves nuevas en `i18n.ts`, p. ej. `searchMissingOrigin`, `searchMissingDestination`, `searchMissingDates`, o una sola `searchMissingFields` con lista) y enfocar el primer campo pendiente.
  2. Cambiar el placeholder de "Hacia" a un texto de instrucción, p. ej. "Elige destino o «Cualquier lugar»", para que no parezca un valor.
  3. Quitar `disabled:opacity-40` del caso incompleto.
- **Reuse:** `LocationPicker`, `TravelDatePicker`, patrón de error de `create.tsx:334-341`.
- **Affected files and consumers:** `components/home-search.tsx` (también la usa `app/search-results.tsx` vía `initialValue`/`onSubmit`), `components/location-picker.tsx` (solo placeholder vía prop), `packages/shared/src/i18n.ts` (añadir claves en los 8 idiomas).
- **Preserve:** La búsqueda sigue exigiendo origen, destino (o "anywhere") y fechas. No se cambia el contrato de `serializeTripSearch`.
- **Acceptance criteria:**
  - [ ] Con campos vacíos, pulsar "Buscar viajes" muestra un mensaje que nombra lo que falta y lleva el foco al primer campo pendiente. VoiceOver lo anuncia.
  - [ ] Con todo completo, la navegación a `/search-results` no cambia.
  - [ ] El placeholder de "Hacia" ya no se lee como un valor elegido.
  - [ ] Las claves nuevas existen en `es`, `en`, `ca`, `fr`, `de`, `it`, `pt` y `nl`, y pasan `i18n.test.ts`.
- **Validation:** Inicio en iPhone: vacío → pulsar; solo origen → pulsar; completo → resultados. Repetir desde `search-results` (editar búsqueda).
- **Dependencies:** UI-003 (icono de búsqueda).
- **Uncertainty:** Producto podría preferir que "Hacia" arranque con "Cualquier lugar" ya seleccionado. Eso cambia la semántica de la búsqueda por defecto y no se implementa sin confirmación.
- **Stop condition:** Si se quiere un destino por defecto, preguntar antes.

### UI-005 — Abrir el chat en el último mensaje y separar los mensajes por día

- **Classification:** Implementation risk (el código lo demuestra; falta la captura de un chat largo al abrirlo)
- **Priority:** P1
- **Platform:** App: iOS y Android
- **Surface and state:** `app/messages/[slug].tsx` → `TripChat standalone`, con un historial más largo que la pantalla y al recibir o enviar mensajes.
- **User task affected:** Leer lo último que ha escrito el grupo y responder.
- **Observation:** El `ScrollView` de mensajes no tiene `ref` ni `onContentSizeChange`/`scrollToEnd` (`trip-chat.tsx:180-263`), así que con historial largo el chat se abre en el mensaje más antiguo y tampoco baja al enviar o recibir. En C11 los mensajes saltan de 15:07 a 10:48 y a 14:11 sin indicación de día: solo se formatea la hora (`:200-203`, `:247-250`) y el orden parece incorrecto.
- **Evidence:** `apps/mobile/components/trip-chat.tsx:180-263`; C11 (indicador de scroll a media altura y horas no monotónicas).
- **Impact:** El usuario debe desplazarse manualmente hasta lo último en cada visita y no puede situar los mensajes en el tiempo.
- **Root cause:** Lista sin gestión de anclaje ni agrupación temporal.
- **Required correction:**
  1. Añadir `ref` al `ScrollView`. Hacer `scrollToEnd({ animated: false })` tras la primera carga y `scrollToEnd({ animated: true })` al enviar y al recibir, salvo que el usuario esté leyendo historial (distancia al final mayor de 120 pt según `onScroll`). En ese caso no saltar.
  2. Insertar un separador de día centrado (`text-xs font-semibold text-slate-500`, píldora `bg-slate-100`) cuando cambie la fecha local entre mensajes consecutivos: "Hoy", "Ayer" o fecha con `Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })`, añadiendo el año si no es el actual. Claves `today` y `yesterday` en `i18n.ts` si no existen.
  3. La lógica de agrupación por día va en una función pura testeable (p. ej. `packages/shared/src/chat.ts`, que ya existe, o `apps/mobile/lib/chat-grouping.ts`) con test de Vitest.
  - No migrar a `FlatList` invertida en esta iteración salvo que el rendimiento lo exija. Si se hace, documentarlo.
- **Reuse:** `Intl.DateTimeFormat` ya usado, `packages/shared/src/chat.ts`.
- **Affected files and consumers:** `components/trip-chat.tsx`, `packages/shared/src/chat.ts` (o `lib/`), `packages/shared/src/i18n.ts`.
- **Preserve:** Suscripción en tiempo real, reconexión, solo lectura y límite de longitud.
- **Acceptance criteria:**
  - [ ] Con más de 30 mensajes, el chat se abre mostrando el último mensaje justo encima del input.
  - [ ] Al enviar o recibir estando al final, la lista baja hasta el nuevo mensaje. Si el usuario está leyendo arriba, no salta.
  - [ ] Cada cambio de día muestra un separador y las horas se leen en orden dentro de cada día.
  - [ ] Hay test unitario para la agrupación por día (incluye cambio de año y de zona horaria local).
- **Validation:** Chat de "Viaje a Portugal" (C11) en iPhone. Enviar desde otro dispositivo o desde la web.
- **Dependencies:** UI-006 (se editan los mismos archivos; implementar a la vez).
- **Uncertainty:** Ninguna sobre el código. Confirmar visualmente la posición de apertura.
- **Stop condition:** Ninguna.

### UI-006 — Rehacer la cabecera y las burbujas del chat: identidad del viaje, sin duplicados, agrupación y envío claro

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** Chat independiente (C5, C11).
- **User task affected:** Saber en qué grupo se escribe, leer conversaciones y enviar.
- **Observation:**
  - "Chat del viaje" aparece dos veces: en la cabecera de navegación (`messages/[slug].tsx:28-30`) y como H2 dentro del cuerpo (`trip-chat.tsx:157-162`), con un subtítulo genérico. Eso cuesta unos 170 pt verticales y en ningún sitio dice **qué** viaje es, aunque `TripChat` ya obtiene el viaje (`:63`).
  - "Ver viaje" es un botón de texto con borde que compite con el título.
  - La campana es un emoji en color.
  - En modo independiente el cuerpo es una tarjeta `bg-slate-50` dentro de un fondo `bg-white`, con bordes y paddings dobles.
  - Los mensajes consecutivos del mismo autor repiten avatar, nombre y hora (C5: tres veces "Alex Socías Gómez"; C11: cuatro veces "Lluc Bosch").
  - El botón de envío deshabilitado es `bg-brand-500` al 50 % con flecha blanca: parece activo pero lavado (C5, C11).
  - Las burbujas propias no tienen avatar, mientras que las de otros tienen un avatar de 36 px que reduce el ancho útil.
- **Evidence:** `apps/mobile/app/messages/[slug].tsx:14-48`; `apps/mobile/components/trip-chat.tsx:142-292` (en especial `:146,155-179,207-253,281-289`).
- **Impact:** Contexto ambiguo (el usuario puede tener cinco chats), espacio desperdiciado, lectura ruidosa y estado de envío confuso.
- **Root cause:** `TripChat` se diseñó para ir incrustado en una tarjeta y se reutiliza tal cual en la pantalla independiente.
- **Required correction:**
  1. **Cabecera** (`messages/[slug].tsx`): botón atrás `chevron-left` (UI-003) con `accessibilityLabel={t("back")}`. Título = `t("tripTo", { destination })` o `trip.title` (una línea, `numberOfLines={1}`), con subtítulo `text-xs text-slate-500` = número de integrantes ("3 integrantes", clave plural de UI-008). El bloque de título es un `Pressable` con `accessibilityRole="link"` que navega a `/trips/[slug]` y sustituye al botón "Ver viaje". A la derecha, el botón de campana (`Feather bell` / `bell-off`, 44x44) que hoy está dentro de `TripChat`. Para no pedir el viaje dos veces, elevar la carga (`getTrip`) a la pantalla y pasar `trip` como prop a `TripChat`, o exponer desde `TripChat` un callback `onTripLoaded`.
  2. **`TripChat standalone`**: no renderizar título ni subtítulo internos. Fondo `bg-slate-50` a pantalla completa sin tarjeta interior (`rounded-2xl` y `p-5` solo en modo incrustado). El input queda pegado abajo sobre `bg-white` con borde superior `border-slate-200` y padding de 12 pt + `insets.bottom`.
  3. **Agrupación**: si el mensaje anterior es del mismo autor, no es de sistema y la diferencia es menor de 5 minutos, ocultar avatar (reservar su ancho con un hueco de 36 pt) y nombre, reducir la separación a `gap-1` y mostrar la hora solo en el último mensaje del grupo. Función pura testeable junto a la de UI-005.
  4. **Envío**: estado deshabilitado `bg-slate-200` con icono `send` en `#94A3B8`; habilitado `bg-brand-500` con icono blanco. Mientras `sending`, `ActivityIndicator` blanco. Añadir `accessibilityState={{ disabled }}`.
  5. Las burbujas de sistema mantienen el estilo actual sin hora repetida si están en el mismo minuto que la anterior.
- **Reuse:** `Feather`, `useSafeAreaInsets`, colores existentes, clave `tripTo`.
- **Affected files and consumers:** `app/messages/[slug].tsx`, `components/trip-chat.tsx`. Revisar si `TripChat` se usa incrustado en otro sitio (`grep -rn "<TripChat"`): hoy solo `messages/[slug].tsx`. El modo incrustado debe seguir funcionando.
- **Preserve:** Silenciar/activar notificaciones con `accessibilityLabel` actual, solo lectura (`chatReadOnly`), errores, `CHAT_MESSAGE_MAX_LENGTH` y `KeyboardAvoidingView`.
- **Acceptance criteria:**
  - [ ] La cabecera muestra el nombre del viaje y el número de integrantes. Tocarlo abre el detalle. "Chat del viaje" no aparece duplicado.
  - [ ] Los mensajes consecutivos del mismo autor (menos de 5 min) muestran un único nombre y avatar.
  - [ ] El botón de envío deshabilitado se distingue claramente del habilitado y VoiceOver anuncia "Enviar, atenuado".
  - [ ] Con teclado abierto, el input y el botón quedan visibles por encima del teclado en iOS y Android.
  - [ ] La campana es un icono de línea y conserva su `accessibilityLabel` y estado.
- **Validation:** Repetir C5 y C11. Abrir el teclado. Silenciar y reactivar. Abrir un chat en solo lectura (viaje finalizado o "left").
- **Dependencies:** UI-003, UI-005, UI-008 (plural de integrantes).
- **Uncertainty:** Ninguna.
- **Stop condition:** Si `TripChat` incrustado se usa en web o en otro sitio con requisitos propios, mantener ambos modos.

### UI-007 — Reordenar las acciones del detalle de viaje para el miembro: chat primero, abandonar al final

- **Classification:** Design recommendation
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** Detalle de viaje con `viewerMembershipStatus` `approved` (C2, C3) y `owner`.
- **User task affected:** Para un miembro: ir al chat, consultar enlaces e integrantes. Ocasionalmente, abandonar o finalizar el viaje.
- **Observation:** La primera tarjeta tras la portada contiene "Ya formas parte del viaje" y un botón de contorno rojo a todo el ancho, "Abandonar viaje" (C2). "Finalizar viaje" ocupa el mismo sitio para el creador. La acción principal del miembro, "Ir al chat del grupo", está al final del scroll (C3). La acción destructiva tiene más protagonismo que la principal, aunque tenga confirmación (`:131-140`).
- **Evidence:** `apps/mobile/app/trips/[slug].tsx:287-352` (tarjeta de estado y destructivas), `:549-562` (CTA del chat al final); `design.md:103-109` (`destructive` para eliminar o reportar), `:183-192` (CTA contextual "Ya eres participante").
- **Impact:** Riesgo de pulsación accidental en la zona más visible y más pasos para la tarea frecuente.
- **Root cause:** El orden de las secciones no depende del rol.
- **Required correction:**
  1. Tarjeta de estado del miembro u owner: texto de estado con icono `check-circle` (`text-green-700`, sin depender solo del color) y, debajo, el CTA primario "Ir al chat del grupo" (`bg-brand-500`, `min-h-14`, icono `message-circle`), movido desde `:553-561`.
  2. Al final del scroll, tras enlaces e integrantes, una sección "Gestionar participación" con "Abandonar viaje" (miembro) o "Finalizar viaje" (owner) como botón `ghost` destructivo: texto `text-red-700`, sin borde, `min-h-12`, alineado a la izquierda, con icono `log-out` o `archive`. Mantener los `Alert` de confirmación.
  3. Para `left`/`expired` (que hoy ven el CTA del chat), mantener el acceso al chat en solo lectura en la tarjeta de estado con la etiqueta secundaria actual.
- **Reuse:** Handlers existentes `handleLeaveTrip`, `handleArchiveTrip`, claves `alreadyMember`, `openGroupChat`, `leaveTrip`, `closeTrip`.
- **Affected files and consumers:** `apps/mobile/app/trips/[slug].tsx`.
- **Preserve:** Confirmaciones, `busy`, avisos (`notice`), lógica de visibilidad por estado, solicitudes pendientes para el owner.
- **Acceptance criteria:**
  - [ ] Un miembro aprobado ve "Ir al chat del grupo" sin hacer scroll en un iPhone de 6.1".
  - [ ] "Abandonar viaje" / "Finalizar viaje" aparecen solo al final, con estilo `ghost` destructivo, y siguen pidiendo confirmación.
  - [ ] Los estados no miembro, pendiente, completo y finalizado conservan su contenido.
- **Validation:** Detalle como owner, aprobado, pendiente, anónimo o visitante y finalizado.
- **Dependencies:** UI-003.
- **Uncertainty:** Ninguna.
- **Stop condition:** Ninguna. Es una reordenación sin cambiar permisos.

### UI-008 — Pluralizar plazas e integrantes y formatear precios con `Intl` de forma coherente

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** Shared (contrato i18n en `packages/shared`); consumidores App y, para paridad, Web.
- **Surface and state:** Tarjetas de viaje (Inicio, Mis viajes, resultados), detalle, revisión de Crear viaje.
- **User task affected:** Evaluar si un viaje encaja (precio y plazas).
- **Observation:**
  - "1 plazas disponibles" (C8) porque la tarjeta concatena número + `t("availablePlaces")` (`trip-card.tsx:87`).
  - En el detalle, la etiqueta en minúscula "plazas disponibles" va sobre el número "1" (C2, `trips/[slug].tsx:462-469`).
  - El precio del detalle es "480 EUR" (`:458`) y el de la tarjeta "Desde 480 €" (`trip-card.tsx:93-95`) para el mismo dato.
  - El precio sin separador de miles: "Desde 6464 €" (C8).
  - La revisión de Crear muestra `${budget} EUR` y fechas ISO crudas `2026-12-16 - 2026-12-20` (`create.tsx:307,313`).
  - "Creado por" del detalle repite la información de Integrantes (C2/C3).
- **Evidence:** `apps/mobile/components/trip-card.tsx:86-97`; `apps/mobile/app/trips/[slug].tsx:443-470`; `apps/mobile/app/(tabs)/create.tsx:305-318`; `packages/shared/src/i18n.ts:133-136` (`availablePlaces`, `priceFrom` con "€" fijo) y `:1590-1599` (`translate` sin plurales); `design.md:116-130` ("Desde 450 €", "4 plazas disponibles"); `design.md:55` (`success-500` para plazas disponibles). Consumidores web: `apps/web/components/trip-card.tsx:103,120-121`, `apps/web/app/viajes/[slug]/page.tsx:256,261`.
- **Impact:** Errores gramaticales visibles en la tarjeta principal del producto y precios incoherentes entre pantallas, lo que resta confianza en una app orientada a conversión.
- **Root cause:** No hay helpers de formato compartidos y `translate` no soporta plurales.
- **Required correction:**
  1. En `packages/shared` (p. ej. `src/format.ts`, exportado desde `index.ts`) añadir funciones puras con test:
     - `formatPrice(amount, currency, locale)` → `Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 })`.
     - `formatPlaces(count, locale)` → usa `Intl.PluralRules` y claves nuevas `placesAvailableOne` / `placesAvailableOther` ("{count} plaza disponible" / "{count} plazas disponibles") en los 8 idiomas.
     - `formatParticipants(count, locale)` → "{count} integrante" / "{count} integrantes" (para UI-006).
     - `formatDateRange(start, end, locale)`, reutilizando el criterio de `trip.dateLabel` si ya existe en el servidor.
  2. Mantener `priceFrom` con `{price}` pero pasarle el precio ya formateado y quitar el "€" fijo de las 8 traducciones ("Desde {price}"). Cambiar todos los consumidores a la vez.
  3. App: tarjeta → `formatPlaces`. Detalle → bloque de datos en fila: precio (`t("guidePrice")` como etiqueta en mayúscula inicial + `formatPrice(budget, currency)`), plazas (`formatPlaces`, `text-green-700` con icono `users` y no solo color; `tripFull` en rojo con icono). Eliminar la línea "Creado por" de esa tarjeta, porque el creador ya aparece primero en Integrantes con el rol "Creador"; para visitantes sin acceso a integrantes, mantenerla. Revisión de Crear → `formatPrice` y `formatDateRange`.
  4. Web: sustituir los dos consumidores citados por los mismos helpers para no romper `priceFrom` y mantener la paridad (regla 11 de `CLAUDE.md`). Cambio mínimo, sin rediseño.
- **Reuse:** `translate`, `i18n.test.ts`, `Intl` (Hermes en Expo SDK 58 soporta `PluralRules` y `NumberFormat`; verificar en Android).
- **Affected files and consumers:** `packages/shared/src/i18n.ts`, `packages/shared/src/format.ts` (nuevo) + test, `packages/shared/src/index.ts`; `apps/mobile/components/trip-card.tsx`, `apps/mobile/app/trips/[slug].tsx`, `apps/mobile/app/(tabs)/create.tsx`; `apps/web/components/trip-card.tsx`, `apps/web/app/viajes/[slug]/page.tsx`.
- **Preserve:** "Precio orientativo" (no prometer precio final, `CLAUDE.md` Afiliados), "Sin límite" y "Viaje completo".
- **Acceptance criteria:**
  - [ ] "1 plaza disponible" / "2 plazas disponibles" en es; plurales correctos en los 8 idiomas (test).
  - [ ] Mismo formato de precio en tarjeta, detalle y revisión: "480 €" o "6464 €" según la configuración regional `es` (verificar si `es` agrupa los miles con 4 cifras; el resultado es el que dé `Intl`, no se fuerza).
  - [ ] El detalle no muestra ninguna etiqueta en minúscula inicial ni "EUR" literal.
  - [ ] La revisión de Crear muestra fechas formateadas, no ISO.
  - [ ] Web compila y muestra el mismo texto en `/viajes/[slug]` y en las tarjetas.
- **Validation:** `corepack pnpm --filter @viajeroshub/shared test`; Mis viajes (C8), detalle (C2), paso 5 de Crear; web `/` y `/viajes/<slug>` en un navegador.
- **Dependencies:** Ninguna. UI-006 usa `formatParticipants`.
- **Uncertainty:** `design.md` usa "Desde 450 €" en tarjetas, mientras que en Crear el campo es "Presupuesto por persona". No se cambia el significado; solo el formato.
- **Stop condition:** Si `budget` puede tener otra moneda que no sea `EUR` y `Intl` no la reconoce, usar el código ISO como respaldo y documentarlo.

### UI-009 — Etiquetas visibles y espaciado coherente en los pasos 2 y 3 de Crear viaje

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** Crear viaje, paso 2 (C6) y paso 3 con un enlace (C7).
- **User task affected:** Completar detalles y añadir enlaces de reserva.
- **Observation:**
  - Paso 2: hay un hueco superior de unos 44 pt antes de "Descripción", porque `FieldLabel` aplica `mt-5` también al primer campo dentro de una tarjeta con `p-5` (C6, `create.tsx:185-186,374-376`). El título del paso sí existe en la tarjeta de progreso; el problema es el hueco.
  - El placeholder del presupuesto es "EUR" en vez de mostrar la moneda como sufijo.
  - Paso 3: el campo del nombre del enlace solo tiene placeholder. Una vez escrito ("Prueba", C7) no hay nada que diga qué es.
  - El grupo Vuelo/Alojamiento se etiqueta con `t("bookingLinks")` = "Vuelos y alojamientos", que repite el título del paso (`:236`).
  - El campo URL tampoco tiene etiqueta visible.
  - "Eliminar" no indica qué enlace elimina para lectores de pantalla.
  - Ningún `TextInput` del flujo tiene `accessibilityLabel`.
- **Evidence:** `apps/mobile/app/(tabs)/create.tsx:184-216,218-287,374-376`; `design.md:247` ("Labels asociados a inputs").
- **Impact:** Formularios ambiguos al revisar y accesibilidad incompleta (VoiceOver lee solo el valor).
- **Root cause:** `FieldLabel` con margen fijo y campos de enlace sin etiquetas.
- **Required correction:**
  1. `FieldLabel` acepta `first?: boolean` (o el margen superior lo pone el contenedor con `gap-5`). El primer campo de cada tarjeta empieza sin margen superior.
  2. Presupuesto: placeholder "480" (u otro número de ejemplo) con un sufijo visible "€ por persona" a la derecha dentro del input, o un texto auxiliar debajo. Mantener `keyboardType="decimal-pad"`.
  3. Paso 3, cada enlace: un encabezado de bloque "Enlace {n}" (`text-sm font-bold text-slate-800`) con "Eliminar" a la derecha (`accessibilityLabel` "Eliminar enlace {n}", icono `trash-2`, 44x44). Debajo, `FieldLabel` "Nombre del enlace" (`linkName`) + input; `SegmentedRadio` con etiqueta nueva `linkType` = "Tipo de enlace"; `FieldLabel` "Enlace HTTPS" (`linkUrl`) + input con placeholder `https://`.
  4. Añadir `accessibilityLabel` igual a la etiqueta visible en todos los `TextInput` de Crear (descripción, presupuesto, tamaño del grupo, nombre y URL).
  5. Si la validación del paso 3 falla, marcar el borde del campo inválido con `border-red-600` y su mensaje debajo, además de la alerta general.
- **Reuse:** `FieldLabel`, `SegmentedRadio`, claves `linkName`, `linkUrl`, `remove`; nueva clave `linkType` (y `linkNumber` si hace falta) en 8 idiomas.
- **Affected files and consumers:** `apps/mobile/app/(tabs)/create.tsx`, `packages/shared/src/i18n.ts`.
- **Preserve:** Flujo de 5 pasos, validación al avanzar, conservación de valores, `SegmentedRadio` accesible (UI-003 previa).
- **Acceptance criteria:**
  - [ ] Paso 2: la distancia entre el borde superior de la tarjeta y "Descripción" es igual a la del paso 1 hasta "Desde" (20 pt).
  - [ ] Paso 3: cada enlace muestra "Enlace n", "Nombre del enlace", "Tipo de enlace" y "Enlace HTTPS" como etiquetas visibles. "Vuelos y alojamientos" solo aparece como título del paso.
  - [ ] VoiceOver anuncia la etiqueta de cada campo y "Eliminar enlace n".
  - [ ] Un enlace inválido resalta el campo concreto.
- **Validation:** Repetir C6 y C7 en iPhone; VoiceOver en el paso 3; texto dinámico grande.
- **Dependencies:** UI-003.
- **Uncertainty:** Ninguna.
- **Stop condition:** Ninguna.

### UI-010 — Mensaje de error correcto al fallar la publicación del viaje

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** Crear viaje, paso 5, error al publicar.
- **User task affected:** Publicar el viaje y recuperarse de un fallo.
- **Observation:** Si `createTrip` falla, se muestra `t("loadError")` = "No hemos podido cargar este contenido." (`create.tsx:104-107`, `i18n.ts:174`), que describe otro problema y no dice cómo recuperarse. Además, los errores de validación del servidor (Zod) no se asignan a ningún campo.
- **Evidence:** `apps/mobile/app/(tabs)/create.tsx:79-109`; `packages/shared/src/i18n.ts:174`.
- **Impact:** El usuario no entiende si el viaje se publicó ni qué hacer.
- **Root cause:** Reutilización de una clave genérica de carga.
- **Required correction:** Nueva clave `publishError` = "No hemos podido publicar el viaje. Revisa tu conexión e inténtalo de nuevo; no se ha perdido nada de lo que has escrito." (8 idiomas). Si el error trae `errors` de campo (mismo patrón que `getApiErrors` en `profile-editor.tsx:345-351`), mostrar el primero y ofrecer "Editar" del paso correspondiente. El botón principal sigue siendo "Publicar viaje" (reintentar).
- **Reuse:** Patrón `getApiErrors`, `ReviewRow.onEdit`.
- **Affected files and consumers:** `create.tsx`, `i18n.ts`.
- **Preserve:** Conservación de datos y `pending`.
- **Acceptance criteria:**
  - [ ] Con la red cortada, publicar muestra `publishError` y los datos siguen intactos. Reintentar funciona.
  - [ ] Un error de validación del servidor indica el paso a corregir.
- **Validation:** Modo avión en iPhone en el paso 5.
- **Dependencies:** Ninguna.
- **Uncertainty:** Forma exacta del error de `createTrip` en `lib/auth-context.tsx`: verificar que expone `errors`.
- **Stop condition:** Si el API no devuelve errores por campo, limitarse al mensaje general.

### UI-011 — Atenuar solo la imagen y el estado de los viajes finalizados, no el texto

- **Classification:** Design recommendation
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** `TripCard` con `status === "archived"` (C8, tarjeta "Japón").
- **User task affected:** Revisar viajes pasados en Mis viajes.
- **Observation:** Toda la tarjeta lleva `opacity-60` (`trip-card.tsx:39-41`). Las fechas `slate-700`, las plazas `slate-500` y el CTA quedan muy lavados sobre blanco. En C8, "20 mar 2027 – 2 abr 2027" y las plazas son difíciles de leer. `slate-500` al 60 % de opacidad baja de 4.5:1.
- **Evidence:** `apps/mobile/components/trip-card.tsx:39-46`; C8; `design.md:244` (4.5:1).
- **Impact:** Texto por debajo del contraste AA y una señal de estado que depende solo de la opacidad.
- **Root cause:** Opacidad aplicada al contenedor.
- **Required correction:** Quitar `opacity-60` del `Pressable`. Para `archived`: imagen con `bg-black/50` en lugar de `/30` y saturación reducida si es viable (o solo el overlay), badge "Viaje finalizado" con icono `archive` en `bg-slate-900/80 text-white`, y CTA "Ver viaje" en `bg-slate-100 text-slate-700`. Ocultar plazas (no aplican). El texto del cuerpo mantiene sus colores normales.
- **Reuse:** Clases existentes, `Feather`.
- **Affected files and consumers:** `components/trip-card.tsx`; se hereda en Inicio, Mis viajes y resultados.
- **Preserve:** El orden de información de `design.md:111-120`.
- **Acceptance criteria:**
  - [ ] Todo el texto de una tarjeta finalizada cumple 4.5:1 (comprobar con muestreo de la captura).
  - [ ] Se distingue como finalizada por badge con texto e icono, no solo por color u opacidad.
- **Validation:** Repetir C8 y hacer scroll hasta "Japón".
- **Dependencies:** UI-003, UI-008.
- **Uncertainty:** Ninguna.
- **Stop condition:** Ninguna.

### UI-012 — Nombres accesibles, roles y objetivos táctiles en controles sin etiqueta

- **Classification:** Implementation risk (código; sin pasada con VoiceOver/TalkBack)
- **Priority:** P2
- **Platform:** App: iOS y Android
- **Surface and state:** Cabeceras de Detalle y Chat, filas de Mensajes, filas de Integrantes y Solicitudes, `LocationPicker` (valor seleccionado y resultados), botón de unirse, calendario.
- **User task affected:** Navegar con lector de pantalla y tocar con precisión.
- **Observation:**
  - Los botones de atrás no tienen `accessibilityLabel` (`trips/[slug].tsx:167-173`; `messages/[slug].tsx:22-27`, que además carece de `accessibilityRole`). VoiceOver leería "‹" o "←".
  - Las filas de conversación no tienen rol ni etiqueta compuesta (`messages.tsx:96-102`).
  - Las filas de integrantes no tienen `accessibilityRole="link"` (`trips/[slug].tsx:479-487`).
  - El valor seleccionado de `LocationPicker` es un `Pressable` sin rol ni etiqueta y al pulsarlo borra el valor (`location-picker.tsx:59-66`). Los resultados no tienen rol (`:119-127`).
  - Botón unirse sin rol (`trips/[slug].tsx:311-315`).
  - Las celdas de día del calendario miden 36x36 (`travel-date-picker.tsx:251`) y el conmutador de modo 40 pt (`:169`), por debajo de 44.
  - Las imágenes de avatar no tienen alternativa si fallan (`onError`).
- **Evidence:** Líneas citadas; `design.md:245-247`; `CLAUDE.md` (UX y accesibilidad).
- **Impact:** Lectura confusa con VoiceOver/TalkBack y toques erróneos en el calendario.
- **Root cause:** Componentes de pantalla sin semántica.
- **Required correction:**
  - Atrás: `accessibilityRole="button"`, `accessibilityLabel={t("back")}`.
  - Filas de conversación: `accessibilityRole="button"`, `accessibilityLabel` = "{título}, {último mensaje}, {fecha}, {n} sin leer".
  - Integrantes y solicitudes: `accessibilityRole="link"`, `accessibilityLabel` = "{nombre}, {rol}", `accessibilityHint` = "Abre el perfil".
  - `LocationPicker` seleccionado: `accessibilityRole="button"`, `accessibilityLabel` = "{etiqueta}: {valor}. Cambiar".
  - Resultados: `accessibilityRole="button"`.
  - Unirse: `accessibilityRole="button"` + `accessibilityState={{ disabled: busy }}`.
  - Calendario: celdas con área táctil de 44 (p. ej. `h-11 w-[14.28%]` con el círculo visual de 36 dentro) y `hitSlop` si el ancho no da; conmutador `min-h-11`.
  - Avatares remotos: estado local `failed` con `onError` que muestre la inicial alternativa (`bg-brand-50` + `text-brand-600`). Extraer un único `components/avatar.tsx`, ya que se repite en `trips/[slug].tsx` (dos veces), `trip-chat.tsx`, `index.tsx:85-96` y `travelers/[username].tsx`.
- **Reuse:** Claves `back`, `change`, `owner`, `participant` y otras existentes; el nuevo `Avatar` sustituye código duplicado (justificado por cinco copias idénticas).
- **Affected files and consumers:** Archivos citados más `components/avatar.tsx` (nuevo).
- **Preserve:** Comportamiento de navegación, estilos visuales actuales (salvo celdas de calendario).
- **Acceptance criteria:**
  - [ ] VoiceOver anuncia todos los controles citados con un nombre en español y su rol.
  - [ ] Todos los objetivos del calendario miden al menos 44x44 pt.
  - [ ] Un avatar con URL rota muestra la inicial.
- **Validation:** VoiceOver en iPhone (Detalle, Chat, Mensajes, Inicio con calendario abierto). TalkBack en Android si hay dispositivo.
- **Dependencies:** UI-001, UI-003.
- **Uncertainty:** Comportamiento real del lector de pantalla no verificado.
- **Stop condition:** Ninguna.

### UI-013 — Hacer legible la atribución de las fotos de destino sin truncar la licencia

- **Classification:** Verified defect
- **Priority:** P3
- **Platform:** App: iOS y Android
- **Surface and state:** Portada del detalle y cabecera de `TripCard` con `destinationImage`.
- **User task affected:** Cumplir la atribución CC y que se pueda leer.
- **Observation:** La atribución es de 9 px (`text-[9px]`), por debajo del mínimo de caption de 12–13 px de `design.md`, con una línea truncada al 48–55 % del ancho. En C8 se ve "US Army Africa from Vicenza, Italy · Public…": la licencia, que es justo lo obligatorio, se corta. Es además un enlace táctil de unos 14 pt de alto.
- **Evidence:** `apps/mobile/app/trips/[slug].tsx:269-283`; `apps/mobile/components/trip-card.tsx:68-82`; `design.md:78`; C2, C8.
- **Impact:** Atribución ilegible o incompleta y objetivo táctil diminuto.
- **Root cause:** Atribución con texto completo superpuesto en un espacio reducido.
- **Required correction:** En tarjeta y detalle, sustituir el texto por un botón compacto de 44x44 (área táctil; visual de 28 px `bg-black/50 rounded-full`) con icono `Feather "info"` en la esquina inferior derecha de la imagen, con `accessibilityLabel` = "Créditos de la foto: {autor}, {licencia}". Al pulsar, mostrar un `Alert` o una pequeña hoja con autor, licencia completa y botón "Ver fuente" que abre `sourceUrl`. En el detalle, alternativamente, una línea bajo la portada `text-xs text-slate-500` con "Foto: {autor} · {licencia}" en hasta 2 líneas, que es lo preferible si producto quiere la atribución siempre visible. Elegir la línea bajo la portada en el detalle y el botón de info en las tarjetas.
- **Reuse:** `Linking`, `Feather`.
- **Affected files and consumers:** `trips/[slug].tsx`, `trip-card.tsx`.
- **Preserve:** El enlace a `sourceUrl` y `accessibilityLabel` con autor y licencia.
- **Acceptance criteria:**
  - [ ] La licencia completa es accesible desde la tarjeta y visible en el detalle con al menos 12 px.
  - [ ] El objetivo táctil de créditos mide al menos 44x44 y no dispara la navegación de la tarjeta.
- **Validation:** C8 (Abidjan) y C2.
- **Dependencies:** UI-003.
- **Uncertainty:** Requisitos de licencia concretos (CC BY-SA exige crédito razonable; un botón de info suele bastar, pero lo decide producto o legal).
- **Stop condition:** Si legal exige atribución siempre visible también en tarjetas, usar una línea de 12 px bajo la imagen en lugar del botón.

### UI-014 — Reducir la redundancia de cabeceras en Inicio, Crear y Detalle

- **Classification:** Design recommendation
- **Priority:** P3
- **Platform:** App: iOS y Android
- **Surface and state:** Inicio (C1), Crear (C4, C6, C7), portada del detalle (C2).
- **User task affected:** Llegar antes a la acción principal.
- **Observation:**
  - Inicio apila marca + pregunta, eyebrow, H1 de dos líneas a 36 px y subtítulo de dos líneas antes del buscador: el buscador empieza al 35 % de la pantalla en un iPhone grande y en uno de 375 pt el botón "Buscar viajes" quedaría bajo la isla. El avatar de la cabecera no es pulsable (`index.tsx:85-96`).
  - Crear muestra el eyebrow "CREAR VIAJE" y el H1 "Crear un viaje" con el mismo contenido (`create.tsx:129-134`).
  - La portada del detalle repite el destino en el título "Viaje a Portugal" y en la ruta "Palma de Mallorca (PMI) → Portugal" (`trips/[slug].tsx:244-257`).
- **Evidence:** Líneas citadas, C1, C2, C4.
- **Impact:** Más scroll antes de la tarea y ruido. No impide ninguna tarea.
- **Root cause:** Copy de marketing heredado en pantallas de tarea.
- **Required correction:**
  - Inicio: eliminar el subtítulo de marca `homeQuestion` bajo "ViajerosHub" (el H1 ya cumple esa función), reducir el H1 a `text-3xl leading-9` y envolver el avatar en un `Pressable` que navegue a `/(tabs)/profile` con `accessibilityLabel={t("navProfile")}`.
  - Crear: eliminar el eyebrow redundante y mantener el H1.
  - Detalle: subtítulo de portada = "Desde {origen}" (clave existente `from` + origen) en lugar de "origen → destino".
- **Reuse:** Claves existentes.
- **Affected files and consumers:** `app/(tabs)/index.tsx`, `app/(tabs)/create.tsx`, `app/trips/[slug].tsx`.
- **Preserve:** H1 con acento azul de marca, buscador prominente (`design.md:166-168`).
- **Acceptance criteria:**
  - [ ] En un iPhone de 375 x 667 pt, "Buscar viajes" es visible sin scroll y por encima de la isla.
  - [ ] Ninguna pantalla repite el mismo texto en eyebrow y título.
- **Validation:** iPhone SE (o simulador 375 pt) en Inicio y Crear.
- **Dependencies:** Ninguna.
- **Uncertainty:** Preferencias de marca sobre el copy del hero.
- **Stop condition:** Si producto quiere conservar el copy del hero, aplicar solo la reducción de tamaño y el avatar pulsable.

### UI-015 — Pulir la lista de Mensajes: fechas relativas y separadores

- **Classification:** Design recommendation
- **Priority:** P3
- **Platform:** App: iOS y Android
- **Surface and state:** Mensajes (C9).
- **User task affected:** Encontrar la conversación activa.
- **Observation:** La fecha usa `dateStyle: "short", timeStyle: "short"` → "14/11/26, 17:47" (`messages.tsx:51-54`), poco escaneable. La última fila también tiene `border-b` dentro de la tarjeta (`:101`). Los chats sin mensajes muestran "Todavía no hay mensajes. Empieza la conversación." con el mismo peso que los activos. La vista previa repite "Lluc: Lluc se ha unido al grupo." para un mensaje de sistema.
- **Evidence:** `apps/mobile/app/(tabs)/messages.tsx:51-54,94-137`; C9.
- **Impact:** Lectura más lenta. Sin bloqueo.
- **Root cause:** Formato genérico.
- **Required correction:**
  - Fecha relativa: hoy → hora ("17:47"); ayer → "Ayer"; últimos 7 días → día de la semana abreviado; si no, "14 nov" (con año si no es el actual). Reutilizar el helper de días de UI-005.
  - Quitar `border-b` de la última fila.
  - Sin mensajes: texto `italic text-slate-400` con "Sin mensajes todavía".
  - Mensajes de sistema: vista previa sin prefijo de autor (requiere que `TripConversationSummary` indique el tipo; si no lo indica, dejarlo como está).
- **Reuse:** Helpers de UI-005 y UI-008.
- **Affected files and consumers:** `app/(tabs)/messages.tsx`; posiblemente `packages/shared` (tipo del resumen).
- **Preserve:** Orden, badge de no leídos, pull-to-refresh.
- **Acceptance criteria:**
  - [ ] Las fechas siguen la regla relativa.
  - [ ] La última fila no tiene separador inferior.
- **Validation:** Repetir C9.
- **Dependencies:** UI-003, UI-005.
- **Uncertainty:** Si el resumen no expone `lastMessageKind`, no cambiar el contrato del API en esta iteración.
- **Stop condition:** No romper el contrato `TripConversationSummary` sin versión.

## Cross-platform implementation notes

### Shared

- UI-008 añade `packages/shared/src/format.ts` y claves plurales, y cambia `priceFrom` (se quita "€"). Hay que actualizar a la vez los consumidores web (`apps/web/components/trip-card.tsx`, `apps/web/app/viajes/[slug]/page.tsx`) para no romper la web, y desplegar web y móvil.
- UI-004, UI-005, UI-006, UI-009 y UI-010 añaden claves i18n: completar los 8 idiomas (`es`, `en`, `ca`, `fr`, `de`, `it`, `pt`, `nl`). Los tests de `i18n.test.ts` deben seguir en verde.

### Web

- Solo la adaptación mínima de UI-008. No se rediseña nada de la web en esta iteración. La paridad visual del resto de correcciones (chat, iconografía) queda para una revisión web aparte.

### App

- Toda la iconografía usa `@expo/vector-icons` (ya instalado). No añadir dependencias.
- Respetar safe areas: el chat independiente usa `insets.bottom` en la barra de entrada y las pestañas siguen usando `useTabBarInset`.
- El botón de engranaje de Expo Go no forma parte de la app. No intentar ocultarlo desde el código.

## Implementation sequence

1. **UI-001, UI-002**: correcciones de tokens y alturas, rápidas y aisladas. Commit propio.
2. **UI-003**: iconografía en todos los archivos. Commit propio. Prerrequisito visual del resto.
3. **UI-008**: helpers y claves compartidas + consumidores app y web. Commit propio. Necesario para UI-006 y UI-011.
4. **UI-005 + UI-006**: chat (mismos archivos), con tests de agrupación.
5. **UI-007**: reordenación del detalle.
6. **UI-004**: buscador de Inicio.
7. **UI-009 + UI-010**: formularios de Crear viaje.
8. **UI-011, UI-012**: tarjetas finalizadas, accesibilidad y `Avatar`.
9. **UI-013, UI-014, UI-015**: pulido.

Cada grupo: typecheck, lint y test en verde antes del siguiente commit.

## Validation matrix

| Platform          | Surface               | Viewport/device                                                | Theme | Input/AT                        | State                                                     | Expected result                                                                                                                     |
| ----------------- | --------------------- | -------------------------------------------------------------- | ----- | ------------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| iOS (Expo Go)     | Inicio                | iPhone 6.9" (como C1) y 375 pt                                 | Claro | Táctil                          | Vacío, incompleto, completo, final del scroll             | Mensaje de campos pendientes; iconos Feather; "Buscar viajes" visible; última tarjeta despejada por encima de la isla               |
| iOS               | Detalle               | iPhone 6.9" y 6.1"                                             | Claro | Táctil + VoiceOver              | Owner, aprobado, pendiente, anónimo, finalizado           | Chat primero, destructivas al final con confirmación; colores `brand-600`; "1 plaza disponible"; precio con `Intl`; atrás anunciado |
| iOS               | Chat                  | iPhone 6.9"                                                    | Claro | Táctil + teclado + VoiceOver    | Más de 30 mensajes, varios días, solo lectura, silenciado | Abre en el último mensaje; separadores de día; agrupación; cabecera con nombre del viaje; envío deshabilitado distinguible          |
| iOS               | Crear pasos 1–5       | iPhone 6.9" y 375 pt; texto máximo                             | Claro | Táctil + VoiceOver              | Enlace inválido, error al publicar (modo avión)           | Sin hueco en paso 2; etiquetas visibles en paso 3; `publishError`; revisión con fechas y precios formateados                        |
| iOS               | Mis viajes            | iPhone 6.9"                                                    | Claro | Táctil                          | Publicado, finalizado, final del scroll                   | Texto legible en finalizado; badge con icono; nada oculto bajo la isla                                                              |
| iOS               | Mensajes              | iPhone 6.9"                                                    | Claro | Táctil + VoiceOver              | Con y sin mensajes, no leídos                             | Icono de chat reconocible; fechas relativas; filas anunciadas                                                                       |
| iOS               | Perfil                | iPhone 6.9"; texto máximo                                      | Claro | Táctil + VoiceOver              | Username fijo y configuración obligatoria                 | Campos de 56 pt sin recorte; username de solo lectura anunciado                                                                     |
| Android (Expo Go) | Todas las anteriores  | Teléfono de unos 412 dp, navegación por gestos y por 3 botones | Claro | Táctil + TalkBack si es posible | Igual                                                     | Sin "tofu" en iconos; `Intl` plurales y moneda correctos; teclado no tapa el input del chat                                         |
| Web               | `/`, `/viajes/[slug]` | 360 y 1440 px                                                  | Claro | Ratón/teclado                   | Tarjeta y detalle con precio y plazas                     | Mismos textos que la app (UI-008) y sin regresiones                                                                                 |

## Repository checks

- `corepack pnpm typecheck` → 0 errores (turbo, todos los paquetes).
- `corepack pnpm lint` → 0 errores.
- `corepack pnpm test` → verde, incluidos los nuevos tests de `packages/shared` (formato, plurales, agrupación del chat).
- `corepack pnpm --filter @viajeroshub/mobile build` (`expo export --platform ios`) → exporta sin errores.
- `grep -rnE "(text|bg|border)-brand-(100|200|300|400|700|800|900)|h-13" apps/mobile/app apps/mobile/components` → sin resultados.
- Despliegue según `CLAUDE.md`: `scripts/deploy.sh all` (toca `packages/shared` y la web por UI-008). Verificar HTTP 200 en `https://viajes.llucbosch.com` y que `https://viajes.llucbosch.com/expo` redirige al túnel Expo activo.

## Completion evidence

The development agent must update this section after implementation:

- [x] Each correction marked complete or explicitly deferred with reason.
- [x] Validation matrix executed with results (lo que no se pudo ejecutar está marcado como **no verificado**).
- [x] Repository checks executed with results.
- [ ] Screenshots or recordings added where visual verification is required and supported. → **No soportado en este entorno**: no hay dispositivo, simulador ni `react-native-web` (no se añaden dependencias), así que la app no se puede renderizar aquí. Playwright tampoco está instalado en el servidor; la web se verificó con el HTML renderizado en servidor.
- [x] Deviations from this handoff documented with evidence.

Implementado el 2026-12-02 sobre `f172e5d`, un commit por grupo de la secuencia:

| Grupo | Commit    | Correcciones                    |
| ----- | --------- | ------------------------------- |
| 1     | `720bb08` | UI-001, UI-002 (+ este handoff) |
| 2     | `fd6c565` | UI-003                          |
| 3     | `62be2df` | UI-008                          |
| 4     | `f62ee09` | UI-005, UI-006                  |
| 5     | `ce0a538` | UI-007                          |
| 6     | `3a16e73` | UI-004                          |
| 7     | `2dc11dc` | UI-009, UI-010                  |
| 8     | `d3e8d6f` | UI-011, UI-012                  |
| 9     | `64c3d60` | UI-013, UI-014, UI-015          |

### Estado por corrección

- **UI-001 — Completada.** 12 clases `brand-700` → `brand-600`. Grep de regresión sin resultados.
- **UI-002 — Completada.** Inputs a `h-14` / `min-h-14` con `leading-6`. Con el username fijo se muestra como valor de solo lectura (`bg-slate-50`, `@usuario` en `slate-900` seminegrita, `Feather lock` 16 px `slate-500`) con `accessibilityLabel` nuevo `usernameFixedLabel` ("Nombre de usuario, @llu, no se puede cambiar"). `placeholderTextColor` añadido. Instagram también recibe `accessibilityLabel`.
- **UI-003 — Completada.** Feather en todos los archivos citados (y `MaterialCommunityIcons` `airplane`/`bed-outline` solo en los enlaces de reserva). Atrás idéntico (`chevron-left` 22 px) en Detalle, Chat, Notificaciones, Resultados y Perfil público. Iconos decorativos con `aria-hidden`. Grep de glifos sin resultados.
- **UI-004 — Completada.** Botón siempre habilitado salvo `loading`. Al pulsar con datos incompletos se muestra un texto `accessibilityRole="alert"` con lo que falta (`searchMissingOrigin/Destination/Dates`), el campo pendiente se marca en rojo y se enfoca el primero (`TextInput.focus()` para ubicaciones, apertura del calendario para fechas). Placeholder de "Hacia" = `destinationPlaceholder` ("Elige destino o «Cualquier lugar»"). **No** se preselecciona "Cualquier lugar" (stop condition respetada). Lógica en `apps/mobile/lib/trip-search.ts` (`missingTripSearchFields`) con test.
- **UI-005 — Completada.** `ScrollView` con `ref`: `scrollToEnd` sin animación tras la primera carga y animado al enviar (siempre) o recibir (solo si la distancia al final < 120 pt). Separadores de día ("Hoy", "Ayer", "16 de diciembre", con año si no es el actual) con `buildChatTimeline` / `formatChatDay` en `packages/shared/src/chat-timeline.ts`, con tests de cambio de día, de año y de zona horaria local.
- **UI-006 — Completada.** Cabecera única con atrás, título del viaje (`tripTo`) + "N integrantes" (`formatParticipants`) como `Pressable` `accessibilityRole="link"` al detalle, y campana Feather a la derecha. Sin título/subtítulo internos ni tarjeta en modo independiente; fondo `bg-slate-50`, barra de entrada `bg-white` con borde superior y `12 + insets.bottom` (sin el inset con el teclado abierto). Agrupación < 5 min del mismo autor (hueco de 36 pt, `mt-1`, hora solo en el último). Envío: `bg-slate-200` + icono `#94A3B8` deshabilitado, `bg-brand-500` + blanco habilitado, `ActivityIndicator` al enviar, `accessibilityState`. Mensajes de sistema sin hora repetida en el mismo minuto. El modo incrustado se conserva.
- **UI-007 — Completada.** Tarjeta de estado: `check-circle` + "Ya formas parte del viaje" y debajo el CTA "Ir al chat del grupo" (primario para miembros activos). Al final, sección "Gestionar participación" (`manageParticipation`) con "Abandonar viaje" / "Finalizar viaje" como botón `ghost` destructivo (`text-red-700`, sin borde, `min-h-12`, icono `log-out` / `archive`). Los `Alert` de confirmación no cambian.
- **UI-008 — Completada.** `packages/shared/src/format.ts`: `formatPrice`, `formatPlaces`, `formatParticipants`, `formatDateRange` con tests. `priceFrom` = "Desde {price}" en los 8 idiomas, que recibe el precio ya formateado. Consumidores app (tarjeta, detalle, revisión de Crear) y web (`trip-card.tsx`, `viajes/[slug]/page.tsx`) actualizados a la vez. Detalle: precio y plazas en fila con etiquetas con mayúscula inicial (`guidePrice`, nueva `places`), plazas en `green-700` con icono `users` (o `x-circle` + `red-700` si está completo). "Creado por" solo cuando no hay lista de integrantes visible.
- **UI-009 — Completada.** `FieldLabel first` sin margen superior. Presupuesto con placeholder "480" y sufijo visible "€ por persona" (`perPersonSuffix`). Cada enlace: encabezado "Enlace n", botón "Eliminar" con `trash-2` (44 pt, `accessibilityLabel` "Eliminar enlace n"), etiquetas visibles "Nombre del enlace", "Tipo de enlace" (`linkType`) y "Enlace HTTPS" con placeholder `https://`. `accessibilityLabel` en todos los `TextInput`. Validación por campo con borde `red-600` y mensaje (`linkNameInvalid`, `linkUrlInvalid`).
- **UI-010 — Completada.** `publishError` en los 8 idiomas. Si el API devuelve `errors` de Zod, se muestra el primero del paso más temprano con un botón "Corregir «paso»" (`fixStep`) que lleva a ese paso (`createTripErrorStep` en `apps/mobile/lib/create-trip.ts`, con test). Los datos se conservan y "Publicar viaje" reintenta.
- **UI-011 — Completada.** Sin `opacity-60`. Viaje finalizado: overlay `bg-black/50`, badge `bg-slate-900/80` con `archive` + "Viaje finalizado", CTA `bg-slate-100 text-slate-700` y plazas ocultas. El texto del cuerpo mantiene sus colores.
- **UI-012 — Completada.** Atrás con rol y `t("back")`. Filas de conversación como `button` con etiqueta compuesta. Integrantes y solicitudes como `link` con "{nombre}, {rol}" y pista `openProfileHint`. `LocationPicker` seleccionado = "{etiqueta}: {valor}. Cambiar" y resultados con rol. Unirse, aceptar y rechazar con rol y estado. Celdas del calendario de 44 pt (círculo visual de 36 pt dentro) y conmutador `min-h-11`. Nuevo `components/avatar.tsx` con `onError` → inicial, que sustituye las cinco copias.
- **UI-013 — Completada con la variante "siempre visible"** (ver desviaciones). Línea de 12 px "Foto: {autor} · {licencia}" (hasta 2 líneas, `slate-500` sobre blanco ≈ 4.8:1) bajo la imagen en la tarjeta y bajo la portada en el detalle, como enlace de 44 pt de alto a `sourceUrl`, con `accessibilityLabel` `photoCreditLabel`. En la tarjeta no dispara la navegación (`stopPropagation`).
- **UI-014 — Completada parcialmente.** Inicio: eliminado `homeQuestion`, H1 a `text-3xl leading-9`, `pt-6` y avatar pulsable hacia Perfil (`navProfile`). Crear: eliminado el eyebrow redundante. Detalle: subtítulo "Desde {origen}". El criterio "Buscar viajes visible sin scroll en 375 x 667" **no se cumple solo con estos cambios** (ver desviaciones): requiere decisión de producto sobre el copy del hero (stop condition).
- **UI-015 — Completada salvo la vista previa de sistema.** Fechas relativas con `formatConversationTime` (hora hoy, "Ayer", día de la semana < 7 días, "14 nov" o "14 nov 2025"). Sin borde en la última fila. Chats vacíos en cursiva "Sin mensajes todavía" (`noMessagesYet`). **Aplazado**: la vista previa sin prefijo para mensajes de sistema, porque `TripConversationSummary` no expone el tipo y no se cambia el contrato sin versión.

### Comandos y resultados

| Comando                                                                                                      | Resultado                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `corepack pnpm typecheck`                                                                                    | 6/6 tareas OK, 0 errores (tras cada grupo y al final)                                                                                                             |
| `corepack pnpm lint`                                                                                         | 6/6 tareas OK, 0 errores y 0 avisos (web con `--max-warnings=0`)                                                                                                  |
| `corepack pnpm test`                                                                                         | 7/7 tareas OK. shared 44 tests (incluye `format.test.ts` y `chat-timeline.test.ts`), mobile 8 (incluye `create-trip.test.ts` y `missingTripSearchFields`), web 12 |
| `corepack pnpm --filter @viajeroshub/mobile build`                                                           | `expo export --platform ios` OK; bundle Hermes de 5,2 MB                                                                                                          |
| `grep -rnE "(text\|bg\|border)-brand-(100…900)\|h-13" apps/mobile/app apps/mobile/components`                | Sin resultados                                                                                                                                                    |
| `grep -rnE "⌕\|▣\|➤\|✎\|🔔\|🔕\|✈\|🏨\|◎\|✦\|↗\|‹\|›\|⌄\|⌃\|\\u2190" apps/mobile/app apps/mobile/components` | Sin resultados                                                                                                                                                    |
| `git push origin main`                                                                                       | `f172e5d..64c3d60`                                                                                                                                                |
| `scripts/deploy.sh all`                                                                                      | web reconstruida + migraciones (`migrate`), `viajeroshub-web` y `viajeroshub-mobile-dev` healthy                                                                  |
| `curl --resolve viajes.llucbosch.com:443:127.0.0.1 https://viajes.llucbosch.com`                             | HTTP 200                                                                                                                                                          |
| `… /expo`                                                                                                    | HTTP 302 → `exp://viajeroshub-b3427f4329.boltexpo.dev/`; el manifiesto del túnel responde 200                                                                     |

### Validation matrix — resultados

| Fila                                                                      | Resultado                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS Inicio (6.9" y 375 pt)                                                | **No verificado en dispositivo.** Código: mensaje de campos pendientes + foco, iconos Feather, `useTabBarInset` sin cambios. Estimación de altura para 375 x 667 en desviaciones.                                                                                                                                                                                   |
| iOS Detalle (owner, aprobado, pendiente, anónimo, finalizado) + VoiceOver | **No verificado en dispositivo ni con VoiceOver.** Revisado por código: orden chat primero / salida al final, `Alert` intactos, `brand-600`, `formatPlaces` ("1 plaza disponible", test), `formatPrice`, atrás con etiqueta.                                                                                                                                        |
| iOS Chat (> 30 mensajes, varios días, solo lectura, silenciado, teclado)  | **No verificado en dispositivo.** Agrupación y separadores cubiertos por tests unitarios. Anclaje, teclado (`keyboardVerticalOffset={insets.top}`) y anuncio "Enviar, atenuado" pendientes de comprobar en iPhone.                                                                                                                                                  |
| iOS Crear 1–5 (texto máximo, enlace inválido, modo avión)                 | **No verificado en dispositivo.** Asignación de errores a pasos y validación por campo cubiertas por tests.                                                                                                                                                                                                                                                         |
| iOS Mis viajes                                                            | **No verificado en dispositivo.** Contraste del texto de una tarjeta finalizada: ya no hay opacidad, así que valen los colores base (`slate-700`/`slate-500` sobre blanco ≥ 4.7:1).                                                                                                                                                                                 |
| iOS Mensajes                                                              | **No verificado en dispositivo.** Formato relativo cubierto por tests.                                                                                                                                                                                                                                                                                              |
| iOS Perfil (texto máximo)                                                 | **No verificado en dispositivo.**                                                                                                                                                                                                                                                                                                                                   |
| Android (Expo Go) + TalkBack                                              | **No verificado** (sin dispositivo). Todos los nombres de icono existen en los glyphmaps de `@expo/vector-icons` 15.1.1, así que no debería aparecer "tofu". `Intl.PluralRules`/`NumberFormat`/`formatToParts` dependen de Hermes Intl: pendiente de confirmar en Android.                                                                                          |
| Web `/` y `/viajes/[slug]`                                                | **Verificado (HTML renderizado en servidor, `es`)**: tarjetas "1 plaza disponible", "4 plazas disponibles", "Desde 6464 €", "Desde 480 €", "Desde 950 €"; detalle `abidjan-abj-d07e66a9`: "Precio orientativo 6464 €", "Plazas · 1 plaza disponible", sin "EUR" visible. No se pudieron tomar capturas a 360/1440 px (Playwright no está instalado en el servidor). |

Verificación visual en la app: **ninguna** (ver arriba). Pendiente: repetir C1–C11 en el iPhone de las capturas con Expo Go (`https://viajes.llucbosch.com/expo`), y hacer una pasada en Android.

### Desviaciones justificadas

1. **UI-013 (atribución):** en lugar del botón de info en las tarjetas se usa la alternativa de la stop condition, una línea de 12 px siempre visible bajo la imagen, también en el detalle. Motivo: el encargo pide no cambiar los requisitos de atribución sin confirmación, y ocultar los créditos tras un botón reduce la visibilidad actual de la atribución CC BY-SA. Si producto o legal confirman que basta un botón de info, el cambio se limita a `trip-card.tsx`.
2. **UI-014 (iPhone SE):** con los cambios pedidos, la altura estimada en 375 x 667 pt es de unos 650 pt hasta el final del botón "Buscar viajes" (cabecera unos 56, hero con eyebrow, H1 de 2 líneas y subtítulo de 3 líneas unos 190, buscador unos 410), frente a unos 553 pt visibles por encima de la isla. Para cumplirlo habría que quitar el subtítulo `homeSubtitle` o el eyebrow, que es el copy del hero que la stop condition reserva a producto. No se toca.
3. **UI-006:** en vez de elevar `getTrip` a la pantalla, `TripChat` en modo `standalone` renderiza la cabecera completa (atrás, título, integrantes, campana) y carga el viaje una sola vez. Así el estado de silencio y su error siguen en un único componente. `messages/[slug].tsx` queda como contenedor con `SafeAreaView`.
4. **UI-003:** no se crea `components/icon.tsx`: `MaterialCommunityIcons` se usa en un único punto (enlaces de reserva), así que se importa directamente como hace la isla. También se sustituyeron glifos no listados: `🌐` y `✓` de `LanguageSelector` (`globe`, `check`) y `✦` de `acceso.tsx` / `placeholder-screen.tsx` (`compass`).
5. **UI-015 / contraste:** el handoff pedía `italic text-slate-400` para los chats vacíos, pero `slate-400` sobre blanco da unos 2.6:1 y no cumple AA (`CLAUDE.md`). Se usa `italic text-slate-500` (unos 4.8:1). Por lo mismo, la fecha de la fila pasa de `text-[11px] slate-400` a `text-xs slate-500`.
6. **UI-008:** `ca` hereda de `es` y `fr/de/it/pt/nl` heredan de `en` (`...es` / `...en`), por eso `priceFrom` solo existía en dos bloques. Todas las claves nuevas se han añadido explícitamente en los 8 bloques. Se añade la etiqueta `places` ("Plazas") y se elimina la clave sin uso `availablePlaces`. `packages/database` reutiliza `formatDateRange` de shared (misma implementación; Prettier reformateó además unas líneas largas de ese archivo, sin cambios de comportamiento).
7. **UI-009:** la validación por campo usa `tripLinkInputSchema.shape` de shared (la misma regla que el servidor), que exige un nombre de al menos 2 caracteres. Antes bastaba con que no estuviera vacío. El sufijo es "€" porque Crear no envía moneda y la base de datos usa `EUR` por defecto.
8. **UI-012 (extra):** la etiqueta accesible de cada día del calendario era `"{día} de {mes} de {año}"` con "de" fijo en español; ahora usa `Intl.DateTimeFormat(locale, { dateStyle: "full" })`.
9. **UI-007:** como no existía una "etiqueta secundaria" para `left`/`expired`/finalizado, el acceso al chat de solo lectura usa el mismo texto con estilo secundario (contorno azul).

10. **Hermes / `Intl` (fallo encontrado en dispositivo, corregido en `03141e4`):** `formatPlaces`/`formatParticipants` usaban `Intl.PluralRules`, que no existe en Hermes, y la app fallaba al renderizar `TripCard` ("undefined cannot be used as a constructor"). Se sustituye por reglas explícitas (`isSingular`), contrastadas con `Intl.PluralRules` en los tests (`pt` = pt-PT, porque las traducciones son de Portugal). `chatDayKey` ya no usa `formatToParts` en el dispositivo. Lección: `Intl` en Hermes es parcial; los tests en Node no lo detectan.

## Development-agent prompt

```text
Trabaja en el repositorio /home/lluc/apps/viajeroshub (rama main) e implementa el handoff completo de revisión de UI de la app móvil en `design-plans/ui-review-app-2026-12-02.md`.

1. Lee primero CLAUDE.md y el handoff completo antes de editar nada. Comprueba que cada ruta, línea, clase, clave i18n y suposición citada sigue siendo válida en el estado actual del repo (el handoff se escribió contra f172e5d). Si algo ha cambiado, documéntalo en el handoff antes de seguir.

2. Implementa todas las correcciones UI-001 a UI-015 respetando el orden de "Implementation sequence" y sus dependencias. Haz cambios pequeños y revisables: un commit por grupo de la secuencia, con mensaje en inglés en imperativo como el historial.

3. Reglas:
   - Reutiliza los tokens existentes (brand-50/500/600, slate-*, red-600/700, green-700) y `@expo/vector-icons` (Feather; MaterialCommunityIcons solo para avión y cama si existen esos nombres). No añadas dependencias ni tokens nuevos. No crees `brand-700`.
   - La lógica de formato y agrupación (plurales, precios, fechas, días del chat, agrupación de mensajes) va en funciones puras de `packages/shared` (o `apps/mobile/lib` si es exclusiva de la app), con tests de Vitest. No metas lógica de negocio en componentes.
   - Toda clave i18n nueva se añade en los 8 idiomas (es, en, ca, fr, de, it, pt, nl). Textos en español de España, tono cercano y profesional, sin dark patterns.
   - UI-008 cambia `priceFrom` en shared: actualiza también los consumidores web citados (`apps/web/components/trip-card.tsx`, `apps/web/app/viajes/[slug]/page.tsx`) con el cambio mínimo, para mantener la paridad y no romper la web.
   - Mantén permisos, contratos de API, confirmaciones (Alert) de acciones destructivas, safe areas y la isla flotante tal como están. No cambies el contrato `TripConversationSummary` ni el del API sin versión.
   - El engranaje flotante de las capturas es el botón de herramientas de Expo Go: no lo toques.
   - Respeta las "Stop condition" del handoff. En particular, no pongas "Cualquier lugar" como destino por defecto en Inicio (UI-004) ni cambies requisitos de atribución (UI-013) sin confirmación. Si te encuentras una, documenta la evidencia y pregunta en lugar de inventar.

4. Valida:
   - `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test` y `corepack pnpm --filter @viajeroshub/mobile build`, todos en verde.
   - El grep de clases inexistentes del apartado "Repository checks" sin resultados.
   - Ejecuta la "Validation matrix" en todo lo que te permita el entorno. Lo que requiera dispositivo físico, VoiceOver o TalkBack y no puedas ejecutar, márcalo explícitamente como no verificado.

5. Cuando todo esté en verde:
   - `git push origin main`.
   - Despliega con `scripts/deploy.sh all` (el cambio toca packages/shared y la web).
   - Verifica que https://viajes.llucbosch.com responde HTTP 200 y que https://viajes.llucbosch.com/expo redirige al túnel Expo activo.
   - Actualiza docs/implementaciones-sesion.md con lo implementado y el estado del despliegue.
   - No hagas commit de deploy/.env ni de sus copias.

6. Actualiza la sección "Completion evidence" del handoff con:
   - cada corrección marcada como completada o aplazada con motivo;
   - comandos y resultados;
   - la verificación visual hecha;
   - cualquier desviación justificada.

Termina con un resumen breve: archivos cambiados, correcciones completadas, resultados de validación y despliegue, y bloqueos pendientes.
```
