# UI review and implementation handoff

Reviewed on: `2026-12-03`
Written against: `811932e766a4897c88be483863da2b3847d6d475`
Product classification: `Web` (el repositorio es `Both`, pero esta iteración se limita a la web por petición expresa del usuario)
Platforms and stack: `apps/web`: Next.js 16.4.2 App Router, React 19.2, Tailwind CSS 4.3 (`@tailwindcss/postcss`), Geist vía `next/font`. No hay shadcn/ui instalado: los componentes son propios (`apps/web/components/*`). Contratos e i18n en `packages/shared`.

> **Excepción de paridad acordada.** CLAUDE.md (regla 11) exige implementar cada módulo en web y móvil en la misma iteración. En esta sesión el usuario ha limitado el alcance **solo a web**. Ninguna corrección de este documento debe modificar `apps/mobile`. Si una corrección exige tocar `packages/shared` o `packages/database`, debe ser **aditiva** y no romper la app; en ese caso CLAUDE.md obliga a desplegar ambas plataformas (`scripts/deploy.sh all`).

## Objective

Revisar la web de ViajerosHub en producción (`https://viajes.llucbosch.com`) en los recorridos principales: descubrir (Home, Explorar), crear un viaje (5 pasos), consultar el detalle, conversar (Mensajes y chat), notificaciones y perfil. El objetivo es que la web cumpla WCAG AA y el contrato de `design.md`, recupere la paridad con las correcciones ya aplicadas en la app el 2026-12-02 y tenga una estructura visual coherente entre páginas, sin cambiar la identidad (claro, azul `#0B6EFD`, Geist, tarjetas redondeadas).

## Review scope

### Reviewed

- Web, escritorio de unos 1600 px, tema claro, sesión iniciada, con 9 capturas de producción aportadas por el usuario: Home, `/mensajes`, `/buscar`, `/mensajes/francia-4a1b58df` (chat), `/notificaciones`, `/perfil`, `/crear` paso 1, `/crear` paso 3 y `/viajes/puerto-rico-ab9cbbc9`.
- Código de todas las rutas de interfaz de `apps/web/app` (`/`, `/buscar`, `/crear`, `/mis-viajes`, `/mensajes`, `/mensajes/[slug]`, `/viajes/[slug]`, `/notificaciones`, `/perfil`, `/viajeros/[username]`, `/acceso`) y de `apps/web/components/*`.
- CSS compilado en producción (`/_next/static/chunks/1bvtlqsr4ouin.css`) y HTML servido de `/`, `/buscar`, `/buscar?q=…` y `/viajes/*`, obtenidos con `curl --resolve viajes.llucbosch.com:443:127.0.0.1` de forma anónima.
- Contratos compartidos relevantes: `packages/shared/src/{format,chat-timeline,i18n,trips,chat,locations,profile}.ts`, `packages/database/src/{chat,seed-country-images}.ts`.
- Revisiones previas: `design-plans/ui-review-web-and-app-2026-11-11.md` (UI-001 a UI-007 completados) y `design-plans/ui-review-app-2026-12-02.md` (solo app; varias correcciones no se trasladaron a la web).

### Not reviewed

- **Sin captura renderizada propia.** En este entorno no hay Playwright ni Chromium (`require('playwright')` falla; no existe `~/.cache/ms-playwright`). No he instalado dependencias. Por eso no hay capturas nuevas en `design-plans/evidence/`; la validación a 390 px, el recorrido con teclado y los estados de carga y error se basan en el código y quedan pendientes de verificación visual (ver la matriz).
- Lector de pantalla, zoom al 200 %, `prefers-reduced-motion` en navegador real, Safari y Firefox.
- Estados sin captura: Home sin sesión, `/acceso`, `/viajeros/[username]`, `/mis-viajes`, pasos 2, 4 y 5 de Crear, detalle privado y pendiente, viaje finalizado. Revisados solo en el código.
- `apps/mobile`, fuera del alcance de esta iteración.
- Consulta a la base de datos: el clasificador de permisos la denegó y no era imprescindible.

### Evidence inspected

- Capturas 1 a 9 del usuario, mencionadas como «C1» a «C9» en el orden de la lista anterior.
- Cascada CSS de producción: las reglas `button,input{font:inherit}`, `a{color:inherit;text-decoration:none}` y `:focus-visible{outline:3px solid #0b6efd52}` están **fuera de cualquier `@layer`** (profundidad 0), mientras que las utilidades de Tailwind están en `@layer utilities`. Según la especificación de cascade layers, los estilos sin capa **ganan siempre** a los que están en una capa.
- Contrastes calculados con la fórmula WCAG 2.x (ver UI-001 y UI-003).
- `curl /buscar`, `/buscar?q=Desde%20Baleares`, `?q=Verano` y `?q=Sin%20destino` devuelven el **mismo** listado de 8 viajes con el mismo hash.
- `docker exec viajeroshub-web date` → `UTC`, con `TZ` vacío.
- `/media/avatars/3c00af02-….webp` (avatar de `@lluckaicen`): es una imagen de 512 px **de color azul liso** de 552 bytes. El «círculo azul vacío» de C4 y C5 es la foto subida por el usuario y **no** un fallo de fallback.
- `git log` desde `9ef4e28`: las correcciones de interfaz del 2026-12-02 (`720bb08` a `64c3d60`) solo tocaron `apps/mobile` y `packages/shared`. En la web solo cambió `trip-card.tsx` y el formato de precio en el detalle (`62be2df`).

### Observaciones del encargo que NO se confirman como defecto

- **«Desde 6464 €» sin separador de miles.** Es la convención correcta en español: CLDR `es` usa `minimumGroupingDigits: 2`, de modo que los números de 4 cifras no se agrupan (la RAE también recomienda no separar números de cuatro cifras). `formatPrice` (`packages/shared/src/format.ts:8`) es correcto. 64 640 € sí mostraría el separador. No hay que cambiar nada.
- **Avatares azules sin inicial.** Es contenido subido por el usuario (ver arriba). `UserAvatar` ya muestra la inicial cuando `image` es `null` (`apps/web/components/user-avatar.tsx:47-53`). Lo que falta es un fallback cuando la imagen **falla** al cargar (UI-018).
- **Hero del detalle con texto sobre foto oscura.** El velo `from-slate-950/85 via-slate-950/60` (`apps/web/app/viajes/[slug]/page.tsx:53`) garantiza un contraste alto con el texto blanco. La cabecera es una superficie blanca y no apoya texto sobre la foto, como pide `design.md`. Es una decisión válida.
- **Descripción basura («sdfds») sin longitud mínima.** El esquema compartido solo fija `max(3_000)` (`packages/shared/src/trips.ts:74`). Exigir un mínimo es una regla de producto que afecta a la API y a la app. Queda como **decisión abierta** y no como corrección.

## Product and design system

- Product type: web responsive (Next.js App Router). La app Expo es un cliente separado y queda fuera del alcance.
- Shared design owners: `packages/shared/src/i18n.ts` (textos en 8 idiomas; cada locale es `Messages = Record<TranslationKey, string>`, así que **toda clave nueva debe existir en los 8**), `packages/shared/src/format.ts`, `packages/shared/src/chat-timeline.ts`.
- Web-specific owners: `apps/web/app/globals.css` (tokens `--brand-*` y estilos base), `components/site-header.tsx`, `primary-navigation.tsx`, `language-selector.tsx`, `notification-bell.tsx`, `user-avatar.tsx`, `icons.tsx` (iconos SVG de línea), `trip-card.tsx`, `search-form.tsx`, `location-combobox.tsx`, `travel-date-picker.tsx`.
- App-specific owners: fuera del alcance.
- Governing design sources: `design.md` (paleta, escala tipográfica, radios, objetivos de 44 px, estados con skeleton y «Reintentar», «No comunicar información solo con color», contraste 4.5:1), CLAUDE.md (WCAG AA, foco visible, español de España).
- Existing tokens/components/variants to reuse:
  - Colores: `#0B6EFD` (`--brand-500`) solo para fondos y texto grande; `#0857C9` (`--brand-600`) para texto azul pequeño; `slate-500` (`#64748B`) como gris mínimo para texto pequeño.
  - Iconos: `components/icons.tsx` (`MapPinIcon`, `CalendarIcon`, `UsersIcon`, `SearchIcon`, `ArrowRightIcon`, `ArrowLeftIcon`, `ShareIcon`…). Ampliarlo en lugar de usar emoji o glifos.
  - Formato: `formatPrice`, `formatPlaces`, `formatParticipants`, `formatDateRange`, `buildChatTimeline`, `formatChatDay` y `formatConversationTime`, de `@viajeroshub/shared`.
  - Claves i18n existentes que hay que reutilizar: `linkNumber`, `removeLinkNumber`, `linkType`, `linkNameInvalid`, `linkUrlInvalid`, `perPersonSuffix`, `publishError`, `fixStep`, `photoCredit`, `photoCreditLabel`, `noMessagesYet`, `today`, `yesterday`, `manageParticipation`, `retry`, `loadError`, `owner`, `unreadCount`, `muteChatNotifications`, `unmuteChatNotifications`, `goToTrip`, `language`.
- Explicit exceptions: solo web (ver la nota inicial). La navegación web mantiene la cabecera superior y el menú desplegable móvil, según la aclaración del 2026-11-12 (sin cápsula flotante).

## Executive summary

Veredicto: **`Blocking issue`**. Hay un fallo P0 de raíz en `globals.css`: tres reglas base sin capa anulan las utilidades de Tailwind en toda la web. Por eso el CTA principal «Crear viaje», «Ir al chat del grupo», los botones primarios enlazados y el enlace activo de la navegación se pintan en azul marino `#0F172A` sobre `#0B6EFD` (**3.96:1**, y **2.73:1** en hover), lo que no cumple AA. Además, ningún `<button>` respeta su tamaño ni su peso de fuente, y el anillo de foco global tiene un contraste de **1.56:1**. Es una corrección pequeña, pero cambia la apariencia de toda la web y obliga a una pasada visual completa.

Los temas siguientes por impacto:

1. Contraste de texto pequeño: fechas `slate-400`, eyebrows `#0B6EFD` sobre `slate-50` y horas del chat.
2. Los chips de acceso rápido de Home no filtran nada.
3. Los campos de enlaces de Crear viaje no tienen etiquetas visibles ni validación por campo.
4. Faltan en la web varias correcciones ya hechas en la app: orden de acciones del detalle, chat con separadores y reintento, fechas relativas y formato de la revisión.
5. Las horas de servidor se muestran en UTC: en `/mensajes` aparece «14:44» para un mensaje que el chat muestra a las «15:44».
6. La estructura de página es incoherente: anchos de `max-w-3xl` a `max-w-7xl`, tres estilos de eyebrow y el eyebrow «VIAJEROSHUB».

Orden recomendado: UI-001 primero (cambia el renderizado global) → contraste y cabecera → recorridos (Crear, Detalle, Chat, Mensajes, Notificaciones, Perfil) → estructura de página → pulido.

| Priority | Verified defects | Implementation risks | Design recommendations |
| -------- | ---------------: | -------------------: | ---------------------: |
| P0       |                1 |                    0 |                      0 |
| P1       |                3 |                    0 |                      0 |
| P2       |                5 |                    1 |                      5 |
| P3       |                0 |                    1 |                      2 |

Total: 18 correcciones.

## Corrections

### UI-001 — Mover los estilos base de `globals.css` a `@layer base` y dar al foco un contraste AA

- **Classification:** Verified defect
- **Priority:** P0
- **Platform:** Web
- **Surface and state:** todas las páginas y estados; afecta a cualquier `<a>`, `<button>` o `<input>` con utilidades de color, fuente u `outline`.
- **User task affected:** crear un viaje desde la cabecera, abrir el chat desde el detalle, navegar con teclado y leer el texto de cualquier botón.
- **Observation:**
  1. `a { color: inherit; text-decoration: none; }` está sin capa y anula `text-white`, `text-[#0857C9]`, `hover:text-*` y `group-hover:text-white` en todos los enlaces. Ejemplos: «Crear viaje» (C1 a C9) aparece en azul marino sobre azul. También «Ir al chat del grupo» (C9), «Ver todos» (C1), «← Mensajes» (C4) y el enlace activo de la navegación (C2 y C4: «Mensajes» en negro en lugar de `#0857C9`). Lo mismo ocurre en los enlaces de reserva del detalle, en el «Crear viaje» del menú móvil (`site-header.tsx:234`) y en el hover de «Ver viaje» (`trip-card.tsx:133`).
  2. `button, input { font: inherit; }` está sin capa y anula `text-sm`, `text-lg`, `font-bold` y `leading-*` en todos los botones e inputs. Se ve que «Buscar viajes», «Siguiente», «Guardar cambios» y «Marcar todas como leídas» se renderizan con peso normal (C1, C6, C7, C8 y C5).
  3. `:focus-visible { outline: 3px solid rgba(11,110,253,.32) }` está sin capa. El anillo resultante (`#B1D1FE` sobre blanco) da **1.56:1**, por debajo del 3:1 que exige WCAG 2.2 SC 1.4.11 para indicadores de foco. Además anula los `focus-visible:outline-*` de los componentes.
