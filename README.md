# Alert Ride — Frontend

App móvil multiplataforma para detección de fatiga del conductor. Construida con **Ionic 8 + Angular 20 + Capacitor 8**. Diseñada exclusivamente para mobile (Android / iOS).

---

## Repos del sistema

| Componente | Repo | Rol |
|---|---|---|
| Backend | [rider-fatigue-detection-backend](https://github.com/EfraMonR/rider-fatigue-detection-backend) | API REST, modelo K-Means 1D, persistencia, alertas vía SendGrid. |
| Frontend (este repo) | `rider-fatigue-detection-frontend` | App Ionic/Angular mobile. |

---

## Backend de referencia (lectura obligatoria antes de codear)

Toda la lógica del frontend depende de contratos definidos en el backend. Antes de implementar cualquier feature, validá contra estos archivos del repo backend:

| Recurso | Ruta en backend | Para qué sirve en frontend |
|---|---|---|
| Especificación técnica API | `docs/spec-001-back-technical.md` | Contratos exactos de cada endpoint, request/response, error codes. |
| Motor de inferencia | `app/models_ai/inference_engine.py` | Definición canónica del modelo. `LocalInferenceService` debe replicarlo bit-exacto. |
| Modelo entrenado | `app/models_ai/pipeline_fatiga_1D_v1.pkl` | Pipeline `StandardScaler + KMeans` con feature única `bpm_mean`. Congelado por backlog ML-001. |
| Script de export de parámetros | `scripts/export_model_params.py` *(a crear)* | Genera `model-params.json` desde el `.pkl` para distribución offline. |
| CSVs de muestra | `data/samples/` | Datasets de prueba para validar el flujo de upload end-to-end. |
| Colección Postman | `docs/postman/` | Requests pre-armados para probar la API sin el frontend. |
| Backlog técnico | `docs/BACKLOG.md` | Decisiones congeladas (ML-001, SEC-001, FEAT-001). |

**Backend corriendo en local:**
```bash
# en el repo backend
docker compose up --build
# API disponible en http://localhost:8000
# desde el emulador Android: http://10.0.2.2:8000
```

---

## Stack

| Capa | Tecnología | Versión |
|---|---|---|
| Framework UI | Ionic | 8+ |
| Framework Angular | Angular | 20+ |
| Plataforma nativa | Capacitor | 8.3.4 |
| Runtime | Node / npm | 24+ / 10+ |
| TypeScript | — | 5.9 |
| Estado | Signals + RxJS | Angular nativo |
| HTTP | HttpClient + CapacitorHttp | — |
| Formularios | Reactive Forms | — |
| IndexedDB | `idb` | 8+ |
| Gráficos | `ng2-charts` + Chart.js | — |
| Inferencia offline | TypeScript puro (sin TFLite) | ver §1.1 del plan |

---

## Documentación del proyecto

| Doc | Propósito |
|---|---|
| [docs/spec-002-front-functional.md](docs/spec-002-front-functional.md) | RF-001 a RF-008, NFR, recorridos J-001/J-002/J-003. |
| [docs/spec-002-front-technical.md](docs/spec-002-front-technical.md) | Estructura, servicios, routing, build. |
| [docs/plan-002.md](docs/plan-002.md) | **Plan de implementación + checklist viva.** Es el documento maestro del avance. |

**Regla:** toda nueva conversación de desarrollo comienza leyendo `docs/plan-002.md` para saber en qué fase y qué tarea continuar.

---

## Requisitos

- Node 24+ + npm 10+
- Ionic CLI: `npm i -g @ionic/cli`
- Android Studio (con Android SDK API 34+) para builds Android
- Xcode 15+ para builds iOS (solo macOS)
- Backend corriendo en `http://localhost:8000` (ver sección anterior)

---

## Levantar en local

```bash
# Instalar dependencias
npm install

# Dev en browser (puerto 4200 por defecto)
npm start
# App disponible en http://localhost:4200
# El proxy reenvía /auth /analysis /user /history /stats /alerts /health → localhost:8000

# Dev en browser con HTTPS — necesario para habilitar GPS desde dispositivos móviles en la misma red
ng serve --ssl --host 0.0.0.0
# App disponible en https://<IP-del-PC>:4200
# El navegador mostrará advertencia de certificado autofirmado — aceptar para continuar
# GPS requiere HTTPS en navegadores móviles modernos (excepción: localhost en el mismo dispositivo)

# Dev en emulador Android (el backend debe estar corriendo en el host;
# Android lo accede como 10.0.2.2)
ionic capacitor run android --livereload --external

# Dev en simulador iOS
ionic capacitor run ios --livereload --external
```

> **Backend requerido:** el backend FastAPI debe estar corriendo en `http://localhost:8000` antes de iniciar el frontend. Ver repo `rider-fatigue-detection-backend`.

---

## CORS en el backend

Para que el APK (Capacitor) y la PWA funcionen, el backend FastAPI debe tener configurado:

```python
from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8100",     # ng serve
        "http://localhost",          # WebView Android (Capacitor)
        "capacitor://localhost",     # WebView iOS (Capacitor)
        "https://api.alertride.app",   # producción
    ],
    allow_credentials=True,  # obligatorio — el refresh token viaja en cookie httpOnly
    allow_methods=["*"],
    allow_headers=["*"],
)
```

> ⚠️ No usar `allow_origins=["*"]` con `allow_credentials=True` — FastAPI lo rechaza en startup.

---

## Credenciales de prueba

Para smoke tests contra el backend local:

| Campo | Valor |
|---|---|
| Email | `testuser_suite@example.com` |
| Password | `TestPass@2026!` |

---

## Variables de entorno

`src/environments/environment.ts` (dev):
```typescript
export const environment = {
  production: false,
  apiUrl: '',  // vacío = same-origin, proxiado por proxy.conf.json
};
```

`src/environments/environment.prod.ts`:
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://api.alertride.app',
};
```

---

## Modelo offline — flujo de actualización

El frontend ejecuta inferencia local cuando no hay red. El "modelo" es un JSON liviano (~200 bytes) con los parámetros del Pipeline del backend:

```
src/assets/models/model-params.json
```

**Cómo regenerarlo cuando el backend reentrene el modelo:**

```bash
# en el repo backend
python scripts/export_model_params.py \
  --pkl app/models_ai/pipeline_fatiga_1D_v1.pkl \
  --out model-params.json

