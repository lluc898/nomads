<h1 align="center">ViajerosHub</h1>

<p align="center">Encuentra compañeros de viaje, comparte planes y organiza viajes en grupo.</p>

<p align="center">
  <a href="https://github.com/lluc898/nomads/actions/workflows/ci.yml"><img src="https://github.com/lluc898/nomads/actions/workflows/ci.yml/badge.svg" alt="Estado de CI"></a>
  <img src="https://img.shields.io/badge/Next.js-16.4.5-000000?logo=next.js&logoColor=white" alt="Next.js 16.4.5">
  <img src="https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white" alt="Expo SDK 58">
  <img src="https://img.shields.io/badge/pnpm-10.34.9-F69220?logo=pnpm&logoColor=white" alt="pnpm 10.34.9">
</p>

<p align="center">
  <img src="docs/images/home-desktop.webp" alt="Portada de ViajerosHub con el buscador de viajes" width="100%">
</p>

> **Demo:** [viajes.llucbosch.com](https://viajes.llucbosch.com) es el entorno de pruebas compartido del proyecto; no es una demo aislada ni un servicio de producción.

## Contenido

- [Qué es ViajerosHub](#qué-es-viajeroshub)
- [Funcionalidades](#funcionalidades)
- [Capturas](#capturas)
- [Arquitectura](#arquitectura)
- [Tecnologías](#tecnologías)
- [Requisitos e instalación](#requisitos-e-instalación)
- [Variables de entorno](#variables-de-entorno)
- [Comandos](#comandos)
- [Pruebas y CI](#pruebas-y-ci)
- [Contribuir](#contribuir)
- [Licencia y autoría](#licencia-y-autoría)

## Qué es ViajerosHub

ViajerosHub es una plataforma web y móvil para descubrir, crear y compartir viajes en grupo. Está pensada para quienes buscan compañeros para una ruta y quieren organizar fechas, presupuesto, plazas y enlaces de reserva en un mismo viaje.

Los viajes pueden ser públicos o privados. En los privados, otras personas solicitan unirse y el creador puede aceptar o rechazar las solicitudes. ViajerosHub no vende billetes, procesa pagos ni gestiona reservas: las compras se completan en los servicios externos enlazados.

## Funcionalidades

- Buscar viajes por origen, destino, fechas exactas o mes flexible.
- Filtrar resultados por presupuesto, integrantes, capacidad y plazas disponibles.
- Crear viajes públicos o privados con descripción, presupuesto, plazas y enlaces de reserva.
- Solicitar unirse a un viaje privado y gestionar las solicitudes desde el viaje.
- Consultar el detalle, participantes y chat de los viajes según el acceso permitido.
- Recibir actualizaciones de chat y notificaciones en tiempo real mediante SSE; la app móvil también integra notificaciones push.
- Iniciar sesión con Google en web y móvil.
- Usar la interfaz en español, inglés, catalán, francés, alemán, italiano, portugués y neerlandés.
- Abrir enlaces de reserva a través de reglas de afiliación verificadas por el backend. La disponibilidad y la compra dependen del proveedor externo.

## Capturas

Las imágenes se tomaron de páginas públicas del entorno de pruebas con Chromium. La captura de la ficha se limita a su cabecera para no mostrar datos de cuentas de prueba.

### Búsqueda con filtro de plazas

![Resultados públicos con el filtro de plazas disponibles abierto](docs/images/search-filters-desktop.webp)

### Ficha de un viaje público

![Cabecera de una ficha pública de viaje a Italia](docs/images/trip-detail-public-desktop.webp)

### Inicio en móvil

![Portada web de ViajerosHub en una ventana móvil de 390 por 844](docs/images/home-mobile.webp)

## Arquitectura

El repositorio es un monorepo pnpm gestionado con Turborepo. La web concentra la interfaz web y la API HTTP; la aplicación Expo consume esa API mediante el cliente tipado.

```mermaid
flowchart LR
  Web[apps/web<br/>Next.js: web y API] --> DB[packages/database<br/>Drizzle y PostgreSQL]
  Web --> Shared[packages/shared<br/>contratos, i18n y lógica]
  Mobile[apps/mobile<br/>Expo y React Native] --> API[packages/api-client<br/>cliente HTTP tipado]
  Mobile --> Shared
  API --> Shared
  DB --> Shared
  E2E[apps/e2e<br/>Playwright] --> Web
  Mobile --> UI[packages/ui<br/>tokens compartidos]
```

| Ruta                  | Responsabilidad                                                           |
| --------------------- | ------------------------------------------------------------------------- |
| `apps/web`            | Web Next.js, Route Handlers, Server Actions y autenticación.              |
| `apps/mobile`         | App Expo / React Native con Expo Router.                                  |
| `apps/e2e`            | Pruebas Playwright de páginas web públicas.                               |
| `packages/api-client` | Cliente HTTP tipado usado por la app móvil.                               |
| `packages/database`   | Esquema Drizzle, migraciones, seeds y acceso a PostgreSQL desde servidor. |
| `packages/shared`     | Contratos Zod, tipos, traducciones y lógica compartida.                   |
| `packages/ui`         | Tokens de diseño compartidos.                                             |

Consulta [docs/architecture.md](docs/architecture.md) para las decisiones de arquitectura y [AGENTS.md](AGENTS.md) para los comandos de pruebas E2E.

## Tecnologías

- **Web:** Next.js 16.4.5, React 19, TypeScript y Tailwind CSS 4.
- **Móvil:** Expo SDK 58, React Native 0.88, Expo Router y NativeWind.
- **Datos:** PostgreSQL 17 y Drizzle ORM.
- **Contratos y validación:** Zod y paquetes TypeScript compartidos.
- **Autenticación:** Auth.js con Google OAuth y sesiones persistidas en PostgreSQL.
- **Calidad:** Vitest, Playwright, ESLint, Prettier, TypeScript y Turborepo.

## Requisitos e instalación

- Node.js `>=22.13.0`.
- pnpm `10.34.9` (declarado en `package.json`).
- PostgreSQL 17 para las rutas que consultan datos y las migraciones.
- Credenciales OAuth de Google para probar el inicio de sesión.
- Expo Go compatible con el SDK 58 para abrir la app móvil.

```bash
corepack pnpm install --frozen-lockfile
cp .env.example .env.local
```

Edita `.env.local` con los datos de tu entorno. Configura al menos `DATABASE_URL` y `AUTH_SECRET`; para habilitar Google OAuth, añade `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`. Después prepara la base de datos y arranca la web:

```bash
corepack pnpm db:migrate
corepack pnpm dev:web
```

Para iniciar Expo en el ordenador:

```bash
corepack pnpm dev:mobile
```

Si Expo Go no puede alcanzar el ordenador por la red local, inicia el servidor móvil con túnel:

```bash
corepack pnpm --filter @viajeroshub/mobile start --tunnel
```

La URL de la API móvil se configura con `EXPO_PUBLIC_API_URL`; usa una dirección accesible desde el dispositivo, no necesariamente `localhost`.

## Variables de entorno

`.env.example` contiene valores de ejemplo y placeholders para desarrollo local. Para Compose, consulta también [`deploy/.env.example`](deploy/.env.example); no copies valores de una instalación o servidor real.

| Variable                                               | Uso                                                                       | Ejemplo del template                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `DATABASE_URL`                                         | Conexión PostgreSQL de la web y Drizzle.                                  | `postgresql://viajeroshub:change-me@localhost:5432/viajeroshub` |
| `AUTH_SECRET`                                          | Secreto de Auth.js; reemplaza el placeholder por uno generado localmente. | `generate-with-corepack-pnpm-dlx-auth-secret`                   |
| `AUTH_URL` / `AUTH_TRUST_HOST`                         | URL base y confianza del host en el entorno de Auth.js.                   | `http://localhost:3000` / `true`                                |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`                | Credenciales OAuth de Google.                                             | `your-google-client-id` / `your-google-client-secret`           |
| `EXPO_PUBLIC_API_URL`                                  | URL base de la API para Expo.                                             | `http://localhost:3000/api`                                     |
| `EXPO_PACKAGER_HOST`                                   | Dirección LAN del ordenador para el servidor Expo.                        | `192.168.1.200`                                                 |
| `EXPO_TOKEN` / `EXPO_ACCESS_TOKEN`                     | Tokens opcionales de Expo para el túnel y las notificaciones push.        | Vacíos en el template.                                          |
| `MOBILE_AUTH_DEV_RETURN_URLS`                          | Orígenes `exp://` permitidos para pruebas móviles.                        | Ejemplo comentado en `.env.example`.                            |
| `AVATAR_STORAGE_DIR`                                   | Directorio local para imágenes de perfil.                                 | `.data/avatars`                                                 |
| `NEXT_PUBLIC_APP_URL` / `REDIS_URL` / `IP_HASH_SECRET` | Definidas en el template, sin consumidores en el código actual.           | Valores de ejemplo del template.                                |

Para el despliegue Compose, `deploy/.env.example` también define `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD`. `REDIS_URL` no implica que Redis esté activo: su uso continúa planificado.

## Comandos

| Comando                                                | Acción                                              |
| ------------------------------------------------------ | --------------------------------------------------- |
| `corepack pnpm dev`                                    | Ejecuta los proyectos con tarea `dev` en Turborepo. |
| `corepack pnpm dev:web`                                | Inicia Next.js en modo desarrollo.                  |
| `corepack pnpm dev:mobile`                             | Inicia Expo.                                        |
| `corepack pnpm build`                                  | Construye los proyectos con tarea `build`.          |
| `corepack pnpm lint`                                   | Ejecuta ESLint en los paquetes y apps configurados. |
| `corepack pnpm typecheck`                              | Ejecuta TypeScript sin emitir archivos.             |
| `corepack pnpm test`                                   | Ejecuta las suites Vitest del monorepo.             |
| `corepack pnpm db:migrate`                             | Aplica las migraciones Drizzle pendientes.          |
| `corepack pnpm e2e:install`                            | Instala Chromium para Playwright.                   |
| `E2E_BASE_URL=http://localhost:3000 corepack pnpm e2e` | Ejecuta Playwright contra una web ya iniciada.      |
| `corepack pnpm format:check`                           | Comprueba el formato con Prettier.                  |

`E2E_BASE_URL` es obligatorio; el comando E2E no usa el dominio público como valor por defecto. Los tests E2E actuales son de solo lectura y no forman parte de `pnpm test` ni de la CI. Para ejecutarlos contra el entorno de pruebas desde el propio servidor, configura `E2E_BASE_URL=http://127.0.0.1:3010`.

## Pruebas y CI

Vitest cubre la lógica compartida, el cliente HTTP, la base de datos y las rutas de la web. Playwright prueba páginas web públicas en Chromium de escritorio y móvil emulado. GitHub Actions ejecuta `format:check`, lint, typecheck, tests y build en pull requests hacia `main`, además de comprobar que las imágenes Docker se pueden construir sin archivos `.env`. Los E2E de solo lectura se ejecutan automáticamente tras cada despliegue web a TEST (en `all`, después del despliegue móvil); se pueden omitir con `E2E_AFTER_DEPLOY=0`.

## Contribuir

1. Abre o busca una [issue](https://github.com/lluc898/nomads/issues) que describa el cambio.
2. Crea una rama de trabajo a partir de `main` y mantén el cambio enfocado.
3. Antes de abrir la PR, ejecuta `corepack pnpm format:check`, `corepack pnpm lint`, `corepack pnpm typecheck` y `corepack pnpm test`.
4. Abre una pull request contra `main` con un resumen, las pruebas ejecutadas y capturas si el cambio afecta a la interfaz.

La CI vuelve a ejecutar los checks del repositorio. Los cambios de interfaz web también pueden verificarse con Playwright si el entorno ya está disponible.

## Licencia y autoría

Este repositorio no incluye un archivo `LICENSE`; por tanto, no declara una licencia open source. No se debe asumir permiso de reutilización o redistribución hasta que se publique una licencia.

Mantenido por [Lluc Bosch Ramis](https://github.com/lluc898).