- **Evidence:** `apps/web/app/globals.css:33-46`. En el CSS de producción, las tres reglas están a profundidad 0, fuera de `@layer base/components/utilities`. Contrastes: `#0F172A` sobre `#0B6EFD` = 3.96:1; `#0F172A` sobre `#0857C9` (hover) = 2.73:1; blanco sobre `#0B6EFD` = 4.50:1 (pasa).
- **Impact:** el CTA principal de todas las páginas no cumple AA (contrato de CLAUDE.md y `design.md`). La jerarquía tipográfica de los botones se pierde, el foco con teclado apenas se ve y las clases `hover`/`active` de los enlaces no tienen efecto.
- **Root cause:** estilos globales escritos fuera de las cascade layers de Tailwind v4. Además, la preflight de Tailwind ya aplica `font: inherit` a botones e inputs y `color: inherit` a los enlaces dentro de `@layer base`.
- **Required correction:**
  1. En `apps/web/app/globals.css`, eliminar las reglas `button, input { font: inherit; }` y `a { color: inherit; text-decoration: none; }` (la preflight ya las cubre; `text-decoration: inherit` de la preflight es suficiente porque ningún antecesor subraya).
  2. Envolver `* { box-sizing }`, `html`, `body` y el foco en `@layer base { … }`.
  3. Sustituir el foco global por `:focus-visible { outline: 2px solid var(--brand-500); outline-offset: 2px; }` dentro de `@layer base`. `#0B6EFD` contra blanco da 4.5:1 y contra `slate-50` 4.3:1, ambos por encima de 3:1.
  4. Al pasar a capa, las utilidades `outline-none` volverán a suprimir el contorno. Hay que revisar cada uso (`grep -rn "outline-none" apps/web`) y garantizar un indicador de al menos 3:1:
     - `components/location-combobox.tsx:125`: el input no tiene alternativa. Añadir al `<label>` contenedor (`:78`) `focus-within:ring-2 focus-within:ring-[#0B6EFD] focus-within:ring-inset` y dejar `outline-none` en el input.
     - `components/language-selector.tsx:21`: cambiar `outline-none focus:border-[#0B6EFD]` por `focus-visible:outline-2 focus-visible:outline-[#0B6EFD]`, o quitar `outline-none`.
     - `app/notificaciones/notification-list.tsx:129`: quitar `focus:ring-2 focus:ring-blue-200 focus:outline-none` (anillo de 1.4:1) y dejar el foco global.
     - `app/crear/trip-form.tsx` (`:176`, `:200`, `:223`, `:245`, `:282`) y `app/perfil/profile-form.tsx` (`:190`, `:235`): los que solo cambian `border` a `#0B6EFD` deben añadir `focus:ring-2 focus:ring-[#0B6EFD]/60` o quitar `outline-none`. El `ring-4 ring-blue-100` por sí solo no llega a 3:1.
     - `app/viajes/[slug]/trip-chat.tsx:273`: igual que los anteriores.
     - `app/perfil/profile-form.tsx:121` (`has-[:focus-visible]:ring-blue-200`): cambiar a `ring-[#0B6EFD]`.
  5. Quitar los `focus-visible:outline-*` redundantes solo si producen doble anillo; si no, se pueden mantener.
- **Reuse:** tokens `--brand-500` y `--brand-600` de `globals.css:3-14`.
- **Affected files and consumers:** edición directa de `globals.css` y de los archivos del punto 4. Efecto heredado en **todas** las páginas: los botones pasarán a `text-sm` o `text-lg` con `font-bold` según sus clases, y los enlaces tomarán su color declarado. Eso puede cambiar alturas y anchos (por ejemplo, el botón «Siguiente» con `text-lg`).
- **Preserve:** la paleta, la jerarquía actual de botones, los subrayados inexistentes (ningún enlace debe pasar a mostrarse subrayado) y el aspecto de la cabecera.
- **Acceptance criteria:**
  - [ ] En el CSS compilado ninguna regla de `globals.css` queda fuera de `@layer` salvo `:root` (tokens) y `@media (prefers-reduced-motion)` envolviendo solo transiciones.
  - [ ] «Crear viaje» (cabecera de escritorio y menú móvil), «Ir al chat del grupo», «Iniciar sesión» del detalle y «Crear viaje» de `/buscar` y `/mis-viajes` muestran el texto en blanco: `getComputedStyle(el).color === "rgb(255, 255, 255)"`.
  - [ ] El enlace activo de la navegación muestra `#0857C9`.
  - [ ] Los botones primarios con `font-bold` calculan `font-weight: 700`.
  - [ ] Recorriendo cada página con Tab, todos los controles muestran un indicador de al menos 3:1, incluidos los inputs del buscador, el selector de idioma, las tarjetas de notificación y los campos de Crear y Perfil.
  - [ ] Ningún enlace aparece subrayado.
- **Validation:** en Chrome de escritorio a 1440 px y a 390 px, en `/`, `/buscar`, `/crear` (pasos 1 a 5), `/viajes/<slug>` con sesión, `/mensajes`, `/mensajes/<slug>`, `/notificaciones` y `/perfil`: navegar con Tab y comparar con C1 a C9. Comprobar el color con DevTools («Computed»). Ejecutar `corepack pnpm lint typecheck test build`.
- **Dependencies:** ninguna. **Es lo primero que hay que hacer**: cambia el aspecto en el que se basan el resto de correcciones.
- **Uncertainty:** ninguna sobre la causa. La magnitud del cambio visual se debe revisar página a página.
- **Stop condition:** si al pasar a capa algún componente queda claramente roto (por ejemplo, un botón que desborda en 390 px), corregirlo en ese componente. No reintroducir reglas globales sin capa.

### UI-002 — Cabecera: estado activo de «Crear viaje» que no parezca foco y selector de idioma integrado

- **Classification:** Design recommendation
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** cabecera de escritorio (`lg` y superior) en todas las páginas, en especial `/crear`.
- **User task affected:** saber dónde estoy y cambiar el idioma.
- **Observation:** en `/crear` (C7 y C8), «Crear viaje» muestra un anillo doble permanente (`ring-2 ring-offset-2`) que parece un foco atascado. El selector de idioma es un `<select>` nativo con borde, emoji 🌐 y `font-bold`, más pesado visualmente que los enlaces de navegación y con un estilo distinto (C1).
- **Evidence:** `components/site-header.tsx:114` (`activeClassName="ring-2 ring-[#0B6EFD] ring-offset-2"`); `components/language-selector.tsx:11-13` (emoji) y `:21`.
- **Impact:** confunde el estado activo con el foco, sobre todo para quien navega con teclado. El selector compite con el CTA.
- **Root cause:** estado activo resuelto con un anillo; selector sin variante «ghost».
- **Required correction:**
  1. Cambiar el `activeClassName` de «Crear viaje» a `bg-[#0857C9]` (fondo un tono más oscuro, sin anillo). `aria-current="page"` ya lo aporta `PathAwareLink`.
  2. `LanguageSelector` en modo `compact`: sustituir el emoji por un nuevo `GlobeIcon` en `components/icons.tsx` (trazo 1.7, `size-5`, como `MessagesIcon`) y dar al `<select>` el aspecto de los enlaces de navegación: `appearance-none border-0 bg-transparent rounded-lg pl-2 pr-7 min-h-11 text-sm font-semibold text-slate-600 hover:bg-slate-100`, con un chevron SVG en posición absoluta (reutilizar `ChevronIcon` de `site-header.tsx:46` moviéndolo a `icons.tsx`). Mantener el `<select>` nativo por accesibilidad y el `aria-label`. Debe mostrar el foco de UI-001.
  3. Fuera de `compact` (menú móvil y cabecera restringida de `/perfil`), mantener la etiqueta visible «Idioma».
- **Reuse:** `icons.tsx`, el estilo de `PathAwareLink` en `site-header.tsx:77`.
- **Affected files and consumers:** `components/site-header.tsx`, `components/language-selector.tsx`, `components/icons.tsx`. Consumidores: la cabecera, el menú móvil y la cabecera restringida de `app/perfil/page.tsx:42`.
- **Preserve:** el orden de la cabecera definido en `design.md` (Explorar, Mis viajes, Mensajes; idioma; notificaciones; CTA; cuenta) y el selector disponible en escritorio y en el menú móvil.
- **Acceptance criteria:**
  - [ ] En `/crear`, «Crear viaje» no muestra ningún anillo sin foco; con foco muestra solo el contorno de UI-001.
  - [ ] El selector de idioma de escritorio mide al menos 44 px de alto, no tiene borde en reposo, usa un icono SVG y cambia de idioma igual que antes.
  - [ ] No queda ningún emoji en la cabecera.
- **Validation:** 1440 px con ratón y teclado en `/` y `/crear`; 390 px con el menú abierto.
- **Dependencies:** UI-001.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-003 — Subir a AA el texto pequeño de bajo contraste

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** Web
- **Surface and state:** `/mensajes` (fechas), chat (horas), `/perfil` y `/mis-viajes` (eyebrow), Home («Cómo funciona»), placeholders de inputs.
- **User task affected:** leer fechas, horas y contexto.
- **Observation and evidence (contrastes calculados):**
  - `app/mensajes/page.tsx:67`: `text-xs text-slate-400` sobre blanco da **2.56:1** (C2: «2 dic 2026, 14:44»).
  - `app/viajes/[slug]/trip-chat.tsx:234`: hora de las burbujas ajenas `text-slate-400` sobre blanco da **2.56:1**; hora de las propias `text-blue-100` sobre `#0B6EFD` da **3.69:1**; las dos a 11 px (C4).
  - `trip-chat.tsx:200`: hora de los mensajes de sistema `text-slate-500` sobre `slate-200/80` da **4.0:1**.
  - `app/perfil/page.tsx:56`, `app/mis-viajes/page.tsx:25`: eyebrow `text-sm text-[#0B6EFD]` sobre `slate-50` da **4.30:1** (C6: «Tu cuenta»).
  - `app/page.tsx:102`: eyebrow de «Cómo funciona» `#0B6EFD` sobre el fondo del body `#F8FAFC` da **4.30:1**.
  - `components/location-combobox.tsx:125` y `app/perfil/profile-form.tsx:235`: `placeholder:text-slate-400` da **2.56:1**. En «Desde» y «Hacia», el placeholder transmite el valor por defecto («Cualquier lugar»).
- **Impact:** incumple el 4.5:1 de CLAUDE.md y `design.md`.
- **Root cause:** uso de `slate-400`, `blue-100` y `#0B6EFD` para texto pequeño.
- **Required correction:** regla de diseño. Ningún texto de menos de 18.66 px en negrita (o 24 px normal) usa `slate-400` o `#0B6EFD`.
  - Fechas, horas y placeholders: cambiar a `text-slate-500`, que da 4.76:1 sobre blanco y 4.55:1 sobre `slate-50`.
  - Hora de las burbujas propias: cambiar a `text-white/90`, que debe dar al menos 4.5:1 sobre `#0B6EFD`; si no lo alcanza, usar `text-white`.
  - Hora de los mensajes de sistema: cambiar a `text-slate-600`.
  - Eyebrows y texto azul pequeño: usar `text-[#0857C9]`, que da 6.24:1 sobre `slate-50`.
  - `slate-400` queda solo para iconos decorativos (`trip-card.tsx:100,104`) y para texto deshabilitado.
- **Reuse:** `--brand-600` (`#0857C9`) y `slate-500`/`slate-600`.
- **Affected files and consumers:** los archivos citados. Buscar con `grep -rn "text-slate-400\|text-\[#0B6EFD\]\|text-blue-100\|placeholder:text-slate-400" apps/web` y revisar cada resultado. Los iconos (`<svg>` o `<span>` con un icono dentro) pueden conservar el color, porque para ellos basta 3:1.
- **Preserve:** la jerarquía visual: el texto secundario sigue siendo más claro que el principal.
- **Acceptance criteria:**
  - [ ] Ningún texto pequeño de las páginas revisadas queda por debajo de 4.5:1 (comprobado con el panel de contraste de DevTools o con axe).
  - [ ] Los placeholders de «Desde», «Hacia» y de Instagram dan al menos 4.5:1.