# copiar el JSON al frontend
cp model-params.json ../rider-fatigue-detection-frontend/src/assets/models/
```

Test de paridad obligatorio antes de mergear cambios al modelo: ver `src/app/core/offline/local-inference.spec.ts`.

---

## Builds

```bash
# Web optimizado
ionic build --prod

# Android (AAB + APK)
ionic capacitor build android

# iOS (proyecto Xcode)
ionic capacitor build ios
```

---

## Estructura del proyecto

Ver [docs/plan-002.md §2](docs/plan-002.md) para el árbol completo.

Resumen:
- `src/app/core/` — singletons (auth, http, offline, native wrappers, errors).
- `src/app/shell/` — `TabsShellComponent` con `IonTabs`.
- `src/app/features/` — un folder por RF, lazy-loaded.
- `src/app/shared/` — componentes, directivas, pipes reutilizables.
- `src/assets/models/model-params.json` — modelo offline bundleado.

---

## Convenciones

- Componentes **standalone** + `ChangeDetectionStrategy.OnPush`.
- Lazy load por componente (`loadComponent`), no por NgModule.
- Estado: **signals** por default, RxJS solo para streams.
- Mobile-only: target 360–430px portrait, sin breakpoints desktop.
- Mensajes de error al usuario via `ErrorMessagePipe` (nunca códigos HTTP).
- Access token solo en memoria. Refresh token solo en cookie httpOnly.

---

## Contribuir

1. Leer `docs/plan-002.md` y buscar la fase actual.
2. Tomar el primer `[ ]` no marcado de la fase en curso.
3. Implementar, testear, marcar `[x]` en el mismo PR.
4. Cualquier desviación del plan se documenta en el PR y se actualiza el plan.
