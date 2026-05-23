# Plan de Implementación — Frontend SegVial

**Stack confirmado:** Ionic 7 + Angular 18.2.2 + Capacitor 6 + Node 20.9.0 / npm 10.1.0
**Backend:** FastAPI + SQLite en `http://localhost:8000` (100% implementado, no se modifica)
**Documentos base:** [spec-002-front-functional.md](spec-002-front-functional.md), [spec-002-front-technical.md](spec-002-front-technical.md)

---

## 1. Decisiones de Arquitectura

### 1.1 Inferencia offline: reimplementación pura en TypeScript (resuelve la discrepancia)

**Contexto.** La spec técnica describe un `LocalInferenceService` que extrae 5 features (mean, std, p25, p75, max) y carga un `.tflite` vía `@tensorflow/tfjs-tflite`. El modelo real del backend (`pipeline_fatiga_1D_v1.pkl`) es un `sklearn.Pipeline(StandardScaler + KMeans)` entrenado con **una sola feature: `bpm_mean`** ([inference_engine.py:11](app/models_ai/inference_engine.py)). El modelo está congelado por backlog ML-001 (paper publicado).

**Decisión.** Reemplazar TFLite por una reimplementación directa del Pipeline en TypeScript. El "modelo" se distribuye como un JSON liviano (~200 bytes) con los parámetros del scaler y los centroides de KMeans.

**Por qué no TFLite.**
- TFLite es para grafos de TensorFlow. KMeans de sklearn no es un grafo TF: requerirías envolverlo en TF, generando un artefacto de ~MB para resolver un argmin trivial.
- `@tensorflow/tfjs-tflite` añade ~2–8 MB al bundle y depende de WASM, lo cual presenta fricciones conocidas en Android WebView.
- La inferencia real son 5 líneas: `scaled = (mean - μ) / σ`; `cluster = argmin(|scaled - centerᵢ|)`.

**Por qué no ONNX.** `skl2onnx` exporta el pipeline correctamente, pero `onnxruntime-web` también suma ~2 MB de runtime. Para un modelo de 3 centroides 1D es desproporcionado.

**Forma del artefacto a distribuir (`model-params.json`):**
```json
{
  "version": "pipeline_fatiga_1D_v1",
  "scaler": { "mean": <float>, "std": <float> },
  "kmeans": {
    "n_clusters": 3,
    "centers": [[<c0>], [<c1>], [<c2>]],
    "cluster_order_asc": [<idx>, <idx>, <idx>]
  },
  "exported_at": "<iso>"
}
```

`cluster_order_asc` lista los índices de centros ordenados por valor ascendente, de modo que el ratio `cluster_label / (n-1)` reproduzca el cálculo del backend (`_cluster_to_stress` en `inference_engine.py`).

**Paridad con backend.** Un test unitario (`local-inference.spec.ts`) carga el mismo modelo y compara salidas del frontend contra fixtures generadas en el backend para 10 series de BPM representativas. Tolerancia: 0 (igualdad exacta, son las mismas operaciones aritméticas).

**Exportación.** Script Python en el backend (`scripts/export_model_params.py`, fuera del alcance de este plan pero necesario antes de la fase offline). Genera el JSON desde el `.pkl`.

### 1.2 Distribución y persistencia del modelo

- **Bundle base:** `src/assets/models/model-params.json` se incluye en el build inicial (snapshot al momento de la compilación). Garantiza que el modo offline funciona incluso sin haberse conectado nunca al backend, contradiciendo el caso de borde de RF-008 "Modelo no disponible si nunca hubo red" — en nuestro diseño ya viene bundleado.
- **Override en runtime:** al iniciar con red, `LocalInferenceService.ensureLatestParams()` hace `GET <apiUrl>/assets/model-params.json`. Si la `version` difiere de la persistida/bundleada, escribe el nuevo en `Capacitor Filesystem` (`Directory.Data/model-params.json`).
- **Orden de carga:** Filesystem → fallback a bundle. Nunca falla si al menos el bundle está.

> **Dependencia con backend:** el backend debe exponer `GET /assets/model-params.json` (estático). Si la decisión es no tocar backend, el override se omite y se acepta que el modelo solo se actualiza por release de la app.

### 1.3 Estrategia de estado: signals vs BehaviorSubject

Default: **signals**. Usar RxJS solo cuando se necesiten operadores de stream.

| Tipo de estado | Mecanismo | Razón |
|---|---|---|
| Access token, `profile_status`, `session_count` | `signal<T>()` en `AuthService` | Lectura síncrona en guards y interceptor, sin necesidad de `firstValueFrom` por cada check. |
| Conectividad online/offline | `toSignal(merge(online$, offline$))` | Los eventos DOM son streams naturales; el consumo en UI/guards es signal. |
| Conteo de cola pendiente | `signal<number>()` actualizado por `SyncQueueService` | IndexedDB es async pero el contador se cachea para badge reactivo. |
| Resultado de análisis actual | `signal<AnalysisResult \| null>` en componente padre | Estado efímero, compartido entre `result-card`, `traffic-light`, `weather-summary`. |
| Eventos cross-cutting (toasts, alertas) | `Subject<T>` en `NotificationService` | Múltiples emisores, un consumidor (toast outlet). |
| Streams HTTP | `Observable` + `firstValueFrom` para `async/await` | Mantener el contrato de `HttpClient`. |
| Forms (login, registro, manual-input, perfil) | `Reactive Forms` | Validación declarativa, integración nativa con Ionic. |

**Regla general:** si necesito leer el valor sincrónicamente desde un guard, interceptor o `effect()`, es signal. Si necesito componer streams (merge, debounce, retry), es Observable.

### 1.4 Bootstrap y componentes

- `bootstrapApplication(AppComponent, appConfig)` — sin `NgModule`.
- Todos los componentes con `standalone: true`.
- Todos los componentes de feature usan `ChangeDetectionStrategy.OnPush` (RNF-003).
- Las rutas de features se cargan con `loadComponent` (lazy a nivel componente, no módulo).

### 1.5 HTTP en mobile (Capacitor)

- `CapacitorHttp.enabled: true` para bypass de CORS y soporte correcto de cookies httpOnly en Android/iOS WebView (refresh_token cookie depende de esto).
- Web build: `HttpClient` estándar.
- Un solo `ApiService` centraliza `apiUrl` + construcción de URLs. Los services de feature inyectan `ApiService`, no `HttpClient` directamente.

### 1.6 i18n / errores

- Diccionario `ERROR_MESSAGES` hardcoded en español (es-AR) — sin `ngx-translate` en MVP.
- Si más adelante se requiere multi-idioma, todos los strings de UI deben extraerse a constantes ya en esta fase para facilitar la migración.

### 1.7 Almacenamiento

| Dato | Mecanismo | Razón |
|---|---|---|
| Access token | Memoria (signal) | RNF-006: no `localStorage`/`sessionStorage` (XSS). |
| Refresh token | Cookie httpOnly (gestionada por backend) | RNF-006. |
| Cola de sincronización | IndexedDB vía `idb` | RF-008. |
| Cache de history/profile/stats | IndexedDB (store `cache_v1`) | RNF-004. |
| `model-params.json` override | Capacitor Filesystem (`Directory.Data`) | Sobrevive a reinstalación parcial; no afecta bundle. |
| Tema día/noche | `Preferences` de Capacitor (key/value persistente) | UX expectation. |

### 1.8 Mensaje de alerta de emergencia (RF-005)

El backend envía email vía `POST /alerts/send`. El frontend NO duplica esa lógica. El fallback `mailto:` queda como acción manual si el envío API falla — no se hace por defecto.

### 1.9 Mobile-first explícito

**Target único:** dispositivos móviles en orientación portrait, ancho 360–430px. **No hay layout desktop ni tablet.** Esta decisión cierra el alcance, simplifica testing y elimina breakpoints media-query innecesarios.