- **Validation:** a 1440 px, con axe DevTools o Lighthouse (Accessibility) en `/`, `/buscar`, `/mensajes`, `/mensajes/<slug>`, `/perfil` y `/mis-viajes`: sin incidencias de `color-contrast`.
- **Dependencies:** UI-001.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-004 — Hacer que los chips de acceso rápido de Home filtren de verdad

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** Web
- **Surface and state:** Home, chips bajo el buscador (C1).
- **User task affected:** empezar a explorar con un clic.
- **Observation:** cada chip enlaza a `/buscar?q=<etiqueta traducida>`, pero `/buscar` no lee `q`. Las cuatro URL devuelven exactamente el mismo listado sin filtrar y sin indicar qué se ha aplicado.
- **Evidence:** `app/page.tsx:26-31,61-69`; `app/buscar/page.tsx:11-22` (no hay `q` en `searchParams`). Con `curl`, `/buscar`, `?q=Desde%20Baleares`, `?q=Verano` y `?q=Sin%20destino` devuelven los mismos 8 viajes (mismo hash). Además `q` depende del idioma: en inglés queda `?q=Summer`.
- **Impact:** controles que prometen un filtro y no lo aplican, lo que roza un patrón engañoso según CLAUDE.md. Además, se pierde confianza en el buscador.
- **Root cause:** chips sin traducción al contrato de búsqueda (`origen`, `destino`, `flexibleMonth`…).
- **Required correction:** cada chip pasa a ser un objeto `{ label, href }` con parámetros reales del contrato de `/buscar`:
  - «Sin destino» → `/buscar?destino=anywhere&destinoLabel=<t("anywhere")>`. `anywhere` es un id válido (`packages/shared/src/locations.ts:23`).
  - «Últimos viajes» → `/buscar`: el listado general ya se ordena por `createdAt desc` (`packages/database/src/trips.ts:536`).
  - «Desde Baleares» y «Verano»: el contrato actual no los puede expresar. `/api/locations?q=Baleares` devuelve `[]` porque solo hay países y aeropuertos, y `flexibleMonth` es un único mes. **Stop condition:** no inventar semántica. Proponer al usuario una de estas dos opciones y aplicar la que confirme:
    - (a) sustituirlos por chips expresables, como «Desde España» → `origen=country:ES&origenLabel=España`, o «Desde Palma (PMI)» → `origen=airport:4035`, y un mes concreto («En julio» → `flexibleMonth=<próximo julio>-01`);
    - (b) ocultarlos hasta que exista búsqueda por región o estación.
      Cualquiera de las dos contradice la lista literal de `design.md`, así que hay que documentar la decisión en `docs/`.
- **Reuse:** `searchParams` existentes de `app/buscar/page.tsx`; claves i18n `quick*` y `anywhere`.
- **Affected files and consumers:** `app/page.tsx`. Si se elige (a), quizá haya que cambiar las claves `quickFromBaleares` y `quickSummer` en `packages/shared/src/i18n.ts` (8 idiomas), lo que obliga a `deploy all` porque la app también las usa (comprobar antes con `grep -rn quickFromBaleares apps/mobile`).
- **Preserve:** el estilo visual de los chips (ver UI-013 para su tamaño).
- **Acceptance criteria:**
  - [ ] «Sin destino» lleva a `/buscar` con «Hacia» relleno con «Cualquier lugar» y el contador de resultados visible.
  - [ ] Ningún chip enlaza a un parámetro que `/buscar` ignore.
  - [ ] La decisión sobre «Desde Baleares» y «Verano» queda registrada.
- **Validation:** hacer clic en cada chip, en español e inglés, y comprobar que el formulario de `/buscar` refleja el filtro y que el listado cambia cuando corresponde.
- **Dependencies:** ninguna.
- **Uncertainty:** qué chips quiere el producto.
- **Stop condition:** el indicado arriba para los chips sin soporte.

### UI-005 — Crear viaje, paso 3: etiquetas visibles, validación por campo y error de publicación seguro

- **Classification:** Verified defect
- **Priority:** P1
- **Platform:** Web
- **Surface and state:** `/crear`, paso 3 («Vuelos y alojamientos», C8) y publicación en el paso 5.
- **User task affected:** añadir enlaces de reserva y publicar.
- **Observation:**
  1. «Nombre del enlace» y «Enlace HTTPS» solo existen como placeholders. El `<select>` de tipo no tiene etiqueta. Al escribir, desaparece la referencia (WCAG 3.3.2, AA).
  2. Hay un único error global («Completa el nombre y un enlace HTTPS válido») que no indica qué enlace ni qué campo falla.
  3. «Eliminar» es texto rojo suelto sin contexto («¿qué enlace?»).
  4. En el envío, `await response.json()` sin `catch`: si el servidor responde HTML (502), el usuario ve el texto técnico de un `SyntaxError`.
- **Evidence:** `app/crear/trip-form.tsx:212-258` (campos del enlace), `:56-66` (validación), `:110` (`response.json()` sin protección). Las claves `linkNumber`, `removeLinkNumber`, `linkType`, `linkNameInvalid`, `linkUrlInvalid`, `publishError` y `fixStep` ya existen en `i18n.ts:271-278`, porque se crearon para la app en UI-009 y UI-010 del 2026-12-02.
- **Impact:** incumple 3.3.2 y 3.3.1, provoca errores de publicación incomprensibles y rompe la paridad con la app.
- **Root cause:** formulario de enlaces sin etiquetas ni estado de error por campo.
- **Required correction:**
  1. Cada enlace se agrupa en un `<fieldset>` con `<legend>` visible `t("linkNumber", { n })` (`text-sm font-bold text-slate-900`). Dentro van tres `<label>` visibles: `t("linkName")`, `t("linkType")` y una etiqueta para la URL. Para esta última usar `t("linkUrl")` como etiqueta y `placeholder="https://"`. Los inputs mantienen `min-h-12`.
  2. Validación por campo al pulsar «Siguiente»: nombre de al menos 2 caracteres (`linkNameInvalid`) y URL que empiece por `https://` (`linkUrlInvalid`), con `aria-invalid`, `aria-describedby` y el mensaje bajo el campo en `text-sm font-semibold text-red-700`. El foco va al primer campo con error. Se mantiene el resumen global `role="alert"`.
  3. «Eliminar» pasa a botón secundario destructivo, alineado a la derecha de la leyenda del grupo: `min-h-11 rounded-xl px-3 text-sm font-bold text-red-700 hover:bg-red-50` con un icono de papelera (nuevo `TrashIcon` en `icons.tsx`) y `aria-label={t("removeLinkNumber", { n })}`.
  4. En `submit`: `const result = await response.json().catch(() => null)`. Si `!response.ok`, mostrar `result?.message` solo cuando el servidor devuelva un mensaje validado y, en cualquier otro caso, `t("publishError")`. En el `catch` de red, mostrar siempre `t("publishError")`. Si el mensaje del servidor se refiere a enlaces o a la ruta, ofrecer el botón `t("fixStep", { step })` que lleve a ese paso (mismo comportamiento que la app).
- **Reuse:** las claves i18n citadas; el estilo de input de `trip-form.tsx:176`.
- **Affected files and consumers:** `app/crear/trip-form.tsx`, `components/icons.tsx`.
- **Preserve:** el límite de 20 enlaces, los tipos `flight` y `accommodation`, el contrato `POST /api/trips` y los valores al volver atrás.
- **Acceptance criteria:**
  - [ ] Cada campo de enlace tiene una etiqueta visible y asociada (`getByLabelText` la encuentra).
  - [ ] Un enlace con URL `http://` muestra el error bajo ese campo, recibe el foco y no avanza.
  - [ ] El botón de eliminar se anuncia como «Eliminar enlace 2».
  - [ ] Si se simula un 502 con HTML, se ve `publishError` y no aparece texto técnico.
- **Validation:** a 1440 px y a 390 px, solo con teclado: añadir 2 enlaces, dejar uno inválido y avanzar. Bloquear `/api/trips` en DevTools (Network → Block) y publicar.
- **Dependencies:** UI-001.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-006 — Crear viaje: una sola tarjeta por paso con ayuda contextual y revisión con formato

- **Classification:** Design recommendation (incluye un defecto verificado de formato en la revisión)
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/crear`, pasos 1 a 5 (C7 y C8).
- **User task affected:** completar la creación en menos de 2 minutos (métrica de `design.md`).
- **Observation:**
  1. Cada paso apila tres marcos: la tarjeta de progreso, la tarjeta del paso y, en el paso 1, la caja con borde del buscador dentro de la tarjeta. El paso 1 no tiene texto que explique qué se pide y deja mucho espacio vacío (C7).
  2. La revisión (paso 5) muestra las fechas como ISO crudo («2026-12-16 - 2026-12-20»), el presupuesto como «234 EUR» y el tamaño del grupo como un número suelto.
  3. El sufijo del presupuesto es «EUR», mientras que la app usa «€ por persona».
- **Evidence:** `app/crear/trip-form.tsx:128-148` (tarjeta de progreso), `:150-165` (paso 1), `:186-190` (sufijo EUR), `:69-79` y `:299-330` (revisión).
- **Impact:** más ruido visual, una revisión difícil de leer y diferencias con la app.
- **Root cause:** composición por tarjetas independientes y falta de formateadores en la revisión.
- **Required correction:**
  1. Integrar el progreso en la cabecera de la tarjeta del paso: «Paso X de 5» + título `h2` + barra de progreso, seguidos de una línea de ayuda `text-slate-600` y luego los campos. Se elimina la tarjeta de progreso independiente y se mantiene `aria-live="polite"` en el título del paso. Quitar el `%`, porque «Paso X de 5» ya lo comunica.
  2. Añadir una línea de ayuda por paso con nuevas claves `createStepHelpRoute`, `createStepHelpDetails`, `createStepHelpLinks`, `createStepHelpPrivacy` y `createStepHelpReview` en `i18n.ts`, en los 8 idiomas. Propuesta en español:
     - «Indica desde dónde sales, adónde vas y en qué fechas.»
     - «Cuenta el plan y el presupuesto orientativo por persona.»
     - «Añade los vuelos o alojamientos que proponéis; es opcional.»
     - «Decide si cualquiera puede unirse o si apruebas tú cada solicitud.»
     - «Revisa el plan antes de publicarlo.»
       El paso 3 ya tiene `bookingLinksHelp`: reutilizarlo y no duplicarlo.
  3. Paso 1: quitar el marco interior (`rounded-2xl border`) o dejar solo los separadores entre campos, para que el buscador se integre en la tarjeta. En `md` se mantiene la fila de 3 campos.
  4. Revisión: fechas con `formatDateRange(departure, return, locale)`, presupuesto con `formatPrice(Number(budget), "EUR", locale)` + « por persona», grupo con `formatParticipants(n, locale)` y la descripción truncada a 3 líneas (`line-clamp-3`).
  5. Cambiar el sufijo «EUR» por `t("perPersonSuffix")`.
- **Reuse:** `formatDateRange`, `formatPrice`, `formatParticipants` y `perPersonSuffix` de `@viajeroshub/shared`.
- **Affected files and consumers:** `app/crear/trip-form.tsx`; `packages/shared/src/i18n.ts` (claves nuevas, aditivas, sin cambios para la app).
- **Preserve:** los 5 pasos y su orden, la validación al avanzar, «Editar» desde la revisión y los valores conservados.
- **Acceptance criteria:**
  - [ ] Cada paso se compone de una sola tarjeta con progreso, título, ayuda y campos.
  - [ ] La revisión muestra «16 dic 2026 – 20 dic 2026», «234 € por persona» y «6 integrantes».
  - [ ] A 390 px el paso 1 no tiene scroll horizontal y el selector de fechas cabe en pantalla.
- **Validation:** recorrer los 5 pasos a 1440 px y a 390 px y publicar un viaje de prueba. Hacer captura del paso 1 y de la revisión.
- **Dependencies:** UI-001, UI-005.
- **Uncertainty:** redacción final de las ayudas (propuesta arriba).
- **Stop condition:** ninguna.

### UI-007 — Detalle de viaje: chat primero, acciones de salida al final y enlaces con iconos

- **Classification:** Design recommendation
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/viajes/[slug]` con sesión, como creador (C9), integrante aprobado o viaje finalizado.
- **User task affected:** volver al chat del grupo y gestionar la participación.
- **Observation:**
  1. Para el creador, «Finalizar viaje» (acción destructiva) aparece **antes** que «Ir al chat del grupo» (CTA principal).
  2. El creador ve «Ya formas parte del viaje», cuando su rol es «Creador».
  3. Los enlaces de reserva usan los emoji ✈️ y 🏨 y el glifo ↗.
  4. Las tarjetas de integrante usan el glifo «›».
     La app ya resolvió el punto 1 (UI-007 del 2026-12-02).
