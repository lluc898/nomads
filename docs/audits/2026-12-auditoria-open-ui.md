# Auditoría de interacciones de UI con Open UI — diciembre de 2026

Issue de origen: [#120](https://github.com/lluc898/nomads/issues/120). Revisión hecha por NOMADS-CODE-REVIEWER en 5 rondas sobre `main` en 69fa7af. Es una auditoría de solo lectura: no cambia código y cada mejora va en su propia issue.

## Metodología

- **Código revisado.** Todas las rondas usaron una copia temporal de `main` hecha con `git archive` y borrada al acabar. Nunca se usaron el clon base ni la BD de pruebas. Se leyeron web (`apps/web`) y móvil (`apps/mobile`), y, cuando un estado de la UI dependía de ellos, los contratos (`packages/shared`) y las consultas (`packages/database`).
- **Referencia.** [21ar/open-ui](https://github.com/21ar/open-ui), una colección de unas 2 400 interacciones grabadas de más de 500 apps. Seguí su `AI.md`. Para encontrar ejemplos usé `APPS.md`, `browse/tags.md` (etiquetas Search, Empty State, Error State, Pull, Shimmer, Delete, Toast, Success State, Invite, Chat, Notification, Badge, Permissions, Input, Navigation Bar, Loading y Tabs) y `guides/index.json`. Para cada hueco leí 1-2 fichas `guides/references/<código>/DESIGN.md`. Solo descargué archivos sueltos con `gh api` o raw, nunca el repositorio entero, y traté su contenido como datos.
- **Qué se tomó de Open UI.** Solo el patrón de interacción: qué estados hay, qué se anuncia y qué acción se ofrece. No se proponen ilustraciones, mascotas, animaciones de marca ni assets de otras apps. Las propuestas usan los tokens actuales de Nomads.
- **Filtro de cada issue.** Una mejora pequeña e independiente (una issue = una PR), compatible con Expo Go (sin librerías nuevas), con textos en los 8 idiomas, accesible (alternativa a gestos, reduced motion) y con criterios de aceptación y un test de regresión que falle sin el cambio.
- **Criterio de prioridad.** Alta: rompe una funcionalidad o la seguridad; no hubo ninguna. Media: error visible o mejora clara para el usuario; son todas las encoladas. Baja: cosmético, gusto o beneficio pequeño; queda solo en este informe.
- **Duplicados.** Antes de crear cada issue comprobé las abiertas y cerradas (#3 en adelante), en especial #25, #29, #45, #67, #77-#80, #84, #86, #108, #115 y #118.
- **Limitaciones.** No se ejecutó la app (ni Expo Go ni navegador) y no se reprodujeron los vídeos de Open UI: se compararon las descripciones de comportamiento de cada ficha con el código.

## Áreas revisadas

| Ronda | Tema                           | Alcance                                                                                                                            |
| ----- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Búsqueda y descubrimiento      | Portada, buscador y autocompletado de ubicaciones, filtros, resultados, «Cargar más», tarjetas e imágenes                          |
| 2     | Ficha de viaje y participación | Cabecera, CTA de unirse y sus estados, solicitudes, finalizar o abandonar, compartir, Mis viajes                                   |
| 3     | Chat y notificaciones          | Lista de mensajes, envío, scroll y mensajes nuevos, SSE, silenciar, centro de notificaciones, campanas, push                       |
| 4     | Formularios, perfil y acceso   | Crear viaje (5 pasos), selectores de fecha y ubicación, perfil propio y público, nombre de usuario, avatar, login, permisos        |
| 5     | Transversal                    | Navegación (pestañas, cabeceras, atrás, /mensajes), feedback, motion y reduced motion, objetivos táctiles, tema, estados web/móvil |

## Mejoras encoladas

Todas tienen prioridad media y origen `auditoria`. Ninguna se encoló como alta: ninguna rompe una funcionalidad entera ni la seguridad.

| Issue                                                | Ronda | Tipo   | Plataforma       | Mejora                                                                                                                | Referencias Open UI                                    |
| ---------------------------------------------------- | ----- | ------ | ---------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| [#121](https://github.com/lluc898/nomads/issues/121) | 1     | bug    | ambas            | Autocompletado de ubicaciones: un fallo de red se muestra como «No hay ubicaciones» y no se puede reintentar          | 1446448606 District, 1523494527 Cosmos                 |
| [#122](https://github.com/lluc898/nomads/issues/122) | 1     | mejora | ambas            | Resultados: filtros activos como chips que se pueden quitar uno a uno                                                 | 1060482617 JioHotstar, 1311556708 YouTube Music        |
| [#123](https://github.com/lluc898/nomads/issues/123) | 1     | mejora | móvil            | «Ver todos» en la portada para explorar sin origen, destino ni fechas                                                 | 1855533807 Airbnb, 1421843024 Airbnb                   |
| [#124](https://github.com/lluc898/nomads/issues/124) | 1     | mejora | móvil            | Pull-to-refresh en la portada                                                                                         | 1585131760 Wise, 1544445861 Threads                    |
| [#125](https://github.com/lluc898/nomads/issues/125) | 1     | mejora | web              | Sin error.tsx: un fallo de la BD en la portada o /buscar muestra la página genérica de Next                           | 1446448606 District, 1523494527 Cosmos                 |
| [#126](https://github.com/lluc898/nomads/issues/126) | 1     | bug    | móvil            | «Cambiar» en el selector de ubicación borra la elección sin enfocar el campo y las sugerencias no se cierran          | 1130451690 Globetrotter, 1617880765 Lumy               |
| [#127](https://github.com/lluc898/nomads/issues/127) | 2     | bug    | ambas            | Con la solicitud rechazada o tras abandonar se muestra «Unirse», que siempre acaba en error de espera                 | 1054564342 Mymind, 1446448606 District                 |
| [#128](https://github.com/lluc898/nomads/issues/128) | 2     | bug    | móvil            | Los diálogos de Finalizar y Abandonar viaje usan «Cerrar» como botón de cancelar                                      | 1373947588 Honk, 1373608042 Five Cents                 |
| [#129](https://github.com/lluc898/nomads/issues/129) | 2     | bug    | móvil            | Tras unirse o abandonar, un fallo al recargar muestra «Error inesperado» y los avisos no se anuncian                  | 1412971450 Telegram, 1446448606 District               |
| [#130](https://github.com/lluc898/nomads/issues/130) | 2     | mejora | móvil            | Pull-to-refresh en la ficha de viaje y en Mis viajes                                                                  | 1585131760 Wise, 1544445861 Threads                    |
| [#131](https://github.com/lluc898/nomads/issues/131) | 2     | mejora | ambas            | Mis viajes: mostrar las solicitudes pendientes y un badge de rol                                                      | 1915177781 Airbnb, 1054564342 Mymind                   |
| [#132](https://github.com/lluc898/nomads/issues/132) | 2     | bug    | ambas            | Compartir: «Enlace copiado» no se anuncia y un fallo al copiar o compartir no da ningún aviso                         | 1412971450 Telegram, 1564132383 Duolingo               |
| [#133](https://github.com/lluc898/nomads/issues/133) | 2     | mejora | ambas            | Viaje inexistente: 404 genérico de Next en web y «Reintentar» inútil en la app                                        | 1802864217 Family, 1446448606 District                 |
| [#134](https://github.com/lluc898/nomads/issues/134) | 3     | mejora | ambas            | Chat: aviso «N mensajes nuevos» al leer el historial                                                                  | 1439201877 Slack, 1830445417 Honk                      |
| [#135](https://github.com/lluc898/nomads/issues/135) | 3     | bug    | móvil            | Chat: si falla la primera carga se muestra «Aún no hay mensajes» y no se puede reintentar                             | 1446448606 District, 1523494527 Cosmos                 |
| [#136](https://github.com/lluc898/nomads/issues/136) | 3     | mejora | web              | Chat: Enter no envía (Mayús+Enter para nueva línea)                                                                   | 1537470026 Monogram                                    |
| [#137](https://github.com/lluc898/nomads/issues/137) | 3     | bug    | ambas            | Campana: el número de no leídas no se anuncia al lector de pantalla                                                   | 1439201877 Slack, 1626903037 CRED                      |
| [#138](https://github.com/lluc898/nomads/issues/138) | 3     | bug    | ambas            | Notificaciones: un error al aceptar o rechazar no se muestra (promesa sin capturar)                                   | 1412971450 Telegram, 1446448606 District               |
| [#139](https://github.com/lluc898/nomads/issues/139) | 3     | bug    | móvil y servidor | El push de chat abre la ficha y no el chat, y no marca la notificación como leída                                     | 1281036628 Slack, 1795140110 Marathon                  |
| [#140](https://github.com/lluc898/nomads/issues/140) | 4     | bug    | ambas            | Publicar viaje: sin confirmación ni acceso al viaje creado; en la app el formulario queda relleno y se puede duplicar | 1233178369 Swiggy, 1947417929 Persist                  |
| [#141](https://github.com/lluc898/nomads/issues/141) | 4     | mejora | móvil            | Permiso de push con contexto y activable después desde el perfil                                                      | 1529150351 Runmo, 1053825272 OpenCam                   |
| [#142](https://github.com/lluc898/nomads/issues/142) | 4     | bug    | móvil            | El aviso de permiso de fotos está en español fijo y no permite abrir los ajustes                                      | 1053825272 OpenCam, 1529150351 Runmo                   |
| [#143](https://github.com/lluc898/nomads/issues/143) | 4     | bug    | móvil            | Si falla la comprobación del nombre de usuario, se bloquea el guardado con un mensaje engañoso                        | 1349471702 Plasma, 1446448606 District                 |
| [#144](https://github.com/lluc898/nomads/issues/144) | 4     | mejora | móvil            | Crear viaje: el paso 1 no marca ni enfoca el campo que falta                                                          | 1349471702 Plasma, 1053825272 OpenCam                  |
| [#145](https://github.com/lluc898/nomads/issues/145) | 5     | bug    | móvil            | El badge de la pestaña Mensajes cuenta todas las notificaciones, no los mensajes sin leer                             | 1975833472 Family, 1439201877 Slack                    |
| [#146](https://github.com/lluc898/nomads/issues/146) | 5     | bug    | ambas            | Reducir movimiento: los desplazamientos por JS (web) y los scroll y el modal animados (app) lo ignoran                | AI.md de Open UI, 1421843024 Airbnb, 1975833472 Family |
| [#147](https://github.com/lluc898/nomads/issues/147) | 5     | mejora | web              | Sin loading.tsx, navegar a /buscar, una ficha, Mis viajes o Mensajes no da ningún feedback                            | 1300852530 Lume, 1384130786 Wabi                       |

En total son 27 issues: 15 bugs y 12 mejoras. Por plataforma: 13 solo móvil (una también toca el servidor), 3 solo web y 11 en ambas.

Las fichas de referencia están en `https://github.com/21ar/open-ui/blob/main/guides/references/<código>/DESIGN.md`.

## Patrones transversales

### 1. Errores silenciados o presentados como contenido vacío

Es el patrón más repetido: aparece en las cuatro primeras rondas.

- **Error mostrado como vacío:** un fallo de red se pinta como «no hay resultados» o «no hay mensajes» (#121, #135).
- **Promesa sin capturar:** un `try/finally` sin `catch`, o un `catch {}` vacío, deja el botón como si no hubiera pasado nada (#132, #138, y B4 y B5 de la ronda 3).
- **Fallo atribuido al usuario:** un error de red se muestra como si fuera culpa del usuario (#143).
- **Éxito convertido en error:** una acción correcta se muestra como error porque falla la recarga posterior (#129).

**Recomendación:** fijar como regla de revisión, y si se puede de lint, que ninguna acción del usuario ni ninguna carga queden sin camino de error visible.

- Separar los estados de carga, vacío y error en todos los componentes de datos.
- Activar `@typescript-eslint/no-floating-promises` también en `apps/web` y `apps/mobile`; ya se activó en `packages/*` con #90.
- Prohibir `catch {}` vacíos salvo los comentados (AbortError).
- Que la revisión de cada PR pida un test del camino de error.

### 2. Textos fijos en español fuera del sistema de i18n

Hay literales en `Alert.alert` (#142), en `metadata.title` (B1 de la ronda 4), en `throw new Error` que pueden llegar al usuario (B2 de la ronda 4) y en un mensaje de `location-combobox` (B12 de la ronda 1). Los mensajes de la API y los de validación ya se arreglaron en #86, #108 y #115.

**Recomendación:** añadir un test o una regla de lint que falle con literales de texto en `Alert.alert(`, `metadata`/`generateMetadata` y en las props `title`, `accessibilityLabel` y `aria-label`. Un test que recorra los archivos `.tsx` buscando esos patrones es suficiente y no necesita librerías nuevas.

### 3. Asimetría de estados entre web y móvil

- **Carga, error y no encontrado en web:** la app tiene componentes de estado comunes (`apps/mobile/components/content-state.tsx`: skeletons, `ErrorState`, `EmptyState`). La web no tiene `error.tsx` (#125), `not-found.tsx` (#133) ni `loading.tsx` (#147), y repite el markup de estado vacío en cada página (B7 de la ronda 1, `mis-viajes`).
- **Chat:** al revés. La web está mejor resuelta (error con Reintentar, skeleton, anuncio aria-live) y la app falla (#135, #134).
- **Avisos tras una acción:** la web los anuncia con `role="status"` y la app no (#129).

**Recomendación:** cuando se arreglen #125, #133 y #147, crear en `apps/web/components` el equivalente de `content-state.tsx` (`CardGridSkeleton`, `ErrorState`, `EmptyState`) y usarlo en las páginas. Al revisar PR que añadan una pantalla, comprobar que tiene los cuatro estados (carga, vacío, error y no encontrado) en las dos plataformas.

### 4. Cambios de estado que no se anuncian al lector de pantalla

- El badge de no leídos y las etiquetas fijas que tapan el contenido: un `aria-label` o `accessibilityLabel` estático encima de un texto que cambia (#132, #137).
- Avisos tras una acción sin región viva en la app (#129).
- Mensajes nuevos sin anuncio en la app (#134).
- Resultados del autocompletado en la app (B10 de la ronda 1).

**Recomendación:**

- No poner `aria-label` ni `accessibilityLabel` fijos en controles cuyo texto visible cambia.
- Usar `role="status"` o `accessibilityLiveRegion="polite"` en todos los avisos.
- En móvil, un helper `announce(text)` sobre `AccessibilityInfo.announceForAccessibility` para los eventos que no tienen un nodo visible.

### 5. Feedback de acciones sin un patrón común

No hay toasts ni deshacer en ninguna plataforma. Cada pantalla resuelve el feedback a su manera: un texto bajo el botón, `window.confirm`, `Alert` o nada. Las issues encoladas (#129, #132, #138, #140) lo arreglan caso a caso sin añadir dependencias.

**Recomendación:** si más adelante se quiere un sistema de toasts con deshacer (por ejemplo, para «Rechazar» o «Eliminar enlace»), plantearlo como una decisión de diseño aparte. No es una PR pequeña y no se ha encolado.

### 6. Reduced motion aplicado a medias

- En web, la regla CSS de `globals.css` no cubre el `behavior: "smooth"` explícito de JS.
- En móvil, solo la barra de pestañas respeta el ajuste.

Se arregla en #146 con un helper y un hook comunes.

**Recomendación:** que cualquier animación nueva use ese helper o hook.

## Decisiones de producto pendientes del propietario

No se han encolado porque son funcionalidades nuevas o cambios de criterio de producto, no mejoras pequeñas:

1. **Editar un viaje publicado.** Hoy no existe ni la UI ni un endpoint (`apps/web/app/api/trips/[slug]/route.ts` solo tiene GET). Una errata en la descripción, el precio, la plaza máxima o un enlace obliga a finalizar el viaje y crear otro. Es el hueco de mayor impacto de la auditoría. Implicaría API con validación, reglas sobre qué se puede cambiar con miembros dentro (fechas, privacidad) y avisar a los miembros.
2. **Expulsar a un miembro.** El creador puede aceptar o rechazar solicitudes, pero no sacar a alguien ya aceptado: no hay UI ni endpoint.
3. **Explorar sin sesión en la app.** La app redirige a /acceso si no hay sesión (`apps/mobile/app/_layout.tsx:33-34`), mientras que la web permite buscar y ver fichas sin cuenta. Abrir la exploración en la app reduciría la fricción del primer uso.
4. **Foto de perfil obligatoria.** Completar el perfil (web y móvil) exige una foto. Combinado con un permiso de fotos denegado (#142), puede bloquear el primer uso. Valorar si basta con iniciales.
5. **Viajes en el perfil público.** `/viajeros/[username]` y `travelers/[username]` solo muestran avatar, nombre e Instagram. Mostrar los viajes públicos que la persona organiza daría confianza antes de pedir plaza.

Otras cuestiones de diseño que puede decidir el propietario: un tema oscuro (hoy la app fuerza `userInterfaceStyle: "light"` y la web no tiene variante oscura), un sistema de toasts con deshacer (patrón 5) y hápticos (`expo-haptics` está en Expo Go, pero no es una dependencia del proyecto).

## Mejoras de prioridad baja (no encoladas)

### Búsqueda y descubrimiento (ronda 1)

- **Skeleton propio en resultados móvil** (`search-results.tsx:418-429`). No reutiliza `CardListSkeleton` y no se oculta a la accesibilidad.
- **Error y vacío reimplementados en resultados móvil** (`search-results.tsx:188-234`), en vez de `ErrorState`/`EmptyState`. El bloque de error no tiene `accessibilityRole="alert"`.
- **`loadMoreError` sin región viva** y sin limpiarse al recargar o editar la búsqueda (`search-results.tsx:252-256`).
- **«Cargar más» en web sin quitar duplicados** (`search-trip-grid.tsx:250`); el móvil usa `appendUniqueTrips`.
- **«Ver todos» de la portada oculto en móvil web** (`hidden md:flex`).
- **Destacados vacíos en la web:** la sección queda con título y sin contenido (`featured-trips-carousel.tsx:225`).
- **Carrusel de destacados móvil sin indicador de página.**
- **Cabecera fija de resultados móvil muy alta.** Se podría compactar al hacer scroll.
- **El autocompletado móvil no anuncia el número de resultados.**
- **«Cargar más» sin spinner ni anuncio de cuántos viajes se han añadido.**
- **Mensaje de error fijo en español en `location-combobox.tsx:50`.** No se muestra al usuario; lo tendrá en cuenta #121.

### Ficha de viaje y participación (ronda 2)

- **«Rechazar» sin confirmación ni deshacer.** El rechazo bloquea a la persona 7 días.
- **«Aceptar» deshabilitado sin explicación** cuando el viaje está lleno.
- **`window.confirm` en web** para finalizar o abandonar: funciona, pero con los botones del navegador.
- **Éxito y error con el mismo estilo gris en web** (`trip-membership.tsx:269-276`).
- **La cabecera de la ficha móvil descarga la imagen a tamaño completo**, sin `wikimediaThumbUrl`. #80 solo arregló las tarjetas.
- **Título genérico «Detalles del viaje»** en la barra de la ficha móvil, en lugar del destino.
- **Carga duplicada en la ficha móvil** (`loadTrip` y `useEffect`).
- **«Mis viajes» móvil con ScrollView + map** en lugar de FlatList.
- **Los enlaces de reserva móviles no avisan de que abren el navegador.**

### Chat y notificaciones (ronda 3)

- **Sin indicador «Reconectando…»** cuando cae el SSE del chat.
- **Sin estado de envío por mensaje** (enviando, fallido o reintentar en la burbuja).
- **En web, un fallo al guardar «silenciar chat» revierte el botón sin avisar.**
- **En web, marcar como leídas ignora los errores de la API.**
- **El centro de notificaciones web no se actualiza en directo.**
- **La carga del chat móvil usa spinner en lugar de skeleton.**
- **El botón de silenciar móvil no expone `accessibilityState.checked`.**
- **`maxLength` del chat recorta en silencio el texto pegado**, sin contador.
- **Estado vacío de notificaciones móvil con markup propio** en lugar de `EmptyState`.

### Formularios, perfil y acceso (ronda 4)

- **`metadata.title` fijo en español:** «Mi perfil | ViajerosHub».
- **`throw new Error` en español en `perfil/page.tsx:33`.**
- **El texto legal del acceso no enlaza** a las condiciones ni a la privacidad.
- **Eliminar un enlace de reserva** al crear un viaje es inmediato, sin deshacer.
- **El resumen del paso 5 muestra las plazas sin etiqueta.**
- **Clave de enlace con `Date.now()`**, que puede repetirse si se pulsa muy rápido.
- **El botón de Google de la app no indica el proveedor** ni que abre el navegador.
- **Presupuesto y plazas solo se validan al publicar**, aunque «Corregir paso» lleva de vuelta.

### Transversal (ronda 5)

- **«Atrás» sin alternativa** cuando no hay historial: los `router.back()` de la ficha, el chat, notificaciones, resultados y perfil público no comprueban `router.canGoBack()`. Hoy no se puede llegar a esas pantallas en frío (los enlaces compartidos abren la web y el push navega desde la raíz), pero un enlace profundo futuro dejaría el botón sin efecto.
- **El enlace «Mensajes» de la navegación web no muestra no leídos.** La lista sí los muestra y la pestaña móvil tiene badge (ver #145).
- **Objetivos táctiles pequeños** en los créditos de foto de la cabecera de la ficha web (`viajes/[slug]/page.tsx:134-154`, `text-[10px] px-2 py-1`, unos 20 px de alto, por debajo de los 24 px de WCAG 2.5.8). El resto de controles revisados cumplen los 44 px (`min-h-11`).
- **Contraste de los placeholders:** `#94A3B8` sobre blanco da unos 2.6:1. No es obligatorio para placeholders, pero en el compositor del chat y los filtros es el único texto de ayuda.
- **No hay hápticos en la app.** Serían útiles al enviar un mensaje, aceptar una solicitud o publicar, siempre como complemento del feedback visual.
- **Solo tema claro.** No hay tema oscuro en ninguna plataforma (ver «Decisiones de producto pendientes»).

## No revisado

- Ejecución real: no se ejecutaron la app (Expo Go, dispositivo) ni la web, y no se midieron animaciones ni FPS.
- Vídeos y fotogramas de Open UI: solo se leyeron las descripciones de `DESIGN.md`.
- Lectores de pantalla reales (VoiceOver, TalkBack, NVDA): la accesibilidad se revisó en el código (roles, etiquetas, regiones vivas).
- Contraste medido con una herramienta: solo se estimaron colores concretos.
- Flujos ya cubiertos por otras issues: el login con Google en Expo Go (#118), el rendimiento de imágenes (#80) y los mensajes de validación (#108, #115).
- Backend del push: entrega, tickets y receipts de Expo, y tokens caducados.
- Páginas secundarias: `/como-funciona`, `/movil/acceso`, `/movil/finalizar`, `/go/[id]` y el selector de idioma, que solo se miraron por encima.