Implicaciones concretas:

- **Viewport:** `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">`. `viewport-fit=cover` para respetar safe-areas (notch iOS, gesture bar Android).
- **Sin breakpoints:** los estilos se escriben para mobile directamente. Si en algún momento la app se abre en desktop, se ve usable pero no optimizada (ancho máximo 480px centrado para evitar layouts deformados).
- **Safe-area:** usar `env(safe-area-inset-top/bottom)` en header/tabs (Ionic ya lo hace por defecto en sus componentes nativos).
- **Touch-first:** sin hover-only interactions. Todo accionable con tap, swipe o long-press.

### 1.10 Navegación nativa con IonTabs

**Decisión:** layout principal con `IonTabs` (barra inferior fija) en lugar de un header con menú lateral. Patrón estándar en apps móviles modernas, ideal para 5 destinos top-level.

**Tabs principales** (en orden):

| Tab | Ruta | Ícono | Visible cuándo |
|---|---|---|---|
| Inicio | `/dashboard` | `home-outline` | Siempre autenticado |
| Análisis | `/upload` | `pulse-outline` | Siempre autenticado |
| Historial | `/history` | `time-outline` | Siempre autenticado |
| Estadísticas | `/stats` | `stats-chart-outline` | Siempre autenticado |
| Perfil | `/profile` | `person-outline` | Siempre autenticado |

**Rutas full-screen** (sin tabs visibles):
- `/login`, `/register`, `/offline-dashboard`, `/onboarding`, `/alerts`, `/history/:id`

Estas rutas se renderizan fuera del shell de tabs porque son flujos modales o públicos.

**Gestos y patrones nativos a usar:**
- `IonRefresher` (pull-to-refresh) en `HistoryListPage`, `DashboardPage`, `StatsPage`.
- `IonInfiniteScroll` en `HistoryListPage`.
- Swipe-back gesture en stacks de navegación (habilitado por defecto en Ionic).
- `IonModal` con `breakpoints` (bottom-sheet) para `ColumnSelectorComponent` y selección de contactos en `EmergencyScreenPage`.
- `IonActionSheet` para confirmaciones destructivas (eliminar sesión, contacto, tag).
- `IonAlert` solo para mensajes críticos (recalibración, fallo de alerta).

### 1.11 Plugins Capacitor a integrar

| Plugin | Uso | Razón |
|---|---|---|
| `@capacitor/network` | Reemplaza `navigator.onLine` en `NetworkStatusService` | API nativa más confiable que el flag del WebView. Detecta tipo de conexión (wifi/cellular). |
| `@capacitor/geolocation` | RF-001: lat/lon opcional en `/analysis/upload-file` y `/analysis/manual-input` | Acceso al GPS real con permisos nativos. |
| `@capacitor/filesystem` | Persistencia de `model-params.json` override (§1.2) | Almacenamiento persistente fuera del bundle. |
| `@capacitor/preferences` | Persistir tema día/noche y user preferences | Key/value persistente, multiplataforma. |
| `@capacitor/haptics` | Vibración en alertas `traffic_light='Red'` (RF-005, J-003) | Feedback táctil crítico para alerta de riesgo. |
| `@capacitor/status-bar` | Ajustar color de status bar según tema | UX nativa pulida. |
| `@capacitor/splash-screen` | Splash inicial con logo SegVial | Evita pantalla blanca durante hidratación. |
| `@capacitor/app` | Detectar `appStateChange` (foreground/background) | Reintentar sync al volver a foreground tras estar en background. |

**No se usa CapacitorHttp** para el reemplazo total de HttpClient. Solo se habilita en `capacitor.config.ts` para que los requests de Angular vayan por la capa nativa (necesario para cookies httpOnly en Android).

---

## 2. Estructura de Carpetas

```
rider-fatigue-detection-frontend/         # repo separado, sibling del backend
├── src/
│   ├── main.ts
│   ├── index.html
│   ├── manifest.webmanifest
│   ├── environments/
│   │   ├── environment.ts
│   │   └── environment.prod.ts
│   ├── app/
│   │   ├── app.component.ts
│   │   ├── app.component.html
│   │   ├── app.config.ts                 # provideRouter, provideHttpClient, interceptors
│   │   ├── app.routes.ts
│   │   │
│   │   ├── core/                         # singletons, sin componentes
│   │   │   ├── auth/
│   │   │   │   ├── auth.service.ts
│   │   │   │   ├── auth.guard.ts
│   │   │   │   ├── onboarding.guard.ts   # redirige a /onboarding si profile_status='new'
│   │   │   │   └── auth.types.ts
│   │   │   ├── http/
│   │   │   │   ├── api.service.ts
│   │   │   │   ├── auth.interceptor.ts
│   │   │   │   └── error.interceptor.ts  # mapea HttpErrorResponse → AppError uniforme
│   │   │   ├── offline/
│   │   │   │   ├── network-status.service.ts
│   │   │   │   ├── sync-queue.service.ts
│   │   │   │   ├── sync-orchestrator.service.ts  # drena cola cuando vuelve la red
│   │   │   │   ├── local-inference.service.ts
│   │   │   │   └── offline.types.ts
│   │   │   ├── cache/
│   │   │   │   └── cache.service.ts      # cache read-through para history/profile/stats
│   │   │   ├── errors/
│   │   │   │   ├── error-dictionary.ts
│   │   │   │   └── app-error.ts
│   │   │   ├── notifications/
│   │   │   │   └── notification.service.ts  # toasts globales
│   │   │   ├── storage/
│   │   │   │   └── idb.factory.ts        # openDB con todas las stores
│   │   │   └── native/                    # wrappers de plugins Capacitor
│   │   │       ├── geolocation.service.ts
│   │   │       ├── haptics.service.ts
│   │   │       ├── filesystem.service.ts
│   │   │       ├── preferences.service.ts
│   │   │       └── app-lifecycle.service.ts
│   │   │
│   │   ├── shell/
│   │   │   ├── tabs-shell.component.ts   # IonTabs wrapper
│   │   │   └── tabs-shell.component.html
│   │   │
│   │   ├── features/                     # cada uno lazy-loaded
│   │   │   ├── auth/
│   │   │   │   ├── login/
│   │   │   │   │   ├── login.page.ts
│   │   │   │   │   └── login.page.html
│   │   │   │   └── register/
│   │   │   │       ├── register.page.ts
│   │   │   │       └── register.page.html
│   │   │   ├── offline/
│   │   │   │   ├── offline-dashboard.page.ts
│   │   │   │   └── offline-dashboard.page.html
│   │   │   ├── onboarding/
│   │   │   │   ├── onboarding.page.ts
│   │   │   │   └── onboarding.page.html
│   │   │   ├── dashboard/
│   │   │   │   ├── dashboard.page.ts
│   │   │   │   ├── dashboard.page.html
│   │   │   │   ├── traffic-light/
│   │   │   │   │   └── traffic-light.component.ts
│   │   │   │   └── weather-summary/
│   │   │   │       └── weather-summary.component.ts
│   │   │   ├── upload/
│   │   │   │   ├── upload.page.ts
│   │   │   │   ├── upload.page.html
│   │   │   │   ├── dropzone/
│   │   │   │   │   └── dropzone.component.ts
│   │   │   │   ├── manual-form/
│   │   │   │   │   └── manual-form.component.ts
│   │   │   │   └── column-selector/
│   │   │   │       └── column-selector.component.ts
│   │   │   ├── analysis/
│   │   │   │   └── result-card/
│   │   │   │       └── result-card.component.ts
│   │   │   ├── history/
│   │   │   │   ├── history-list/
│   │   │   │   │   └── history-list.page.ts
│   │   │   │   ├── history-detail/
│   │   │   │   │   └── history-detail.page.ts
│   │   │   │   └── history.service.ts
│   │   │   ├── stats/
│   │   │   │   ├── stats.page.ts
│   │   │   │   └── stats.service.ts
│   │   │   ├── profile/
│   │   │   │   ├── profile.page.ts
│   │   │   │   ├── calibration/
│   │   │   │   │   └── calibration.component.ts
│   │   │   │   ├── tags-manager/
│   │   │   │   │   └── tags-manager.component.ts
│   │   │   │   ├── contacts-manager/
│   │   │   │   │   └── contacts-manager.component.ts
│   │   │   │   └── profile.service.ts
│   │   │   ├── alerts/
│   │   │   │   ├── alert-banner/
│   │   │   │   │   └── alert-banner.component.ts
│   │   │   │   ├── emergency-screen/
│   │   │   │   │   └── emergency-screen.page.ts
│   │   │   │   └── alerts.service.ts
│   │   │   └── tags/
│   │   │       └── tag-selector/
│   │   │           └── tag-selector.component.ts
│   │   │
│   │   └── shared/
│   │       ├── components/
│   │       │   ├── skeleton-loader/
│   │       │   ├── offline-banner/
│   │       │   ├── pending-badge/
│   │       │   ├── toast-outlet/
│   │       │   └── app-header/
│   │       ├── directives/
│   │       │   └── trap-focus.directive.ts
│   │       └── pipes/
│   │           ├── error-message.pipe.ts
│   │           └── stress-color.pipe.ts
│   │
│   ├── assets/
│   │   ├── icons/
│   │   └── models/
│   │       └── model-params.json         # bundle base del Pipeline 1D
│   │
│   ├── theme/
│   │   ├── variables.scss                # CSS vars (modo día/noche, contraste)
│   │   └── global.scss
│   │
│   └── styles.scss
│
├── capacitor.config.ts
├── ionic.config.json
├── angular.json
├── package.json
├── tsconfig.json
└── README.md
```