- **Evidence:** `app/viajes/[slug]/page.tsx:201-245` (`TripMembership` antes del enlace al chat), `:192-194` (emoji), `:163-168` («›»); `app/viajes/[slug]/trip-membership.tsx:141-206` (texto `alreadyMember` y botón `closeTrip` con borde rojo).
- **Impact:** riesgo de pulsar la acción equivocada (hay `window.confirm`, pero la jerarquía es incorrecta), además de iconografía incoherente con `icons.tsx`.
- **Root cause:** orden de composición en el `aside` y textos o iconos heredados.
- **Required correction:**
  1. Orden del `aside`:
     - (a) CTA contextual: «Ir al chat del grupo» si hay acceso al chat; si no, «Unirme», «Solicitar unirme» o el estado de la solicitud.
     - (b) Datos: «Creado por», precio orientativo y plazas.
     - (c) Bloque «Gestionar participación» (`t("manageParticipation")`) con las solicitudes pendientes (creador) y, al final, «Finalizar viaje» o «Abandonar viaje» como acción **ghost destructiva**: `min-h-11 w-full rounded-xl text-sm font-bold text-red-700 hover:bg-red-50`, sin borde.
       Implementarlo dividiendo `TripMembership` en dos zonas (CTA/estado y gestión) o pasando el enlace del chat como `children`. El `aside` no debe duplicar la lógica de estados.
  2. Creador: sustituir `alreadyMember` por un badge `t("owner")` («Creador»).
  3. Enlaces: añadir `PlaneIcon`, `BedIcon` y `ExternalLinkIcon` a `icons.tsx` (trazo 1.7, como los existentes) y sustituir los emoji y ↗. Mantener `rel="nofollow sponsored noreferrer"` y el aviso de afiliación `affiliateDisclosure` visible.
  4. Sustituir «›» por un `ChevronRightIcon` de `icons.tsx` con `aria-hidden`.
- **Reuse:** `manageParticipation`, `owner`, `icons.tsx`.
- **Affected files and consumers:** `app/viajes/[slug]/page.tsx`, `app/viajes/[slug]/trip-membership.tsx`, `components/icons.tsx`.
- **Preserve:** las confirmaciones (`closeTripConfirm`, `leaveTripConfirm`), los estados `pending`, `full`, `archived`, `left` y `expired`, la autorización en servidor y el aviso de afiliados.
- **Acceptance criteria:**
  - [ ] Para el creador y el integrante aprobado, el primer control del `aside` es «Ir al chat del grupo».
  - [ ] «Finalizar viaje» y «Abandonar viaje» son el último control del `aside` y usan el estilo ghost en rojo.
  - [ ] No quedan emoji ni glifos tipográficos como iconos en la página.
- **Validation:** comprobar como creador, aprobado, pendiente, visitante con sesión y anónimo, y con un viaje finalizado, a 1440 px y a 390 px.
- **Dependencies:** UI-001.
- **Uncertainty:** los documentos de la sesión dicen que la web tiene un «diálogo propio», pero el código usa `window.confirm`. Mantenerlo: es accesible y no es objeto de esta corrección.
- **Stop condition:** ninguna.