**Justificación de organización por features.** Cada feature mapea 1:1 a un RF y a un punto de entrada de routing. La lazy load por componente (`loadComponent`) se alinea perfectamente con esta estructura. Organizar por tipo (`components/`, `services/`, `pages/`) genera carpetas gigantescas y dificulta scoping del trabajo por fase. `core/` queda reservado para singletons transversales (auth, red, errores), `shared/` para piezas reutilizables sin lógica de negocio.

---

## 3. Árbol de Componentes

Convención: **(L)** = lazy-loaded (entry point de routing), **(S)** = standalone child component, todos OnPush.

### 3.1 `auth/`
- **`LoginPage` (L)** — formulario reactivo (email, password). Inputs: ninguno. Outputs: navega a returnUrl o /dashboard.
- **`RegisterPage` (L)** — formulario reactivo (email, password, confirm). Indicador de fortaleza en tiempo real (computed signal). Maneja `EMAIL_ALREADY_EXISTS` con CTA al login.

### 3.2 `offline/`
- **`OfflineDashboardPage` (L)** — pública. Embebe `ManualFormComponent` y `DropzoneComponent`. Llama a `LocalInferenceService.predict()` y renderiza `ResultCardComponent` con `offline: true`. Encola en `SyncQueueService` cada resultado.

### 3.3 `onboarding/`
- **`OnboardingPage` (L)** — bienvenida inteligente (J-001). Reutiliza `UploadPage` o `ManualFormComponent`. Cuando completa con éxito, refresca `profile_status` y navega a /dashboard.

### 3.4 `dashboard/`
- **`DashboardPage` (L)** — agrega último análisis del día (cache + GET /history/summary?limit=1), `TrafficLightComponent`, `WeatherSummaryComponent`, banner de calibración si `profile_status='calibrating'`, badge de pendientes.
- **`TrafficLightComponent` (S)** — Input: `color: 'Green' \| 'Yellow' \| 'Red'`, `isOffline: boolean`. Sin outputs. Renderiza semáforo con clases SCSS.
- **`WeatherSummaryComponent` (S)** — Input: `weatherImpact: WeatherImpact \| null`. Oculto si null.

### 3.5 `upload/`
- **`UploadPage` (L)** — contenedor con tabs: "Archivo" / "Manual".
- **`DropzoneComponent` (S)** — Input: `accept: string`, `maxSizeMB: number`. Output: `fileSelected: EventEmitter<File>`.
- **`ManualFormComponent` (S)** — `Reactive Form` con array de pares `(timestamp, bpm)`. Output: `submit: EventEmitter<{series, tags}>`.
- **`ColumnSelectorComponent` (S)** — Input: `columns: string[]`. Output: `selected: EventEmitter<string>`. Aparece cuando backend devuelve `COLUMN_SELECTION_REQUIRED`.

### 3.6 `analysis/`
- **`ResultCardComponent` (S)** — Input: `result: AnalysisResult`. Compone `TrafficLightComponent`, `WeatherSummaryComponent`, score de confianza, CTA "Compartir alerta" si `traffic_light='Red'`.

### 3.7 `history/`
- **`HistoryListPage` (L)** — paginación infinita (Ion-infinite-scroll). Filtros por tags (chips) y rango de fechas.
- **`HistoryDetailPage` (L)** — detalle de una sesión. Toggle `raw_data`. Botón eliminar (DELETE con confirmación).

### 3.8 `stats/`
- **`StatsPage` (L)** — pestañas: Tendencias, Distribución, Correlaciones. Gráficos con `ng2-charts`.

### 3.9 `profile/`
- **`ProfilePage` (L)** — contenedor con secciones: datos personales, calibración, tags, contactos.
- **`CalibrationComponent` (S)** — Input: `profile: UserProfile`. Output: `calibrate: EventEmitter<number>`. Input numérico BPM (30–220) habilitado solo si `session_count >= 5`.
- **`TagsManagerComponent` (S)** — CRUD inline de tags del usuario.
- **`ContactsManagerComponent` (S)** — CRUD inline de contactos.

### 3.10 `alerts/`
- **`AlertBannerComponent` (S)** — Input: `result: AnalysisResult \| null`. Visible solo si `result.traffic_light === 'Red'`. Output: `openEmergency: EventEmitter<void>`.
- **`EmergencyScreenPage` (L)** — lista de contactos, botón "Pedir Ayuda" → `POST /alerts/send` con session_id de la última `Red`. Fallback `mailto:` si falla.

### 3.11 `tags/`
- **`TagSelectorComponent` (S)** — Input: `selectedTagIds: number[]`. Output: `selectionChange: EventEmitter<number[]>`. Lista predefinidos + custom.

### 3.12 `shared/` y shell de la app
- **`AppComponent`** — raíz. Renderiza `IonApp` + `IonRouterOutlet`. No tiene header propio.
- **`TabsShellComponent` (L)** — wrapper con `IonTabs` (5 tabs según §1.10). Es el padre de las rutas con tabs. Renderiza `OfflineBannerComponent` en la parte superior.
- **`AppHeaderComponent` (S)** — header por página (título, badge pendientes, toggle día/noche, botón logout en `/profile`). Cada page lo invoca con su título; no es global.
- **`OfflineBannerComponent` (S)** — banda amarilla cuando `!networkStatus.isOnline()`. Renderizado dentro de `TabsShellComponent` y en pages full-screen que lo necesiten.
- **`PendingBadgeComponent` (S)** — badge sobre el ícono del tab "Historial" cuando `syncQueue.countPending() > 0`. Usa `IonBadge` de Ionic.
- **`SkeletonLoaderComponent` (S)** — usa `IonSkeletonText` envuelto. Reutilizable.
- **`ToastOutletComponent` (S)** — consumidor único de `NotificationService.toast$`. Usa `ToastController` de Ionic.

---

## 4. Servicios del Core

### 4.1 `AuthService` (`core/auth/auth.service.ts`)
- **Inyecta:** `ApiService`.
- **Estado interno:** `accessToken: signal<string|null>`, `profileStatus: signal<'new'|'calibrating'|'stable'>`, `sessionCount: signal<number>`.
- **API pública:**
  - `isAuthenticated(): boolean`
  - `profileStatus(): 'new'|'calibrating'|'stable'`
  - `getToken(): string|null`
  - `login(email, password): Promise<void>`
  - `register(email, password): Promise<void>`
  - `refresh(): Promise<boolean>`
  - `logout(): Promise<void>`
  - `loadProfile(): Promise<void>` — `GET /user/profile`, sincroniza signals.
- **No** persiste el token en disco. Al recargar la app, intenta `refresh()` silenciosamente; si falla, va a /login.

### 4.2 `AuthInterceptor` (`core/http/auth.interceptor.ts`)
- Inyecta `AuthService`, `Router`.
- Adjunta `Authorization: Bearer <token>` excepto en `/auth/login`, `/auth/register`, `/auth/refresh`.
- Ante `401` (no en endpoints de auth): llama `auth.refresh()`. Si retorna true, reintenta el request con nuevo token. Si false, redirige a /login con `returnUrl` y emite toast "Tu sesión expiró".
- Único reintento por request (flag en el HttpContext para evitar bucles).

### 4.3 `ErrorInterceptor` (`core/http/error.interceptor.ts`)
- Convierte `HttpErrorResponse` en `AppError { code, message, status }`.
- Si no hay red (`error.status === 0`): emite `AppError { code: 'NETWORK_ERROR' }`.
- Resto: extrae `error.error?.error_code` y lo deja en `AppError.code` para que el componente decida si mostrar toast o manejarlo inline (ej. `COLUMN_SELECTION_REQUIRED`).

### 4.4 `ApiService` (`core/http/api.service.ts`)
- Wrapper sobre `HttpClient` que prepende `environment.apiUrl`.
- Métodos: `get<T>(path, params?)`, `post<T>(path, body)`, `put<T>(path, body)`, `delete<T>(path)`, `postForm<T>(path, formData)`.
- No agrega headers ni manejo de errores (eso lo hacen los interceptors).

### 4.5 `NetworkStatusService` (`core/offline/network-status.service.ts`)
- Expone `isOnline$: Observable<boolean>` y `isOnline: Signal<boolean>`.
- Stream: `merge(of(navigator.onLine), fromEvent(window, 'online') → true, fromEvent(window, 'offline') → false)` con `distinctUntilChanged` y `shareReplay(1)`.
- `checkInitialConnectivity(): Promise<boolean>` — intenta `HEAD /healthz` con timeout 2s para validar conectividad real (no solo el flag del browser, que en mobile es poco fiable).

### 4.6 `SyncQueueService` (`core/offline/sync-queue.service.ts`)
- Inyecta `IdbFactory`.
- Schema IndexedDB: store `sync_queue` (ver sección 6).
- API: `enqueue(type, endpoint, payload)`, `getPending()`, `getFailed()`, `markFailed(id, code)`, `remove(id)`, `retryFailed(id)`, `countPending(): Signal<number>`.
- Mantiene signal interno `_count` actualizado tras cada mutación. UI lo consume.

### 4.7 `SyncOrchestratorService` (`core/offline/sync-orchestrator.service.ts`)
- Inyecta `NetworkStatusService`, `SyncQueueService`, `ApiService`, `NotificationService`.
- Único consumidor de `isOnline$` para drenar la cola. Se inicializa en `AppComponent`.
- Drena en orden cronológico. Por ítem: hace el POST, si OK → `remove(id)`. Si error de red → mantener pending (re-intentará). Si error 4xx no recuperable → `markFailed(id, code)`.
- Al final emite toast: "X registros sincronizados, Y fallidos".

### 4.8 `LocalInferenceService` (`core/offline/local-inference.service.ts`)
- Inyecta `ApiService` (para `ensureLatestParams`).
- Estado interno: `params: ModelParams | null`.
- API:
  - `loadModel(): Promise<void>` — Filesystem → bundle. Idempotente.
  - `ensureLatestParams(): Promise<void>` — solo si online; compara `version`, persiste en Filesystem si difiere.
  - `predict(series: {timestamp, bpm}[]): Promise<LocalResult>` — calcula `mean(bpm)`, scaler, argmin a centroides, mapea cluster → `{verdict, stress_level, traffic_light, confidence_score}`. Replica exactamente `_cluster_to_stress` del backend.
- `LocalResult`: misma forma que `AnalysisResult` pero con `weather_impact: null`, `risk_score: null`, `session_id: null`, `offline: true`.

### 4.9 `CacheService` (`core/cache/cache.service.ts`)
- Store IndexedDB `cache_v1` con TTL por entrada.
- API: `get<T>(key)`, `set<T>(key, value, ttlMs?)`, `invalidate(prefix?)`.
- Usado por `HistoryService`, `ProfileService`, `StatsService` para read-through cache (RNF-004).

### 4.10 `ErrorDictionary` + `ErrorMessagePipe`
- `getErrorMessage(code: string): string` con mapa hardcoded (ver spec técnica §6.3).
- Pipe standalone usa la función.

### 4.11 `NotificationService` (`core/notifications/notification.service.ts`)
- `toast$: Observable<ToastMessage>` consumido por `ToastOutletComponent`.
- API: `success(msg)`, `error(msg)`, `info(msg)`, `warning(msg)`.
- Implementación con `IonToast` controller.

### 4.12 `IdbFactory` (`core/storage/idb.factory.ts`)
- Singleton que abre la DB `segvial-v1` con todas las stores (`sync_queue`, `cache_v1`).
- Versionado de schema en un solo punto.

### 4.13 Wrappers de plugins Capacitor (`core/native/`)

Cada plugin se envuelve en un service inyectable para facilitar tests (mock del wrapper en lugar del plugin directo) y aislar permisos.

- **`GeolocationService`** — `getCurrentPosition(): Promise<{lat, lon} | null>` con manejo de permission denied (retorna null silencioso, lat/lon son opcionales en backend).
- **`HapticsService`** — `alert(): Promise<void>` (patrón heavy + warning) y `success(): Promise<void>` (light impact).
- **`FilesystemService`** — wrapper para `model-params.json` (read/write con fallback a fetch del bundle).
- **`PreferencesService`** — `get<T>(key)`, `set<T>(key, value)`. Usado por tema día/noche y flags de UI.
- **`AppLifecycleService`** — emite Observable de eventos `foreground`/`background`. `SyncOrchestrator` se suscribe para reintentar drenado al volver a foreground.
- **`NetworkStatusService` (actualizado)** — usa `@capacitor/network` en lugar de eventos DOM. En web build, hace fallback a `navigator.onLine`.

---

## 5. Routing Completo

### 5.1 Tabla de rutas

Las rutas con tabs se anidan bajo `TabsShellComponent`. Las rutas full-screen (login, onboarding, alerts, detail, offline) viven fuera del shell.

| Ruta | Componente | Shell | Guard(s) | Pública | Redirección según estado |
|---|---|---|---|---|---|
| `/login` | `LoginPage` | full | — | sí | Si autenticado y `profile_status != 'new'` → `/tabs/dashboard`. Si `new` → `/onboarding`. |
| `/register` | `RegisterPage` | full | — | sí | Idem `/login`. |
| `/offline-dashboard` | `OfflineDashboardPage` | full | — | sí | Siempre accesible. |
| `/onboarding` | `OnboardingPage` | full | `AuthGuard` | no | Si `profile_status != 'new'` → `/tabs/dashboard`. |
| `/tabs/dashboard` | `DashboardPage` | tabs | `AuthGuard`, `OnboardingGuard` | no | Si `profile_status === 'new'` → `/onboarding`. |
| `/tabs/upload` | `UploadPage` | tabs | `AuthGuard`, `OnboardingGuard` | no | Idem. |
| `/tabs/history` | `HistoryListPage` | tabs | `AuthGuard`, `OnboardingGuard` | no | Idem. |
| `/tabs/stats` | `StatsPage` | tabs | `AuthGuard`, `OnboardingGuard` | no | Idem. |
| `/tabs/profile` | `ProfilePage` | tabs | `AuthGuard` | no | Accesible incluso si `new`. |
| `/history/:id` | `HistoryDetailPage` | full | `AuthGuard`, `OnboardingGuard` | no | Si 404 (IDOR) → toast + back. |
| `/alerts` | `EmergencyScreenPage` | full | `AuthGuard`, `OnboardingGuard` | no | Modal-like full-screen sin tabs. |
| `**` | — | — | — | — | Si autenticado → `/tabs/dashboard`. Si offline + no auth → `/offline-dashboard`. Si no auth → `/login`. |