### UI-008 — Chat del viaje: compositor siempre visible, sin cabecera duplicada, con separadores por día y reintento

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/mensajes/[slug]` (C4), en carga, vacío, error y solo lectura.
- **User task affected:** leer y enviar mensajes al grupo.
- **Observation:**
  1. La página apila el título del viaje (`h1`), una segunda cabecera «Chat del viaje» con subtítulo y la caja del chat con altura fija `min(44rem, 80vh)`. A unos 770 px de alto, el compositor queda cortado bajo el pliegue (C4) y hay doble scroll (página y lista).
  2. No hay separadores por día ni agrupación, cosa que la app ya tiene.
  3. La carga es un «…» y no un skeleton.
  4. El error no ofrece «Reintentar» (`design.md` › Estados).
  5. El botón de silenciar usa los emoji 🔔 y 🔕 y no expone `aria-pressed`.
  6. La barra de scroll nativa de Windows, con flechas, desentona (C4).
- **Evidence:** `app/mensajes/[slug]/page.tsx:42-72`; `app/viajes/[slug]/trip-chat.tsx:155` (altura), `:156-181` (cabecera interna y emoji), `:188-189` (carga), `:254-256` (error sin acción), `:117-121` (siempre desplaza al final, incluso si el usuario está leyendo el historial). `TripChat` solo lo usa `/mensajes/[slug]`.
- **Impact:** hay que desplazar la página para escribir, se pierde el contexto temporal y no hay recuperación ante errores.
- **Root cause:** composición de página sin altura de viewport y componente sin paridad con `apps/mobile/components/trip-chat.tsx`.
- **Required correction:**
  1. Layout: `main` con `flex h-dvh flex-col`. La cabecera del sitio sigue fija, así que hay que reservar su altura con el mismo `pt-28 md:pt-32`. La sección del chat pasa a `flex-1 min-h-0`, y la caja del chat a `h-full` en lugar de `h-[min(44rem,80vh)]`, con `max-w-5xl`. El compositor queda siempre visible en 1440×768 y en 390×844.
  2. Quitar el `h2` «Chat del viaje» y el subtítulo de `TripChat`. El botón de silenciar se mueve a la cabecera de la página, junto a «Ver viaje», mediante una prop o un componente `ChatMuteToggle` extraído del mismo archivo. Usar SVG (la campana de `notification-bell.tsx:45-51` y su variante tachada, ambas en `icons.tsx`) con `aria-pressed={chatMuted}` y `aria-label` igual que ahora.
  3. Renderizar con `buildChatTimeline(messages)`: separadores de día con `formatChatDay(item.day, locale)` (píldora centrada `text-xs font-semibold text-slate-600 bg-slate-100`), avatar y nombre solo en el primer mensaje de cada grupo y hora solo cuando `showTime`.
  4. Desplazar al final solo si el usuario ya estaba a menos de 120 px del final o si el mensaje es propio.
  5. Carga: 3 o 4 burbujas skeleton (`animate-pulse bg-slate-200`, estáticas si se prefiere reducir movimiento). Error: mensaje legible + botón «Reintentar» (`t("retry")`) que llama a `loadMessages()`.
  6. Lista: `[scrollbar-width:thin] [scrollbar-gutter:stable]`.
  7. Mantener `aria-live="polite"`, pero no sobre toda la lista: ponerlo en un contenedor que solo anuncie los mensajes nuevos o, si no es viable, retirarlo de la lista y anunciar «Nuevo mensaje de X» en una región `sr-only`.
- **Reuse:** `buildChatTimeline`, `formatChatDay`, `retry` y `loadError`; el comportamiento de referencia está en `apps/mobile/components/trip-chat.tsx` (solo lectura, no editar).
- **Affected files and consumers:** `app/mensajes/[slug]/page.tsx`, `app/viajes/[slug]/trip-chat.tsx`, `components/icons.tsx`.
- **Preserve:** el SSE `/messages/stream`, el envío, el límite `CHAT_MESSAGE_MAX_LENGTH`, el modo solo lectura (`chatReadOnly`), los mensajes de sistema centrados y la preferencia de silencio.
- **Acceptance criteria:**
  - [ ] A 1440×768, 1600×770 y 390×844, el compositor es visible sin desplazar la página.
  - [ ] Solo hay un título (el del viaje) y aparecen separadores «Hoy», «Ayer» o «2 de diciembre».
  - [ ] Si falla la carga, aparece «Reintentar» y funciona.
  - [ ] Al leer el historial no se salta al final cuando llega un mensaje ajeno.
- **Validation:** abrir un chat con historial de varios días; simular un error (Network → Block `/api/trips/*/messages`); enviar mensajes desde dos sesiones.
- **Dependencies:** UI-001 y UI-003.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-009 — Mostrar fechas y horas en la zona horaria del usuario y con formato compacto

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/mensajes` (lista) y `/notificaciones` (SSR inicial).
- **User task affected:** saber cuándo se escribió el último mensaje.
- **Observation:** `/mensajes` es un componente de servidor y formatea con `Intl.DateTimeFormat` sin `timeZone` dentro del contenedor, que está en UTC. Resultado: la lista muestra «2 dic 2026, 14:44» (C2) para el mensaje «Homa», que el chat (cliente, Europe/Madrid) muestra a las «15:44» (C4). En verano el desfase será de 2 h. `NotificationList` es cliente pero se renderiza primero en el servidor, lo que da un posible error de hidratación por el texto distinto.
- **Evidence:** `app/mensajes/page.tsx:19-22,66-69`; `app/notificaciones/notification-list.tsx:135-138`; `docker exec viajeroshub-web date` → UTC.
- **Impact:** horas incorrectas y desconfianza en el sistema.
- **Root cause:** formateo de instantes en el servidor.
- **Required correction:** crear `components/local-time.tsx` (`"use client"`) que reciba `value` (ISO), `locale` y `variant: "conversation" | "full"`. Al montar, formatea en el navegador: `formatConversationTime(value, locale)` para `conversation` (hoy → «15:44», «Ayer», día de la semana o «14 nov»), e `Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" })` para `full`. Renderiza `<time dateTime={value}>`. Antes del montaje, mostrar un marcador vacío de ancho estable o usar `suppressHydrationWarning` en el `<time>`. Usarlo en `/mensajes` (variante `conversation`) y en `NotificationList` (variante `full`). Las fechas de calendario del viaje, que ya usan `timeZone: "UTC"` sobre fechas sin hora, **no** cambian.
- **Reuse:** `formatConversationTime` (`packages/shared/src/chat-timeline.ts:119`).
- **Affected files and consumers:** `components/local-time.tsx` (nuevo), `app/mensajes/page.tsx`, `app/notificaciones/notification-list.tsx`.
- **Preserve:** el orden de la lista y los contadores de no leídos.
- **Acceptance criteria:**
  - [ ] La hora del último mensaje en `/mensajes` coincide con la de la burbuja en el chat.
  - [ ] Los mensajes de hoy muestran solo la hora y los de ayer, «Ayer».
  - [ ] No hay avisos de hidratación en la consola de `/notificaciones`.
- **Validation:** con el navegador en Europe/Madrid (DevTools → Sensors → Location) comparar `/mensajes` con el chat; repetir con America/New_York.
- **Dependencies:** UI-003, por el color de la fecha.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-010 — Notificaciones: no leídas perceptibles sin color, acción «Marcar todas» clara y cabecera coherente

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/notificaciones` (C5), con y sin notificaciones no leídas.
- **User task affected:** ver qué es nuevo y despejar la bandeja.
- **Observation:**
  1. Una notificación no leída solo se distingue por un fondo `blue-50/70` y un punto azul sin texto, de modo que el lector de pantalla no recibe el estado (`design.md`: «No comunicar información solo con color»).
  2. «Marcar todas como leídas» sigue visible cuando no hay nada sin leer, deshabilitado al 40 % de opacidad (1.92:1, C5) y sin explicación. Además aparece suelto sobre la lista.
  3. El eyebrow dice «VIAJEROSHUB» (texto fijo sin significado).
- **Evidence:** `app/notificaciones/notification-list.tsx:82-91,99-101,162-164`; `app/notificaciones/page.tsx:210-212`.
- **Impact:** estado no accesible y ruido visual.
- **Root cause:** estado codificado solo con color; botón siempre presente.
- **Required correction:**
  1. Añadir un texto `sr-only` «Sin leer» dentro del enlace de cada notificación no leída, con una clave nueva `unread` en `i18n.ts`, en 8 idiomas. Además, poner el texto de las no leídas en `font-bold` y el de las leídas en `font-semibold text-slate-700`, para que la diferencia no dependa del color. El punto conserva `aria-hidden`.
  2. Mostrar «Marcar todas como leídas» **solo** si `unread`, como botón secundario en la misma fila que el `h1` (`flex items-end justify-between`), con `text-[#0857C9]` y `font-bold`, que tras UI-001 ya se aplica. Si no hay no leídas, no se muestra nada.
  3. Eliminar el eyebrow «ViajerosHub» y usar el patrón de cabecera de UI-012.
- **Reuse:** el patrón de cabecera de UI-012; `markAllRead`.
- **Affected files and consumers:** `app/notificaciones/page.tsx`, `app/notificaciones/notification-list.tsx`, `packages/shared/src/i18n.ts` (clave `unread`).
- **Preserve:** aceptar y rechazar solicitudes, marcar como leída al pulsar y el enlace al perfil del autor.
- **Acceptance criteria:**
  - [ ] VoiceOver o NVDA anuncian «Sin leer» en las no leídas.
  - [ ] Con todo leído no aparece el botón; con al menos una no leída aparece junto al título.
  - [ ] No hay eyebrow «VIAJEROSHUB».
- **Validation:** a 1440 px y a 390 px, con y sin no leídas; navegar por la lista con el lector de pantalla.
- **Dependencies:** UI-001, UI-009 y UI-012.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-011 — Perfil: mostrar Instagram como @usuario, quitar el hueco superior y traducir textos fijos

- **Classification:** Verified defect
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** `/perfil` (C6), edición y primer acceso.
- **User task affected:** revisar y editar el perfil público.
- **Observation:**
  1. La ayuda de Instagram dice «@usuario», pero el campo muestra la URL normalizada que guarda el servidor (`https://www.instagram.com/pirba/`).
  2. La tarjeta tiene un hueco vacío arriba de unos 68 px (`sm:p-9` de la tarjeta más `mt-8` del formulario, C6).
  3. Varios textos están fijos en español y no pasan por i18n: «@usuario», «Guardando…», los errores de foto y `aria-label`s de la cabecera («Main navigation», «Mobile navigation», «ViajerosHub, inicio»).
- **Evidence:** `app/perfil/profile-form.tsx:223` (hint), `:229` (`defaultValue={profile.instagramUrl}`), `:114` (`mt-8`), `:95`, `:102` y `:258` (textos fijos); `app/perfil/page.tsx:64`; `packages/shared/src/profile.ts:35-68` (`normalizeInstagramUrl` acepta usuario o URL); `components/site-header.tsx:73,195`; `components/logo.tsx:8`.
- **Impact:** contradicción entre ayuda y valor, espaciado roto e interfaz mezclada en otros idiomas.
- **Root cause:** se muestra el valor almacenado y no la forma de entrada; hay márgenes duplicados.
- **Required correction:**
  1. Añadir `instagramHandleFromUrl(url: string | null): string` en `packages/shared/src/profile.ts`, inverso de `normalizeInstagramUrl` (devuelve `@usuario`), con test en `profile.test.ts`. Usarlo en `defaultValue`. Sin `Intl` ni APIs que falten en Hermes.
  2. Hint con una nueva clave `instagramHint`: «Tu usuario de Instagram, por ejemplo @viajera». El servidor sigue aceptando también la URL.
  3. Quitar `mt-8` de `<form>` (`profile-form.tsx:114`); el espaciado lo da el `p-6 sm:p-9` de la tarjeta.
  4. Llevar a i18n (8 idiomas) «Guardando…», los dos errores de foto y los `aria-label` de navegación y del logo. Revisar si ya existen claves equivalentes (`saving`, `photoTypeError`…) antes de crearlas.
- **Reuse:** `normalizeInstagramUrl`, `FormField` del propio archivo.
- **Affected files and consumers:** `app/perfil/profile-form.tsx`, `components/site-header.tsx`, `components/logo.tsx`, `packages/shared/src/{profile,i18n}.ts` (aditivo).
- **Preserve:** el username fijo, la subida y previsualización de foto, el primer acceso sin enlaces de salida y la validación del servidor.
- **Acceptance criteria:**
  - [ ] Un perfil con Instagram guardado muestra `@pirba` en el campo; al guardar sin cambios se conserva el mismo valor.
  - [ ] La distancia entre el borde superior de la tarjeta y el bloque de la foto es igual al padding lateral.
  - [ ] Con el idioma en inglés no queda texto en español en `/perfil` ni en la cabecera.
- **Validation:** `corepack pnpm --filter @viajeroshub/shared test`; `/perfil` en español e inglés a 1440 px y a 390 px; guardar con `@usuario` y con la URL.
- **Dependencies:** UI-001.
- **Uncertainty:** ninguna.
- **Stop condition:** si `instagramHandleFromUrl` necesitara cambiar el formato almacenado, detenerse: el formato almacenado no cambia.

### UI-012 — Unificar la estructura de página: anchos, cabecera (eyebrow, título, subtítulo) y espaciado superior

- **Classification:** Design recommendation
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** todas las páginas con `SiteHeader`.
- **User task affected:** orientarse; percibir un producto coherente.
- **Observation:**
  1. Anchos de contenido distintos sin criterio: Home y `/buscar` usan `max-w-7xl`; `/mis-viajes`, `max-w-6xl`; `/crear`, detalle y chat, `max-w-5xl`; `/mensajes`, `/notificaciones`, `/perfil` y `/viajeros`, `max-w-3xl`. Por eso el título salta de posición horizontal entre C2, C4, C5, C6 y C7.
  2. Hay tres estilos de eyebrow: mayúsculas con `tracking-widest` (`/crear`, `/buscar`, `/notificaciones`), mayúsculas con `tracking-[.14em]` (Home) y frase en minúsculas sin tracking («Tu cuenta» en `/perfil` y `/mis-viajes`). `/mensajes` y el chat no tienen eyebrow.
  3. El espaciado superior varía entre `pt-28`, `pt-32` y `pt-36`.
  4. `/buscar` muestra el eyebrow «Resultados de búsqueda» sin haber buscado, y su estado vacío sin búsqueda usa «País o aeropuerto» como `h2` y el glifo «⌕».
  5. `/mis-viajes` titula «Mis viajes: Lluc», con un fallback «@viajeroshub».
  6. `/acceso` repite `accessTitle` como eyebrow y como `h1`.
- **Evidence:** `app/mensajes/page.tsx:26-31`, `app/notificaciones/page.tsx:208-215`, `app/perfil/page.tsx:51-62`, `app/crear/page.tsx:16-25`, `app/mis-viajes/page.tsx:24-28`, `app/buscar/page.tsx:53-63,108-117`, `app/acceso/page.tsx:57-62`, `app/mensajes/[slug]/page.tsx:42`.
- **Impact:** sensación de plantilla inconexa y saltos de alineación al navegar.
- **Root cause:** cada página define su propia cabecera y su contenedor.
- **Required correction:**
  1. Crear `components/page-header.tsx` con `eyebrow?`, `title`, `description?` y `actions?`, y un único estilo:
     - eyebrow: `text-xs font-bold tracking-[.14em] uppercase text-[#0857C9]`;
     - `h1`: `mt-2 text-3xl md:text-4xl font-extrabold tracking-tight text-slate-950`;
     - descripción: `mt-2 max-w-2xl text-slate-600`;
     - acciones: alineadas abajo a la derecha en `sm` y superior.
  2. Crear `components/page-container.tsx` con dos anchos documentados: `wide = max-w-7xl` (listados y rejillas: Home, `/buscar`, `/mis-viajes`) y `narrow = max-w-3xl` (lectura y formularios de una columna: `/mensajes`, `/notificaciones`, `/perfil`, `/viajeros`, `/crear`). Detalle y chat se quedan en `max-w-5xl` (`content`), porque necesitan dos columnas o un área de lectura más ancha. Espaciado superior único: `pt-28 md:pt-32`. Antes de pasar `/crear` a `max-w-3xl`, comprobar que el paso 1 cabe en `md` (unos 700 px útiles). Si el selector de fechas se desborda, dejar `/crear` en `content`.
  3. Eyebrows:
     - eliminar «ViajerosHub» (notificaciones);
     - `/perfil` y `/mis-viajes` mantienen `yourAccount` con el estilo nuevo;
     - `/buscar` solo muestra `searchResults` cuando `hasSearch`;
     - `/mensajes` y `/notificaciones` sin eyebrow;
     - `/acceso`: quitar el eyebrow duplicado.
  4. `/mis-viajes`: `h1` = `t("myTrips")`, sin el nombre del usuario.
  5. Estado vacío de `/buscar` sin resultados ni búsqueda: icono `SearchIcon` en lugar de «⌕», `h2` = `t("noTripsRoute")` o un mensaje general existente, y CTA «Crear viaje» también en ese caso (`design.md`: «Sin resultados: sugiere… crear un viaje»).
- **Reuse:** `SearchIcon`, las claves existentes y el estilo del eyebrow de Home.
- **Affected files and consumers:** componentes nuevos y las páginas citadas. Home conserva su hero propio, que no usa `PageHeader`.
- **Preserve:** el hero de Home, los fondos `#EAF3FF` de `/buscar` y del detalle, y el `h1` único por página.
- **Acceptance criteria:**
  - [ ] Al alternar entre `/mensajes`, `/notificaciones` y `/perfil`, el `h1` no cambia de posición horizontal ni vertical.
  - [ ] Ningún eyebrow dice «ViajerosHub» ni duplica el `h1`.
  - [ ] `/mis-viajes` muestra «Mis viajes».
- **Validation:** a 1440 px y a 390 px, hacer capturas de las 8 páginas con sesión y superponerlas o compararlas.
- **Dependencies:** UI-001, UI-003 y UI-010.
- **Uncertainty:** el ancho final de `/crear` (ver arriba).
- **Stop condition:** ninguna.

### UI-013 — Objetivos táctiles de 44 px en chips y calendario

- **Classification:** Verified defect (contra `design.md` › Accesibilidad: «Áreas táctiles mínimas de 44x44px»)
- **Priority:** P2
- **Platform:** Web (táctil, menos de `lg`)
- **Surface and state:** chips de Home y días del calendario de `TravelDatePicker`.
- **User task affected:** elegir fechas o un acceso rápido en el móvil.
- **Observation:** los chips miden unos 32 px de alto (`py-2 text-xs`) y los días del calendario 36 px (`size-9`). La app ya pasó a 44 pt.
- **Evidence:** `app/page.tsx:65`; `components/travel-date-picker.tsx:93`.
- **Impact:** errores de pulsación en el móvil.
- **Root cause:** tamaños por debajo del contrato.
- **Required correction:** chips con `min-h-11 px-4 text-sm` (en `md` y superior pueden volver a `min-h-9` si se ven demasiado grandes, pero en táctil deben medir al menos 44 px). Días del calendario `size-11` con `gap-y-0.5`. Comprobar que el popover (`w-[min(23rem,calc(100vw-2.5rem))]`) sigue cabiendo a 360 px de ancho; 7 × 44 = 308 px más 32 px de padding = 340 px, que cabe.
- **Reuse:** las clases existentes.
- **Affected files and consumers:** `app/page.tsx`, `components/travel-date-picker.tsx` (usado en Home, `/buscar` y `/crear`).
- **Preserve:** la selección de rango, el mes flexible, la navegación de meses y el estado deshabilitado.
- **Acceptance criteria:**
  - [ ] A 360 px y a 390 px, chips y días miden al menos 44×44 px y el calendario no desborda.
- **Validation:** emulación de iPhone 12 Pro (390×844) y Galaxy S8 (360×740) en DevTools; seleccionar un rango.
- **Dependencies:** UI-001.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-014 — Sustituir las fotos de destino inadecuadas (Costa de Marfil, Islandia) y endurecer el filtro

- **Classification:** Design recommendation (contenido)
- **Priority:** P2
- **Platform:** datos compartidos (`packages/database`); efecto visible en la web, y también en la app, sin cambios de código en ella.
- **Surface and state:** tarjetas de viaje y portada del detalle de destinos con foto automática (C3).
- **User task affected:** evaluar un destino de un vistazo.
- **Observation:** la tarjeta de «Abidjan (ABJ)» muestra una foto de tropas («US Army Africa»), que es la imagen automática del país CI. «Islandia» muestra una foto en blanco y negro con una señal de aparcamiento. Las dos transmiten mal el destino y la de Abidjan puede resultar ofensiva.
- **Evidence:** C3; `packages/database/src/seed-country-images.ts:84-107` (`curatedImages`, mecanismo ya existente para CD y PT), `:338-351` (`isNonScenicSource`), `:108-118` (se reimporta el país si su imagen curada difiere de la almacenada).
- **Impact:** una primera impresión poco profesional y riesgo reputacional.
- **Root cause:** selección automática desde Wikidata/Commons sin revisión.
- **Required correction:**
  1. Añadir entradas `CI` e `IS` a `curatedImages` con fotos de paisaje de Commons con licencia CC0, CC BY o CC BY-SA, o de dominio público, apaisadas (ancho ≥ 1.25 × alto), con `author`, `license`, `licenseUrl` y `sourceUrl` comprobados en la página del archivo.
  2. Ampliar la expresión de `isNonScenicSource` con `army|military|soldier|troops|parking|protest|conference|meeting`.
  3. Sacar un listado de los países con viajes publicados (`select distinct` desde la API o la vista de administración; si no es posible, revisar la portada de cada viaje de `/buscar`) y curar cualquier otra foto inadecuada siguiendo el mismo procedimiento.
- **Reuse:** `curatedImages`, `isNonScenicSource` y el seed que ejecuta `db:deploy` (`packages/database/package.json:12`), que se lanza al desplegar la web.
- **Affected files and consumers:** `packages/database/src/seed-country-images.ts`. Como afecta a un paquete compartido, se debe aplicar CLAUDE.md: `scripts/deploy.sh all`, aunque la app no cambie de código.
- **Preserve:** las licencias permitidas (`allowedLicense`), la atribución y que solo se consulte Commons para los países afectados.
- **Acceptance criteria:**
  - [ ] Abidjan e Islandia muestran paisajes con su atribución correcta.
  - [ ] Ningún viaje publicado muestra fotos militares, de mapas o de señales.
- **Validation:** tras el despliegue, revisar `/buscar` (todas las páginas) y el detalle de esos viajes.
- **Dependencies:** ninguna.
- **Uncertainty:** qué fotos concretas elegir: criterio editorial del agente, que debe documentarlo en el handoff.
- **Stop condition:** si no se encuentra una foto con licencia compatible y verificable, dejar el fondo degradado (`destinationImage: null`) para ese país en lugar de una foto dudosa.

### UI-015 — Tarjeta de viaje: no repetir el destino sobre la foto y unificar los créditos

- **Classification:** Design recommendation
- **Priority:** P3
- **Platform:** Web
- **Surface and state:** `TripCard` en Home, `/buscar` y `/mis-viajes` (C3).
- **User task affected:** escanear tarjetas.
- **Observation:** el destino aparece dos veces seguidas: sobre la foto («Abidjan (ABJ)») y en el título («Viaje a Abidjan (ABJ)»). Los créditos (dos chips de 9 px, uno truncado: «Foto: US Army Africa from Vice…») compiten en la misma línea que el destino. Con nombres largos, como «República Democrática del Congo», o a 390 px, se pueden solapar.
- **Evidence:** `components/trip-card.tsx:61-89`.
- **Impact:** ruido visual y riesgo de solapamiento.
- **Root cause:** composición del overlay.
- **Required correction:** eliminar el bloque `MapPinIcon` + destino de la foto (`:61-66`); el título lo cubre, en línea con el orden de `design.md`. Sustituir los dos chips de créditos por **un** enlace `t("photoCredit", { author, license })` abajo a la derecha (`max-w-[70%] truncate text-[10px] bg-black/55 text-white/90 rounded px-1.5 py-0.5`) con `aria-label={t("photoCreditLabel", …)}` que apunte a `sourceUrl`. La licencia sigue accesible en el `title` y en el detalle. El degradado inferior puede reducirse a `from-black/40`.
- **Reuse:** `photoCredit` y `photoCreditLabel` (ya existen).
- **Affected files and consumers:** `components/trip-card.tsx`.
- **Preserve:** el badge de visibilidad o estado, el `alt` de la imagen y la atribución obligatoria.
- **Acceptance criteria:**
  - [ ] El destino aparece una sola vez por tarjeta.
  - [ ] El crédito ocupa una sola línea y no se solapa con nada a 360 px ni a 1440 px.
- **Validation:** `/buscar` a 360 px, 768 px y 1440 px, con un destino de nombre largo.
- **Dependencies:** UI-001 y UI-003.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-016 — Sustituir los emoji y glifos usados como iconos por SVG de `icons.tsx`

- **Classification:** Design recommendation
- **Priority:** P3
- **Platform:** Web
- **Surface and state:** cabecera, chat, detalle, `/buscar` y combobox de ubicaciones.
- **User task affected:** reconocer acciones; coherencia visual.
- **Observation:** quedan 🌐, 🔔, 🔕, ✈️, 🏨, ↗, ›, ⌕ y, en el desplegable de ubicaciones, ✈, ◎ y ✦. Su aspecto cambia según el sistema operativo y desentonan con los iconos de línea. La app ya unificó su iconografía.
- **Evidence:** `components/language-selector.tsx:12`; `app/viajes/[slug]/trip-chat.tsx:179`; `app/viajes/[slug]/page.tsx:164-168,192-194`; `app/buscar/page.tsx:110`; `components/location-combobox.tsx:152-156`.
- **Impact:** aspecto poco cuidado e inconsistencias entre plataformas.
- **Root cause:** iconos provisionales.
- **Required correction:** cubrir lo que no resuelvan UI-002, UI-007, UI-008 y UI-012. En el combobox: `PlaneIcon` (aeropuerto), `GlobeIcon` (país) y `MapPinIcon` (cualquier lugar), todos `size-5 text-slate-600` con `aria-hidden`. Todos los iconos nuevos van en `components/icons.tsx` con el mismo `IconProps`, `viewBox 0 0 24 24` y trazo de 1.7 a 1.8.
- **Reuse:** `components/icons.tsx`.
- **Affected files and consumers:** los citados.
- **Preserve:** los nombres accesibles existentes.
- **Acceptance criteria:**
  - [ ] `grep -rnP "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}⌕◎✦›↗]" apps/web/app apps/web/components` no devuelve iconos en JSX (se permiten «→» y «–» dentro de textos).
- **Validation:** el grep anterior y una revisión visual de las páginas afectadas.
- **Dependencies:** UI-002, UI-007 y UI-008.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

### UI-017 — Combobox de ubicaciones: anunciar la opción activa y el estado

- **Classification:** Implementation risk
- **Priority:** P2
- **Platform:** Web
- **Surface and state:** «Desde» y «Hacia» en Home, `/buscar` y `/crear`.
- **User task affected:** elegir el origen y el destino con teclado o lector de pantalla.
- **Observation:** las flechas mueven `activeIndex` y solo resaltan visualmente la opción. El input no tiene `aria-activedescendant` y las opciones no tienen `id`, así que el lector no anuncia la opción activa. Las opciones son `<button role="option">` y entran en el orden de tabulación. «Buscando…» y «Sin resultados» no están en una región viva.
- **Evidence:** `components/location-combobox.tsx:88-126,130-173`.
- **Impact:** búsqueda difícil para usuarios de lector de pantalla.
- **Root cause:** patrón combobox incompleto (WAI-ARIA APG «Combobox with listbox popup»).
- **Required correction:** dar `id={`${name}-option-${index}`}` a cada opción y `aria-activedescendant` al input cuando `open && results[activeIndex]`. Cambiar las opciones a `<li role="option">` dentro de `<ul role="listbox">` con `onMouseDown` y `onClick` (sin `tabIndex`). Añadir un `<p className="sr-only" aria-live="polite">` con el número de resultados o el texto «Buscando…». Al pulsar Escape se cierra y se conserva el texto.
- **Reuse:** las claves `searchingLocations`, `noLocations` y `typeLocation`.
- **Affected files and consumers:** `components/location-combobox.tsx` (Home, `/buscar` y `/crear`).
- **Preserve:** el debounce de 220 ms, la cancelación de peticiones y los campos ocultos `name` y `nameLabel`.
- **Acceptance criteria:**
  - [ ] NVDA o VoiceOver anuncian la opción al moverse con las flechas.
  - [ ] Tab desde el input pasa al siguiente campo y no a las opciones.
- **Validation:** teclado y lector de pantalla en Chrome (NVDA) o Safari (VoiceOver).
- **Dependencies:** UI-001 (foco del contenedor).
- **Uncertainty:** el comportamiento real no se ha probado con lector de pantalla en esta revisión.
- **Stop condition:** ninguna.

### UI-018 — `UserAvatar`: inicial como fallback si la imagen falla

- **Classification:** Implementation risk
- **Priority:** P3
- **Platform:** Web
- **Surface and state:** avatares en cabecera, chat, notificaciones, integrantes y perfil.
- **User task affected:** reconocer a las personas.
- **Observation:** si la URL de la imagen falla (por ejemplo, un avatar de Google `lh3.googleusercontent.com` con 403 o 429, o un archivo borrado), se muestra la imagen rota en lugar de la inicial. La app ya tiene este fallback (UI-012 del 2026-12-02).
- **Evidence:** `components/user-avatar.tsx:37-53` (sin `onError`). En producción hay avatares de Google (`/viajes/palma-portugal-enero-demo`, `@alex`).
- **Impact:** círculos rotos o vacíos.
- **Root cause:** falta el estado de error de imagen.
- **Required correction:** convertir `UserAvatar` en componente cliente con `const [failed, setFailed] = useState(false)`; `onError={() => setFailed(true)}`, y mostrar la inicial si `!image || failed`. Reiniciar `failed` cuando cambie `image` (usar `key={image}` en el `Image`). Como `UserAvatar` se usa en componentes de servidor, hay que marcar `"use client"` en el archivo; es compatible porque sus props son serializables.
- **Reuse:** la propia lógica de la inicial.
- **Affected files and consumers:** `components/user-avatar.tsx` y todos sus consumidores (sin cambios en ellos).
- **Preserve:** los tamaños, el `alt` y el `ring-white`.
- **Acceptance criteria:**
  - [ ] Si se bloquea la URL del avatar en DevTools, se ve la inicial y no la imagen rota.
- **Validation:** Network → Block request URL sobre un avatar, en el chat y en las notificaciones.
- **Dependencies:** ninguna.
- **Uncertainty:** ninguna.
- **Stop condition:** ninguna.

## Cross-platform implementation notes

### Shared

- Cambios aditivos permitidos en `packages/shared`: claves i18n (`createStepHelp*`, `unread`, `instagramHint`, textos de perfil y de cabecera, y los posibles chips de UI-004), siempre en los **8** idiomas, y `instagramHandleFromUrl` con test. No usar APIs `Intl` que falten en Hermes (`PluralRules`, `formatToParts`), por el antecedente de `03141e4`.
- `packages/database/src/seed-country-images.ts` (UI-014) cambia datos compartidos.
- **Despliegue:** si se toca `packages/shared` o `packages/database`, CLAUDE.md obliga a `scripts/deploy.sh all`. Si solo cambia `apps/web`, basta `scripts/deploy.sh web`.

### Web

- UI-001 cambia el renderizado global: hay que hacer una pasada visual completa a 1440 px y a 390 px antes de seguir.
- Sin dependencias nuevas. Sin shadcn/ui: no está instalado y esta revisión no lo justifica.
- Respetar `prefers-reduced-motion`. `globals.css` ya anula las transiciones; los skeletons con `animate-pulse` deben añadir `motion-reduce:animate-none`.

### App

- Fuera del alcance (excepción de paridad acordada). No editar `apps/mobile`. Varias correcciones (UI-005 a UI-009, UI-016 y UI-018) **igualan la web a la app**; la referencia de comportamiento en `apps/mobile` es de solo lectura.

## Implementation sequence

1. **UI-001**: cascada y foco. Pasada visual completa; commit independiente.
2. **UI-003 y UI-002**: contraste y cabecera.
3. **UI-012**: `PageHeader` y `PageContainer`, que aplicarán después las páginas tocadas.
4. **UI-005 y UI-006**: Crear viaje.
5. **UI-007**: Detalle.
6. **UI-008 y UI-009**: Chat, Mensajes y zona horaria.
7. **UI-010**: Notificaciones.
8. **UI-011**: Perfil e i18n de la cabecera.
9. **UI-004**: chips. Antes, pedir la decisión sobre «Desde Baleares» y «Verano»; mientras tanto, implementar «Sin destino» y «Últimos viajes».
10. **UI-013, UI-017 y UI-018**: objetivos táctiles, combobox y avatar.
11. **UI-015 y UI-016**: tarjeta e iconos.
12. **UI-014**: fotos (datos compartidos; obliga a `deploy all`).

Hacer commits pequeños por grupo, con mensaje en inglés en imperativo.

## Validation matrix

| Platform | Surface                                                     | Viewport/device             | Theme | Input/AT                         | State                                             | Expected result                                                                              |
| -------- | ----------------------------------------------------------- | --------------------------- | ----- | -------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Web      | Todas las páginas con cabecera                              | 1440×900, 390×844           | Claro | Teclado                          | Reposo y foco                                     | «Crear viaje» en blanco; foco visible ≥ 3:1 en todo control (UI-001)                         |
| Web      | `/`, `/buscar`, `/mensajes`, `/perfil`, `/mis-viajes`, chat | 1440×900                    | Claro | axe/Lighthouse                   | Con datos                                         | 0 incidencias `color-contrast` (UI-003)                                                      |
| Web      | Home, chips                                                 | 1440, 390                   | Claro | Ratón y táctil emulado           | es y en                                           | Cada chip filtra o está documentado; ≥ 44 px (UI-004, UI-013)                                |
| Web      | `/crear` pasos 1 a 5                                        | 1440, 390, 360              | Claro | Teclado                          | Válido, inválido, 502 simulado                    | Etiquetas visibles, errores por campo, `publishError`, revisión con formato (UI-005, UI-006) |
| Web      | `/viajes/<slug>`                                            | 1440, 390                   | Claro | Ratón y teclado                  | Creador, aprobado, pendiente, anónimo, finalizado | Chat primero; salida ghost al final; sin emoji (UI-007)                                      |
| Web      | `/mensajes/<slug>`                                          | 1600×770, 1440×768, 390×844 | Claro | Teclado                          | Carga, vacío, error, solo lectura, historial      | Compositor visible; separadores; Reintentar (UI-008)                                         |
| Web      | `/mensajes`                                                 | 1440                        | Claro | —                                | Europe/Madrid y America/New_York                  | La hora coincide con el chat; «Ayer» o hora (UI-009)                                         |
| Web      | `/notificaciones`                                           | 1440, 390                   | Claro | NVDA/VoiceOver                   | Con y sin no leídas                               | «Sin leer» anunciado; botón solo si aplica (UI-010)                                          |
| Web      | `/perfil`                                                   | 1440, 390                   | Claro | Teclado                          | es y en; con Instagram                            | `@usuario` en el campo; sin hueco; sin textos fijos (UI-011)                                 |
| Web      | `/mensajes`, `/notificaciones`, `/perfil`, `/crear`         | 1440                        | Claro | —                                | —                                                 | `h1` alineado igual; eyebrows coherentes (UI-012)                                            |
| Web      | Buscador (Home, `/buscar`, `/crear`)                        | 1440                        | Claro | NVDA/VoiceOver                   | Abierto con resultados                            | Opción activa anunciada; Tab no entra en la lista (UI-017)                                   |
| Web      | `/buscar` tarjetas                                          | 360, 768, 1440              | Claro | —                                | Destino de nombre largo                           | Destino una vez; crédito en una línea; fotos adecuadas (UI-014, UI-015)                      |
| Web      | Avatares                                                    | 1440                        | Claro | —                                | Imagen bloqueada                                  | Inicial visible (UI-018)                                                                     |
| Web      | Global                                                      | 1440                        | Claro | `prefers-reduced-motion: reduce` | Skeletons y carrusel                              | Sin animaciones                                                                              |

## Repository checks

- `corepack pnpm typecheck` → sin errores.
- `corepack pnpm lint` → sin avisos ni errores (`--max-warnings=0` en la web).
- `corepack pnpm test` → en verde, incluidos los tests nuevos de `instagramHandleFromUrl`.
- `corepack pnpm build` → la build de Next termina y genera todas las rutas.
- Despliegue: `scripts/deploy.sh web` si solo cambia `apps/web`; `scripts/deploy.sh all` si cambia `packages/shared` o `packages/database` (CLAUDE.md).
- Verificación: `curl --resolve viajes.llucbosch.com:443:127.0.0.1 -sS -o /dev/null -w "%{http_code}\n" https://viajes.llucbosch.com/` → `200`. Si se desplegó móvil: `curl --resolve … -sS -o /dev/null -w "%{http_code} %{redirect_url}\n" https://viajes.llucbosch.com/expo` → redirección al túnel.
- Comprobación del CSS en producción: descargar el CSS de `/` y verificar que `a{color:inherit;text-decoration:none}` y `button,input{font:inherit}` ya no aparecen fuera de `@layer`.
- No hay Playwright en el repositorio (CLAUDE.md lo prevé para E2E, pero no está instalado). Si el agente necesita capturas, debe proponer añadirlo como devDependency y pedir aprobación; no instalarlo por su cuenta.

## Completion evidence

Implementado el 2026-12-03 sobre `811932e` (commits `c149c37` … `383269c` en `main`). Solo `apps/web`, más cambios aditivos en `packages/shared` (claves i18n en 8 idiomas, `instagramHandleFromUrl`) y `packages/database` (fotos curadas). `apps/mobile` no se ha tocado.

- [x] Each correction marked complete or explicitly deferred with reason.
- [x] Validation matrix executed with results (con los límites indicados abajo).
- [x] Repository checks executed with results.
- [x] Screenshots added in `design-plans/evidence/web-*.png`.
- [x] Deviations documented.
- [x] Decisión sobre «Desde Baleares» y «Verano» registrada.
- [x] Commits en `main`, despliegue `all` y verificación HTTP 200; `docs/implementaciones-sesion.md` actualizado.

### Estado por corrección

| ID     | Estado | Commit               | Notas                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | ------ | -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UI-001 | Hecho  | `c149c37`            | Estilos base en `@layer base`; se eliminan `a{…}` y `button,input{…}`; foco `2px solid var(--brand-500)`. Los `outline-none` restantes llevan `ring-1 ring-[#0B6EFD]` sobre borde azul (2 px sólidos), el combobox `focus-within:ring-2 ring-inset`, y la tarjeta de notificación y el selector de idioma usan el foco global.                                                                                                                                                   |
| UI-002 | Hecho  | `f08df78`            | «Crear viaje» activo = `bg-[#0857C9]` sin anillo; selector compacto sin borde, `GlobeIcon` + `ChevronDownIcon`, 44 px; fuera de `compact` la etiqueta «Idioma» es visible en todos los anchos (antes se ocultaba bajo `lg`).                                                                                                                                                                                                                                                     |
| UI-003 | Hecho  | `f08df78`, `a89a7ca` | Texto azul pequeño → `#0857C9`; fechas, placeholders y horas → `slate-500`/`slate-600`; hora propia `text-white` (`white/90` daba ≈3,9:1); `/acceso` `blue-100` → blanco; hover del CTA oscuro `blue-500` → `#0857C9`; inicial del avatar `#0857C9`. Extra: las tarjetas finalizadas ya no aplican `opacity-60` al texto (solo gris en la foto).                                                                                                                                 |
| UI-004 | Hecho  | `a2a81ce`            | Decisión del propietario (2026-12-03): opción (a). «Desde España» → `origen=country:ES` (+ etiqueta localizada con `Intl.DisplayNames`), «En julio» → `flexibleMonth=<próximo julio>` (`2027-07` hoy), «Sin destino» → `destino=anywhere`, «Últimos viajes» → `/buscar`. Claves nuevas `quickFromSpain`, `quickInJuly`; `quickFromBaleares`/`quickSummer` se conservan sin uso (cambio solo aditivo en shared; la app no las usa).                                               |
| UI-005 | Hecho  | `c876048`, `383269c` | Fieldset numerado con leyenda, etiquetas visibles, validación con `tripLinkInputSchema` (misma regla que la API), foco al primer error, botón «Eliminar» con papelera y `aria-label` «Eliminar enlace n», `response.json().catch`, `publishError` salvo mensajes 400 del servidor y botón «Corregir «paso»» a partir de `errors`.                                                                                                                                                |
| UI-006 | Hecho  | `c876048`            | Una tarjeta por paso con progreso, título (`aria-live`), barra y ayuda (`createStepHelp*`; paso 3 reutiliza `bookingLinksHelp` y paso 5 `reviewSummary`, por eso no se creó `createStepHelpLinks`/`Review`). Paso 1 sin marco interior, separadores a sangre. Revisión: «3 ene 2027 – 7 ene 2027», «234 € por persona · 6 integrantes», descripción `line-clamp-3`. Sufijo `perPersonSuffix`. `/crear` pasa a `narrow`: el paso 1 cabe a 1440 y a 390/360 sin scroll horizontal. |
| UI-007 | Hecho  | `fb0100d`            | `TripMembership` recibe `chatLink` (primero) y los datos como `children`; bloque «Gestionar participación» con solicitudes y salida ghost roja al final; badge «Creador»; `PlaneIcon`, `BedIcon`, `ExternalLinkIcon`, `ChevronRightIcon`; `rel` y aviso de afiliación intactos. «Foto:» traducido con la clave nueva `photoBy`.                                                                                                                                                  |
| UI-008 | Hecho  | `e8a3473`            | `main` `h-dvh` flex, lista con scroll propio, `buildChatTimeline` + `formatChatDay`, agrupación, seguimiento solo cerca del final (120 px) o mensaje propio, skeleton (`motion-reduce:animate-none`), error con «Reintentar», sin `h2` duplicado, `ChatMuteToggle` en la cabecera con SVG y `aria-pressed`, lista `role="log"` sin `aria-live` y región `sr-only` «Nuevo mensaje de X».                                                                                          |
| UI-009 | Hecho  | `ca953ee`            | `components/local-time.tsx` (`useSyncExternalStore`, sin desajuste de hidratación) en `/mensajes` (`conversation`) y notificaciones (`full`).                                                                                                                                                                                                                                                                                                                                    |
| UI-010 | Hecho  | `ca953ee`            | `sr-only` «Sin leer» (clave `unread`), no leídas en negrita y leídas `font-semibold text-slate-700`, punto `aria-hidden`, «Marcar todas» solo si hay no leídas y en la fila del título, sin eyebrow «ViajerosHub».                                                                                                                                                                                                                                                               |
| UI-011 | Hecho  | `6167c77`, `3708503` | `instagramHandleFromUrl` + 3 tests; campo muestra `@lluc`; `instagramHint`; sin `mt-8`; `saving`, `photoTypeError`, `photoSizeError`, `mainNavigation`, `mobileNavigation`, `homeLinkLabel` (el logo pasa a componente cliente para leer el idioma). Se quitó el placeholder fijo «@tuusuario».                                                                                                                                                                                  |
| UI-012 | Hecho  | `ca953ee`            | `page-header.tsx` y `page-container.tsx` (`wide`/`content`/`narrow`, `pt-28 md:pt-32`) en `/mensajes`, `/notificaciones`, `/perfil`, `/crear`, `/mis-viajes` (título «Mis viajes») y cabecera de `/buscar` (eyebrow solo con búsqueda; vacío con `SearchIcon`, `noTripsYet` y CTA siempre). `/acceso` sin eyebrow duplicado. `/viajeros/[username]` no se migró (no estaba en los criterios y tiene cabecera de perfil propia).                                                  |
| UI-013 | Hecho  | `a2a81ce`, `bb8368d` | Chips `min-h-11 text-sm` (`lg:min-h-9`), días `size-11`, flechas de mes 44 px. El cálculo del handoff no cabía a 360 px (`100vw-2.5rem` deja 288 px útiles): el popover pasa a `calc(100vw-1.5rem)` y `p-3 sm:p-4`.                                                                                                                                                                                                                                                              |
| UI-014 | Hecho  | `25b1ffb`            | CI: «Abidjan Skyline - 1» (Fawaz.tairou, CC BY 4.0); IS: «Skógafoss July 2014» (Martin Falbisoner, CC BY-SA 4.0), licencias comprobadas con la API de Commons. Filtro ampliado con `army                                                                                                                                                                                                                                                                                         | military | soldiers? | troops | parking | protests? | conference | meeting | evacuation`. Revisión de los 10 países con viajes: solo CI e IS eran inadecuadas; además el filtro sustituyó la foto de BD (era una conferencia). Puerto Rico sigue con una foto en blanco y negro válida pero mejorable (no se cambió). |
| UI-015 | Hecho  | `a89a7ca`            | Sin destino sobre la foto, un solo crédito `photoCredit` con `photoCreditLabel`, degradado `from-black/40`.                                                                                                                                                                                                                                                                                                                                                                      |
| UI-016 | Hecho  | varios               | El grep del handoff no devuelve resultados en `apps/web/app` ni `apps/web/components` (también se sustituyeron ‹ › del calendario y ← de `/acceso`).                                                                                                                                                                                                                                                                                                                             |
| UI-017 | Hecho  | `bb8368d`            | `<ul role="listbox">` / `<li role="option" id>` sin `tabIndex`, `aria-activedescendant`, región viva con «Buscando…», «Ubicaciones encontradas: n» (clave `locationResults`) o «sin resultados»; Escape cierra y conserva el texto.                                                                                                                                                                                                                                              |
| UI-018 | Hecho  | `879c9a3`            | `UserAvatar` cliente; guarda la URL fallida, de modo que una URL nueva se reintenta.                                                                                                                                                                                                                                                                                                                                                                                             |

**Corrección adicional fuera del handoff (`383269c`).** Al validar, el botón «Siguiente» del paso 4 cambiaba a `type="submit"` durante su propio clic y el navegador enviaba el formulario: se publicaba el viaje sin pasar por la revisión. El fallo ya existía antes de esta iteración (mismo patrón en `811932e`). Se separaron los botones. Durante la prueba, antes de detectarlo, se publicaron dos viajes de prueba («Bastia», cuenta del propietario); se eliminaron a los pocos minutos (borrado en cascada de enlaces, participantes, conversación y notificaciones) y las pruebas posteriores interceptan cualquier `POST /api/trips`.

### Comandos

- `corepack pnpm typecheck` → 6/6 tareas OK.
- `corepack pnpm lint` → 6/6 OK (web con `--max-warnings=0`).
- `corepack pnpm test` → shared 49 tests (incluye `instagramHandleFromUrl`), mobile 8, web 12; todo en verde.
- `corepack pnpm build` → 6/6 OK.
- `scripts/deploy.sh all` (tras `25b1ffb`) y `scripts/deploy.sh web` (tras `383269c`): web healthy, `HTTP 200`; `/expo` → `302 exp://viajeroshub-b3427f4329.boltexpo.dev/`. El seed de fotos actualizó CI, IS y BD.
- CSS de producción: solo quedan fuera de `@layer` `:root`, `@media (prefers-reduced-motion)`, `@property` y las clases de `next/font`; ya no aparecen `a{color:inherit;text-decoration:none}` ni `button,input{font:inherit}`.

### Matriz de validación

Herramienta: Chromium de la imagen Docker `mcr.microsoft.com/playwright:v1.56.0-noble` (autorizada por el usuario), contra producción a través del proxy local, con una sesión temporal de la cuenta del propietario (creada y borrada en esta sesión) y axe-core 4 en `/tmp`.

| Fila                                                            | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cabecera, reposo y foco (1440)                                  | «Crear viaje» `rgb(255,255,255)` sobre `#0B6EFD` en todas las páginas; «Ir al chat del grupo» blanco; nav activa `rgb(8,87,201)`; botones primarios `700`; 0 enlaces subrayados. Recorrido con Tab (30 pasos) en `/`, `/buscar`, `/crear`, `/mensajes`, `/perfil`, `/notificaciones` y detalle: todos los controles con contorno azul o anillo azul. A 390 solo capturas (sin recorrido con Tab).                                                                                                                                          |
| axe `color-contrast` (1440)                                     | 0 incidencias en `/buscar`, `/crear`, `/mensajes`, chat, `/notificaciones`, `/perfil`, `/mis-viajes`, detalle (con y sin sesión) y `/acceso`. En `/` quedan 3: los números decorativos «01–03» de «Cómo funciona» (`slate-100`, ahora `aria-hidden`). Se dejan como decoración pura (excepción de WCAG 1.4.3); cambiar su color altera el diseño y no es parte de UI-003.                                                                                                                                                                  |
| Chips (es y en, 1440 y 390)                                     | Cada chip rellena el formulario de `/buscar` (`España`/`Spain`, `julio 2027`/`July 2027`, `Cualquier lugar`/`Anywhere`) y muestra el contador; «Últimos viajes» = listado general. Altura 44 px a 390.                                                                                                                                                                                                                                                                                                                                     |
| `/crear`                                                        | Combobox: `aria-activedescendant` cambia con las flechas, región viva «Ubicaciones encontradas: 12», Tab pasa al campo «Cuándo», 0 opciones tabulables. Días 44×44; popover dentro del viewport a 390 y 360 sin scroll horizontal. Enlace `http://` → error bajo el campo, foco en ese campo, sigue en el paso 3; botones «Eliminar enlace 1/2». Revisión con formato. 502 HTML y error de red → `publishError`; 400 con `errors.links` → mensaje + «Corregir «Vuelos y alojamientos»». No probado: solo teclado de principio a fin a 390. |
| Detalle                                                         | Creador: primer control «Ir al chat del grupo», último «Finalizar viaje», badge «Creador». Visitante con sesión: «Unirme al viaje». Anónimo: «Iniciar sesión». No probados: pendiente, integrante aprobado y viaje finalizado (no hay cuentas de prueba).                                                                                                                                                                                                                                                                                  |
| Chat                                                            | Compositor visible sin scroll de página a 1600×770 (borde inferior 729), 1440×768 (727) y 390×844 (811); un solo `h1`; separadores «26 de octubre» … «Ayer»; error simulado (502) → «Reintentar» recupera 25 elementos; skeleton con `aria-busy`. No probado: dos sesiones enviando a la vez y el modo solo lectura.                                                                                                                                                                                                                       |
| Zona horaria                                                    | Europe/Madrid: lista «Ayer», burbuja 15:44, notificación «2 dic 2026, 15:44». America/New_York: 09:44 / «2 dic 2026, 9:44». 0 avisos de hidratación.                                                                                                                                                                                                                                                                                                                                                                                       |
| Notificaciones                                                  | 4 «Sin leer» en `sr-only`; botón presente con no leídas; sin eyebrow. No probado el estado «todo leído» (no se marcaron como leídas para no alterar datos) ni con lector de pantalla.                                                                                                                                                                                                                                                                                                                                                      |
| Perfil (es y en)                                                | Campo `@lluc`; pista traducida; `nav` «Navegación principal»/«Main navigation», logo «ViajerosHub, inicio»/«ViajerosHub, home». No se guardó el formulario.                                                                                                                                                                                                                                                                                                                                                                                |
| Tarjetas 360/768/1440                                           | Destino una vez, crédito en una línea, sin scroll horizontal (`web-buscar-360.png`, `-768`, `-1440`).                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Avatares                                                        | Con `/media/avatars/*` y Google bloqueados: 0 imágenes rotas, iniciales visibles.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `prefers-reduced-motion`                                        | Revisado solo en código (`motion-reduce:animate-none` en el skeleton); no emulado.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Lector de pantalla (NVDA/VoiceOver), zoom 200 %, Safari/Firefox | **No verificado.** Solo se comprobaron los atributos ARIA en el DOM.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Capturas: `design-plans/evidence/web-*.png` (1440 y 390 de las 10 páginas con sesión, anónimas, chat a tres tamaños, error y carga del chat, pasos de Crear, calendario a 360/390, avatar bloqueado, `/buscar` a 360/768).

### Desviaciones

- Iconos nuevos con el `base` existente de `icons.tsx` (trazo 2) en lugar de 1,7–1,8, por coherencia con los iconos que ya había. `MessagesIcon`, `MenuIcon` y la campana se movieron a `icons.tsx`.
- `ChatMuteToggle`: con `aria-pressed` el nombre accesible es fijo («Silenciar avisos del chat»), según el patrón de WAI-ARIA APG; el `title` sí alterna. El handoff pedía mantener el `aria-label` cambiante.
- Claves i18n no previstas: `photoBy`, `noTripsYet`, `noTripsYetHelp`, `newMessageFrom`, `loadingMessages`, `locationResults`; no se crearon `createStepHelpLinks` ni `createStepHelpReview` (se reutilizan claves existentes).
- La lógica `stepByField` del error de publicación se replicó en la web porque la de la app vive en `apps/mobile/lib/create-trip.ts`, que no se podía tocar. Conviene moverla a `packages/shared` en la próxima iteración con la app.
- Textos fijos en español fuera del alcance que siguen pendientes: `alt` «Foto de …» de `UserAvatar`, `aria-label` «Seleccionar fechas del viaje» del calendario, errores de `/acceso` y el aviso de configuración de Google.
- En `/` con sesión aparece un 404 en consola que ya existía antes de los cambios (sin sesión no se reproduce); no investigado.

### Seguimiento del 2026-12-04

- Etiqueta fija de `ChatMuteToggle`: aceptada por el propietario.
- Textos fijos pendientes: traducidos (`4dd206b` favicon, `f428ea8` textos).
- 404 en consola: era `/favicon.ico`; resuelto con `app/icon.svg` y la ruta `/favicon.ico`.
- Fotos: revisión de las 249 fotos de país; 114 sustituidas (`0860804`, `2628530`), incluida Puerto Rico a color.
- Lógica duplicada `stepByField`: queda para la app; prompt en `design-plans/prompt-app-2026-12-04.md`.

## Decisiones abiertas de producto (no son correcciones)

- Longitud mínima o calidad de la descripción del viaje: requiere cambiar el esquema compartido y la API.
- Miniatura del destino en `/mensajes`: requiere ampliar `tripConversationSummarySchema` y la consulta `listUserTripConversations`, un cambio de contrato que afecta a la app.
- Foto del creador en las tarjetas: `tripCardSchema.creator` solo expone `name` e `initials`.
- Barra de filtros sticky y selector de orden en `/buscar` (`design.md` › Resultados): es una funcionalidad nueva y no una corrección de interfaz.
- Edición del nombre visible en el perfil: hoy no existe en ninguna plataforma.

## Development-agent prompt

```text
Trabaja en el repositorio /home/lluc/apps/viajeroshub e implementa por completo el handoff de revisión de UI web `design-plans/ui-review-web-2026-12-03.md`.

Alcance: SOLO la web (`apps/web`). Es una excepción acordada explícitamente con el usuario a la regla 11 de CLAUDE.md (paridad web/móvil en la misma iteración): no modifiques `apps/mobile`. Solo puedes tocar `packages/shared` o `packages/database` de forma aditiva y cuando el handoff lo indique (claves i18n en los 8 idiomas, `instagramHandleFromUrl` con test, curado de fotos en `seed-country-images.ts`), sin romper la app y sin usar APIs Intl que no existan en Hermes.

Lee el handoff entero y CLAUDE.md antes de editar nada. Comprueba en el estado actual del repositorio que cada ruta, línea, componente, token, clave i18n y supuesto citado sigue siendo válido. Implementa todas las correcciones (UI-001 a UI-018) por orden de prioridad y dependencias, siguiendo la "Implementation sequence". UI-001 (mover los estilos base de `apps/web/app/globals.css` a `@layer base` y dar al foco un contraste AA) va primero, en un commit propio, seguido de una pasada visual completa, porque cambia el renderizado global.

Conserva el comportamiento válido, los textos, la accesibilidad, la autorización en servidor, el aviso de afiliados y la identidad del producto (azul #0B6EFD, Geist, tarjetas redondeadas). Reutiliza los owners indicados (`components/icons.tsx`, los formateadores de `@viajeroshub/shared` y las claves i18n existentes) y no crees tokens, componentes o dependencias paralelas salvo los que el handoff justifica (`page-header.tsx`, `page-container.tsx`, `local-time.tsx` e iconos nuevos en `icons.tsx`). No instales dependencias sin aprobación. No inventes la intención de producto: en UI-004, antes de cambiar o quitar los chips «Desde Baleares» y «Verano», pregunta al usuario e implementa mientras tanto «Sin destino» y «Últimos viajes». Si te encuentras con una stop condition o un supuesto desactualizado, documenta la evidencia y pide aclaración.

Textos en español de España con tono cercano pero profesional; toda clave nueva, en los 8 idiomas.

Cuando termines: ejecuta `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test` y `corepack pnpm build`, todos en verde. Ejecuta la matriz de validación del handoff hasta donde lo permita el entorno y no afirmes haber verificado viewports, lectores de pantalla o estados que no hayas probado. Haz commits pequeños con mensajes claros en inglés y en imperativo, como el historial, y `git push origin main`. Despliega con `scripts/deploy.sh web`; si tocaste `packages/shared` o `packages/database`, usa `scripts/deploy.sh all`, como exige CLAUDE.md. Verifica que `https://viajes.llucbosch.com` responde HTTP 200 (a través del proxy local con `curl --resolve viajes.llucbosch.com:443:127.0.0.1`) y, si desplegaste el móvil, que `/expo` redirige al túnel. Actualiza `docs/implementaciones-sesion.md` con lo implementado y el estado del despliegue, y completa la sección "Completion evidence" del handoff con el estado de cada corrección, los comandos y sus resultados, la verificación visual hecha (capturas en `design-plans/evidence/` si puedes generarlas) y las desviaciones justificadas.

Termina con un resumen breve: archivos cambiados, correcciones completadas o aplazadas, resultados de validación, commits y despliegue, y bloqueos pendientes.
```