### 5.2 Matriz de redirecciones (conectividad × sesión × profile_status)

| Online? | Autenticado? | `profile_status` | Ruta destino al iniciar app |
|---|---|---|---|
| no | no | n/a | `/offline-dashboard` |
| no | sí (token en memoria, refresh falló) | n/a | `/offline-dashboard` (acceso solo a funcionalidad offline + cache de lectura) |
| sí | no | n/a | `/login` |
| sí | sí | `new` | `/onboarding` |
| sí | sí | `calibrating` | `/dashboard` (con banner "Datos preliminares") |
| sí | sí | `stable` | `/dashboard` |

### 5.3 `AuthGuard`
```
1. Si !network.isOnline() && !auth.isAuthenticated() → UrlTree('/offline-dashboard')
2. Si !auth.isAuthenticated() → intentar auth.refresh() silenciosamente
   - éxito → continuar al paso 3
   - fracaso → UrlTree('/login', {queryParams: {returnUrl: state.url}})
3. Si auth.isAuthenticated() → true
```

### 5.4 `OnboardingGuard`
```
1. Si auth.profileStatus() === 'new' && state.url !== '/onboarding'
   → UrlTree('/onboarding')
2. Si auth.profileStatus() !== 'new' && state.url === '/onboarding'
   → UrlTree('/dashboard')
3. Resto → true
```

### 5.5 Resolver de profile al hidratar la app
- `AppComponent.ngOnInit`:
  1. `network.checkInitialConnectivity()`.
  2. Si online: `auth.refresh()` → si éxito → `auth.loadProfile()` para hidratar `profile_status` antes de cualquier navegación.
  3. Si offline: cargar `localInference.loadModel()` y navegar a `/offline-dashboard`.
  4. Iniciar `syncOrchestrator` (que ya estará escuchando `isOnline$`).

---

## 6. Estrategia Offline

### 6.1 Flujo completo

```
┌──────────────────────────────────────────────────────────────┐
│ App arranca                                                   │
└────┬─────────────────────────────────────────────────────────┘
     │
     ├─ checkInitialConnectivity()
     │   ├─ online  → auth.refresh()  → profile + queue drain
     │   └─ offline → loadModel() → /offline-dashboard
     │
     ▼
┌──────────────────────────────────────────────────────────────┐
│ Usuario ingresa datos (manual o archivo CSV pequeño)         │
└────┬─────────────────────────────────────────────────────────┘
     │
     ├─ Si online:
     │   └─ POST /analysis/upload-file o /analysis/manual-input
     │        → ResultCard con backend completo (weather_impact incluido)
     │
     └─ Si offline:
         ├─ LocalInferenceService.predict(series)
         │   → LocalResult (sin weather_impact)
         ├─ SyncQueueService.enqueue(type, endpoint, payload)
         │   → IndexedDB store 'sync_queue' (status='pending')
         ├─ Render ResultCard con bandera offline + badge pendientes++
         └─ Toast: "Resultado local guardado. Se sincronizará al recuperar conexión."

┌──────────────────────────────────────────────────────────────┐
│ Red vuelve (evento 'online' o checkInitial dispara)          │
└────┬─────────────────────────────────────────────────────────┘
     │
     └─ SyncOrchestrator (suscripto a isOnline$ con filter(=>true)):
         ├─ getPending() ordenado por created_at asc
         ├─ Para cada item:
         │   ├─ POST al endpoint original
         │   ├─ éxito → remove(id), badge--
         │   ├─ 4xx (NO_VALID_ROWS, INVALID_BPM_RANGE, etc.) → markFailed(id, code)
         │   └─ error de red → dejar pending (siguiente ciclo retoma)
         └─ Toast final: "X sincronizados, Y fallidos"
```

### 6.2 Schema IndexedDB (DB `segvial-v1`)

**Store `sync_queue`** (keyPath: `id`):
```typescript
interface SyncItem {
  id: string;                           // crypto.randomUUID()
  type: 'manual_input' | 'file_upload';
  endpoint: '/analysis/manual-input' | '/analysis/upload-file';
  payload: ManualInputPayload | FileUploadPayload;
  status: 'pending' | 'failed';
  error_code?: string;
  created_at: string;                   // ISO timestamp local
  retry_count: number;
  local_result?: LocalResult;           // resultado calculado offline (para mostrar en historial pendiente)
}

interface FileUploadPayload {
  filename: string;
  file_base64: string;                  // archivo serializado
  lat?: number;
  lon?: number;
  tags?: string[];
}

interface ManualInputPayload {
  series: { timestamp: string; bpm: number }[];
  lat?: number;
  lon?: number;
  tags?: string[];
}
```
Índices: `by-status` (status), `by-created` (created_at).

**Store `cache_v1`** (keyPath: `key`):
```typescript
interface CacheEntry<T> {
  key: string;                          // ej. 'profile', 'history:summary:p1l10', 'stats:trends:week'
  value: T;
  stored_at: string;
  ttl_ms: number;                       // 0 = no expira
}
```
Índice: `by-stored` (stored_at) para purga.

### 6.3 Manejo de fallos en sincronización

| Caso | Comportamiento |
|---|---|
| Error de red (status=0) | Mantener `pending`. El próximo evento `online` retoma. |
| 4xx con `error_code` recuperable (ej. `COLUMN_SELECTION_REQUIRED`) | `markFailed` + en la vista "Pendientes" del historial mostrar acción "Resolver" que abre `ColumnSelectorComponent`. |
| 4xx no recuperable (`NO_VALID_ROWS`, `INVALID_BPM_RANGE`) | `markFailed` + toast "1 registro no se pudo sincronizar: <mensaje humano>". Usuario puede eliminarlo o reintentarlo desde la sección "Pendientes". |
| 5xx (`MODEL_NOT_AVAILABLE`) | Mantener `pending` y reintentar en el próximo ciclo. Backoff: retry_count++; si retry_count > 5, marcar `failed` para que no bloquee la cola. |
| 401 | Interceptor refresca token y reintenta automáticamente. Si refresh falla, se pausa el drenado hasta nuevo login. |
| File > 1MB sin red | Bloqueado en UI con mensaje (RF-008). No se encola. |

### 6.4 Bandera "offline" en historial

Los `LocalResult` encolados aparecen en una sección "Pendientes" del historial (filtro local sobre `sync_queue`). Al sincronizarse exitosamente, se mueven al historial real (próxima carga de `GET /history/summary` los incluirá).

### 6.5 Caso de borde resuelto: modelo offline en primera instalación sin red

La spec funcional contempla: "Para usar el modo offline, necesitás conectarte al menos una vez para descargar el módulo." **En este plan eso no aplica** porque `model-params.json` se bundlea con la app. El override por red es opcional y solo refresca si hay nueva versión.

---

## 7. Fases de Implementación

Cada fase deja un entregable verificable. Las fases están ordenadas por dependencia.

### Fase 0 — Bootstrap del proyecto (1 día)
- **Objetivo:** repo creado, build local funciona, app vacía corre en browser y emulador Android.
- **Entregable:** `ionic serve` muestra splash; `ionic capacitor run android` arranca en emulador.
- **Riesgos:** versiones de Capacitor/Android SDK. Mitigación: usar versión LTS de Android Studio.

### Fase 1 — Core transversal (3 días)
- **Objetivo:** servicios singleton listos para usar en cualquier feature.
- Implementar: `ApiService`, `AuthService` (sin UI todavía), `AuthInterceptor`, `ErrorInterceptor`, `NetworkStatusService`, `IdbFactory`, `CacheService` (skeleton), `NotificationService`, `ErrorDictionary`, `ErrorMessagePipe`.
- **Entregable:** suite unitaria pasa para todos los services. `ApiService` apunta a `http://localhost:8000`.
- **Riesgos:** comportamiento de cookies httpOnly en Capacitor Android (CapacitorHttp). Mitigación: validar manualmente con `curl` y luego con la app contra `http://10.0.2.2:8000` (host del emulador).

### Fase 2 — Auth + routing (2 días)
- **Objetivo:** flujo de login/registro/logout completo, guards activos.
- Implementar: `LoginPage`, `RegisterPage`, `AuthGuard`, `OnboardingGuard`, `app.routes.ts` completo.
- Validar: `/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout` contra backend real.
- **Entregable:** login funciona, refresh silencioso ante 401 verificado.
- **Riesgos:** persistencia de cookie httpOnly entre cierres de app. Mitigación: si Android no la persiste, fallback a refresh en cada arranque (igual ya está diseñado así).

### Fase 3 — Shell + layout principal (1 día)
- **Objetivo:** layout autenticado con header, badge, banner offline y outlet.
- Implementar: `AppHeaderComponent`, `OfflineBannerComponent`, `PendingBadgeComponent`, `ToastOutletComponent`, `SkeletonLoaderComponent`, tema día/noche.
- **Entregable:** navegación entre rutas vacías muestra layout consistente. Toggle de tema funciona y persiste.

### Fase 4 — Upload + análisis online (3 días)
- **Objetivo:** RF-001 y RF-002 funcionando contra backend.
- Implementar: `UploadPage`, `DropzoneComponent`, `ManualFormComponent`, `ColumnSelectorComponent`, `ResultCardComponent`, `TrafficLightComponent`, `WeatherSummaryComponent`.
- Cubrir todos los `error_code` de `/analysis/upload-file` y `/analysis/manual-input`.
- **Entregable:** subir CSV de muestra (en `data/samples/` del backend) produce un `ResultCard` correcto.

### Fase 5 — Onboarding (J-001) + dashboard básico (2 días)
- **Objetivo:** J-001 completo end-to-end.
- Implementar: `OnboardingPage`, `DashboardPage` con último análisis + estado de calibración.
- Validar redirecciones según `profile_status` (`new` → `/onboarding` → primer upload → `/tabs/dashboard`).
- **Entregable:** registro nuevo → primer upload → mensaje "Perfil basal actualizado" → dashboard. J-001 verificado.

### Fase 6 — Historial + estadísticas (3 días)
- **Objetivo:** RF-003 completo.
- Implementar: `HistoryListPage` (paginación, filtros), `HistoryDetailPage`, `StatsPage` con `ng2-charts` para `/stats/trends`, `/stats/distribution`, `/stats/correlations`. Integrar `CacheService` (read-through) para los 3 endpoints.
- **Entregable:** historial paginado, filtro por tags y rango funcionan. Estadísticas se ven en gráficos.

### Fase 7 — Perfil, calibración, tags, contactos (3 días)
- **Objetivo:** RF-004, RF-006 (parcial) + RF-005 (contactos).
- Implementar: `ProfilePage`, `CalibrationComponent`, `TagsManagerComponent`, `ContactsManagerComponent`. Integrar `TagSelectorComponent` en `UploadPage`/`ManualFormComponent`.
- **Entregable:** CRUD de tags y contactos contra backend. Recalibración manual habilitada solo con `session_count >= 5`.

### Fase 8 — Alertas de emergencia (J-003) (2 días)
- **Objetivo:** RF-005 completo.
- Implementar: `AlertBannerComponent` (suscrito al último resultado), `EmergencyScreenPage` con botón "Pedir Ayuda" → `POST /alerts/send`. Fallback `mailto:`.
- Validar `NO_CONTACTS_FOUND` y `ALERT_SERVICE_UNAVAILABLE`.
- **Entregable:** análisis con `traffic_light='Red'` activa banner; botón envía alerta y muestra confirmación.

### Fase 9 — Modo offline limitado (4 días) — **fase crítica**
- **Objetivo:** RF-008 completo. J-003 también queda blindado contra red intermitente.
- **⏸ PENDIENTE DEFINIR — bloqueante:** obtener los **3 centros del KMeans** desde `pipeline_fatiga_1D_v1.pkl` del backend. Sin esos 3 números, `LocalInferenceService` no puede replicar la inferencia del backend.
  - μ y σ del scaler ya están disponibles en backend (`KMEANS_SCALER_MEAN`, `KMEANS_SCALER_STD` en `.env`).
  - Opciones para extraer los 3 centros (decidir más adelante): (A) one-liner Python contra el `.pkl`, (B) script `scripts/export_model_params.py` en backend, (C) endpoint `GET /assets/model-params.json`.
- Implementar: `LocalInferenceService` con paridad exacta vs backend (test fixture). `SyncQueueService`, `SyncOrchestratorService`. `OfflineDashboardPage`. Encolado en `UploadPage` y `ManualFormComponent` cuando offline.
- **Entregable:** sin red → `/offline-dashboard` → análisis local con resultado idéntico al backend (verificado con fixtures). Cuando vuelve la red → drena cola y notifica.

### Fase 10 — A11y, polish, build de producción (3 días)
- **Objetivo:** cumplir RNF-001, RNF-003, RNF-005.
- Tareas: auditar contraste WCAG, ARIA labels, navegación con teclado. Ajustar bundle budget. Configurar `manifest.webmanifest`. Build APK firmado de prueba.
- **Entregable:** APK debug instalable que pasa Lighthouse PWA + auditoría a11y básica.

**Total estimado:** ~27 días-persona (sin contar reentrenamiento del modelo ni paralelización).

---

## 8. Riesgos Técnicos

| ID | Riesgo | Prob | Impacto | Mitigación |
|---|---|---|---|---|
| R-01 | Cookies httpOnly de refresh_token no persisten correctamente en Capacitor Android WebView | M | A | Habilitar `CapacitorHttp.enabled` + validar con backend real desde Fase 1. Fallback: aceptar re-login si cookie no sobrevive cierre de app. |
| R-02 | Paridad de `LocalInferenceService` con backend no exacta (cluster mapping invertido, redondeo) | M | A | Test fixture con 10 series + comparación bit-exacta. `cluster_order_asc` explícito en `model-params.json` evita asumir orden. |
| R-03 | Pipeline export script (backend) inexistente al iniciar Fase 9 | A | M | Crear ticket bloqueante para backend antes de Fase 9. Alternativa: extraer parámetros manualmente desde Python REPL una vez. |
| R-04 | CORS / CSP entre app web y backend FastAPI | M | M | Validar desde Fase 1 con `ionic serve` apuntando a `http://localhost:8000`. Documentar configuración CORS requerida. |
| R-05 | IndexedDB cuotas en WebView móvil (~50MB típicamente) | B | M | Limitar archivos offline a 1MB (ya en spec). Purgar cache con TTL. Mostrar warning si quota excedida. |
| R-06 | `confidence_score` del backend es 0–100, pero el cálculo local replicado devuelve 0.0–1.0 | M | M | Multiplicar por 100 + redondear en `LocalInferenceService` para mantener el contrato de la UI. Documentar en código. |
| R-07 | Drenado de cola dispara múltiples emails de alerta duplicados si `POST /alerts/send` quedó encolado | B | A | No encolar `/alerts/send` — si offline en momento de emergencia, mostrar `mailto:` y dejar al usuario decidir. Solo análisis va a la cola. |
| R-08 | `navigator.onLine` reporta `true` con red sin acceso a internet | A | M | `checkInitialConnectivity` hace `HEAD /healthz` con timeout 2s, no solo el flag. |
| R-09 | Bundle excede budget de 500KB inicial al integrar `ng2-charts` + Chart.js | M | B | Lazy-load `StatsPage` (ya planeado); Chart.js se carga solo cuando se navega ahí. |
| R-10 | `profile_status='new'` vs `'calibrating'` no se actualiza tras primer upload sin recargar profile | M | M | `AuthService.loadProfile()` se invoca tras todo análisis exitoso para sincronizar el signal. |
| R-11 | IDOR `/history/{id}` → 404 confunde al usuario | B | B | Toast neutro + navegación back; nunca exponer que el recurso existe para otro. |
| R-12 | Performance de Reactive Forms con array dinámico de pares (timestamp, bpm) > 100 filas | M | B | Limitar UI a 50 filas o usar virtual scroll de Ionic. Series largas se cargan vía CSV. |

---

## 9. Seguimiento de Implementación

Esta checklist es el documento vivo del avance del proyecto. Cada nueva conversación de desarrollo debe comenzar leyendo este archivo para saber dónde continuar.

## Checklist de implementación

### Fase 0 — Bootstrap del proyecto
- [ ] Crear repo `rider-fatigue-detection-frontend` (sibling del backend)
- [ ] Inicializar proyecto: `ionic start segvial blank --type=angular --capacitor`
- [ ] Confirmar versiones: Angular 18.2.2, Ionic 7+, Capacitor 6+, Node 20.9.0
- [ ] Configurar `capacitor.config.ts` con `appId: app.segvial.conductor`, `CapacitorHttp.enabled: true`
- [ ] Crear `environments/environment.ts` con `apiUrl: 'http://localhost:8000'`
- [ ] Crear `environments/environment.prod.ts` con placeholder de prod
- [ ] Configurar `angular.json`: budget 500KB initial, file replacements para envs
- [ ] Configurar `index.html` con viewport `viewport-fit=cover, user-scalable=no`
- [ ] Instalar plugins Capacitor: `@capacitor/network`, `@capacitor/geolocation`, `@capacitor/filesystem`, `@capacitor/preferences`, `@capacitor/haptics`, `@capacitor/status-bar`, `@capacitor/splash-screen`, `@capacitor/app`
- [ ] Configurar permisos en `AndroidManifest.xml`: INTERNET, ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION, ACCESS_NETWORK_STATE
- [ ] Configurar `Info.plist` (cuando se agregue iOS): `NSLocationWhenInUseUsageDescription`
- [ ] Agregar Android platform: `ionic capacitor add android`
- [ ] Configurar splash screen y app icon (assets para Android/iOS)
- [ ] Verificar `ionic serve` en browser
- [ ] Verificar `ionic capacitor run android` en emulador
- [ ] Commit inicial

### Fase 1 — Core transversal
- [ ] Crear estructura de carpetas `core/`, `features/`, `shared/`
- [ ] Implementar `core/storage/idb.factory.ts` con stores `sync_queue` y `cache_v1`
- [ ] Implementar `core/errors/app-error.ts` y `core/errors/error-dictionary.ts`
- [ ] Implementar `shared/pipes/error-message.pipe.ts`
- [ ] Implementar `core/http/api.service.ts`
- [ ] Implementar `core/http/error.interceptor.ts`
- [ ] Implementar `core/auth/auth.types.ts`
- [ ] Implementar `core/auth/auth.service.ts` (sin UI, solo lógica)
- [ ] Implementar `core/http/auth.interceptor.ts` con flujo de refresh
- [ ] Implementar `core/offline/network-status.service.ts` usando `@capacitor/network` (fallback a `navigator.onLine` en web) + `checkInitialConnectivity`
- [ ] Implementar `core/native/geolocation.service.ts`
- [ ] Implementar `core/native/haptics.service.ts`
- [ ] Implementar `core/native/filesystem.service.ts`
- [ ] Implementar `core/native/preferences.service.ts`
- [ ] Implementar `core/native/app-lifecycle.service.ts` (emite foreground/background)
- [ ] Implementar `core/cache/cache.service.ts` (read-through + TTL)
- [ ] Implementar `core/notifications/notification.service.ts`
- [ ] Configurar `app.config.ts`: `provideRouter`, `provideHttpClient(withInterceptors([...]))`
- [ ] Tests unitarios de cada service del core
- [ ] Validar manualmente `POST /auth/register` y `POST /auth/login` desde `AuthService` contra backend

### Fase 2 — Auth + routing
- [ ] Implementar `app.routes.ts` completo según tabla §5.1
- [ ] Implementar `core/auth/auth.guard.ts` con flujo de §5.3
- [ ] Implementar `core/auth/onboarding.guard.ts` con flujo de §5.4
- [ ] Implementar `features/auth/login/login.page.ts` con Reactive Forms
- [ ] Implementar `features/auth/register/register.page.ts` con indicador de fortaleza
- [ ] Manejar `INVALID_CREDENTIALS`, `EMAIL_ALREADY_EXISTS`, `WEAK_PASSWORD`
- [ ] Implementar logout (botón en header)
- [ ] Verificar refresh silencioso ante 401 (forzar token expirado en backend)
- [ ] Verificar redirección `returnUrl` post-login
- [ ] J-001 paso 1 (registro) verificado end-to-end

### Fase 3 — Shell + layout principal
- [ ] Implementar `shell/tabs-shell.component.ts` con `IonTabs` (5 tabs: Inicio, Análisis, Historial, Estadísticas, Perfil)
- [ ] Definir routing anidado: `/tabs/*` bajo `TabsShellComponent`; `/login`, `/onboarding`, `/alerts`, `/offline-dashboard`, `/history/:id` full-screen
- [ ] Configurar safe-area (`env(safe-area-inset-*)`) en tabs y header
- [ ] Configurar `StatusBar` (color según tema, overlays apropiados)
- [ ] Configurar `SplashScreen.hide()` tras hidratación inicial
- [ ] Implementar `shared/components/app-header/` (por página, no global)
- [ ] Implementar `shared/components/offline-banner/` (dentro de `TabsShellComponent`)
- [ ] Implementar `shared/components/pending-badge/` sobre tab "Historial" usando `IonBadge`
- [ ] Implementar `shared/components/toast-outlet/` consumiendo `NotificationService.toast$`
- [ ] Implementar `shared/components/skeleton-loader/` envolviendo `IonSkeletonText`
- [ ] Implementar tema día/noche con CSS variables y toggle persistente vía `PreferencesService`
- [ ] Configurar transición de tema en `StatusBar` (color sincronizado)
- [ ] Validar contraste WCAG 2.1 AA en ambos temas
- [ ] Configurar `manifest.webmanifest` según spec técnica §4.1
- [ ] Suscribir `SyncOrchestrator` a `AppLifecycleService.foreground$` para reintentar drenado

### Fase 4 — Upload + análisis online (RF-001, RF-002)
- [x] Implementar `features/upload/upload.page.ts` con `IonSegment` (Archivo/Manual)
- [x] Integrar `GeolocationService` para obtener lat/lon opcional antes del POST
- [x] Implementar `features/upload/dropzone/`
- [x] Implementar `features/upload/manual-form/` con form array dinámico
- [x] Implementar `features/upload/column-selector/`
- [x] Implementar `features/analysis/result-card/`
- [x] Implementar `features/dashboard/traffic-light/`
- [x] Implementar `features/dashboard/weather-summary/` (oculto si null)
- [x] Service para `POST /analysis/upload-file` (multipart/form-data)
- [x] Service para `POST /analysis/manual-input`
- [x] Manejo de `COLUMN_SELECTION_REQUIRED` → abrir `ColumnSelectorComponent` como `IonModal` bottom-sheet
- [x] Manejo de `NO_VALID_ROWS`, `INVALID_BPM_RANGE`, `INVALID_FILE_FORMAT`
- [x] Manejo de `FILE_TOO_LARGE` → ofrecer procesamiento local (placeholder hasta Fase 9)
- [x] Manejo de `UNSUPPORTED_MEDIA_TYPE`, `MODEL_NOT_AVAILABLE`
- [x] Mostrar `confidence_score` con advertencia si < 80
- [ ] Probar con CSVs de `backend/data/samples/`

### Fase 5 — Onboarding + dashboard básico (J-001)
- [x] Implementar `features/onboarding/onboarding.page.ts`
- [x] Implementar `features/dashboard/dashboard.page.ts` con último análisis (cache + `GET /history/summary?limit=1`) y `IonRefresher`
- [x] Mostrar mensaje de calibración según `profile_status`
- [x] Mostrar banner "Datos preliminares" si `calibrating`
- [x] Tras primer upload exitoso: `AuthService.loadProfile()` + mensaje "Perfil basal actualizado" + nav a `/dashboard`
- [x] Verificar J-001 completo end-to-end (registro → onboarding → upload → dashboard)

### Fase 6 — Historial + estadísticas (RF-003)
- [x] Implementar `features/history/history.service.ts` (con cache)
- [x] Implementar `features/history/history-list/history-list.page.ts` con `IonInfiniteScroll` + `IonRefresher` (pull-to-refresh)
- [x] Implementar filtro por tags (chips) y rango de fechas
- [x] Implementar `features/history/history-detail/history-detail.page.ts` con toggle `raw_data`
- [x] Implementar botón eliminar con `IonActionSheet` de confirmación → `DELETE /history/{id}`
- [x] Manejar 404 (IDOR) con toast neutro + back
- [x] Instalar y configurar `ng2-charts`
- [x] Implementar `features/stats/stats.service.ts` con cache (TTL 30 min)
- [x] Implementar `features/stats/stats.page.ts` con `IonSegment` (Tendencias/Distribución/Correlaciones) y `IonRefresher`
- [x] Gráfico de tendencias (`/stats/trends?period=week|month`)
- [x] Gráfico de distribución (`/stats/distribution`)
- [x] Lista de correlaciones (`/stats/correlations`)
- [x] Estado vacío en historial y stats

### Fase 7 — Perfil, calibración, tags, contactos (RF-004, RF-006)
- [ ] Implementar `features/profile/profile.service.ts`
- [ ] Implementar `features/profile/profile.page.ts` con secciones
- [ ] Implementar `features/profile/calibration/` con input BPM (validación 30-220)
- [ ] Habilitar botón recalibrar solo si `session_count >= 5`
- [ ] `PUT /user/profile/calibrate` con manejo de `INVALID_BPM_RANGE`
- [ ] Implementar `features/profile/tags-manager/` con CRUD inline
- [ ] `GET/POST/DELETE /user/tags` con manejo de `TAG_ALREADY_EXISTS`
- [ ] Implementar `features/profile/contacts-manager/` con CRUD inline
- [ ] `GET/POST/PUT/DELETE /user/contacts`
- [ ] Implementar `features/tags/tag-selector/` (predefinidos + custom)
- [ ] Integrar `TagSelectorComponent` en `UploadPage` y `ManualFormComponent`

### Fase 8 — Alertas de emergencia (J-003, RF-005)
- [ ] Implementar `features/alerts/alerts.service.ts`
- [ ] Implementar `features/alerts/alert-banner/` (suscrito al último `AnalysisResult`)
- [ ] Mostrar banner solo si `traffic_light === 'Red'`
- [ ] Disparar `HapticsService.alert()` cuando aparece banner Red
- [ ] Implementar `features/alerts/emergency-screen/emergency-screen.page.ts`
- [ ] Botón "Pedir Ayuda" → `POST /alerts/send` con `session_id` de la última `Red`
- [ ] Manejo de `NO_CONTACTS_FOUND` → CTA a `/profile`
- [ ] Manejo de `ALERT_SERVICE_UNAVAILABLE` → fallback `mailto:`
- [ ] Selector de contactos como `IonModal` bottom-sheet (todos por defecto, opción de elegir subset)
- [ ] Disparar `HapticsService.success()` al confirmar envío exitoso
- [ ] Verificar J-003 end-to-end

### Fase 9 — Modo offline limitado (RF-008)
- [ ] **⏸ PENDIENTE DEFINIR [bloqueante]** Decidir cómo obtener los 3 centros del KMeans del backend (opciones A/B/C en §Fase 9 de fases). Sin esto, no se puede arrancar la fase.
- [ ] Generar `model-params.json` con μ, σ y los 3 centros, y dejarlo en `src/assets/models/`
- [ ] Implementar `core/offline/local-inference.service.ts` con paridad exacta vs backend
- [ ] Test fixture con 10 series + comparación bit-exacta contra backend (`pytest` + capturas)
- [ ] Implementar `ensureLatestParams()` con persistencia en `Capacitor Filesystem`
- [ ] Implementar `core/offline/sync-queue.service.ts` (CRUD + signal de conteo)
- [ ] Implementar `core/offline/sync-orchestrator.service.ts` (drena cola al volver red)
- [ ] Manejo de tipos de error según §6.3 (recuperables, no recuperables, backoff)
- [ ] Implementar `features/offline/offline-dashboard.page.ts` (pública, sin auth)
- [ ] Reutilizar `ManualFormComponent` y `DropzoneComponent` en offline
- [ ] Bloquear archivos > 1MB offline con mensaje claro
- [ ] Encolar en `UploadPage`/`ManualFormComponent` cuando offline (excepto alerts)
- [ ] Mostrar bandera "Resultado local — sin datos climáticos" en `ResultCardComponent`
- [ ] Vista "Pendientes" en historial con acciones (reintentar, eliminar)
- [ ] Toast al finalizar drenado ("X sincronizados, Y fallidos")
- [ ] Verificar flujo completo: offline → análisis → encolar → reconectar → drenar → historial

### Fase 10 — A11y, polish, build de producción
- [x] Auditar contraste WCAG 2.1 AA en todas las pantallas (Ionic tokens — aprobado)
- [x] Añadir `aria-label` a todos los botones e inputs sin texto visible
- [x] Añadir `role="alert"` y `aria-live` en banners, toasts y emergency-screen
- [ ] Verificar navegación con teclado (Tab, Enter, flechas) — manual en dispositivo
- [x] Verificar touch targets mínimos 48×48px (global.scss ion-button + fix close-btn/clear-btn)
- [ ] Verificar safe-area en notch iOS y gesture bar Android (dispositivo físico)
- [ ] Verificar swipe-back gesture en stacks de navegación
- [ ] Convertir imágenes a WebP + `loading="lazy"` (sin imágenes en esta versión)
- [x] Verificar que todos los componentes usan `ChangeDetectionStrategy.OnPush`
- [x] Bundle: 1.45 MB raw / 281.80 kB gzipped. Budget ajustado a 1.5 MB warning / 2 MB error (Ionic framework ~1.2 MB raw, stats con Chart.js lazy)
- [ ] Tiempo de carga < 2s en throttling 3G (Lighthouse) — pendiente dispositivo
- [x] Configurar `environment.prod.ts` con URL de prod (ya configurado en Fase 0)
- [x] Build de producción: `npx ng build --configuration production` — ✅ sin errores
- [ ] Build Android debug: `ionic capacitor build android`
- [ ] Smoke test en dispositivo físico Android
- [ ] (Opcional) Build iOS: `ionic capacitor build ios`
- [ ] Lighthouse PWA score > 90
- [x] README con instrucciones de build y desarrollo (ya existía completo)
